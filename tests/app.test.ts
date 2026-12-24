// O código real do app contra as regras reais, no emulador (Auth + Firestore).
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { GoogleAuthProvider, signInWithCredential, type User } from 'firebase/auth'
import { collection, disableNetwork, doc, enableNetwork, getDoc, getDocs, onSnapshot, query, setDoc, where, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'

vi.mock('../src/lib/image', () => ({ compressImage: async () => new Blob([new Uint8Array(5000)], { type: 'image/webp' }) }))
vi.mock('firebase/auth', async (original) => ({
  ...(await original<typeof import('firebase/auth')>()),
  reauthenticateWithPopup: async () => undefined, // sem navegador, não há popup
}))

const campaign = vi.hoisted(() => ({ current: null as import('../src/lib/utm').Acquisition | null }))
vi.mock('../src/lib/analytics', async (original) => ({
  ...(await original<typeof import('../src/lib/analytics')>()),
  readAcquisition: () => campaign.current,
}))

const { auth, db } = await import('../src/lib/firebase')
const { requireServer } = await import('../src/lib/firestore')
const outfits = await import('../src/features/outfits/api')
const profiles = await import('../src/features/profile/api')
const social = await import('../src/features/social/api')
const notifications = await import('../src/features/notifications/api')
const { deleteAccount } = await import('../src/features/account/api')

let env: RulesTestEnvironment
const admin = (fn: (db: Firestore) => Promise<void>) =>
  env.withSecurityRulesDisabled((ctx) => fn(ctx.firestore() as unknown as Firestore))

async function login(name: string): Promise<User> {
  const token = JSON.stringify({ sub: name, email: `${name}@example.com`, email_verified: true, name })
  return (await signInWithCredential(auth, GoogleAuthProvider.credential(token))).user
}
const enter = async (name: string) => (await profiles.ensureProfile(await login(name))).profile
const look = { files: [new File(['x'], 'a.jpg')], description: 'meu look', tags: ['casual' as const] }

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-drip', firestore: { host: '127.0.0.1', port: 8080 } })
})
afterAll(() => env?.cleanup())
beforeEach(() => env.clearFirestore())

test('postar, curtir, salvar, seguir, denunciar, bloquear e excluir a conta', async () => {
  const ana = await enter('ana')
  const id = await outfits.createOutfit(ana, look)

  const bia = await enter('bia')
  const biaLook = await outfits.createOutfit(bia, look)
  const post = (await outfits.fetchOutfit(id))!
  await outfits.setLike(bia, post, true)
  await outfits.setSaved(bia.uid, id, true)
  await social.setFollow(bia, ana.uid, true)
  await social.report(bia.uid, 'outfit', id, 'spam')
  expect((await outfits.fetchOutfit(id))?.likes).toBe(1)
  expect((await outfits.fetchFollowingPage([ana.uid], null)).items).toHaveLength(1)
  expect(await social.fetchFollowCounts(ana.uid)).toEqual({ followers: 1, following: 0 })

  await enter('ana')
  const list = await notifications.fetchNotifications(ana.uid)
  expect(list.map((n) => n.type).sort()).toEqual(['follow', 'like'])
  await notifications.markAllRead(ana.uid, list.map((n) => n.id))
  await social.setBlocked(ana.uid, bia.uid, true)
  expect((await social.fetchFollowCounts(ana.uid)).followers).toBe(0)
  await social.setBlocked(ana.uid, bia.uid, false)
  await social.setFollow(ana, bia.uid, true)

  const user = await login('bia')
  await social.setFollow(bia, ana.uid, true)
  await deleteAccount(user)
  await admin(async (db) => {
    for (const path of [`users/${bia.uid}`, 'usernames/bia', `outfits/${biaLook}`, `photos/${biaLook}_0`]) {
      expect((await getDoc(doc(db, path))).exists(), path).toBe(false)
    }
    for (const sub of ['likes', 'saves', 'following', 'followers', 'notifications', 'blocks']) {
      expect((await getDocs(collection(db, 'users', bia.uid, sub))).size, sub).toBe(0)
    }
    expect((await getDocs(collection(db, 'users', ana.uid, 'followers'))).size).toBe(0)
    expect((await getDoc(doc(db, 'outfits', id))).data()?.likes).toBe(0)
  })
})

