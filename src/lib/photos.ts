import { queryOptions } from '@tanstack/react-query'
import { doc, getDoc, type Bytes } from 'firebase/firestore'
import { db } from './firebase'
import { qk } from './queryKeys'

/**
 * As fotos ficam no Firestore (plano grátis, sem Storage). Em `outfit.images`
 * elas aparecem como `fs:<id>`; posts antigos ainda têm URLs normais.
 */
const PREFIX = 'fs:'

export const photoDoc = (id: string) => `${PREFIX}${id}`
export const photoIdOf = (src: string) => (src.startsWith(PREFIX) ? src.slice(PREFIX.length) : null)
export const photoRef = (id: string) => doc(db, 'photos', id)

export const photoQuery = (src: string) =>
  queryOptions({
    queryKey: qk.photo(src),
    queryFn: async () => {
      const id = photoIdOf(src)
      if (!id) return src
      const snap = await getDoc(photoRef(id))
      if (!snap.exists()) return null
      const { data, type } = snap.data() as { data: Bytes; type: string }
      return URL.createObjectURL(new Blob([new Uint8Array(data.toUint8Array())], { type }))
    },
    // fotos nunca mudam; a URL do blob vale enquanto a aba estiver aberta
    staleTime: Infinity,
    gcTime: Infinity,
  })
