// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeAll, expect, test, vi } from 'vitest'
import { captureInstallPrompt, setInstallEvent } from '../../lib/install'
import { InstallButton } from './InstallButton'

const offer = () => {
  const event = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: vi.fn(async () => undefined) })
  act(() => void window.dispatchEvent(event))
  return event
}
const installed = (yes: boolean) => vi.stubGlobal('matchMedia', () => ({ matches: yes }))

beforeAll(captureInstallPrompt)
afterEach(() => {
  cleanup()
  setInstallEvent(null)
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

test('o botão aparece quando o navegador oferece, abre o convite e some depois', async () => {
  installed(false)
  const { container } = render(<InstallButton />)
  expect(container.textContent).toBe('')
  const event = offer()
  expect(event.defaultPrevented).toBe(true) // o navegador não mostra o aviso dele
  await userEvent.click(screen.getByRole('button', { name: 'Instalar o app' }))
  expect(event.prompt).toHaveBeenCalledOnce()
  await waitFor(() => expect(screen.queryByRole('button')).toBeNull())
})

test('some quando o app é instalado por outro caminho', () => {
  installed(false)
  render(<InstallButton />)
  offer()
  act(() => void window.dispatchEvent(new Event('appinstalled')))
  expect(screen.queryByRole('button')).toBeNull()
})

test('no iPhone, ensina o caminho', () => {
  installed(false)
  vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)')
  render(<InstallButton />)
  expect(screen.getByText(/Adicionar à Tela de Início/)).toBeTruthy()
})

test('dentro do app já instalado não aparece nada', () => {
  installed(true)
  const { container } = render(<InstallButton />)
  offer()
  expect(container.textContent).toBe('')
})
