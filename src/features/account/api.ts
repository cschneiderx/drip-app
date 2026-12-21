import { deleteUser, reauthenticateWithPopup, type User } from 'firebase/auth'
import { collection, deleteDoc, doc, getDocs, writeBatch } from 'firebase/firestore'
import { db, googleProvider } from '../../lib/firebase'
import type { UserProfile } from '../../types'
import { deleteOutfit, fetchOutfit, fetchUserOutfits, setLike } from '../outfits/api'
import { chunks } from '../profile/api'
import { setFollow, unlink } from '../social/api'

const sub = (uid: string, name: string) => collection(db, 'users', uid, name)

async function clear(uid: string, name: string) {
  const snap = await getDocs(sub(uid, name))
  for (const part of chunks(snap.docs, 400)) {
    const batch = writeBatch(db)
    part.forEach((d) => batch.delete(d.ref))
    await batch.commit()
  }
}

/**
 * Apaga tudo que é da pessoa e, por último, a conta. Pode ser repetido: se a
 * conexão cair no meio, tentar de novo continua de onde parou.
 */
export async function deleteAccount(user: User, profile: UserProfile) {
  // O Firebase exige login recente para apagar; confirmamos antes de mexer em qualquer dado
  await reauthenticateWithPopup(user, googleProvider)
  const { uid } = user

  for (const outfit of await fetchUserOutfits(uid)) await deleteOutfit(outfit)

  const likes = await getDocs(sub(uid, 'likes'))
  for (const like of likes.docs) {
    const outfit = await fetchOutfit(like.id)
    if (outfit) await setLike(profile, outfit, false)
    else await deleteDoc(like.ref)
  }

  for (const d of (await getDocs(sub(uid, 'following'))).docs) await setFollow(profile, d.id, false)
  for (const d of (await getDocs(sub(uid, 'followers'))).docs) await unlink(uid, d.id)
  for (const name of ['saves', 'blocks', 'notifications']) await clear(uid, name)
  await deleteDoc(doc(db, 'users', uid, 'private', 'acquisition'))

  const batch = writeBatch(db)
  batch.delete(doc(db, 'users', uid))
  batch.delete(doc(db, 'usernames', profile.username))
  await batch.commit()
  await deleteUser(user)
}
