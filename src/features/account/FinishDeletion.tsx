import type { User } from 'firebase/auth'
import { Button } from '../../components/ui'
import { useAuth } from '../auth/session'
import { useDeleteAccount } from './hooks'

/** A exclusão começou neste aparelho e não chegou ao fim: só resta terminar ou sair. */
export function FinishDeletion({ user }: { user: User }) {
  const { signOut } = useAuth()
  const remove = useDeleteAccount(user)
  return (
    <main className="flex h-dvh flex-col items-center justify-center gap-3 bg-white px-8 text-center">
      <h1 className="font-display text-2xl italic">Falta terminar a exclusão da sua conta</h1>
      <p className="max-w-xs text-sm text-neutral-500">
        Parte dos seus dados já foi apagada. O Google vai pedir para você confirmar o login.
      </p>
      <div className="mt-4 flex gap-2">
        <Button variant="secondary" disabled={remove.isPending} onClick={() => void signOut()}>
          Sair
        </Button>
        <Button variant="danger" loading={remove.isPending} onClick={() => remove.mutate()}>
          Terminar exclusão
        </Button>
      </div>
    </main>
  )
}
