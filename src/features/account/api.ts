import { deleteUser, reauthenticateWithPopup, type User } from 'firebase/auth'
import {
  collection, collectionGroup, doc, getDocFromServer, getDocsFromServer, increment, query, where, writeBatch,
  type DocumentReference,
} from 'firebase/firestore'
import { forgetAcquisition } from '../../lib/analytics'
import { db, googleProvider } from '../../lib/firebase'
import { forgetPassed } from '../feed/usePassed'
import { deleteOutfit, fetchAllUserOutfits } from '../outfits/api'
import { chunks } from '../profile/api'
import { unlink } from '../social/api'
import { setDeleting } from './pending'

// Sempre do servidor: sem internet o cache responderia com uma lista incompleta
const refs = async (uid: string, name: string) =>
  (await getDocsFromServer(collection(db, 'users', uid, name))).docs.map((d) => d.ref)

/** Avisos que a pessoa deixou nos outros, inclusive de looks que já não existem. */
const sentNotifications = async (uid: string) =>
  (await getDocsFromServer(query(collectionGroup(db, 'notifications'), where('actorId', '==', uid)))).docs.map((d) => d.ref)

async function removeAll(items: DocumentReference[]) {
  for (const part of chunks(items, 400)) {
    const batch = writeBatch(db)
    part.forEach((ref) => batch.delete(ref))
    await batch.commit()
  }
}

/** Apaga a curtida e, se o look ainda existe, desconta do contador. */
async function removeLike(like: DocumentReference) {
  const outfit = await getDocFromServer(doc(db, 'outfits', like.id))
  const batch = writeBatch(db)
  batch.delete(like)
  if (outfit.exists()) batch.update(outfit.ref, { likes: increment(-1) })
  await batch.commit()
}

async function removeActivity(uid: string) {
  for (const like of await refs(uid, 'likes')) await removeLike(like)
  for (const { id } of await refs(uid, 'following')) await unlink(uid, id)
  for (const name of ['saves', 'blocks']) await removeAll(await refs(uid, name))
}

/** Perfil, campanha de origem e todos os usernames reservados, de uma vez. */
async function removeProfile(uid: string) {
  const usernames = await getDocsFromServer(query(collection(db, 'usernames'), where('uid', '==', uid)))
  const batch = writeBatch(db)
  batch.delete(doc(db, 'users', uid))
  batch.delete(doc(db, 'users', uid, 'private', 'acquisition'))
  usernames.docs.forEach((d) => batch.delete(d.ref))
  await batch.commit()
}

/**
 * Apaga tudo que é da pessoa e, por último, a conta. Pode ser repetido de
 * qualquer ponto: cada etapa relê do servidor só o que ainda falta. O que fica
 * de propósito está no topo de `firestore.rules`.
 */
export async function deleteAccount(user: User) {
  // O Firebase exige login recente para apagar; confirmamos antes de mexer em qualquer dado
  await reauthenticateWithPopup(user, googleProvider)
  const { uid } = user

  // Primeira consulta: se falhar (sem internet, índice não publicado), nada foi apagado ainda
  const sent = await sentNotifications(uid)
  setDeleting(uid, true)
  await removeAll(sent)
  for (const outfit of await fetchAllUserOutfits(uid)) await deleteOutfit(outfit)
  await removeActivity(uid)
  await removeProfile(uid)

  // Sem perfil, as regras não deixam mais ninguém seguir a pessoa, nem ela curtir
  // ou seguir por outra aba. Recolhe o que entrou enquanto apagávamos.
  await removeActivity(uid)
  await removeAll(await sentNotifications(uid))
  for (const { id } of await refs(uid, 'followers')) await unlink(uid, id)
  await removeAll(await refs(uid, 'notifications'))

  forgetPassed(uid)
  forgetAcquisition()
  await deleteUser(user)
  setDeleting(uid, false)
}
