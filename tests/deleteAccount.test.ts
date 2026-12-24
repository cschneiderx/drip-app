// Excluir a conta apaga tudo que é da pessoa, mesmo se o app fechar no meio.
// O código real contra as regras reais, no emulador; a conferência varre o banco inteiro.
import { initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import { FirebaseError } from 'firebase/app'
import { GoogleAuthProvider, signInWithCredential, type User } from 'firebase/auth'
import { Bytes, disableNetwork, doc, enableNetwork, increment, type Firestore } from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'

// `beforeCommit` roda antes de cada gravação do app; se lançar, a gravação não acontece
const hooks = vi.hoisted(() => ({
  beforeCommit: null as null | ((n: number) => unknown),
  commits: 0,
  deleteUserError: null as Error | null,
}))
vi.mock('firebase/firestore', async (original) => {
  const real = await original<typeof import('firebase/firestore')>()
  return {
    ...real,
    writeBatch: (db: Firestore) => {
      const batch = real.writeBatch(db)
      const commit = batch.commit.bind(batch)
      batch.commit = async () => {
        hooks.commits++
        await hooks.beforeCommit?.(hooks.commits)
        return commit()
      }
      return batch
    },
  }
})
vi.mock('firebase/auth', async (original) => {
  const real = await original<typeof import('firebase/auth')>()
  return {
    ...real,
    reauthenticateWithPopup: async () => undefined, // sem navegador, não há popup
    deleteUser: async (user: User) => {
      if (hooks.deleteUserError) throw hooks.deleteUserError
      return real.deleteUser(user)
    },
  }
})
// As outras pessoas (e a preparação) gravam por fora do gancho acima
const { writeBatch } = await vi.importActual<typeof import('firebase/firestore')>('firebase/firestore')

const { auth, db } = await import('../src/lib/firebase')
const { ensureProfile, updateProfile } = await import('../src/features/profile/api')
const { deleteAccount } = await import('../src/features/account/api')

const NAME = 'Fulana Desaparecida'
const USERNAME = 'pessoaapagada'
const PHOTO = 'https://example.com/rosto-secreto.jpg'
const EMAIL = 'correio.oculto@example.com'
const MARK = 'drip:excluindo'
const now = 1_700_000_000_000

const id = (name: string) => name.padEnd(20, '0')
const MINE = id('meuLook')
const MINE_OLD = id('meuAntigo')
const ALIVE = id('vivo')
const GONE = id('apagado')
const LEGACY = id('legado')
const NO_COUNT = id('semLikes')
const OTHER = id('outroVivo')

let env: RulesTestEnvironment
let storage: Map<string, string>
let user: User
let uid: string

type Docs = Record<string, object>
const seed = (docs: Docs) =>
  env.withSecurityRulesDisabled(async (ctx) => {
    const admin = ctx.firestore() as unknown as Firestore
    const batch = writeBatch(admin)
    for (const [path, data] of Object.entries(docs)) batch.set(doc(admin, path), data)
    await batch.commit()
  })

const profile = (uid: string, username = uid) => ({ uid, username, displayName: username, photoURL: null, bio: '', createdAt: now })
const outfit = (owner: string, look: string) => ({
  images: [`fs:${look}_0`], description: 'look', tags: [], uploaderId: owner, uploaderName: owner,
  uploaderUsername: owner, uploaderPhotoURL: null as string | null, createdAt: now, likes: 0,
})
const without = (key: string, data: object) => Object.fromEntries(Object.entries(data).filter(([k]) => k !== key))
const notice = (type: 'like' | 'follow', actor: string, outfitId: string | null, username = actor, photo: string | null = null) => ({
  type, outfitId, actorId: actor, actorUsername: username, actorPhotoURL: photo, createdAt: now, read: false,
})

/** Uma pessoa que usou tudo que o app oferece, com restos da versão antiga. */
async function scenario() {
  const token = JSON.stringify({ sub: USERNAME, email: EMAIL, email_verified: true, name: NAME, picture: PHOTO })
  user = (await signInWithCredential(auth, GoogleAuthProvider.credential(token))).user
  uid = user.uid
  const at = { createdAt: now }
  const mine = { uploaderId: uid, uploaderName: NAME, uploaderUsername: USERNAME, uploaderPhotoURL: PHOTO }
  const myNotice = (type: 'like' | 'follow', look: string | null) => notice(type, uid, look, USERNAME, PHOTO)
  await env.clearFirestore()
  await seed({
    ...Object.fromEntries(['ana', 'bia', 'caio', 'duda', 'elza'].flatMap((p) => [
      [`users/${p}`, profile(p)], [`usernames/${p}`, { uid: p }],
    ])),
    [`users/${uid}`]: { ...profile(uid, USERNAME), displayName: NAME, photoURL: PHOTO },
    [`usernames/${USERNAME}`]: { uid },
    [`users/${uid}/private/acquisition`]: { source: 'tiktok', medium: null, campaign: 'verao', content: null, ...at },
    // looks dela: um normal e um antigo, sem data
    [`outfits/${MINE}`]: { ...outfit(uid, MINE), ...mine },
    [`photos/${MINE}_0`]: { uid, outfitId: MINE, data: Bytes.fromUint8Array(new Uint8Array(10)), type: 'image/webp', ...at },
    [`outfits/${MINE_OLD}`]: { ...without('createdAt', outfit(uid, MINE_OLD)), ...mine, images: ['https://example.com/antiga.jpg'] },
    // curtidas: look vivo, já apagado, legada com contador zerado e look antigo sem contador
    [`outfits/${ALIVE}`]: { ...outfit('ana', ALIVE), likes: 3 },
    [`outfits/${LEGACY}`]: outfit('ana', LEGACY),
    [`outfits/${NO_COUNT}`]: without('likes', outfit('ana', NO_COUNT)),
    [`outfits/${OTHER}`]: outfit('ana', OTHER),
    [`users/${uid}/likes/${ALIVE}`]: at,
    [`users/${uid}/likes/${GONE}`]: at,
    [`users/${uid}/likes/${LEGACY}`]: { ...at, legacy: true },
    [`users/${uid}/likes/${NO_COUNT}`]: at,
    [`users/ana/notifications/like_${uid}_${ALIVE}`]: myNotice('like', ALIVE),
    [`users/ana/notifications/like_${uid}_${GONE}`]: myNotice('like', GONE),
    [`users/ana/notifications/like_${uid}_${NO_COUNT}`]: myNotice('like', NO_COUNT),
    // ela e ana se seguem; duda só a segue
    [`users/${uid}/following/ana`]: at,
    [`users/ana/followers/${uid}`]: at,
    [`users/ana/notifications/follow_${uid}`]: myNotice('follow', null),
    [`users/ana/following/${uid}`]: at,
    [`users/${uid}/followers/ana`]: at,
    [`users/${uid}/notifications/follow_ana`]: notice('follow', 'ana', null),
    [`users/duda/following/${uid}`]: at,
    [`users/${uid}/followers/duda`]: at,
    [`users/${uid}/notifications/like_ana_${MINE}`]: notice('like', 'ana', MINE),
    [`users/${uid}/saves/${ALIVE}`]: at,
    [`users/${uid}/blocks/caio`]: at,
    // o que fica de propósito
    [`reports/${uid}_${ALIVE}`]: { reporterId: uid, targetType: 'outfit', targetId: ALIVE, reason: 'spam', ...at },
    [`reports/bia_${uid}`]: { reporterId: 'bia', targetType: 'user', targetId: uid, reason: 'spam', ...at },
    [`users/bia/blocks/${uid}`]: at,
  })
}

interface RestDoc {
  name: string
  fields?: Record<string, { integerValue?: string }>
}
async function everything(): Promise<Map<string, RestDoc>> {
  const root = 'projects/demo-drip/databases/(default)/documents'
  const response = await fetch(`http://127.0.0.1:8080/v1/${root}:runQuery`, {
    method: 'POST',
    headers: { Authorization: 'Bearer owner' }, // passa por cima das regras
    body: JSON.stringify({ structuredQuery: { from: [{ allDescendants: true }] } }),
  })
  expect(response.status).toBe(200)
  const rows = (await response.json()) as { document?: RestDoc }[]
  return new Map(rows.flatMap(({ document: d }) => (d ? [[d.name.slice(root.length + 1), d] as const] : [])))
}
/** Caminhos de todo documento que cita `text` no endereço ou no conteúdo. */
async function mentions(text: string) {
  return [...(await everything()).values()]
    .filter((d) => JSON.stringify(d).toLowerCase().includes(text.toLowerCase()))
    .map((d) => d.name.split('/documents/')[1]!)
    .sort()
}

async function expectGone() {
  const kept = [`reports/${uid}_${ALIVE}`, `reports/bia_${uid}`, `users/bia/blocks/${uid}`].sort()
  expect(await mentions(uid)).toEqual(kept)
  for (const text of [USERNAME, 'fulana', PHOTO, EMAIL]) expect(await mentions(text), text).toEqual([])
  const docs = await everything()
  const likes = (look: string) => docs.get(`outfits/${look}`)?.fields?.likes?.integerValue
  // cada contador cai uma vez só (o app mostra zero quando fica negativo)
  expect([ALIVE, LEGACY, NO_COUNT, OTHER].map(likes)).toEqual(['2', '-1', '-1', '0'])
  expect(auth.currentUser).toBeNull()
  expect([...storage.keys()]).toEqual([])
}

beforeAll(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-drip', firestore: { host: '127.0.0.1', port: 8080 } })
})
afterAll(() => env?.cleanup())
beforeEach(async () => {
  Object.assign(hooks, { beforeCommit: null, commits: 0, deleteUserError: null })
  storage = new Map()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => void storage.set(key, value),
    removeItem: (key: string) => void storage.delete(key),
  })
  await scenario()
})

