// O contrato de lib/photos.ts: quem troca o lugar das fotos precisa manter estes testes passando
// (mudando só o banco de mentira daqui de cima).
import type { WriteBatch } from 'firebase/firestore'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const stored = vi.hoisted(() => new Map<string, Record<string, unknown>>())
/** O que já foi lido fica no aparelho, e ler de lá não conta na cota. */
const device = vi.hoisted(() => new Map<string, Record<string, unknown>>())
const charged = vi.hoisted(() => ({ reads: 0 }))

vi.mock('./firebase', () => ({ db: {} }))
vi.mock('./image', () => ({
  compressImage: async (file: File) => new Blob([`menor:${await file.text()}`], { type: 'image/webp' }),
}))
vi.mock('firebase/firestore', () => ({
  Bytes: { fromUint8Array: (bytes: Uint8Array) => ({ toUint8Array: () => bytes }) },
  doc: (_db: unknown, ...path: string[]) => path.join('/'),
  getDoc: async (path: string) => {
    charged.reads += 1
    const data = stored.get(path)
    if (data) device.set(path, data)
    return { exists: () => !!data, data: () => data }
  },
  getDocFromCache: async (path: string) => {
    if (!device.has(path)) throw new Error('não está no aparelho')
    return { exists: () => true, data: () => device.get(path) }
  },
}))

const { deletePhotos, photoQuery, savePhotos } = await import('./photos')
const { QueryClient } = await import('@tanstack/react-query')

/** Como o lote do Firestore: nada vale antes do commit. */
function fakeBatch() {
  const writes: (() => void)[] = []
  const batch = {
    set: (path: string, data: Record<string, unknown>) => writes.push(() => stored.set(path, data)),
    delete: (path: string) => writes.push(() => stored.delete(path)),
  }
  return { batch: batch as unknown as WriteBatch, commit: () => writes.forEach((write) => write()) }
}
const load = (src: string) => new QueryClient().fetchQuery(photoQuery(src))
const post = { uid: 'ana', outfitId: 'look1', createdAt: 7 }
const files = [new File(['frente'], 'a.jpg'), new File(['costas'], 'b.jpg')]

async function save() {
  const { batch, commit } = fakeBatch()
  const images = await savePhotos(batch, { ...post, files })
  commit()
  return images
}

beforeEach(() => {
  stored.clear()
  device.clear()
  charged.reads = 0
})

describe('fotos', () => {
  it('o que foi guardado volta igual, comprimido e na mesma ordem', async () => {
    const images = await save()
    expect(images).toHaveLength(2)
    const urls = await Promise.all(images.map(load))
    const texts = await Promise.all(urls.map(async (url) => (await fetch(url!)).text()))
    expect(texts).toEqual(['menor:frente', 'menor:costas'])
  })

  it('continua no Firestore, no formato que as regras exigem', async () => {
    expect(await save()).toEqual(['fs:look1_0', 'fs:look1_1'])
    expect([...stored.keys()]).toEqual(['photos/look1_0', 'photos/look1_1'])
    expect(stored.get('photos/look1_0')).toMatchObject({ uid: 'ana', outfitId: 'look1', type: 'image/webp', createdAt: 7 })
  })

  it('só entra junto com o post: sem o commit, nada é gravado', async () => {
    await savePhotos(fakeBatch().batch, { ...post, files })
    expect(stored.size).toBe(0)
  })

  it('avisa o progresso até o fim', async () => {
    const progress: number[] = []
    await savePhotos(fakeBatch().batch, { ...post, files, onProgress: (f) => progress.push(f) })
    expect(progress).toEqual([0.5, 1])
  })

  it('apaga as fotos do post e ignora links de posts antigos', async () => {
    const images = await save()
    const { batch, commit } = fakeBatch()
    await deletePhotos(batch, [...images, 'https://example.com/antiga.jpg'])
    commit()
    expect(stored.size).toBe(0)
    expect(await load(images[0]!)).toBeNull()
  })

  it('foto que já está no aparelho não gasta leitura de novo', async () => {
    const [image] = await save()
    await load(image!)
    expect(await load(image!)).toMatch(/^blob:/)
    expect(charged.reads).toBe(1)
  })

  it('posts antigos, com link normal, continuam aparecendo', async () => {
    expect(await load('https://example.com/antiga.jpg')).toBe('https://example.com/antiga.jpg')
  })
})
