// @vitest-environment jsdom
// Feed, look, perfil, salvos e avisos em três situações: sem dados, com erro do Firebase e sem internet.
import { onlineManager } from '@tanstack/react-query'
import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FirebaseError } from 'firebase/app'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'

vi.mock('firebase/auth', () => import('../test/firebase'))
vi.mock('firebase/firestore', () => import('../test/firebase'))
vi.mock('../lib/firebase', () => import('../test/firebase'))

const { addOutfit, closeApp, resetServer, server, visit } = await import('../test/firebase')
const { queryClient } = await import('../lib/queryClient')

const NO_CONNECTION = 'Serviço indisponível. Verifique sua conexão.'
const slow = { timeout: 4000 } // o app tenta duas vezes antes de mostrar o erro
const go = async (path: string) => {
  const { router } = await import('./router')
  await act(() => router.navigate(path))
}
const failOn = (failing: string) => async (path: string) => {
  if (path === failing) throw new FirebaseError('resource-exhausted', 'cota')
}
const retry = () => userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))
/** Como o navegador avisa que a internet caiu ou voltou. */
const connection = (on: boolean) =>
  act(async () => {
    server.offline = !on
    window.dispatchEvent(new Event(on ? 'online' : 'offline'))
  })

beforeEach(() => {
  resetServer()
  server.docs.set('users/ana', { username: 'ana', displayName: 'Ana', photoURL: null, bio: '', createdAt: 1 })
})
afterEach(async () => {
  onlineManager.setOnline(true)
  await closeApp()
})

const SCREENS = [
  ['feed', '/feed'],
  ['seguindo', '/feed?seguindo=1'],
  ['look', '/outfit/look1'],
  ['perfil', '/user/ana'],
  ['salvos', '/saved'],
  ['avisos', '/notifications'],
] as const

