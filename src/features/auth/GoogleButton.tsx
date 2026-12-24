import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Button, buttonStyles } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import { chromeIntentUrl, isInAppBrowser } from '../../lib/inAppBrowser'
import { toast } from '../../lib/toast'
import { useAuth } from './session'

export function GoogleButton() {
  const { signIn } = useAuth()
  const [pending, setPending] = useState(false)

  if (isInAppBrowser(navigator.userAgent)) return <OpenInBrowser />

  const handle = async () => {
    setPending(true)
    try {
      await signIn()
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível entrar.'))
    } finally {
      setPending(false)
    }
  }

  return (
    <button
      type="button"
      onClick={() => !pending && void handle()}
      aria-disabled={pending || undefined}
      className="flex w-full items-center justify-center gap-3 rounded-2xl border border-neutral-200 bg-white py-4 text-sm font-semibold text-neutral-900 transition hover:bg-neutral-50 active:scale-[0.97] aria-disabled:opacity-70"
    >
      {pending ? <Loader2 size={18} className="animate-spin" /> : <GoogleIcon />}
      Continuar com Google
    </button>
  )
}

function OpenInBrowser() {
  const intent = chromeIntentUrl(navigator.userAgent, location.href)
  const copy = () =>
    navigator.clipboard.writeText(location.href).then(
      () => toast.success('Link copiado'),
      () => toast.error('Não foi possível copiar o link.'),
    )
  return (
    <div className="space-y-3 rounded-2xl bg-neutral-100 p-4 text-sm text-neutral-700">
      <p>
        O Google não permite login aqui dentro.{' '}
        {intent ? 'Abra no Chrome para entrar.' : 'Toque no menu ⋯ e escolha “Abrir no navegador” para entrar.'}
      </p>
      {intent ? (
        <a href={intent} className={buttonStyles('primary', true)}>
          Abrir no Chrome
        </a>
      ) : (
        <Button block onClick={() => void copy()}>
          Copiar link
        </Button>
      )}
    </div>
  )
}

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden>
      <path fill="#4285F4" d="M17.64 9.2c0-.637-.057-1.251-.164-1.84H9v3.481h4.844c-.209 1.125-.843 2.078-1.796 2.717v2.258h2.908c1.702-1.567 2.684-3.874 2.684-6.615z" />
      <path fill="#34A853" d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 009 18z" />
      <path fill="#FBBC05" d="M3.964 10.71A5.41 5.41 0 013.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 000 9c0 1.452.348 2.827.957 4.042l3.007-2.332z" />
      <path fill="#EA4335" d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 00.957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z" />
    </svg>
  )
}
