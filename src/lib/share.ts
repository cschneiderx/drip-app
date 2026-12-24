import { APP_NAME } from '../config'
import { track } from './analytics'
import { toast } from './toast'

/** Abre o compartilhar do aparelho ou, se não houver, copia o link. */
export async function shareLink(path: string, text: string) {
  track('share')
  const url = `${location.origin}${path}`
  if (navigator.share) {
    // rejeita também quando a pessoa só desiste de compartilhar
    await navigator.share({ title: APP_NAME, text, url }).catch(() => undefined)
    return
  }
  try {
    await navigator.clipboard.writeText(url)
    toast.success('Link copiado')
  } catch {
    toast.error('Não foi possível copiar o link.')
  }
}