describe('sem internet', () => {
  test.each(SCREENS)('%s: avisa em vez de travar ou dizer que não há nada, e volta sozinho', async (_name, path) => {
    addOutfit('look1', 'jaqueta jeans')
    server.docs.set('users/bia/following/ana', { createdAt: 1 })
    server.docs.set('users/bia/saves/look1', { createdAt: 1 })
    server.docs.set('users/bia/notifications/n1', {
      type: 'follow', outfitId: null, actorId: 'ana', actorUsername: 'ana', actorPhotoURL: null, createdAt: 1, read: false,
    })
    await visit('/termos') // já dentro do app, sem nenhuma lista carregada
    await screen.findByRole('link', { name: 'Feed' })
    await connection(false)
    queryClient.removeQueries({ predicate: (q) => q.queryKey[1] !== 'bia' || q.queryKey[0] !== 'profile' })
    await go(path)
    expect(await screen.findByText(NO_CONNECTION, {}, slow)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Tentar de novo' })).toBeTruthy()

    await connection(true)
    await waitFor(() => expect(screen.queryByText(NO_CONNECTION)).toBeNull())
    expect((await screen.findAllByText(/@?ana\b/)).length).toBeGreaterThan(0)
  }, 10_000)

  test('a tela que ainda não foi baixada fala da conexão, não de versão nova', async () => {
    const { RouteError } = await import('../components/RouteError')
    const { render } = await import('@testing-library/react')
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const online = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    const broken = () => {
      throw new TypeError('Importing a module script failed.') // Safari
    }
    const open = () =>
      render(<RouterProvider router={createMemoryRouter([{ path: '/', loader: broken, errorElement: <RouteError /> }])} />)
    const { unmount } = open()
    await screen.findByText('Sem conexão. Verifique sua internet e recarregue a página.')
    unmount()
    online.mockReturnValue(true)
    open()
    await screen.findByText('Esta tela não carregou. Recarregue a página.')
    vi.restoreAllMocks()
  })
})

describe('erro do Firebase', () => {
  const QUOTA = 'O app atingiu o limite de uso de hoje. Tente amanhã.'

  test('seguindo: se a lista de quem sigo falha, avisa e deixa tentar de novo', async () => {
    addOutfit('look1', 'jaqueta jeans')
    server.docs.set('users/bia/following/ana', { createdAt: 1 })
    server.beforeRead = failOn('users/bia/following')
    await visit('/feed?seguindo=1')
    await screen.findByText(QUOTA, {}, slow)
    server.beforeRead = async () => undefined
    await retry()
    await screen.findByText('jaqueta jeans')
  })

  test('feed: a página seguinte falha sem esconder os cards nem tentar sem parar', async () => {
    for (let i = 1; i <= 21; i++) {
      addOutfit(`look${i}`, `look número ${i}`)
      server.docs.get(`outfits/look${i}`)!.createdAt = 100 - i
    }
    // só o 20º ainda não foi visto; o 21º está na página seguinte
    localStorage.setItem('drip:passed:bia', JSON.stringify(Array.from({ length: 19 }, (_, i) => `look${i + 1}`)))
    let reads = 0
    server.beforeRead = async (path) => {
      if (path === 'outfits' && ++reads > 1) throw new FirebaseError('resource-exhausted', 'cota')
    }
    await visit('/feed')
    await screen.findByText('look número 20')
    await waitFor(() => expect(reads).toBe(3), slow) // a primeira página e as duas tentativas da segunda
    await new Promise((resolve) => setTimeout(resolve, 1500))
    expect(reads).toBe(3)
    expect(screen.getByText('look número 20')).toBeTruthy()

    await userEvent.click(screen.getByRole('button', { name: 'Passar' }))
    await screen.findByText(QUOTA) // acabaram os cards: agora sim o erro aparece
    server.beforeRead = async () => undefined
    await retry()
    await screen.findByText('look número 21')
  }, 10_000)

  test('atualizar que falha não apaga o que já estava na tela', async () => {
    addOutfit('look1', 'jaqueta jeans')
    server.docs.set('users/bia/saves/look1', { createdAt: 1 })
    await visit('/saved')
    await screen.findByRole('img', { name: 'jaqueta jeans' })
    server.beforeRead = failOn('outfits')
    await act(() => queryClient.refetchQueries({ queryKey: ['saves', 'bia', 'outfits'] }))
    expect(queryClient.getQueryState(['saves', 'bia', 'outfits'])?.status).toBe('error')
    await act(() => new Promise((resolve) => setTimeout(resolve, 50))) // a tela recebe o erro logo depois
    expect(screen.queryByText('Não deu para carregar')).toBeNull()
    expect(screen.getByRole('img', { name: 'jaqueta jeans' })).toBeTruthy()
  })

  test.each([
    ['likes', 'look1', 'curtido'],
    ['blocks', 'ana', 'de gente bloqueada'],
  ])('feed: se a lista "%s" falha, não mostra "%s" (%s): avisa e refaz só o que falhou', async (list, id) => {
    addOutfit('look1', 'jaqueta jeans')
    addOutfit('look2', 'vestido preto')
    server.docs.get('outfits/look2')!.uploaderId = 'caio'
    server.docs.set(`users/bia/${list}/${id}`, { createdAt: 1 })
    server.beforeRead = failOn(`users/bia/${list}`)
    await visit('/feed')
    await screen.findByText(QUOTA, {}, slow)
    expect(screen.queryByRole('article')).toBeNull()
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Curtir' }).disabled).toBe(true)

    const read: string[] = []
    server.beforeRead = async (path) => void read.push(path)
    await retry()
    await screen.findByText('vestido preto')
    expect(screen.queryByText('jaqueta jeans')).toBeNull()
    expect(read).toContain(`users/bia/${list}`)
    expect(read).not.toContain('outfits')
  })

  test('avisos: se a lista de bloqueados falha, avisa e não mostra nem marca nada como lido', async () => {
    const notice = (actor: string) =>
      server.docs.set(`users/bia/notifications/${actor}`, {
        type: 'follow', outfitId: null, actorId: actor, actorUsername: actor, actorPhotoURL: null, createdAt: 1, read: false,
      })
    notice('ana')
    notice('caio')
    server.docs.set('users/bia/blocks/ana', { createdAt: 1 })
    server.beforeRead = failOn('users/bia/blocks')
    await visit('/notifications')
    await screen.findByText(QUOTA, {}, slow)
    expect(screen.queryByText(/começou a seguir/)).toBeNull()
    await go('/termos')
    expect(server.docs.get('users/bia/notifications/ana')!.read).toBe(false)

    await go('/notifications')
    await screen.findByText(QUOTA, {}, slow)
    server.beforeRead = async () => undefined
    await retry()
    await screen.findByText('@caio começou a seguir você')
    expect(screen.queryByText('@ana começou a seguir você')).toBeNull()
  }, 10_000)

  test.each([
    ['curtir', '/outfit/look1', 'likes/look1', 'Curtir, 4 curtidas', true],
    ['salvar', '/outfit/look1', 'saves/look1', 'Salvar', false],
    ['seguir', '/user/ana', 'following/ana', 'Seguir', false],
  ])('%s: se a lista não carregou, avisa e busca de novo em vez de gravar às cegas', async (_n, path, entry, name, toggle) => {
    addOutfit('look1', 'jaqueta jeans')
    server.docs.set(`users/bia/${entry}`, { createdAt: 1 }) // já curtido, salvo ou seguido
    server.beforeRead = failOn(`users/bia/${entry.split('/')[0]}`)
    let writes = 0
    server.beforeWrite = async () => void writes++
    await visit(path)
    const button = await screen.findByRole<HTMLButtonElement>('button', { name })
    await waitFor(() => expect(queryClient.getQueryState([entry.split('/')[0], 'bia'])?.status).toBe('error'), slow)
    await act(() => new Promise((resolve) => setTimeout(resolve, 50))) // a tela recebe o erro logo depois
    expect(button.disabled).toBe(false)
    server.beforeRead = async () => undefined
    await userEvent.click(button)
    await screen.findByText(QUOTA)
    if (toggle) await waitFor(() => expect(button.getAttribute('aria-pressed')).toBe('true'))
    else await screen.findByRole('button', { name: /^(Remover dos salvos|Seguindo)$/ })
    expect(writes).toBe(0)
  })

  test('perfil que não existe continua "não encontrado" se a busca seguinte falha', async () => {
    await visit('/user/sumiu')
    await screen.findByText('Usuário não encontrado')
    server.beforeRead = failOn('users/sumiu')
    await act(() => queryClient.refetchQueries({ queryKey: ['profile', 'sumiu'] }))
    expect(queryClient.getQueryState(['profile', 'sumiu'])?.status).toBe('error')
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)))
    expect(screen.getByText('Usuário não encontrado')).toBeTruthy()
  })
})