test('apaga tudo no banco e no aparelho; só fica o que é de propósito', async () => {
  // perfil que ainda tinha o e-mail da versão antiga
  await seed({ [`users/${uid}`]: { ...profile(uid, USERNAME), displayName: NAME, photoURL: PHOTO, email: EMAIL } })
  storage.set(`drip:passed:${uid}`, '["x"]')
  storage.set('drip:utm', 'utm_source=tiktok')
  // controle: a varredura enxerga cada dado, inclusive nas subcoleções
  expect((await mentions(uid)).length).toBeGreaterThan(20)
  expect(await mentions(USERNAME)).toContain(`users/ana/notifications/like_${uid}_${GONE}`)
  expect(await mentions(NAME)).toEqual([`outfits/${MINE_OLD}`, `outfits/${MINE}`, `users/${uid}`].sort())
  expect(await mentions(PHOTO)).toContain(`users/ana/notifications/follow_${uid}`)
  expect(await mentions(EMAIL)).toEqual([`users/${uid}`])

  await deleteAccount(user)
  await expectGone()
})

const closeAt = (stop: number) => (n: number) => {
  if (n === stop) throw new Error('app fechou')
}
test.each([
  ['e tenta de novo', false],
  ['e o perfil é recriado antes de tentar de novo (outro aparelho)', true],
])('o app fecha antes de qualquer gravação %s', async (_name, enterAgain) => {
  await deleteAccount(user)
  const total = hooks.commits
  expect(total).toBeGreaterThan(10)
  for (let n = 1; n <= total; n++) {
    await scenario()
    Object.assign(hooks, { commits: 0, beforeCommit: closeAt(n) })
    await expect(deleteAccount(user), `gravação ${n}`).rejects.toThrow('app fechou')
    expect(storage.get(MARK), `gravação ${n}`).toContain(uid)
    hooks.beforeCommit = null
    if (enterAgain) await ensureProfile(user)
    await deleteAccount(user)
    await expectGone()
  }
})

