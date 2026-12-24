import {
  collection, deleteDoc, doc, getCountFromServer, getDoc, limit, orderBy, query, setDoc, writeBatch,
} from 'firebase/firestore'
import { UserFacingError } from '../../lib/errors'
import { db } from '../../lib/firebase'
import { getList } from '../../lib/firestore'
import type { UserProfile } from '../../types'
import { followNotification } from '../notifications/api'

const following = (uid: string) => collection(db, 'users', uid, 'following')
const followers = (uid: string) => collection(db, 'users', uid, 'followers')
const blocks = (uid: string) => collection(db, 'users', uid, 'blocks')

// ---------- seguir ----------

export async function fetchFollowing(uid: string): Promise<string[]> {
  const snap = await getList(query(following(uid), orderBy('createdAt', 'desc'), limit(500)))
  return snap.docs.map((d) => d.id)
}

export async function fetchFollowCounts(uid: string) {
  const [a, b] = await Promise.all([getCountFromServer(followers(uid)), getCountFromServer(following(uid))])
  return { followers: a.data().count, following: b.data().count }
}

export async function setFollow(actor: UserProfile, target: string, follow: boolean) {
  const batch = writeBatch(db)
  const mine = doc(following(actor.uid), target)
  const theirs = doc(followers(target), actor.uid)
  const notification = followNotification(actor, target)
  if (follow) {
    const now = { createdAt: Date.now() }
    batch.set(mine, now)
    batch.set(theirs, now)
    batch.set(notification.ref, notification.data)
  } else {
    batch.delete(mine)
    batch.delete(theirs)
    batch.delete(notification.ref)
  }
  await batch.commit()
}

/** Desfaz o vínculo nos dois sentidos, seja quem for que seguia. */
export async function unlink(uid: string, other: string) {
  const batch = writeBatch(db)
  batch.delete(doc(following(uid), other))
  batch.delete(doc(followers(other), uid))
  batch.delete(doc(following(other), uid))
  batch.delete(doc(followers(uid), other))
  batch.delete(doc(db, 'users', other, 'notifications', `follow_${uid}`))
  batch.delete(doc(db, 'users', uid, 'notifications', `follow_${other}`))
  await batch.commit()
}

// ---------- bloquear ----------

export async function fetchBlocks(uid: string): Promise<Set<string>> {
  const snap = await getList(blocks(uid))
  return new Set(snap.docs.map((d) => d.id))
}

export async function setBlocked(uid: string, target: string, blocked: boolean) {
  if (blocked) {
    await setDoc(doc(blocks(uid), target), { createdAt: Date.now() })
    await unlink(uid, target)
  } else await deleteDoc(doc(blocks(uid), target))
}

// ---------- denunciar ----------

export const REPORT_REASONS = [
  { id: 'impropria', label: 'Nudez ou conteúdo impróprio' },
  { id: 'roubada', label: 'Foto usada sem permissão' },
  { id: 'assedio', label: 'Assédio ou ódio' },
  { id: 'spam', label: 'Spam ou propaganda' },
  { id: 'outro', label: 'Outro motivo' },
] as const

export type ReportReason = (typeof REPORT_REASONS)[number]['id']

export async function report(uid: string, targetType: 'outfit' | 'user', targetId: string, reason: ReportReason) {
  const ref = doc(db, 'reports', `${uid}_${targetId}`)
  if ((await getDoc(ref)).exists()) throw new UserFacingError('Você já denunciou isso. Obrigado!')
  await setDoc(ref, { reporterId: uid, targetType, targetId, reason, createdAt: Date.now() })
}
