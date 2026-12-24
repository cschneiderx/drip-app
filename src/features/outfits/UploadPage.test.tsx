// @vitest-environment jsdom
// Postar: escolher fotos, publicar, e o que acontece quando algo dá errado.
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { FirebaseError } from 'firebase/app'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Outfit } from '../../types'

vi.mock('firebase/auth', () => import('../../test/firebase'))
vi.mock('firebase/firestore', () => import('../../test/firebase'))
vi.mock('../../lib/firebase', () => import('../../test/firebase'))

const { closeApp, resetServer, server, visit } = await import('../../test/firebase')

const photo = (name: string, type = 'image/jpeg') => new File(['foto'], name, { type })
const person = userEvent.setup({ applyAccept: false }) // o seletor do celular também deixa passar outros arquivos
const input = () => document.querySelector<HTMLInputElement>('input[type=file]')!
const thumbs = () => screen.queryAllByRole('img', { name: /^Foto \d$/ })
const publish = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Publicar outfit' })
const outfits = () => [...server.docs].filter(([path]) => path.startsWith('outfits/'))

beforeEach(async () => {
  resetServer()
  // O jsdom não decodifica nem desenha fotos: a "foto comprimida" é o nome do arquivo desenhado
  vi.stubGlobal('createImageBitmap', async (file: File) => {
    if (file.name.includes('estragada')) throw new DOMException('The source image could not be decoded.')
    return { width: 800, height: 600, name: file.name, close: () => undefined }
  })
  const drawn = new WeakMap<HTMLCanvasElement, string>()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement) {
    return { fillRect: () => undefined, drawImage: (b: { name: string }) => drawn.set(this, b.name) } as never
  })
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation(function (this: HTMLCanvasElement, done, type) {
    done(new Blob([drawn.get(this)!], { type }))
  })
  let urls = 0
  URL.createObjectURL = () => `blob:foto-${++urls}`
  URL.revokeObjectURL = () => undefined
  await visit('/upload')
  await screen.findByText('Fotos (0/4)')
})
afterEach(async () => {
  await closeApp()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

test('arquivo que não é foto: avisa e fica de fora, sem perder as fotos que vieram junto', async () => {
  await person.upload(input(), [photo('nota.pdf', 'application/pdf'), photo('look.jpg')])
  expect((await screen.findByRole('alert')).textContent).toBe('Só dá para postar fotos. Use JPG, PNG ou WebP.')
  expect(thumbs()).toHaveLength(1)
})

test('só arquivo que não é foto (arrastado): avisa e não deixa publicar', async () => {
  const area = screen.getByRole('button', { name: 'Adicionar' }).parentElement!
  fireEvent.drop(area, { dataTransfer: { files: [photo('video.mp4', 'video/mp4')] } })
  await screen.findByText('Só dá para postar fotos. Use JPG, PNG ou WebP.')
  expect(thumbs()).toHaveLength(0)
  expect(publish().disabled).toBe(true)
})

test('foto do iPhone (HEIC) que chega sem tipo é aceita', async () => {
  await person.upload(input(), [photo('IMG_1.HEIC', ''), photo('leia-me', '')])
  expect(thumbs()).toHaveLength(1)
  await screen.findByRole('alert') // só pelo arquivo sem extensão de foto
})

test('foto que o navegador não lê: diz qual é, nada é gravado, e dá para tirar e publicar', async () => {
  await person.upload(input(), [photo('boa.jpg'), photo('estragada.heic', 'image/heic')])
  await person.click(publish())
  await screen.findByText('Não foi possível ler "estragada.heic". Use JPG, PNG ou WebP.')
  expect(outfits()).toHaveLength(0)
  expect(thumbs()).toHaveLength(2)

  await person.click(screen.getByRole('button', { name: 'Remover foto 2' }))
  await person.click(publish())
  await screen.findByText('Outfit publicado!')
  expect(outfits()).toHaveLength(1)
})

test('mais fotos que o máximo: avisa e fica com as 4 primeiras', async () => {
  await person.upload(input(), ['1', '2', '3', '4', '5'].map((n) => photo(`${n}.jpg`)))
  await screen.findByText('Máximo de 4 fotos por outfit.')
  expect(thumbs()).toHaveLength(4)
  expect(screen.queryByRole('button', { name: 'Adicionar' })).toBeNull()
})

test('envio que falha: avisa, mantém tudo na tela e a nova tentativa funciona', async () => {
  await person.upload(input(), [photo('frente.jpg'), photo('costas.jpg')])
  await person.type(screen.getByLabelText('Descrição'), 'jaqueta jeans')
  await person.click(screen.getByRole('button', { name: 'vintage' }))
  server.beforeWrite = async () => {
    throw new FirebaseError('unavailable', 'offline')
  }
  await person.click(publish())
  await screen.findByText('Serviço indisponível. Verifique sua conexão.')
  expect(outfits()).toHaveLength(0)
  expect(thumbs()).toHaveLength(2)
  expect(screen.getByLabelText<HTMLTextAreaElement>('Descrição').value).toBe('jaqueta jeans')
  expect(screen.getByRole('button', { name: 'vintage', pressed: true })).toBeTruthy()

  server.beforeWrite = async () => undefined
  await person.click(publish())
  await screen.findByText('Outfit publicado!')
  expect(outfits()).toHaveLength(1)
  expect(outfits()[0]![1]).toMatchObject({ description: 'jaqueta jeans', tags: ['vintage'], uploaderId: 'bia' })
})

test('sucesso: abre o look publicado, com a capa escolhida em primeiro', async () => {
  await person.upload(input(), [photo('frente.jpg'), photo('costas.jpg'), photo('detalhe.jpg')])
  await person.type(screen.getByLabelText('Descrição'), 'look novo')
  await person.click(screen.getByRole('button', { name: 'Usar como capa a foto 3' })) // detalhe
  await person.click(publish())

  await screen.findByRole('heading', { name: '@bia' })
  const [path, data] = outfits()[0]!
  expect(location.pathname).toBe(`/${path.replace('outfits', 'outfit')}`)
  await waitFor(() => expect(screen.getAllByRole('img', { name: /^look novo/ })).toHaveLength(3))

  const { images } = data as unknown as Outfit
  const names = images.map((src) => {
    const { data: bytes } = server.docs.get(`photos/${src.replace('fs:', '')}`) as { data: { toUint8Array(): Uint8Array } }
    return new TextDecoder().decode(bytes.toUint8Array())
  })
  expect(names).toEqual(['detalhe.jpg', 'frente.jpg', 'costas.jpg'])
})

test('sem internet: avisa em vez de girar para sempre, e as fotos e o texto continuam lá', async () => {
  await person.upload(input(), [photo('look.jpg')])
  await person.type(screen.getByRole('textbox'), 'meu look')
  server.beforeWrite = () => new Promise(() => undefined) // como no SDK real: a gravação não responde
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  await person.click(publish())
  await screen.findByText('Serviço indisponível. Verifique sua conexão.')
  await waitFor(() => expect(publish().getAttribute('aria-disabled')).toBeNull())
  expect(thumbs()).toHaveLength(1)
  expect(screen.getByRole<HTMLTextAreaElement>('textbox').value).toBe('meu look')
  expect(outfits()).toHaveLength(0)
})
