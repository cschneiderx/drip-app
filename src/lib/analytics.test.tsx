// @vitest-environment jsdom
// LGPD: nada de medição antes do aceite, nem depois da recusa.
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const ga = vi.hoisted(() => ({ loaded: 0, events: [] as string[] }))
vi.mock('./firebase', () => ({ app: {}, measurementId: 'G-TESTE' }))
vi.mock('firebase/analytics', () => ({
  isSupported: async () => true,
  getAnalytics: () => void ga.loaded++,
  logEvent: (_analytics: unknown, event: string) => void ga.events.push(event),
}))

const trackers = () => [...document.head.querySelectorAll('script')].map((s) => new URL(s.src).hostname).sort()

/** Uma visita nova: módulos do zero, como ao abrir a página publicada. */
async function open(path = '/feed') {
  vi.resetModules()
  window.history.replaceState(null, '', path)
  const analytics = await import('./analytics')
  const { ConsentBanner } = await import('../components/ConsentBanner')
  analytics.initAnalytics()
  render(<ConsentBanner />, { wrapper: MemoryRouter })
  return analytics
}

beforeEach(() => {
  vi.stubEnv('PROD', true)
  vi.stubEnv('VITE_META_PIXEL_ID', 'meta-1')
  vi.stubEnv('VITE_TIKTOK_PIXEL_ID', 'tiktok-1')
})
afterEach(() => {
  cleanup()
  vi.unstubAllEnvs()
  localStorage.clear()
  document.head.replaceChildren()
  delete window.fbq
  delete window.ttq
  Object.assign(ga, { loaded: 0, events: [] })
})

test('antes de responder, nada carrega e nenhum evento sai', async () => {
  const { track, readAcquisition } = await open('/feed?utm_source=tiktok')
  track('view_feed')
  expect(screen.getByRole('button', { name: 'Aceitar' })).toBeTruthy()
  expect(trackers()).toEqual([])
  expect(ga.loaded).toBe(0)
  expect(window.fbq ?? window.ttq).toBeUndefined()
  expect(readAcquisition()).toBeNull()
  expect(localStorage).toHaveLength(0)
})

test('recusar: nada carrega, nem na visita seguinte, e o aviso não volta', async () => {
  const first = await open('/feed?utm_source=tiktok')
  await userEvent.click(screen.getByRole('button', { name: 'Recusar' }))
  first.track('sign_up')
  cleanup()

  const second = await open('/feed?utm_source=tiktok')
  second.track('view_feed')
  expect(screen.queryByRole('button', { name: 'Aceitar' })).toBeNull()
  expect(trackers()).toEqual([])
  expect(ga.loaded).toBe(0)
  expect(second.readAcquisition()).toBeNull()
})

test('aceitar: carrega os três, conta o que vem depois e lembra a primeira campanha', async () => {
  const first = await open('/feed?utm_source=tiktok&utm_campaign=verao')
  first.track('view_feed') // antes do aceite: não conta
  await userEvent.click(screen.getByRole('button', { name: 'Aceitar' }))
  first.track('sign_up')
  expect(trackers()).toEqual(['analytics.tiktok.com', 'connect.facebook.net'])
  await vi.waitFor(() => expect(ga.events).toEqual(['sign_up']))
  expect(window.fbq?.queue).toContainEqual(['track', 'CompleteRegistration'])
  expect([...(window.ttq ?? [])]).toContainEqual(['track', 'CompleteRegistration'])
  cleanup()

  const second = await open('/feed?utm_source=instagram')
  expect(second.readAcquisition()).toMatchObject({ source: 'tiktok', campaign: 'verao' })
  await vi.waitFor(() => expect(ga.loaded).toBe(2)) // já tinha aceitado: carrega sozinho
})

test('fora da versão publicada nada carrega, mesmo aceitando', async () => {
  vi.stubEnv('PROD', false)
  await open()
  await userEvent.click(screen.getByRole('button', { name: 'Aceitar' }))
  expect(trackers()).toEqual([])
  expect(ga.loaded).toBe(0)
})
