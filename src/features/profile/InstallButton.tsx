import { useSyncExternalStore } from 'react'
import { Download } from 'lucide-react'
import { Button } from '../../components/ui'
import { APP_NAME } from '../../config'
import { getInstallEvent, setInstallEvent, subscribeInstall } from '../../lib/install'

export function InstallButton() {
  const event = useSyncExternalStore(subscribeInstall, getInstallEvent)
  if (matchMedia('(display-mode: standalone)').matches) return null
  if (event) {
    return (
      <Button
        variant="secondary"
        icon={Download}
        className="mt-2 py-2"
        onClick={() => void event.prompt().finally(() => setInstallEvent(null))}
      >
        Instalar o app
      </Button>
    )
  }
  if (/iPhone|iPad/.test(navigator.userAgent)) {
    return (
      <p className="mt-3 max-w-xs text-xs text-neutral-500">
        Para instalar o {APP_NAME}, toque em Compartilhar e depois em “Adicionar à Tela de Início”.
      </p>
    )
  }
  return null
}
