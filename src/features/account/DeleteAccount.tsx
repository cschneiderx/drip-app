import { useState } from 'react'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { useSession } from '../auth/session'
import { useDeleteAccount } from './hooks'

export function DeleteAccount() {
  const { user } = useSession()
  const [open, setOpen] = useState(false)
  const remove = useDeleteAccount(user)
  return (
    <div className="mt-10 border-t border-neutral-100 px-5 pt-6 text-center">
      <button type="button" onClick={() => setOpen(true)} className="text-sm font-semibold text-red-600">
        Excluir conta
      </button>
      <ConfirmDialog
        open={open}
        title="Excluir sua conta?"
        description="Seu perfil, fotos, curtidas, salvos e seguidores serão apagados para sempre. O Google vai pedir para você confirmar o login."
        confirmLabel="Excluir"
        danger
        loading={remove.isPending}
        onClose={() => !remove.isPending && setOpen(false)}
        onConfirm={() => remove.mutate()}
      />
    </div>
  )
}
