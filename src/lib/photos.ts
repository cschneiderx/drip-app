import { queryOptions } from '@tanstack/react-query'
import { Bytes, doc, getDoc, getDocFromCache, type WriteBatch } from 'firebase/firestore'
import { db } from './firebase'
import { compressImage } from './image'
import { qk } from './queryKeys'

/**
 * Único arquivo que sabe onde as fotos ficam: `savePhotos`, `deletePhotos` e
 * `photoQuery`. O resto do app só repassa os textos de `outfit.images`.
 *
 * Hoje elas ficam no Firestore (plano grátis, sem Storage) e aparecem como
 * `fs:<id>`; posts antigos ainda têm URLs normais. Ao trocar de lugar, mantenha
 * a leitura de `fs:` para os posts que já existem e ajuste `firestore.rules`,
 * que hoje só aceita posts com fotos `fs:`.
 */
const PREFIX = 'fs:'

const idOf = (src: string) => (src.startsWith(PREFIX) ? src.slice(PREFIX.length) : null)
const photoRef = (id: string) => doc(db, 'photos', id)

interface NewPhotos {
  uid: string
  outfitId: string
  files: File[]
  createdAt: number
  onProgress?: (fraction: number) => void
}

/**
 * Comprime e guarda as fotos de um post; devolve o que vai em `outfit.images`.
 * A gravação entra no lote do post: ou tudo, ou nada.
 */
export async function savePhotos(
  batch: WriteBatch,
  { uid, outfitId, files, createdAt, onProgress }: NewPhotos,
): Promise<string[]> {
  const images: string[] = []
  // Uma por vez: fotos de celular são grandes e processar tudo junto estoura memória
  for (const [i, file] of files.entries()) {
    const blob = await compressImage(file)
    const id = `${outfitId}_${i}`
    batch.set(photoRef(id), {
      uid,
      outfitId,
      data: Bytes.fromUint8Array(new Uint8Array(await blob.arrayBuffer())),
      type: blob.type,
      createdAt,
    })
    images.push(`${PREFIX}${id}`)
    onProgress?.((i + 1) / files.length)
  }
  return images
}

/** Apaga as fotos no mesmo lote do post. É assíncrona para caber um armazenamento externo. */
export async function deletePhotos(batch: WriteBatch, images: string[]): Promise<void> {
  for (const src of images) {
    const id = idOf(src)
    if (id) batch.delete(photoRef(id))
  }
}

/** Do texto em `outfit.images` para um endereço que o <img> entende (null = a foto sumiu). */
export const photoQuery = (src: string) =>
  queryOptions({
    queryKey: qk.photo(src),
    queryFn: async () => {
      const id = idOf(src)
      if (!id) return src
      // Foto nunca muda: se já está no aparelho, não gasta leitura nem tráfego da cota grátis
      const saved = await getDocFromCache(photoRef(id)).catch(() => null)
      const snap = saved?.exists() ? saved : await getDoc(photoRef(id))
      if (!snap.exists()) return null
      const { data, type } = snap.data() as { data: Bytes; type: string }
      return URL.createObjectURL(new Blob([new Uint8Array(data.toUint8Array())], { type }))
    },
    // fotos nunca mudam; a URL do blob vale enquanto a aba estiver aberta
    staleTime: Infinity,
    gcTime: Infinity,
  })
