// @vitest-environment jsdom
// O caminho de quem chega sem conta: curte → convite de login → a curtida aparece.
// As telas, rotas e sessão são as reais; só o Firebase é trocado por um servidor de mentira.
import { QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { User } from 'firebase/auth'
import { RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Outfit, UserProfile } from '../../types'

const server = vi.hoisted(() => ({
  outfits: new Map<string, Outfit>(),
  likes: new Set<string>(),
  saves: new Set<string>(),
  following: new Set<string>(),
  tracked: [] as string[],
  onAuth: (() => undefined) as (user: User | null) => unknown,
}))

const user = { uid: 'bia' } as User
const profile: UserProfile = { uid: 'bia', username: 'bia', displayName: 'Bia', photoURL: null, bio: '', createdAt: 1 }

const ana: UserProfile = { ...profile, uid: 'ana', username: 'ana', displayName: 'Ana' }

vi.mock('../../lib/analytics', async (original) => ({
  ...(await original<typeof import('../../lib/analytics')>()),
  track: (event: string) => void server.tracked.push(event),
}))
vi.mock('../../lib/firebase', () => ({ app: {}, auth: {}, db: {}, googleProvider: {}, missingFirebaseEnv: [], measurementId: '' }))
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (_auth: unknown, callback: (user: User | null) => unknown) => {
    server.onAuth = callback
    void callback(null) // chega como visitante
    return () => undefined
  },
  signInWithPopup: async () => void server.onAuth(user),
  signInWithRedirect: vi.fn(),
  signOut: vi.fn(),
}))
vi.mock('../profile/api', () => ({
  ensureProfile: async () => ({ profile, created: true }),
  getProfile: async (uid: string) => (uid === 'ana' ? ana : profile),
}))
vi.mock('../social/api', () => ({
  REPORT_REASONS: [],
  fetchBlocks: async () => new Set(),
  fetchFollowing: async () => [...server.following],
  fetchFollowCounts: async () => ({ followers: server.following.size, following: 0 }),
  setFollow: async (_actor: UserProfile, target: string, follow: boolean) => {
    if (follow && server.following.has(target)) throw new Error('as regras negam seguir duas vezes')
    if (follow) server.following.add(target)
    else server.following.delete(target)
  },
}))
vi.mock('../notifications/api', () => ({ fetchNotifications: async () => [] }))
vi.mock('../outfits/api', () => ({
  fetchFeedPage: async () => ({ items: [...server.outfits.values()], cursor: null }),
  fetchOutfit: async (id: string) => server.outfits.get(id) ?? null,
  fetchLikedIds: async () => new Set(server.likes),
  fetchSavedIds: async () => [...server.saves],
  fetchUserOutfits: async () => [],
  setSaved: async (_uid: string, id: string) => void server.saves.add(id),
  setLike: async (_actor: UserProfile, { id }: Outfit, liked: boolean) => {
    const outfit = server.outfits.get(id)!
    server.outfits.set(id, { ...outfit, likes: outfit.likes + (liked ? 1 : -1) })
    if (liked) server.likes.add(id)
    else server.likes.delete(id)
  },
}))

const { AuthProvider } = await import('./session')
const { queryClient } = await import('../../lib/queryClient')
const { router } = await import('../../app/router')

const outfit = (id: string, description: string): Outfit => ({
  id,
  description,
  images: [`https://example.com/${id}.jpg`],
  tags: [],
  uploaderId: 'ana',
  uploaderName: 'Ana',
  uploaderUsername: 'ana',
  uploaderPhotoURL: null,
  createdAt: 1,
  likes: 4,
})

async function visit(path: string) {
  await act(() => router.navigate(path))
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  // o jsdom ainda não abre <dialog>; como no navegador, o evento "close" chega depois
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    if (!this.open) return
    this.open = false
    setTimeout(() => this.dispatchEvent(new Event('close')))
  }
  server.likes.clear()
  server.saves.clear()
  server.following.clear()
  server.tracked = []
  server.outfits = new Map([['look1', outfit('look1', 'jaqueta jeans')], ['look2', outfit('look2', 'vestido preto')]])
})
afterEach(() => {
  cleanup()
  queryClient.clear()
  localStorage.clear()
})

