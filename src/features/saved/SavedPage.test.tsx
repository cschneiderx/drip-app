// @vitest-environment jsdom
// Salvos: guardar um look na página dele, ver em Salvos e tirar de lá.
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FirebaseError } from 'firebase/app'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

vi.mock('firebase/auth', () => import('../../test/firebase'))
vi.mock('firebase/firestore', () => import('../../test/firebase'))
vi.mock('../../lib/firebase', () => import('../../test/firebase'))

const { addOutfit, closeApp, resetServer, server, visit } = await import('../../test/firebase')

const save = (id: string, createdAt: number) => server.docs.set(`users/bia/saves/${id}`, { createdAt })
const openSaved = () => userEvent.click(screen.getByRole('link', { name: 'Salvos' }))
const looks = () => screen.queryAllByRole('listitem').flatMap((li) => li.querySelector('img')?.alt ?? [])
const offline = async () => {
  throw new FirebaseError('unavailable', 'offline')
}

beforeEach(() => {
  resetServer()
  addOutfit('look1', 'jaqueta jeans')
  addOutfit('look2', 'vestido preto')
})
afterEach(closeApp)

test('sem nada salvo: explica e leva ao feed', async () => {
  await visit('/saved')
  await screen.findByText('Nada salvo ainda')
  expect(screen.getByRole('link', { name: 'Explorar o feed' }).getAttribute('href')).toBe('/feed')
})

test('salvar na página do look: aparece em Salvos, o mais recente primeiro', async () => {
  save('look1', 1)
  await visit('/saved') // já abriu Salvos antes: a lista guardada precisa mudar também
  await waitFor(() => expect(looks()).toEqual(['jaqueta jeans']))

  const { router } = await import('../../app/router')
  await act(() => router.navigate('/outfit/look2'))
  await userEvent.click(await screen.findByRole('button', { name: 'Salvar' }))
  await screen.findByRole('button', { name: 'Remover dos salvos' })
  await openSaved()
  await waitFor(() => expect(looks()).toEqual(['vestido preto', 'jaqueta jeans']))
  expect(server.docs.has('users/bia/saves/look2')).toBe(true)
})

test('salvar antes de a lista de salvos chegar (conexão lenta) não esconde os outros', async () => {
  save('look1', 1)
  let arrive = () => undefined as void
  const slow = new Promise<void>((resolve) => (arrive = resolve))
  server.beforeRead = (path) => (path === 'users/bia/saves' ? slow : Promise.resolve())
  await visit('/outfit/look2')
  await userEvent.click(await screen.findByRole('button', { name: 'Salvar' }))
  await waitFor(() => expect(server.docs.has('users/bia/saves/look2')).toBe(true))
  arrive()

  await screen.findByRole('button', { name: 'Remover dos salvos' })
  await openSaved()
  await waitFor(() => expect(looks()).toEqual(['vestido preto', 'jaqueta jeans']))
})

test('salvar que falha antes de a lista chegar: o marcador não fica aceso', async () => {
  let arrive = () => undefined as void
  const slow = new Promise<void>((resolve) => (arrive = resolve))
  server.beforeRead = (path) => (path === 'users/bia/saves' ? slow : Promise.resolve())
  server.beforeWrite = offline
  await visit('/outfit/look2')
  await userEvent.click(await screen.findByRole('button', { name: 'Salvar' }))
  await screen.findByText('Serviço indisponível. Verifique sua conexão.')
  await act(async () => arrive())
  expect(screen.queryByRole('button', { name: 'Remover dos salvos' })).toBeNull()
  expect(screen.getByRole('button', { name: 'Salvar' })).toBeTruthy()
})

test('tirar: some da lista e do banco', async () => {
  save('look1', 1)
  save('look2', 2)
  await visit('/saved')
  await waitFor(() => expect(looks()).toEqual(['vestido preto', 'jaqueta jeans']))
  await userEvent.click(screen.getAllByRole('button', { name: /^Remover dos salvos: / })[0]!)
  await screen.findByText('Removido dos salvos')
  expect(looks()).toEqual(['jaqueta jeans'])
  expect(server.docs.has('users/bia/saves/look2')).toBe(false)

  await userEvent.click(screen.getByRole('button', { name: /^Remover dos salvos: / }))
  await screen.findByText('Nada salvo ainda')
})

test('tirar que falha: avisa e o look volta para o mesmo lugar', async () => {
  save('look1', 1)
  save('look2', 2)
  let fail = () => undefined as void
  server.beforeWrite = () => new Promise<void>((_, reject) => (fail = () => reject(new FirebaseError('unavailable', 'offline'))))
  await visit('/saved')
  await waitFor(() => expect(looks()).toHaveLength(2))
  await userEvent.click(screen.getAllByRole('button', { name: /^Remover dos salvos: / })[0]!)
  await waitFor(() => expect(looks()).toEqual(['jaqueta jeans'])) // some na hora…

  await act(async () => fail())
  await screen.findByText('Serviço indisponível. Verifique sua conexão.')
  await waitFor(() => expect(looks()).toEqual(['vestido preto', 'jaqueta jeans'])) // …e volta
  expect(screen.queryByText('Removido dos salvos')).toBeNull()
})
