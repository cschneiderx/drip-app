import { readFileSync } from 'node:fs'
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing'
import {
  Bytes, collection, collectionGroup, deleteDoc, deleteField, doc, getDoc, getDocs, increment, query, setDoc, setLogLevel,
  updateDoc, where, writeBatch, type Firestore,
} from 'firebase/firestore'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'

const POST = 'a'.repeat(20)
const NEW_POST = 'b'.repeat(20)
const now = 1_700_000_000_000

let env: RulesTestEnvironment
const as = (uid: string) => env.authenticatedContext(uid).firestore() as unknown as Firestore
const guest = () => env.unauthenticatedContext().firestore() as unknown as Firestore

const profile = (uid: string) => ({ uid, username: uid, displayName: uid, photoURL: null, bio: '', createdAt: now })
const outfit = (uid: string, id: string) => ({
  images: [`fs:${id}_0`], description: 'look', tags: [], uploaderId: uid, uploaderName: uid,
  uploaderUsername: uid, uploaderPhotoURL: null, createdAt: now, likes: 0,
})
const photo = (uid: string, outfitId: string, bytes = 1000) => ({
  uid, outfitId, data: Bytes.fromUint8Array(new Uint8Array(bytes)), type: 'image/webp', createdAt: now,
})
const notice = (type: 'like' | 'follow', actor: string, outfitId: string | null) => ({
  type, outfitId, actorId: actor, actorUsername: actor, actorPhotoURL: null, createdAt: now, read: false,
})

beforeAll(async () => {
  setLogLevel('error')
  env = await initializeTestEnvironment({
    projectId: 'demo-drip',
    firestore: { rules: readFileSync('firestore.rules', 'utf8') },
  })
})
afterAll(() => env?.cleanup())
beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore() as unknown as Firestore
    for (const uid of ['ana', 'bia', 'caio']) {
      await setDoc(doc(db, 'users', uid), profile(uid))
      await setDoc(doc(db, 'usernames', uid), { uid })
    }
    await setDoc(doc(db, 'users', 'antigo'), { email: 'x@example.com', username: 'antigo' })
    await setDoc(doc(db, 'outfits', POST), outfit('ana', POST))
    await setDoc(doc(db, 'photos', `${POST}_0`), photo('ana', POST))
  })
})

describe('visitante', () => {
  test('vê looks, fotos e perfis', async () => {
    await assertSucceeds(getDocs(collection(guest(), 'outfits')))
    await assertSucceeds(getDoc(doc(guest(), 'photos', `${POST}_0`)))
    await assertSucceeds(getDoc(doc(guest(), 'users', 'ana')))
  })
  test('não vê e-mails antigos, não lista usuários e não escreve', async () => {
    await assertFails(getDoc(doc(guest(), 'users', 'antigo')))
    await assertFails(getDocs(collection(guest(), 'users')))
    await assertFails(updateDoc(doc(guest(), 'outfits', POST), { likes: 1 }))
    await assertFails(setDoc(doc(guest(), 'outfits', NEW_POST), outfit('ana', NEW_POST)))
  })
})

