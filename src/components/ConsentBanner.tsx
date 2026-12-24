import { Link } from 'react-router'
import { setConsent, trackingConfigured, useConsent } from '../lib/analytics'
import { Button } from './ui'

/** Aviso de cookies: recusar é tão fácil quanto aceitar, e o app funciona igual. */
export function ConsentBanner() {
  const consent = useConsent()
  if (consent || !trackingConfigured) return null
  return (
    <section
      aria-label="Aviso de cookies"
      className="fixed inset-x-0 top-[calc(0.75rem+env(safe-area-inset-top))] z-[150] mx-auto w-[min(26rem,calc(100%-1.5rem))] rounded-2xl border border-neutral-200 bg-white p-4 shadow-xl"
    >
      <p className="text-xs leading-relaxed text-neutral-600">
        Podemos usar cookies para medir as visitas e os anúncios que trazem gente até aqui?{' '}
        <Link to="/privacidade" className="font-semibold text-neutral-900 underline">
          Saiba mais
        </Link>
      </p>
      <div className="mt-3 flex flex-wrap gap-2 *:flex-1">
        <Button variant="secondary" block className="py-2" onClick={() => setConsent('denied')}>
          Recusar
        </Button>
        <Button variant="secondary" block className="py-2" onClick={() => setConsent('granted')}>
          Aceitar
        </Button>
      </div>
    </section>
  )
}
