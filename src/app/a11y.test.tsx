// @vitest-environment jsdom
// Teclado e leitor de tela: títulos, atalhos do feed, foco que não se perde e avisos lidos em voz alta.
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FirebaseError } from 'firebase/app'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

vi.mock('firebase/auth', () => import('../test/firebase'))
vi.mock('firebase/firestore', () => import('../test/firebase'))
vi.mock('../lib/firebase', () => import('../test/firebase'))

const { addOutfit, closeApp, resetServer, server, visit } = await import('../test/firebase')

const button = (name: string | RegExp) => screen.getByRole('button', { name })
const press = (key: string, more: KeyboardEventInit = {}, target: Element = document.body) =>
  act(async () => void fireEvent.keyDown(target, { key, ...more }))

beforeEach(() => {
  resetServer()
  server.docs.set('users/ana', { username: 'ana', displayName: 'Ana', photoURL: null, bio: '', createdAt: 1 })
  ;['jaqueta jeans', 'vestido preto', 'camisa de linho'].forEach((description, i) => {
    addOutfit(`look${i + 1}`, description)
    server.docs.get(`outfits/look${i + 1}`)!.createdAt = 10 - i
  })
})
afterEach(closeApp)

test.each([
  ['/feed', 'DRIP'],
  ['/outfit/look1', 'Outfit · DRIP'],
  ['/user/ana', 'Perfil · DRIP'], // sem o @: a medição envia o título
  ['/profile', 'Perfil · DRIP'],
  ['/profile/edit', 'Editar perfil · DRIP'],
  ['/saved', 'Salvos · DRIP'],
  ['/notifications', 'Notificações · DRIP'],
  ['/upload', 'Postar outfit · DRIP'],
  ['/privacidade', 'Privacidade · DRIP'],
])('%s: a aba se chama "%s"', async (path, title) => {
  await visit(path)
  await waitFor(() => expect(document.title).toBe(title))
})

describe('feed', () => {
  const current = () => screen.getByRole('status').textContent

  test('passar com a seta: avisa qual é o próximo look e o foco fica na pilha', async () => {
    await visit('/feed')
    await waitFor(() => expect(current()).toBe('Look de @ana: jaqueta jeans'))
    button('Ver detalhes').focus()
    await press('ArrowLeft')
    await waitFor(() => expect(current()).toBe('Look de @ana: vestido preto'))
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Looks' }))
  })

  test('no último look, avisa que acabou e o foco não se perde', async () => {
    localStorage.setItem('drip:passed:bia', JSON.stringify(['look1', 'look2']))
    await visit('/feed')
    await screen.findByText('camisa de linho')
    await userEvent.click(button('Passar'))
    await waitFor(() => expect(current()).toBe('Não há mais looks aqui.'))
    expect(document.activeElement).toBe(screen.getByRole('region', { name: 'Looks' }))
  })

  test('não atrapalha o navegador, quem dita por voz nem quem navega pelos estilos', async () => {
    await visit('/feed')
    await screen.findByText('jaqueta jeans')
    await press('ArrowLeft', { altKey: true }) // voltar
    await press('s', { ctrlKey: true }) // salvar página
    await press('s')
    await press('ArrowRight', { repeat: true }) // tecla segurada
    await press('ArrowRight', {}, button('vintage'))
    await act(() => new Promise((resolve) => setTimeout(resolve, 600))) // o card leva 0,3 s para sair
    expect(current()).toBe('Look de @ana: jaqueta jeans')
    expect(button('Salvar')).toBeTruthy()
  })
})

describe('diálogos', () => {
  test('confirmação tem nome e o erro aparece dentro dela, onde dá para ver e ouvir', async () => {
    server.docs.get('outfits/look1')!.uploaderId = 'bia'
    server.beforeWrite = async () => {
      throw new FirebaseError('unavailable', 'erro')
    }
    await visit('/outfit/look1')
    await userEvent.click(await screen.findByRole('button', { name: 'Apagar outfit' }))
    const dialog = screen.getByRole('dialog', { name: 'Apagar outfit?' })
    await userEvent.click(button('Apagar'))
    expect((await within(dialog).findByRole('alert')).textContent).toContain('Serviço indisponível')
    // o botão que esperava não perde o foco
    expect(document.activeElement).toBe(button('Apagar'))
    // e, com o diálogo fechado, o aviso continua na página
    await userEvent.click(button('Cancelar'))
    await waitFor(() => expect(screen.getByRole('alert').closest('dialog')).toBeNull())
  })

  test('denunciar: o foco vai para o formulário', async () => {
    await visit('/outfit/look1')
    await userEvent.click(await screen.findByRole('button', { name: 'Mais opções' }))
    await userEvent.click(button('Denunciar look'))
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'Nudez ou conteúdo impróprio' }))
  })
})

test('botão que está esperando não envia duas vezes', async () => {
  let writes = 0
  server.beforeWrite = () => {
    writes++
    return new Promise(() => undefined)
  }
  await visit('/user/ana')
  const follow = await screen.findByRole('button', { name: 'Seguir' })
  await waitFor(() => expect(follow.getAttribute('aria-disabled')).toBeNull())
  follow.focus()
  await userEvent.keyboard('{Enter}')
  await waitFor(() => expect(follow.getAttribute('aria-disabled')).toBe('true'))
  await userEvent.keyboard('{Enter}')
  expect(writes).toBe(1)
  expect(document.activeElement).toBe(follow)
})

test('tirar dos salvos: o foco passa para o vizinho', async () => {
  server.docs.set('users/bia/saves/look1', { createdAt: 2 })
  server.docs.set('users/bia/saves/look2', { createdAt: 1 })
  await visit('/saved')
  await userEvent.click(await screen.findByRole('button', { name: 'Remover dos salvos: jaqueta jeans' }))
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Remover dos salvos: jaqueta jeans' })).toBeNull())
  expect(document.activeElement).toBe(button('Remover dos salvos: vestido preto'))
})

test('ao trocar de tela, o foco vai para o conteúdo novo', async () => {
  await visit('/feed')
  const details = await screen.findByRole('button', { name: 'Ver detalhes' })
  details.focus()
  await userEvent.keyboard('{Enter}')
  await screen.findByRole('heading', { name: '@ana' })
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('main')))
})

test('erro do username fica ligado ao campo', async () => {
  server.docs.set('usernames/ana', { uid: 'ana' })
  await visit('/profile/edit')
  const field = await screen.findByLabelText('Username')
  await userEvent.clear(field)
  await userEvent.type(field, 'ana')
  const message = await screen.findByText('Esse username já está em uso.')
  expect(message.closest('[aria-live="polite"]')!.id).toBe(field.getAttribute('aria-describedby'))
})