describe('perfil', () => {
  const create = (uid: string, username: string) => {
    const db = as(uid)
    const batch = writeBatch(db)
    batch.set(doc(db, 'users', uid), { ...profile(uid), username })
    batch.set(doc(db, 'usernames', username), { uid })
    return batch.commit()
  }
  test('cria o próprio com username livre', () => assertSucceeds(create('duda', 'duda')))
  test('não rouba username', () => assertFails(create('duda', 'ana')))
  test('não aceita campo extra, como e-mail', async () => {
    await assertFails(updateDoc(doc(as('ana'), 'users', 'ana'), { email: 'ana@example.com' }))
    await assertSucceeds(updateDoc(doc(as('ana'), 'users', 'ana'), { bio: 'oi' }))
  })
  test('trocar o username libera o antigo para outra pessoa', async () => {
    const db = as('ana')
    const batch = writeBatch(db)
    batch.set(doc(db, 'usernames', 'aninha'), { uid: 'ana' })
    batch.delete(doc(db, 'usernames', 'ana'))
    batch.update(doc(db, 'users', 'ana'), { username: 'aninha' })
    await assertSucceeds(batch.commit())
    await assertFails(create('duda', 'aninha'))
    await assertSucceeds(create('duda', 'ana'))
  })
  test('não edita o de outra pessoa', () => assertFails(updateDoc(doc(as('bia'), 'users', 'ana'), { bio: 'oi' })))
  test('apaga o próprio e libera o username, mas não o dos outros', async () => {
    const remove = (db: Firestore, uid: string) => {
      const batch = writeBatch(db)
      batch.delete(doc(db, 'users', uid))
      batch.delete(doc(db, 'usernames', uid))
      return batch.commit()
    }
    await assertFails(remove(as('bia'), 'ana'))
    await assertSucceeds(remove(as('ana'), 'ana'))
  })
})

describe('postar', () => {
  const post = (uid: string, data: object, photoData: object = photo(uid, NEW_POST)) => {
    const db = as(uid)
    const batch = writeBatch(db)
    batch.set(doc(db, 'photos', `${NEW_POST}_0`), photoData)
    batch.set(doc(db, 'outfits', NEW_POST), data)
    return batch.commit()
  }
  test('post com foto', () => assertSucceeds(post('bia', outfit('bia', NEW_POST))))
  test('em nome de outra pessoa', () => assertFails(post('bia', outfit('ana', NEW_POST))))
  test('já com curtidas', () => assertFails(post('bia', { ...outfit('bia', NEW_POST), likes: 99 })))
  test('com imagem externa', () =>
    assertFails(post('bia', { ...outfit('bia', NEW_POST), images: ['https://example.com/x.jpg'] })))
  test('com foto grande demais', () =>
    assertFails(post('bia', outfit('bia', NEW_POST), photo('bia', NEW_POST, 401 * 1024))))
  test('até 4 fotos', async () => {
    const images = (n: number) => Array.from({ length: n }, (_, i) => `fs:${NEW_POST}_${i % 4}`)
    await assertFails(post('bia', { ...outfit('bia', NEW_POST), images: images(5) }))
    await assertFails(post('bia', { ...outfit('bia', NEW_POST), images: [] }))
    await assertSucceeds(post('bia', { ...outfit('bia', NEW_POST), images: images(4) }))
  })
  test('só a dona edita a descrição, e não mexe nas curtidas', async () => {
    await assertFails(updateDoc(doc(as('bia'), 'outfits', POST), { description: 'troquei' }))
    await assertFails(updateDoc(doc(as('ana'), 'outfits', POST), { description: 'nova', likes: 50 }))
    await assertSucceeds(updateDoc(doc(as('ana'), 'outfits', POST), { description: 'nova' }))
  })
  test('foto solta, sem post', () =>
    assertFails(setDoc(doc(as('bia'), 'photos', `${NEW_POST}_0`), photo('bia', NEW_POST))))
  test('só a dona apaga', async () => {
    await assertFails(deleteDoc(doc(as('bia'), 'outfits', POST)))
    await assertFails(deleteDoc(doc(as('bia'), 'photos', `${POST}_0`)))
    await assertSucceeds(deleteDoc(doc(as('ana'), 'photos', `${POST}_0`)))
    await assertSucceeds(deleteDoc(doc(as('ana'), 'outfits', POST)))
  })
  test('apagar uma foto que já não existe não trava, mas a de outra pessoa continua protegida', async () => {
    await assertSucceeds(deleteDoc(doc(as('bia'), 'photos', `${NEW_POST}_0`)))
    await assertFails(deleteDoc(doc(guest(), 'photos', `${NEW_POST}_0`)))
    await assertFails(deleteDoc(doc(as('bia'), 'photos', `${POST}_0`)))
  })
})

