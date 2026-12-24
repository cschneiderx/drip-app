import type { User } from 'firebase/auth'
import {
  collection,
  doc,
  getDoc,
  getDocs,
  query,
  runTransaction,
  where,
  writeBatch,
  type DocumentData,
} from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { readAcquisition } from '../../lib/analytics'
import { errorCode, UserFacingError } from '../../lib/errors'
import { usernameCandidates, usernameError } from '../../lib/username'
import { MAX_BIO, MAX_DISPLAY_NAME, type UserProfile } from '../../types'

const userRef = (uid: string) => doc(db, 'users', uid)
const usernameRef = (name: string) => doc(db, 'usernames', name)

const PROFILE_KEYS = ['uid', 'username', 'displayName', 'photoURL', 'bio', 'createdAt']

function toProfile(uid: string, d: DocumentData): UserProfile {
  return {
    uid,
    username: String(d.username ?? ''),
    displayName: typeof d.displayName === 'string' ? d.displayName : null,
    photoURL: typeof d.photoURL === 'string' ? d.photoURL : null,
    bio: typeof d.bio === 'string' ? d.bio : '',
    createdAt: typeof d.createdAt === 'number' ? d.createdAt : 0,
  }
}

/** Documento no formato novo? (sem e-mail público, sem arrays, username válido) */
function isCurrentShape(d: DocumentData): boolean {
  return (
    Object.keys(d).every((k) => PROFILE_KEYS.includes(k)) &&
    typeof d.username === 'string' &&
    usernameError(d.username) === null
  )
}

export async function getProfile(uid: string): Promise<UserProfile | null> {
  const snap = await getDoc(userRef(uid)).catch((error: unknown) => {
    // perfis da versão antiga (com e-mail) ficam ocultos até o dono entrar e migrar
    if (errorCode(error) === 'permission-denied') return null
    throw error
  })
  if (!snap) return null
  return snap.exists() ? toProfile(uid, snap.data()) : null
}

/**
 * Garante que o usuário logado tem perfil no formato atual.
 * - Usuário novo: cria perfil + reserva username único.
 * - Usuário da versão antiga: migra salvos/likes para subcoleções, remove o
 *   e-mail do documento público e reserva o username.
 */
export async function ensureProfile(user: User): Promise<{ profile: UserProfile; created: boolean }> {
  const snap = await getDoc(userRef(user.uid))
  if (snap.exists() && isCurrentShape(snap.data())) {
    return { profile: toProfile(user.uid, snap.data()), created: false }
  }

  const legacy = snap.exists() ? snap.data() : null
  if (legacy) await migrateLegacyLists(user.uid, legacy)

  const profile = await runTransaction(db, async (tx) => {
    const current = (await tx.get(userRef(user.uid))).data()
    // Nunca a partir do e-mail: o username é público e entregaria o endereço
    const name = user.displayName?.includes('@') ? '' : user.displayName
    const base = String(current?.username || name || '')

    let chosen: string | null = null
    let alreadyMine = false
    for (const candidate of usernameCandidates(base, user.uid)) {
      const taken = await tx.get(usernameRef(candidate))
      if (!taken.exists() || taken.data().uid === user.uid) {
        chosen = candidate
        alreadyMine = taken.exists()
        break
      }
    }
    if (!chosen) throw new UserFacingError('Não foi possível reservar um username. Tente novamente.')

    const next: UserProfile = {
      uid: user.uid,
      username: chosen,
      displayName: (current?.displayName ?? user.displayName ?? null)?.slice(0, MAX_DISPLAY_NAME) ?? null,
      photoURL: current?.photoURL ?? user.photoURL ?? null,
      bio: typeof current?.bio === 'string' ? current.bio.slice(0, MAX_BIO) : '',
      createdAt: typeof current?.createdAt === 'number' ? current.createdAt : Date.now(),
    }
    if (!alreadyMine) tx.set(usernameRef(chosen), { uid: user.uid })
    tx.set(userRef(user.uid), next)
    const acquisition = current ? null : readAcquisition()
    if (acquisition) {
      tx.set(doc(db, 'users', user.uid, 'private', 'acquisition'), { ...acquisition, createdAt: Date.now() })
    }
    return next
  })

  if (legacy && legacy.username !== profile.username) {
    await syncAuthorOnOutfits(profile).catch(console.error)
  }
  return { profile, created: !legacy }
}

