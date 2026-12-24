import type { ReactNode } from 'react'
import { LogIn } from 'lucide-react'
import { Button, EmptyState, Splash, usePageTitle } from '../../components/ui'
import { errorMessage } from '../../lib/errors'
import { FinishDeletion } from '../account/FinishDeletion'
import { useLoginPrompt } from './LoginPrompt'
import { useAuth } from './session'

/** Espera a sessão resolver. Visitantes passam: o feed é aberto a todos. */
export function SessionGate({ children }: { children: ReactNode }) {
  const { state, retry, signOut } = useAuth()

  if (state.status === 'loading') return <Splash />
  if (state.status === 'deleting') return <FinishDeletion user={state.user} />
  if (state.status === 'error') {
    return (
      <main className="flex h-dvh flex-col items-center justify-center gap-3 bg-white px-8 text-center">
        <h1 className="font-display text-2xl italic">Não foi possível carregar seu perfil</h1>
        <p className="max-w-xs text-sm text-neutral-500">{errorMessage(state.error)}</p>
        <div className="mt-4 flex gap-2">
          <Button variant="secondary" onClick={() => void signOut()}>
            Sair
          </Button>
          <Button onClick={retry}>Tentar de novo</Button>
        </div>
      </main>
    )
  }
  return children
}

interface RequireAuthProps {
  title: string
  description: string
  children: ReactNode
}

/** Telas pessoais: visitante vê o convite em vez de ser expulso da página. */
export function RequireAuth({ title, description, children }: RequireAuthProps) {
  const { state } = useAuth()
  if (state.status === 'ready') return children
  return <Invite title={title} description={description} />
}

function Invite({ title, description }: Omit<RequireAuthProps, 'children'>) {
  const prompt = useLoginPrompt()
  usePageTitle(title)
  return (
    <EmptyState
      icon={LogIn}
      title={title}
      description={description}
      className="h-full"
      action={<Button onClick={() => prompt({ title })}>Entrar</Button>}
    />
  )
}
