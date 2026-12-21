interface InstallPromptEvent extends Event {
  prompt: () => Promise<unknown>
}

let installEvent: InstallPromptEvent | null = null
const listeners = new Set<() => void>()

export const getInstallEvent = () => installEvent

export function setInstallEvent(event: InstallPromptEvent | null) {
  installEvent = event
  listeners.forEach((l) => l())
}

export function subscribeInstall(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Chamado no início do app: o navegador dispara o evento uma vez, bem cedo. */
export function captureInstallPrompt() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    setInstallEvent(e as InstallPromptEvent)
  })
  window.addEventListener('appinstalled', () => setInstallEvent(null))
}