test('login antigo: os dados já saíram e repetir conclui', async () => {
  hooks.deleteUserError = new FirebaseError('auth/requires-recent-login', 'login antigo')
  await expect(deleteAccount(user)).rejects.toMatchObject({ code: 'auth/requires-recent-login' })
  expect(storage.get(MARK)).toContain(uid)
  hooks.deleteUserError = null
  await deleteAccount(user)
  await expectGone()
})

/** Tenta gravar como outra aba ou pessoa, pelas regras de verdade; devolve se passou. */
async function attempt(
  actor: string,
  writes: (set: (path: string, data: object) => void, count: (look: string) => void) => void,
) {
  const theirs = env.authenticatedContext(actor).firestore() as unknown as Firestore
  const batch = writeBatch(theirs)
  writes(
    (path, data) => void batch.set(doc(theirs, path), data),
    (look) => void batch.update(doc(theirs, 'outfits', look), { likes: increment(1) }),
  )
  return batch.commit().then(() => true, () => false)
}
const follow = (actor: string, target: string, username = actor) =>
  attempt(actor, (set) => {
    set(`users/${actor}/following/${target}`, { createdAt: now })
    set(`users/${target}/followers/${actor}`, { createdAt: now })
    set(`users/${target}/notifications/follow_${actor}`, notice('follow', actor, null, username))
  })
