import { FirebaseError } from 'firebase/app'
import { doc, getDocFromServer, getDocs, type Query } from 'firebase/firestore'
import { db } from './firebase'

/**
 * getDocs para listas que vão para a tela. Sem internet, o Firestore não falha: responde com o que há
 * guardado no aparelho. Se não há nada, isso é falta de conexão, e não uma lista vazia.
 */
export async function getList(query: Query) {
  const snap = await getDocs(query)
  if (snap.empty && snap.metadata.fromCache) throw new FirebaseError('unavailable', 'Sem servidor e sem nada guardado')
  return snap
}

/**
 * Para ações com botão que espera o fim. Sem internet, o Firestore guarda a gravação e só responde quando
 * ela volta, e o botão giraria até lá. Isto falha logo sem internet e em uns 10 s se o servidor não responde.
 */
export async function requireServer(uid: string) {
  if (navigator.onLine === false) throw new FirebaseError('unavailable', 'Sem internet')
  await getDocFromServer(doc(db, 'users', uid))
}