describe('curtir', () => {
  const like = (uid: string, on: boolean, delta = on ? 1 : -1) => {
    const db = as(uid)
    const batch = writeBatch(db)
    const ref = doc(db, 'users', uid, 'likes', POST)
    const noticeRef = doc(db, 'users', 'ana', 'notifications', `like_${uid}_${POST}`)
    if (on) batch.set(ref, { createdAt: now })
    else batch.delete(ref)
    batch.update(doc(db, 'outfits', POST), { likes: increment(delta) })
    if (on) batch.set(noticeRef, notice('like', uid, POST))
    else batch.delete(noticeRef)
    return batch.commit()
  }
  test('curte e descurte uma vez', async () => {
    await assertSucceeds(like('bia', true))
    await assertFails(like('bia', true))
    await assertSucceeds(like('bia', false))
    await assertFails(like('bia', false))
  })
  test('não infla o contador', async () => {
    await assertFails(like('bia', true, 50))
    await assertFails(updateDoc(doc(as('bia'), 'outfits', POST), { likes: 1 }))
  })
  test('look antigo sem contador: curte e descurte, sem inflar', async () => {
    await env.withSecurityRulesDisabled((ctx) =>
      updateDoc(doc(ctx.firestore() as unknown as Firestore, 'outfits', POST), { likes: deleteField() }))
    await assertFails(like('bia', true, 50))
    await assertFails(updateDoc(doc(as('bia'), 'outfits', POST), { likes: 1 }))
    await assertSucceeds(like('bia', true))
    await env.withSecurityRulesDisabled((ctx) =>
      updateDoc(doc(ctx.firestore() as unknown as Firestore, 'outfits', POST), { likes: deleteField() }))
    await assertFails(like('bia', false, -50))
    await assertSucceeds(like('bia', false))
  })
  test('curtida antiga só vale se estava na lista antiga da pessoa', async () => {
    const legacy = (uid: string, id: string) =>
      setDoc(doc(as(uid), 'users', uid, 'likes', id), { createdAt: now, legacy: true })
    await env.withSecurityRulesDisabled((ctx) =>
      updateDoc(doc(ctx.firestore() as unknown as Firestore, 'users', 'antigo'), { likedOutfits: [POST] }))
    await assertFails(legacy('bia', POST))
    await assertFails(legacy('antigo', NEW_POST))
    await assertSucceeds(legacy('antigo', POST))
  })
  test('não forja aviso sem curtir nem em nome de outra pessoa', async () => {
    const at = (id: string) => doc(as('bia'), 'users', 'ana', 'notifications', id)
    await assertFails(setDoc(at(`like_bia_${POST}`), notice('like', 'bia', POST)))
    await assertFails(setDoc(at(`like_caio_${POST}`), notice('like', 'caio', POST)))
  })
  test('avisos: só a dona lê e marca como lido', async () => {
    await like('bia', true)
    const path = ['users', 'ana', 'notifications', `like_bia_${POST}`] as const
    await assertFails(getDoc(doc(as('bia'), ...path)))
    await assertSucceeds(getDoc(doc(as('ana'), ...path)))
    await assertSucceeds(updateDoc(doc(as('ana'), ...path), { read: true }))
  })
  test('avisos: quem deixou acha só os próprios, para poder apagar', async () => {
    await like('bia', true)
    await like('caio', true)
    const all = (db: Firestore) => collectionGroup(db, 'notifications')
    const from = (db: Firestore, actor: string) => getDocs(query(all(db), where('actorId', '==', actor)))
    const mine = await assertSucceeds(from(as('bia'), 'bia'))
    expect(mine.docs.map((d) => d.id)).toEqual([`like_bia_${POST}`])
    await assertFails(from(as('bia'), 'caio'))
    await assertFails(getDocs(all(as('bia'))))
    await assertFails(getDocs(collection(as('bia'), 'users', 'ana', 'notifications')))
    await assertFails(from(guest(), 'bia'))
  })
})