const like = (actor: string, look: string, owner: string, username = actor) =>
  attempt(actor, (set, count) => {
    set(`users/${actor}/likes/${look}`, { createdAt: now })
    count(look)
    set(`users/${owner}/notifications/like_${actor}_${look}`, notice('like', actor, look, username))
  })

test('outras pessoas seguem e curtem durante a exclusão', async () => {
  const done = new Set<string>()
  hooks.beforeCommit = async () => {
    for (const person of ['ana', 'elza']) {
      if (await follow(person, uid)) done.add(`${person} seguiu`)
      if (await like(person, MINE, uid)) done.add(`${person} curtiu`)
    }
  }
  await deleteAccount(user)
  // as tentativas valeram de verdade: ana voltou a seguir depois de o vínculo ser desfeito
  expect([...done].sort()).toEqual(['ana seguiu', 'elza curtiu', 'elza seguiu'])
  await expectGone()
  expect(await follow('elza', uid)).toBe(false)
})

test('a própria pessoa curte e segue em outra aba durante a exclusão', async () => {
  const done = new Set<string>()
  hooks.beforeCommit = async () => {
    if (await follow(uid, 'elza', USERNAME)) done.add('seguiu')
    if (await like(uid, OTHER, 'ana', USERNAME)) done.add('curtiu')
  }
  await deleteAccount(user)
  expect([...done].sort()).toEqual(['curtiu', 'seguiu'])
  await expectGone()
})

test('foto já removida pelo console não trava', async () => {
  await env.withSecurityRulesDisabled((ctx) => ctx.firestore().doc(`photos/${MINE}_0`).delete())
  await deleteAccount(user)
  await expectGone()
})

test('username trocado em outra aba também é liberado', async () => {
  await updateProfile({ ...profile(uid, USERNAME), displayName: NAME, photoURL: PHOTO }, {
    username: 'fulana.nova', displayName: NAME, bio: '',
  })
  await seed({ 'usernames/fulana.sobrou': { uid } }) // reserva perdida de uma troca antiga
  hooks.commits = 0
  await deleteAccount(user)
  await expectGone()
})

test('mais de 400 salvos', async () => {
  await seed(Object.fromEntries(Array.from({ length: 450 }, (_, i) => [`users/${uid}/saves/look${i}`, { createdAt: now }])))
  await deleteAccount(user)
  await expectGone()
})

test('sem internet: avisa, não apaga nada e não deixa marca', async () => {
  const before = [...(await everything()).keys()]
  await disableNetwork(db)
  try {
    await expect(deleteAccount(user)).rejects.toMatchObject({ code: 'unavailable' })
  } finally {
    await enableNetwork(db)
  }
  expect(hooks.commits).toBe(0)
  expect([...(await everything()).keys()]).toEqual(before)
  expect([...storage.keys()]).toEqual([])
})