test('conta da versão antiga é migrada e o e-mail some', async () => {
  const user = await login('velha')
  await admin(async (db) => {
    const old = { images: ['https://example.com/a.jpg'], description: 'x', tags: [], uploaderName: 'v', createdAt: 1, likes: 3 }
    await setDoc(doc(db, 'outfits', 'antigo1'), { ...old, uploaderId: 'outra', uploaderUsername: 'outra' })
    await setDoc(doc(db, 'outfits', 'antigo2'), { ...old, uploaderId: user.uid, uploaderUsername: 'Velha Conta' })
    await setDoc(doc(db, 'users', user.uid), {
      uid: user.uid, email: 'velha@example.com', username: 'Velha Conta', displayName: 'Velha', photoURL: null, bio: 'oi',
      createdAt: 5, savedOutfits: ['antigo1'], likedOutfits: ['antigo1'], outfitsCount: 1,
    })
  })
  const { profile, created } = await profiles.ensureProfile(user)
  expect(created).toBe(false)
  expect(profile).toMatchObject({ bio: 'oi', createdAt: 5 })
  expect([...(await outfits.fetchLikedIds(user.uid))]).toEqual(['antigo1'])
  expect(await outfits.fetchSavedIds(user.uid)).toEqual(['antigo1'])
  await admin(async (db) => {
    expect((await getDoc(doc(db, 'users', user.uid))).data()).not.toHaveProperty('email')
    expect((await getDoc(doc(db, 'outfits', 'antigo2'))).data()?.uploaderUsername).toBe(profile.username)
    expect((await getDoc(doc(db, 'outfits', 'antigo1'))).data()?.likes).toBe(3)
  })
})

test('cadastro antigo só com curtidas e salvos (sem createdAt) consegue entrar', async () => {
  const user = await login('incompleta')
  const ids = ['a1', 'a2', 'a3', 'a4'] // looks que já nem existem mais
  await admin((db) => setDoc(doc(db, 'users', user.uid), { savedOutfits: ids, likedOutfits: ids }))

  const { profile } = await profiles.ensureProfile(user)
  expect(profile.username).toBe('incompleta')
  expect(profile.createdAt).toBeGreaterThan(0)
  expect(await outfits.createOutfit(profile, look)).toBeTruthy()
  // depois de definida, a data não muda mais
  await expect(setDoc(doc(db, 'users', user.uid), { ...profile, createdAt: 1 })).rejects.toMatchObject({ code: 'permission-denied' })
  // entrar de novo já encontra o perfil pronto
  expect(await profiles.ensureProfile(user)).toEqual({ profile, created: false })
})

test('a campanha de origem é gravada só no cadastro e some com a conta', async () => {
  const saved = async (uid: string) => {
    let data: unknown
    await admin(async (db) => void (data = (await getDoc(doc(db, 'users', uid, 'private', 'acquisition'))).data()))
    return data
  }
  campaign.current = { source: 'tiktok', medium: null, campaign: 'verao', content: null }
  try {
    const user = await login('clara')
    await profiles.ensureProfile(user)
    expect(await saved(user.uid)).toMatchObject({ source: 'tiktok', campaign: 'verao' })

    campaign.current = { source: 'instagram', medium: null, campaign: 'inverno', content: null }
    await profiles.ensureProfile(user) // voltou por outro anúncio
    expect(await saved(user.uid)).toMatchObject({ source: 'tiktok' })

    await deleteAccount(user)
    expect(await saved(user.uid)).toBeUndefined()
  } finally {
    campaign.current = null
  }
})