test('na página do look: a curtida entra depois do login e aparece no coração e no contador', async () => {
  await visit('/outfit/look1')
  const heart = await screen.findByRole('button', { name: 'Curtir, 4 curtidas' })
  expect(heart.getAttribute('aria-pressed')).toBe('false')

  await userEvent.click(heart)
  await screen.findByRole('dialog', { name: 'Entre para curtir este look' })
  expect(server.likes.size).toBe(0) // sem login, nada é gravado

  await userEvent.click(screen.getByRole('button', { name: 'Continuar com Google' }))
  await screen.findByText('Curtido!')
  expect([...server.likes]).toEqual(['look1'])
  await waitFor(() => expect(screen.getByRole('button', { pressed: true }).textContent).toBe('5'))
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('no feed: o look curtido sai da pilha depois do login', async () => {
  await visit('/feed')
  await screen.findByRole('article', { name: 'Outfit de @ana' })
  expect(screen.getByText('jaqueta jeans')).toBeTruthy()

  await userEvent.click(screen.getByRole('button', { name: 'Curtir' }))
  await screen.findByRole('dialog', { name: 'Entre para curtir este look' })
  expect(screen.getByText('jaqueta jeans')).toBeTruthy() // o card fica no lugar

  await userEvent.click(screen.getByRole('button', { name: 'Continuar com Google' }))
  await waitFor(() => expect([...server.likes]).toEqual(['look1']))
  expect(await screen.findByText('vestido preto')).toBeTruthy()
  await waitFor(() => expect(screen.queryByText('jaqueta jeans')).toBeNull())
})

const login = () => userEvent.click(screen.getByRole('button', { name: 'Continuar com Google' }))

test('seguir: depois do login a pessoa já está seguindo, sem tocar de novo', async () => {
  await visit('/user/ana')
  await userEvent.click(await screen.findByRole('button', { name: 'Seguir' }))
  await screen.findByRole('dialog', { name: 'Entre para seguir @ana' })
  expect(server.following.size).toBe(0)

  await login()
  expect(await screen.findByRole('button', { name: 'Seguindo' })).toBeTruthy()
  expect([...server.following]).toEqual(['ana'])
  await waitFor(() => expect(screen.getByText('seguidor', { exact: false }).textContent).toMatch(/^1/))
})

test('seguir quem já seguia não dá erro nem conta de novo', async () => {
  server.following.add('ana')
  await visit('/user/ana')
  await userEvent.click(await screen.findByRole('button', { name: 'Seguir' }))
  await login()
  expect(await screen.findByRole('button', { name: 'Seguindo' })).toBeTruthy()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(server.tracked).not.toContain('follow')
})

test('salvar: o look fica salvo depois do login', async () => {
  await visit('/outfit/look1')
  await userEvent.click(await screen.findByRole('button', { name: 'Salvar' }))
  await screen.findByRole('dialog', { name: 'Entre para salvar este look' })
  await login()
  expect(await screen.findByRole('button', { name: 'Remover dos salvos' })).toBeTruthy()
  expect([...server.saves]).toEqual(['look1'])
})

test.each([
  ['curtir', '/outfit/look1', 'Curtir, 4 curtidas', 'swipe_like'],
  ['salvar', '/outfit/look1', 'Salvar', 'save'],
  ['seguir', '/user/ana', 'Seguir', 'follow'],
])('medição: %s pelo convite de login conta uma vez, só depois do login', async (_name, path, button, event) => {
  await visit(path)
  await userEvent.click(await screen.findByRole('button', { name: button }))
  expect(server.tracked).not.toContain(event)
  await login()
  await waitFor(() => expect(server.tracked.filter((e) => e === event)).toHaveLength(1))
})

test('desistir do convite esquece a ação', async () => {
  await visit('/user/ana')
  await userEvent.click(await screen.findByRole('button', { name: 'Seguir' }))
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Fechar' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  await new Promise((resolve) => setTimeout(resolve, 10))
  await act(async () => void (await server.onAuth(user)))
  await screen.findByRole('button', { name: 'Seguir' })
  expect(server.following.size).toBe(0)
})

test('o que o visitante passou continua escondido depois do login', async () => {
  await visit('/feed')
  await screen.findByText('jaqueta jeans')
  await userEvent.click(screen.getByRole('button', { name: 'Passar' }))
  await waitFor(() => expect(screen.queryByText('jaqueta jeans')).toBeNull())

  await userEvent.click(screen.getByRole('button', { name: 'Entrar' }))
  await login()
  await screen.findByRole('link', { name: 'Notificações' }) // já logado
  expect(await screen.findByText('vestido preto')).toBeTruthy()
  expect(screen.queryByText('jaqueta jeans')).toBeNull()
})

test('compartilhar perfil: copia o link do perfil dos outros e do próprio', async () => {
  const person = userEvent.setup() // traz uma área de transferência de mentira
  await visit('/user/ana')
  await screen.findByRole('heading', { name: '@ana', level: 2 })
  await person.click(screen.getByRole('button', { name: 'Compartilhar perfil' }))
  expect(await navigator.clipboard.readText()).toBe(`${location.origin}/user/ana`)

  await act(async () => void (await server.onAuth(user)))
  await act(() => router.navigate('/profile'))
  await screen.findByRole('heading', { name: '@bia', level: 2 })
  await person.click(screen.getByRole('button', { name: 'Compartilhar perfil' }))
  expect(await navigator.clipboard.readText()).toBe(`${location.origin}/user/bia`)
  expect(server.tracked.filter((e) => e === 'share')).toHaveLength(2)
})
