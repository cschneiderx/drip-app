import { readList, writeList } from '../../lib/localList'

/**
 * Marca, só neste aparelho, de que a exclusão da conta começou. Se o app fechar
 * no meio, a próxima abertura oferece terminar em vez de recriar o perfil.
 */
const KEY = 'drip:excluindo'

export const isDeleting = (uid: string) => readList(KEY).includes(uid)

export function setDeleting(uid: string, on: boolean) {
  const others = readList(KEY).filter((id) => id !== uid)
  writeList(KEY, on ? [...others, uid] : others)
}
