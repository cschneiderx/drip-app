import { useCallback, useState } from 'react'
import { readList, writeList } from '../../lib/localList'

const keyOf = (uid: string) => `drip:passed:${uid || 'visitante'}`

/** No login, o que a pessoa passou como visitante vai para a conta dela. */
export function adoptGuestPassed(uid: string) {
  const guest = readList(keyOf(''))
  if (guest.length === 0) return
  writeList(keyOf(uid), [...new Set([...readList(keyOf(uid)), ...guest])])
  writeList(keyOf(''), [])
}

/** Ao excluir a conta. */
export const forgetPassed = (uid: string) => writeList(keyOf(uid), [])

/** Outfits que a pessoa passou (lembrados neste dispositivo); `uid` vazio = visitante. */
export function usePassed(uid: string) {
  const key = keyOf(uid)
  const [ids, setIds] = useState(() => new Set(readList(key)))

  const update = useCallback(
    (fn: (prev: Set<string>) => Set<string>) =>
      setIds((prev) => {
        const next = fn(prev)
        writeList(key, [...next])
        return next
      }),
    [key],
  )

  const add = useCallback((id: string) => update((s) => new Set(s).add(id)), [update])
  const remove = useCallback(
    (id: string) =>
      update((s) => {
        const next = new Set(s)
        next.delete(id)
        return next
      }),
    [update],
  )
  const clear = useCallback(() => update(() => new Set()), [update])

  return { ids, add, remove, clear }
}