test('username: conta nova usa o nome da pessoa, nunca o e-mail; conta atual não muda', async () => {
  const google = async (sub: string, name?: string) => {
    const token = JSON.stringify({ sub, email: `segredo.${sub}@example.com`, email_verified: true, name })
    return (await signInWithCredential(auth, GoogleAuthProvider.credential(token))).user
  }
  const enterAs = async (user: User) => (await profiles.ensureProfile(user)).profile.username

  expect(await enterAs(await google('n1', 'João Côrtes'))).toBe('joao_cortes')
  expect(await enterAs(await google('n2', 'João Côrtes'))).toMatch(/^joao_cortes_\d{4}$/) // mesmo nome
  expect(await enterAs(await google('n3'))).toMatch(/^user_/) // sem nome
  expect(await enterAs(await google('n4', 'segredo.n4@example.com'))).toMatch(/^user_/) // e-mail no lugar do nome

  const old = await google('n5', 'Maria Souza')
  await admin(async (db) => {
    const profile = { uid: old.uid, username: 'segredo.n5', displayName: 'Maria Souza', photoURL: null, bio: '', createdAt: 1 }
    await setDoc(doc(db, 'users', old.uid), profile)
    await setDoc(doc(db, 'usernames', 'segredo.n5'), { uid: old.uid })
  })
  expect(await enterAs(old)).toBe('segredo.n5')
})

test('sem servidor, o Firestore responde lista vazia em vez de erro; o app avisa que é falta de conexão', async () => {
  const ana = await enter('ana')
  await outfits.createOutfit(ana, look)
  await social.setBlocked(ana.uid, 'chata', true)
  await requireServer(ana.uid) // com servidor, passa
  const missing = query(collection(db, 'outfits'), where('uploaderId', '==', 'ninguem'))
  await disableNetwork(db)
  try {
    const raw = await getDocs(missing)
    expect([raw.empty, raw.metadata.fromCache]).toEqual([true, true])
    await expect(getDoc(doc(db, 'outfits', 'nunca-lido'))).rejects.toMatchObject({ code: 'unavailable' })

    const offline = { code: 'unavailable' }
    await expect(requireServer(ana.uid)).rejects.toMatchObject(offline) // mesmo com o perfil já lido
    await expect(outfits.fetchUserOutfits('ninguem')).rejects.toMatchObject(offline)
    await expect(outfits.fetchOutfitsByIds(['nunca-lido'])).rejects.toMatchObject(offline)
    await expect(outfits.fetchSavedIds(ana.uid)).rejects.toMatchObject(offline)
    await expect(outfits.fetchLikedIds(ana.uid)).rejects.toMatchObject(offline)
    await expect(social.fetchFollowing(ana.uid)).rejects.toMatchObject(offline)
    await expect(notifications.fetchNotifications(ana.uid)).rejects.toMatchObject(offline)
  } finally {
    await enableNetwork(db)
  }
  // com servidor, vazio é vazio mesmo
  expect((await getDocs(missing)).metadata.fromCache).toBe(false)
  expect(await outfits.fetchUserOutfits('ninguem')).toEqual([])
})

test('sem servidor, o feed mostra o que está guardado e não finge que acabou', async () => {
  const ana = await enter('ana')
  const id = await outfits.createOutfit(ana, look)
  // a escuta segura o look na memória, como o cache do navegador faz
  let stop = () => undefined as void
  await new Promise<void>((resolve) => (stop = onSnapshot(collection(db, 'outfits'), () => resolve())))
  expect((await outfits.fetchFeedPage(null, null)).cursor).toBeNull() // com servidor: só há este
  await disableNetwork(db)
  try {
    const page = await outfits.fetchFeedPage(null, null)
    expect(page.items.map((o) => o.id)).toEqual([id])
    expect(page.cursor?.id).toBe(id)
    await expect(outfits.fetchFeedPage(null, page.cursor)).rejects.toMatchObject({ code: 'unavailable' })
  } finally {
    stop()
    await enableNetwork(db)
  }
})
