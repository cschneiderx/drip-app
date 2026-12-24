import { useSyncExternalStore } from 'react'
import { app, measurementId } from './firebase'
import { parseUtm, type Acquisition } from './utm'

/**
 * Medição num lugar só: Google Analytics, Pixel do Meta e Pixel do TikTok.
 * Nada é carregado antes do aceite (LGPD), nem fora da versão publicada.
 */
export type AppEvent =
  | 'view_feed'
  | 'swipe_like'
  | 'swipe_pass'
  | 'save'
  | 'login_prompt_shown'
  | 'sign_up'
  | 'login'
  | 'upload_started'
  | 'upload_completed'
  | 'share'
  | 'follow'

export type Consent = 'granted' | 'denied' | null

const CONSENT_KEY = 'drip:consent'
const UTM_KEY = 'drip:utm'
const META_ID = import.meta.env.VITE_META_PIXEL_ID
const TIKTOK_ID = import.meta.env.VITE_TIKTOK_PIXEL_ID

export const trackingConfigured = !!(measurementId || META_ID || TIKTOK_ID)

type Args = unknown[]
interface Fbq {
  (...args: Args): void
  callMethod?: (...args: Args) => void
  queue: Args[]
  loaded: boolean
  version: string
}
interface Ttq extends Array<unknown> {
  load: (id: string) => void
  page: () => void
  track: (event: string) => void
  [key: string]: unknown
}
declare global {
  interface Window {
    fbq?: Fbq
    _fbq?: Fbq
    ttq?: Ttq
    TiktokAnalyticsObject?: string
  }
}

// ---------- consentimento ----------

function readConsent(): Consent {
  try {
    const value = localStorage.getItem(CONSENT_KEY)
    return value === 'granted' || value === 'denied' ? value : null
  } catch {
    return null
  }
}

let consent: Consent = readConsent()
const listeners = new Set<() => void>()

export function setConsent(value: Consent) {
  const wasTracking = consent === 'granted'
  consent = value
  try {
    if (value) localStorage.setItem(CONSENT_KEY, value)
    else localStorage.removeItem(CONSENT_KEY)
  } catch {
    // sem armazenamento: vale só nesta visita
  }
  listeners.forEach((l) => l())
  if (value === 'granted') start()
  // scripts já carregados só param de verdade recarregando
  else if (wasTracking) location.reload()
}

export function useConsent(): Consent {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => consent,
  )
}

// ---------- origem da visita (UTM) ----------

// Em memória até o aceite: só a primeira campanha da visita conta.
const landingUtm = typeof location === 'undefined' ? null : parseUtm(location.search)

export function readAcquisition(): Acquisition | null {
  if (consent !== 'granted') return null
  try {
    const saved = localStorage.getItem(UTM_KEY)
    if (saved) return parseUtm(saved)
  } catch {
    // segue com o que está em memória
  }
  return landingUtm
}

/** Ao excluir a conta: a campanha guardada no aparelho também sai. */
export function forgetAcquisition() {
  try {
    localStorage.removeItem(UTM_KEY)
  } catch {
    // sem armazenamento: não há o que apagar
  }
}

// ---------- carregamento e eventos ----------

let started = false
let logGa: ((event: string) => void) | null = null
let pending: AppEvent[] = []

function addScript(src: string) {
  const script = document.createElement('script')
  script.async = true
  script.src = src
  document.head.append(script)
}

function loadMeta(id: string) {
  const fbq = ((...args: Args) => {
    if (fbq.callMethod) fbq.callMethod(...args)
    else fbq.queue.push(args)
  }) as Fbq
  fbq.queue = []
  fbq.loaded = true
  fbq.version = '2.0'
  window.fbq = window._fbq = fbq
  addScript('https://connect.facebook.net/en_US/fbevents.js')
  fbq('init', id)
  fbq('track', 'PageView')
}

function loadTikTok(id: string) {
  const ttq = [] as unknown as Ttq
  window.TiktokAnalyticsObject = 'ttq'
  window.ttq = ttq
  for (const method of ['page', 'track', 'identify', 'instances', 'debug', 'on', 'off', 'once', 'ready', 'alias', 'group', 'enableCookie', 'disableCookie']) {
    ttq[method] = (...args: Args) => ttq.push([method, ...args])
  }
  const url = 'https://analytics.tiktok.com/i18n/pixel/events.js'
  const instance: unknown[] & { _u?: string } = []
  instance._u = url
  ttq._i = { [id]: instance }
  ttq._t = { [id]: Date.now() }
  ttq._o = { [id]: {} }
  addScript(`${url}?sdkid=${encodeURIComponent(id)}&lib=ttq`)
  ttq.page()
}

function start() {
  if (started || consent !== 'granted' || !import.meta.env.PROD) return
  started = true
  if (landingUtm) {
    try {
      if (!localStorage.getItem(UTM_KEY)) {
        const entries = Object.entries(landingUtm).flatMap(([k, v]) => (v ? [[`utm_${k}`, v]] : []))
        localStorage.setItem(UTM_KEY, new URLSearchParams(entries).toString())
      }
    } catch {
      // sem armazenamento
    }
  }
  if (META_ID) loadMeta(META_ID)
  if (TIKTOK_ID) loadTikTok(TIKTOK_ID)
  if (measurementId) {
    void import('firebase/analytics')
      .then(async ({ getAnalytics, isSupported, logEvent }) => {
        if (!(await isSupported())) return
        const analytics = getAnalytics(app)
        logGa = (event) => logEvent(analytics, event as string)
        pending.forEach(logGa)
        pending = []
      })
      .catch(() => undefined)
  }
}

export function initAnalytics() {
  start()
}

export function track(event: AppEvent) {
  if (!started) return
  if (logGa) logGa(event)
  else pending.push(event)
  if (event === 'sign_up') {
    window.fbq?.('track', 'CompleteRegistration')
    window.ttq?.track('CompleteRegistration')
  } else {
    window.fbq?.('trackCustom', event)
    window.ttq?.track(event)
  }
}
