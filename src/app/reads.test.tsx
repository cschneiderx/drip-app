// @vitest-environment jsdom
// A cota grátis conta cada documento lido: estes testes seguram os cortes de leitura do README.
import { act, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { addOutfit, bia, closeApp, resetServer, server, visit } from '../test/firebase'

vi.mock('firebase/auth', () => import('../test/firebase'))
vi.mock('firebase/firestore', () => import('../test/firebase'))
vi.mock('../lib/firebase', () => import('../test/firebase'))

const { router } = await import('./router')

let reads: string[] = []
beforeEach(() => {
  resetServer()
  reads = []
  server.beforeRead = async (path) => void reads.push(path)
  server.docs.set('users/ana', { ...bia, uid: 'ana', username: 'ana' })
  addOutfit('look1', 'Jaqueta jeans')
})
afterEach(async () => {
  await closeApp()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

const go = (path: string) => act(() => router.navigate(path))
const later = (minutes: number) => {
  const now = Date.now()
  vi.spyOn(Date, 'now').mockReturnValue(now + minutes * 60_000)
}

test('voltar ao feed depois de 10 minutos não lê os looks de novo', async () => {
  await visit('/feed')
  await screen.findByRole('article')
  await go('/user/ana')
  await screen.findByRole('heading', { name: '@ana', level: 2 })
  reads = []
  later(10)
  await go('/feed')
  await screen.findByRole('article')
  expect(reads).not.toContain('outfits')
})

test('o feed só lê quem a pessoa segue quando ela abre "seguindo"', async () => {
  await visit('/feed')
  await screen.findByRole('article')
  expect(reads).not.toContain('users/bia/following')
  await go('/feed?seguindo=1')
  await screen.findByText('Você ainda não segue ninguém')
  expect(reads).toContain('users/bia/following')
})

test('no perfil, a foto só é buscada ao chegar perto da tela', async () => {
  let arrive = () => {}
  vi.stubGlobal('IntersectionObserver', class {
    constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
      arrive = () => callback([{ isIntersecting: true }])
    }
    observe() {}
    disconnect() {}
  })
  server.docs.set('outfits/look1', { ...server.docs.get('outfits/look1'), images: ['fs:look1_0'] })
  await visit('/user/ana')
  await screen.findByRole('link', { name: /curtidas/ })
  expect(reads).not.toContain('photos/look1_0')
  await act(async () => arrive())
  expect(reads).toContain('photos/look1_0')
})
