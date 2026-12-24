import { collection, doc, limit, orderBy, query, writeBatch } from 'firebase/firestore'
import { db } from '../../lib/firebase'
import { getList } from '../../lib/firestore'
import type { Outfit, UserProfile } from '../../types'
import type { AppNotification } from './group'

const col = (uid: string) => collection(db, 'users', uid, 'notifications')

/** Sem servidor, quem curte ou segue grava o aviso no mesmo batch (as regras conferem). */
export function likeNotification(actor: UserProfile, outfit: Outfit) {
  return {
    ref: doc(col(outfit.uploaderId), `like_${actor.uid}_${outfit.id}`),
    data: payload(actor, 'like', outfit.id),
  }
}

export function followNotification(actor: UserProfile, target: string) {
  return { ref: doc(col(target), `follow_${actor.uid}`), data: payload(actor, 'follow', null) }
}

function payload(actor: UserProfile, type: AppNotification['type'], outfitId: string | null) {
  return {
    type,
    outfitId,
    actorId: actor.uid,
    actorUsername: actor.username,
    actorPhotoURL: actor.photoURL,
    createdAt: Date.now(),
    read: false,
  }
}

export async function fetchNotifications(uid: string): Promise<AppNotification[]> {
  const snap = await getList(query(col(uid), orderBy('createdAt', 'desc'), limit(60)))
  return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<AppNotification, 'id'>) }))
}

export async function markAllRead(uid: string, ids: string[]) {
  const batch = writeBatch(db)
  ids.forEach((id) => batch.update(doc(col(uid), id), { read: true }))
  await batch.commit()
}
