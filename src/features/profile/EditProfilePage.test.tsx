// @vitest-environment jsdom
// Editar perfil: username em uso ou inválido trava o Salvar; falha ao salvar não perde o que foi escrito.
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

vi.mock('firebase/auth', () => import('../../test/firebase'))
vi.mock('firebase/firestore', () => import('../../test/firebase'))
vi.mock('../../lib/firebase', () => import('../../test/firebase'))

const { addOutfit, bia, closeApp, resetServer, server, visit } = await import('../../test/firebase')

const TAKEN = 'Esse username já está em uso.'
const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label)
const saveButton = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Salvar' })
async function fill(label: string, text: string) {
  await userEvent.clear(field(label))
  await userEvent.type(field(label), text)
}

beforeEach(async () => {
  resetServer()
  server.docs.set('usernames/ana', { uid: 'ana' })
  await visit('/profile/edit')
  await screen.findByLabelText('Username')
})
afterEach(closeApp)

test('username já usado: avisa e trava o Salvar até trocar', async () => {
  await fill('Username', 'ana')
  await screen.findByText(TAKEN)
  expect(saveButton().disabled).toBe(true)

  await fill('Username', 'bia.nova')
  await screen.findByText('Disponível')
  expect(screen.queryByText(TAKEN)).toBeNull()
  expect(saveButton().disabled).toBe(false)
})

test('username inválido: avisa e trava o Salvar; letra que não pode nem entra', async () => {
  await fill('Username', 'bi')
  await screen.findByText('Mínimo de 3 caracteres.')
  expect(saveButton().disabled).toBe(true)

  await fill('Username', 'Bía Nova!')
  expect(field('Username').value).toBe('bia_nova')
  await waitFor(() => expect(saveButton().disabled).toBe(false))
})

test('alguém pega o nome no meio: avisa, não muda nada, mantém o texto e trava o Salvar', async () => {
  await fill('Username', 'bia.nova')
  await fill('Bio', 'amo brechó')
  await screen.findByText('Disponível')
  server.docs.set('usernames/bia.nova', { uid: 'ana' })

  await userEvent.click(saveButton())
  expect((await screen.findByRole('alert')).textContent).toBe(TAKEN)
  await waitFor(() => expect(field('Username').getAttribute('aria-invalid')).toBe('true'))
  expect(screen.queryByText('Disponível')).toBeNull()
  expect(saveButton().disabled).toBe(true)
  expect(field('Bio').value).toBe('amo brechó')
  expect(location.pathname).toBe('/profile/edit')
  expect(server.docs.get('users/bia')).toEqual(bia)
  expect(server.docs.get('usernames/bia')).toEqual({ uid: 'bia' })

  await fill('Username', 'bia.dois')
  await screen.findByText('Disponível')
  await userEvent.click(saveButton())
  await screen.findByRole('heading', { name: '@bia.dois' })
})

test('sucesso: grava, libera o nome antigo, atualiza os looks e mostra o perfil novo', async () => {
  addOutfit('meu', 'meu look')
  server.docs.set('outfits/meu', { ...server.docs.get('outfits/meu'), uploaderId: 'bia', uploaderUsername: 'bia' })
  await fill('Username', 'bia.nova')
  await fill('Nome', 'Bia Nova')
  await fill('Bio', 'amo brechó')
  await screen.findByText('Disponível')
  await userEvent.click(saveButton())

  await screen.findByText('Perfil atualizado')
  await screen.findByRole('heading', { name: '@bia.nova' })
  expect(location.pathname).toBe('/profile')
  expect(screen.getByText('amo brechó')).toBeTruthy()
  expect(server.docs.get('users/bia')).toEqual({ ...bia, username: 'bia.nova', displayName: 'Bia Nova', bio: 'amo brechó' })
  expect(server.docs.get('usernames/bia.nova')).toEqual({ uid: 'bia' })
  expect(server.docs.has('usernames/bia')).toBe(false)
  expect(server.docs.get('outfits/meu')).toMatchObject({ uploaderUsername: 'bia.nova', uploaderName: 'Bia Nova' })
})