describe('ações sem internet: avisam e soltam o botão', () => {
  /** Como no SDK real: sem internet, a gravação não responde nunca. */
  const drop = () => {
    server.beforeWrite = () => new Promise(() => undefined)
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    return connection(false)
  }
  const button = (name: string) => screen.getByRole('button', { name })
  const waiting = (name: string) => button(name).getAttribute('aria-disabled') === 'true'
  afterEach(() => void vi.restoreAllMocks())

  test('seguir', async () => {
    await visit('/user/ana')
    await waitFor(() => expect(waiting('Seguir')).toBe(false))
    await drop()
    await userEvent.click(button('Seguir'))
    await screen.findByText(NO_CONNECTION)
    await waitFor(() => expect(waiting('Seguir')).toBe(false))
  })

  test('bloquear', async () => {
    await visit('/user/ana')
    await userEvent.click(await screen.findByRole('button', { name: 'Mais opções' }))
    await drop()
    await userEvent.click(button('Bloquear @ana'))
    await screen.findByText(NO_CONNECTION)
    await waitFor(() => expect(waiting('Bloquear @ana')).toBe(false))
  })

  test('apagar', async () => {
    addOutfit('look1', 'jaqueta jeans')
    server.docs.get('outfits/look1')!.uploaderId = 'bia'
    await visit('/outfit/look1')
    await userEvent.click(await screen.findByRole('button', { name: 'Apagar outfit' }))
    await drop()
    await userEvent.click(button('Apagar'))
    await screen.findByText(NO_CONNECTION)
    await waitFor(() => expect(waiting('Apagar')).toBe(false))
    expect(server.docs.has('outfits/look1')).toBe(true)
  })
})

describe('sem dados: sempre há um próximo passo', () => {
  test.each([
    ['/feed', 'Nenhum look por aqui ainda', 'link', 'Postar outfit'],
    ['/feed?seguindo=1', 'Você ainda não segue ninguém', 'button', 'Ver todos os looks'],
    ['/outfit/sumiu', 'Outfit não encontrado', 'link', 'Explorar o feed'],
    ['/user/sumiu', 'Usuário não encontrado', 'link', 'Explorar o feed'],
    ['/profile', 'Nenhum outfit ainda', 'link', 'Postar o primeiro'],
    ['/saved', 'Nada salvo ainda', 'link', 'Explorar o feed'],
    ['/notifications', 'Nada por aqui ainda', 'link', 'Explorar o feed'],
  ])('%s: %s', async (path, title, role, action) => {
    await visit(path)
    await screen.findByText(title)
    expect(screen.getByRole(role, { name: action })).toBeTruthy()
  })

  test('viu tudo no feed: dá para procurar looks novos ali mesmo', async () => {
    addOutfit('look1', 'jaqueta jeans')
    server.docs.set('users/bia/likes/look1', { createdAt: 1 })
    await visit('/feed')
    await screen.findByText('Você viu tudo!')
    server.beforeRead = failOn('outfits')
    await userEvent.click(screen.getByRole('button', { name: 'Procurar novos looks' }))
    await screen.findByText('O app atingiu o limite de uso de hoje. Tente amanhã.', {}, slow)

    server.beforeRead = async () => undefined
    addOutfit('look2', 'vestido preto')
    await userEvent.click(screen.getByRole('button', { name: 'Procurar novos looks' }))
    await screen.findByText('vestido preto')
  })

  test('viu tudo em seguindo: dá para ir para todos os looks', async () => {
    addOutfit('look1', 'jaqueta jeans')
    server.docs.set('users/bia/likes/look1', { createdAt: 1 })
    server.docs.set('users/bia/following/ana', { createdAt: 1 })
    await visit('/feed?seguindo=1')
    await screen.findByText('Você viu tudo!')
    expect(screen.getByRole('button', { name: 'Ver todos os looks' })).toBeTruthy()
  })
})
