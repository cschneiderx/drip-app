// Firebase de mentira, em memória, para os testes de tela. As telas, rotas, sessão e `api.ts` são os reais.
// Em cada teste: vi.mock('firebase/auth' | 'firebase/firestore' | '../../lib/firebase', () => import('../../test/firebase'))
import { QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render } from '@testing-library/react'
import { FirebaseError } from 'firebase/app'
import type { User } from 'firebase/auth'
import { RouterProvider } from 'react-router'
import { dismissToast } from '../lib/toast'
import type { Outfit, UserProfile } from '../types'

type Data = Record<string, unknown>
interface Ref {
  path: string
  id: string
}
interface Query {
  path: string
  filters: ((id: string, data: Data) => boolean)[]
  order?: string
  max?: number
  after?: string
}

export const server = {
  docs: new Map<string, Data>(),
  /** Sem internet e sem nada guardado: como no SDK real, um documento falha e uma lista vem vazia. */
  offline: false,
  /** Troque para atrasar uma leitura ou fazer uma gravação falhar. */
  beforeRead: (async () => undefined) as (path: string) => Promise<void>,
  beforeWrite: async (): Promise<void> => undefined,
}

// ---------- lib/firebase e firebase/auth ----------

export const app = {}
export const auth = {}
export const db = {}
export const googleProvider = {}
export const missingFirebaseEnv = []
export const measurementId = ''

export function onAuthStateChanged(_auth: unknown, callback: (user: User) => unknown) {
  void callback({ uid: 'bia' } as User)
  return () => undefined
}

// ---------- firebase/firestore ----------

let nextId = 0
const ref = (path: string): Ref => ({ path, id: path.split('/').at(-1)! })
const snapshot = (path: string) => {
  const data = server.docs.get(path)
  return { id: ref(path).id, ref: ref(path), exists: () => !!data, data: () => data }
}

export const Bytes = { fromUint8Array: (bytes: Uint8Array) => ({ toUint8Array: () => bytes }) }
export const collection = (_db: unknown, ...path: string[]): Query => ({ path: path.join('/'), filters: [] })
export const doc = (parent: Partial<Query>, ...path: string[]) =>
  ref([...(parent.path ? [parent.path] : []), ...(path.length ? path : [`novo${++nextId}`])].join('/'))
export const documentId = () => '__name__'
export const limit = (max: number) => (q: Query) => ({ ...q, max })
export const startAfter = (last: { id: string }) => (q: Query) => ({ ...q, after: last.id })
export const orderBy = (order: string) => (q: Query) => ({ ...q, order }) // o app só ordena do mais novo para o mais antigo
export const where = (field: string, op: string, value: unknown) => (q: Query) => {
  const test = (id: string, data: Data) => {
    const actual = field === '__name__' ? id : data[field]
    if (op === '==') return actual === value
    if (op === 'in') return (value as unknown[]).includes(actual)
    throw new Error(`where com "${op}" não existe no Firebase de mentira`)
  }
  return { ...q, filters: [...q.filters, test] }
}
export const query = (q: Query, ...steps: ((q: Query) => Query)[]) => steps.reduce((acc, step) => step(acc), q)

export async function getDoc({ path }: Ref) {
  await server.beforeRead(path)
  if (server.offline) throw new FirebaseError('unavailable', 'client is offline')
  return snapshot(path)
}

export const getDocFromServer = getDoc
export const getDocFromCache = async () => {
  throw new FirebaseError('unavailable', 'nada guardado no aparelho')
}

export async function getDocs({ path, filters, order, max, after }: Query) {
  await server.beforeRead(path)
  if (server.offline) return { docs: [], empty: true, metadata: { fromCache: true } }
  let found = [...server.docs].filter(([key]) => key.slice(0, key.lastIndexOf('/')) === path)
  found = found.filter(([key, data]) => filters.every((test) => test(ref(key).id, data)))
  if (order) {
    found = found.filter(([, data]) => order in data)
    found.sort(([, a], [, b]) => Number(b[order]) - Number(a[order]))
  }
  if (after) found = found.slice(found.findIndex(([key]) => ref(key).id === after) + 1)
  const docs = found.slice(0, max).map(([key]) => snapshot(key))
  return { docs, empty: docs.length === 0, metadata: { fromCache: false } }
}
export const getCountFromServer = async (q: Query) => {
  const { docs } = await getDocs(q)
  return { data: () => ({ count: docs.length }) }
}

export const increment = (by: number) => ({ by })
const apply = (before: unknown, value: unknown) =>
  value && typeof value === 'object' && 'by' in value ? Number(before ?? 0) + Number(value.by) : value

/** Como no Firestore: nada vale antes do commit, e entra tudo ou nada. */
export function writeBatch() {
  const writes: (() => void)[] = []
  return {
    set: ({ path }: Ref, data: Data) => void writes.push(() => server.docs.set(path, data)),
    update: ({ path }: Ref, data: Data) =>
      void writes.push(() => {
        const before = server.docs.get(path) ?? {}
        const changes = Object.entries(data).map(([key, value]) => [key, apply(before[key], value)])
        server.docs.set(path, { ...before, ...Object.fromEntries(changes) })
      }),
    delete: ({ path }: Ref) => void writes.push(() => server.docs.delete(path)),
    commit: async () => {
      await server.beforeWrite()
      writes.forEach((write) => write())
    },
  }
}
export async function setDoc(target: Ref, data: Data) {
  const batch = writeBatch()
  batch.set(target, data)
  await batch.commit()
}
export async function deleteDoc(target: Ref) {
  const batch = writeBatch()
  batch.delete(target)
  await batch.commit()
}
export async function runTransaction<T>(_db: unknown, run: (tx: unknown) => Promise<T>): Promise<T> {
  const batch = writeBatch()
  const result = await run({ ...batch, get: getDoc })
  await batch.commit()
  return result
}

// ---------- dados e tela ----------

export const bia: UserProfile = { uid: 'bia', username: 'bia', displayName: 'Bia', photoURL: null, bio: '', createdAt: 1 }

export function addOutfit(id: string, description: string) {
  const outfit: Omit<Outfit, 'id'> = {
    description,
    images: [`https://example.com/${id}.jpg`],
    tags: [],
    uploaderId: 'ana',
    uploaderName: 'Ana',
    uploaderUsername: 'ana',
    uploaderPhotoURL: null,
    createdAt: 1,
    likes: 4,
  }
  server.docs.set(`outfits/${id}`, { ...outfit })
}

/** Banco só com a Bia, que já está logada. */
export function resetServer() {
  // o jsdom ainda não tem <dialog>
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    if (!this.open) return
    this.open = false
    setTimeout(() => this.dispatchEvent(new Event('close'))) // como no navegador, o aviso vem depois
  }
  server.docs = new Map<string, Data>([
    ['users/bia', { ...bia }],
    ['usernames/bia', { uid: 'bia' }],
  ])
  server.offline = false
  server.beforeRead = async () => undefined
  server.beforeWrite = async () => undefined
}

// importados só aqui: eles dependem deste arquivo
const load = async () => ({
  ...(await import('../lib/queryClient')),
  ...(await import('../features/auth/session')),
  ...(await import('../app/router')),
})

export async function visit(path: string) {
  const { AuthProvider, queryClient, router } = await load()
  await act(() => router.navigate(path))
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  )
}

export async function closeApp() {
  const { queryClient } = await load()
  cleanup()
  queryClient.clear()
  localStorage.clear()
  for (let id = 1; id <= 50; id++) dismissToast(id) // os avisos vivem fora do React
}
