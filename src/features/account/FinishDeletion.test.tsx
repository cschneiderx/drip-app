// @vitest-environment jsdom
// A exclusão parou no meio: ao abrir, o app oferece terminar em vez de recriar o perfil.
import { QueryClientProvider } from '@tanstack/react-query'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { User } from 'firebase/auth'
import { RouterProvider } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const user = { uid: 'bia' } as User
const profile = { uid: 'bia', username: 'bia', displayName: 'Bia', photoURL: null, bio: '', createdAt: 1 }

const fake = vi.hoisted(() => ({
  signedIn: true,
  onAuth: (() => undefined) as (user: User | null) => unknown,
  ensureProfile: vi.fn(),
  deleteAccount: vi.fn(),
  signOut: vi.fn(),
}))
vi.mock('../../lib/firebase', () => ({ app: {}, auth: {}, db: {}, googleProvider: {}, missingFirebaseEnv: [], measurementId: '' }))
vi.mock('firebase/auth', () => ({
  onAuthStateChanged: (_auth: unknown, callback: (user: User | null) => unknown) => {
    fake.onAuth = callback
    void callback(fake.signedIn ? user : null)
    return () => undefined
  },
  signInWithPopup: async () => void fake.onAuth(user),
  signInWithRedirect: vi.fn(),
  signOut: fake.signOut,
}))
vi.mock('./api', () => ({ deleteAccount: fake.deleteAccount }))
vi.mock('../profile/api', () => ({ ensureProfile: fake.ensureProfile, getProfile: async () => profile }))
vi.mock('../social/api', () => ({ REPORT_REASONS: [], fetchBlocks: async () => new Set(), fetchFollowing: async () => [] }))
vi.mock('../notifications/api', () => ({ fetchNotifications: async () => [] }))
vi.mock('../outfits/api', () => ({
  fetchFeedPage: async () => ({ items: [], cursor: null }),
  fetchLikedIds: async () => new Set(),
  fetchSavedIds: async () => [],
}))

const { setDeleting } = await import('./pending')
const { AuthProvider } = await import('../auth/session')
const { queryClient } = await import('../../lib/queryClient')
const { router } = await import('../../app/router')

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
const TITLE = 'Falta terminar a exclusão da sua conta'

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    this.open = false
  }
  fake.signedIn = true
  fake.ensureProfile.mockResolvedValue({ profile, created: false })
  fake.deleteAccount.mockImplementation(async () => {
    setDeleting('bia', false)
    void fake.onAuth(null)
  })
})
afterEach(() => {
  cleanup()
  queryClient.clear()
  localStorage.clear()
  vi.clearAllMocks()
})

test('com a marca, até o feed mostra o aviso; o botão termina e volta ao feed de visitante', async () => {
  setDeleting('bia', true)
  await visit('/feed')
  await screen.findByText(TITLE)
  expect(fake.ensureProfile).not.toHaveBeenCalled()

  await userEvent.click(screen.getByRole('button', { name: 'Terminar exclusão' }))
  expect(fake.deleteAccount).toHaveBeenCalledExactlyOnceWith(user)
  await screen.findByText('Conta excluída')
  expect(await screen.findByRole('button', { name: 'Entrar' })).toBeTruthy()
  expect(screen.queryByText(TITLE)).toBeNull()
  expect(fake.ensureProfile).not.toHaveBeenCalled()
})

test('se falhar de novo, o aviso continua; dá para sair', async () => {
  setDeleting('bia', true)
  fake.deleteAccount.mockRejectedValue(new Error('caiu'))
  await visit('/feed')
  await userEvent.click(await screen.findByRole('button', { name: 'Terminar exclusão' }))
  await screen.findByText('caiu')
  await userEvent.click(await screen.findByRole('button', { name: 'Sair' }))
  expect(fake.signOut).toHaveBeenCalledOnce()
  expect(screen.getByText(TITLE)).toBeTruthy()
})

test('visitante com a marca: depois do login o convite fecha e o aviso aparece', async () => {
  setDeleting('bia', true)
  fake.signedIn = false
  await visit('/feed')
  await userEvent.click(await screen.findByRole('button', { name: 'Entrar' }))
  await userEvent.click(screen.getByRole('button', { name: 'Continuar com Google' }))
  await screen.findByText(TITLE)
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(fake.ensureProfile).not.toHaveBeenCalled()
})

test('sem a marca (ou com a de outra conta), o app abre normal', async () => {
  setDeleting('outra', true)
  await visit('/feed')
  await screen.findByRole('link', { name: 'Notificações' })
  expect(fake.ensureProfile).toHaveBeenCalledOnce()
  expect(screen.queryByText(TITLE)).toBeNull()
})

test('a exclusão para no meio, em Editar perfil: a tela vira o aviso', async () => {
  fake.deleteAccount.mockImplementation(async () => {
    setDeleting('bia', true)
    throw new Error('caiu')
  })
  await visit('/profile/edit')
  await userEvent.click(await screen.findByRole('button', { name: 'Excluir conta' }))
  await userEvent.click(screen.getByRole('button', { name: 'Excluir' }))
  await screen.findByText(TITLE)
  await waitFor(() => expect(fake.ensureProfile).toHaveBeenCalledOnce())
})