describe('seguir, bloquear e denunciar', () => {
  const follow = (actor: string, target: string, on = true) => {
    const db = as(actor)
    const batch = writeBatch(db)
    const mine = doc(db, 'users', actor, 'following', target)
    const theirs = doc(db, 'users', target, 'followers', actor)
    const noticeRef = doc(db, 'users', target, 'notifications', `follow_${actor}`)
    if (on) {
      batch.set(mine, { createdAt: now })
      batch.set(theirs, { createdAt: now })
      batch.set(noticeRef, notice('follow', actor, null))
    } else {
      batch.delete(mine)
      batch.delete(theirs)
      batch.delete(noticeRef)
    }
    return batch.commit()
  }
  test('segue e deixa de seguir', async () => {
    await assertSucceeds(follow('bia', 'ana'))
    await assertSucceeds(follow('bia', 'ana', false))
  })
  test('não segue pela metade nem a si mesmo', async () => {
    await assertFails(setDoc(doc(as('bia'), 'users', 'ana', 'followers', 'bia'), { createdAt: now }))
    await assertFails(follow('bia', 'bia'))
  })
  test('bloquear desfaz o vínculo e impede seguir de novo', async () => {
    await follow('bia', 'ana')
    const db = as('ana')
    await assertSucceeds(setDoc(doc(db, 'users', 'ana', 'blocks', 'bia'), { createdAt: now }))
    const batch = writeBatch(db)
    for (const [a, b] of [['ana', 'bia'], ['bia', 'ana']] as const) {
      batch.delete(doc(db, 'users', a, 'following', b))
      batch.delete(doc(db, 'users', b, 'followers', a))
    }
    await assertSucceeds(batch.commit())
    await assertFails(follow('bia', 'ana'))
    await assertFails(getDoc(doc(as('bia'), 'users', 'ana', 'blocks', 'bia')))
  })
  test('denuncia uma vez e ninguém mais lê', async () => {
    const report = { reporterId: 'bia', targetType: 'outfit', targetId: POST, reason: 'spam', createdAt: now }
    const ref = doc(as('bia'), 'reports', `bia_${POST}`)
    await assertSucceeds(getDoc(ref))
    await assertSucceeds(setDoc(ref, report))
    await assertFails(setDoc(ref, report))
    await assertFails(getDoc(doc(as('ana'), 'reports', `bia_${POST}`)))
    await assertFails(getDocs(collection(as('bia'), 'reports')))
  })
})

describe('dados privados', () => {
  test('salvos: só a dona lê, grava e apaga', async () => {
    const path = ['users', 'ana', 'saves', POST] as const
    await assertSucceeds(setDoc(doc(as('ana'), ...path), { createdAt: now }))
    for (const other of [as('bia'), guest()]) {
      await assertFails(getDoc(doc(other, ...path)))
      await assertFails(getDocs(collection(other, 'users', 'ana', 'saves')))
      await assertFails(deleteDoc(doc(other, ...path)))
      await assertFails(setDoc(doc(other, 'users', 'ana', 'saves', NEW_POST), { createdAt: now }))
    }
    await assertSucceeds(getDocs(collection(as('ana'), 'users', 'ana', 'saves')))
    await assertSucceeds(deleteDoc(doc(as('ana'), ...path)))
  })
  test('campanha de origem: só a dona, gravada uma vez', async () => {
    const path = ['users', 'ana', 'private', 'acquisition'] as const
    const origin = { source: 'tiktok', medium: null, campaign: 'verao', content: null, createdAt: now }
    await assertFails(setDoc(doc(as('bia'), ...path), origin))
    await assertFails(setDoc(doc(as('ana'), ...path), { ...origin, email: 'ana@example.com' }))
    await assertSucceeds(setDoc(doc(as('ana'), ...path), origin))
    await assertFails(setDoc(doc(as('ana'), ...path), { ...origin, source: 'outra' }))
    await assertFails(getDoc(doc(as('bia'), ...path)))
    await assertFails(getDoc(doc(guest(), ...path)))
    await assertSucceeds(getDoc(doc(as('ana'), ...path)))
    await assertSucceeds(deleteDoc(doc(as('ana'), ...path)))
  })
})
