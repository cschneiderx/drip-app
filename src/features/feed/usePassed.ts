import { useCallback, useState } from 'react'
import { readList, writeList } from '../../lib/localList'

/** Outfits que o usuário passou (lembrados neste dispositivo). */
export function usePassed(uid: string) {
  const key = `drip:passed:${uid}`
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