/** Move os arrays antigos `savedOutfits` / `likedOutfits` para subcoleções. */
async function migrateLegacyLists(uid: string, legacy: DocumentData) {
  const saved = stringArray(legacy.savedOutfits)
  const liked = stringArray(legacy.likedOutfits)
  if (saved.length === 0 && liked.length === 0) return

  const [existingSaves, existingLikes] = await Promise.all([
    getDocs(collection(db, 'users', uid, 'saves')),
    getDocs(collection(db, 'users', uid, 'likes')),
  ])
  const hasSave = new Set(existingSaves.docs.map((d) => d.id))
  const hasLike = new Set(existingLikes.docs.map((d) => d.id))
  const now = Date.now()

  // Salvos: preserva a ordem (último salvo = mais recente)
  const savesToWrite = saved.filter((id) => !hasSave.has(id))
  for (const chunk of chunks(savesToWrite, 400)) {
    const batch = writeBatch(db)
    chunk.forEach((id) => {
      const order = saved.indexOf(id)
      batch.set(doc(db, 'users', uid, 'saves', id), { createdAt: now - (saved.length - order) })
    })
    await batch.commit()
  }

  // Likes legados: lotes pequenos por causa do limite de get() nas regras
  const likesToWrite = liked.filter((id) => !hasLike.has(id))
  for (const chunk of chunks(likesToWrite, 8)) {
    const batch = writeBatch(db)
    chunk.forEach((id) => batch.set(doc(db, 'users', uid, 'likes', id), { createdAt: now, legacy: true }))
    await batch.commit()
  }
}

export interface ProfilePatch {
  username: string
  displayName: string
  bio: string
}

export async function updateProfile(current: UserProfile, patch: ProfilePatch): Promise<UserProfile> {
  const username = patch.username.trim()
  const invalid = usernameError(username)
  if (invalid) throw new UserFacingError(invalid)

  const next: UserProfile = {
    ...current,
    username,
    displayName: patch.displayName.trim().slice(0, MAX_DISPLAY_NAME) || null,
    bio: patch.bio.trim().slice(0, MAX_BIO),
  }

  await runTransaction(db, async (tx) => {
    if (username !== current.username) {
      const taken = await tx.get(usernameRef(username))
      if (taken.exists() && taken.data().uid !== current.uid) {
        throw new UserFacingError('Esse username já está em uso.')
      }
      if (!taken.exists()) tx.set(usernameRef(username), { uid: current.uid })
      tx.delete(usernameRef(current.username))
    }
    tx.set(userRef(current.uid), next)
  })

  if (next.username !== current.username || next.displayName !== current.displayName) {
    await syncAuthorOnOutfits(next).catch(console.error)
  }
  return next
}

export async function isUsernameAvailable(username: string, uid: string): Promise<boolean> {
  const snap = await getDoc(usernameRef(username))
  return !snap.exists() || snap.data().uid === uid
}

/** Atualiza o nome do autor (desnormalizado) nos outfits do usuário. */
async function syncAuthorOnOutfits(profile: UserProfile) {
  const snap = await getDocs(query(collection(db, 'outfits'), where('uploaderId', '==', profile.uid)))
  for (const chunk of chunks(snap.docs, 8)) {
    const batch = writeBatch(db)
    chunk.forEach((d) =>
      batch.update(d.ref, {
        uploaderUsername: profile.username,
        uploaderName: profile.displayName ?? profile.username,
        uploaderPhotoURL: profile.photoURL,
      }),
    )
    await batch.commit()
  }
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((v): v is string => typeof v === 'string'))] : []
}

export function chunks<T>(items: T[], size: number): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}
