import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { Button, buttonStyles } from './ui'

/** Tela exibida quando uma rota quebra (erro de render, chunk que não carregou etc). */
export function RouteError() {
  const error = useRouteError()
  const notFound = isRouteErrorResponse(error) && error.status === 404
  const chunkFailed = error instanceof Error && /dynamically imported module|Importing a module script|Loading chunk/i.test(error.message)

  if (!notFound) console.error(error)

  return (
    <div className="flex h-dvh flex-col items-center justify-center gap-3 bg-white px-8 text-center">
      <p className="font-display text-6xl font-bold">{notFound ? '404' : 'Ops'}</p>
      <p className="max-w-xs text-sm text-neutral-500">
        {notFound
          ? 'Essa página não existe.'
          : chunkFailed
            ? !navigator.onLine
              ? 'Sem conexão. Verifique sua internet e recarregue a página.'
              : 'Esta tela não carregou. Recarregue a página.'
            : 'Algo deu errado por aqui.'}
      </p>
      <div className="mt-4 flex gap-2">
        {!notFound && (
          <Button variant="secondary" onClick={() => location.reload()}>
            Recarregar
          </Button>
        )}
        <Link to="/feed" className={buttonStyles()}>
          Ir para o feed
        </Link>
      </div>
    </div>
  )
}
