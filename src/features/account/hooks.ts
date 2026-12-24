import { useMutation } from '@tanstack/react-query'
import type { User } from 'firebase/auth'
import { useNavigate } from 'react-router'
import { toast } from '../../lib/toast'
import { useAuth } from '../auth/session'
import { deleteAccount } from './api'
import { isDeleting } from './pending'

export function useDeleteAccount(user: User) {
  const { retry } = useAuth()
  const navigate = useNavigate()
  return useMutation({
    mutationFn: () => deleteAccount(user),
    onSuccess: () => {
      toast.success('Conta excluída')
      void navigate('/feed', { replace: true })
    },
    onError: () => {
      // parou no meio: a sessão passa a mostrar "Falta terminar…"
      if (isDeleting(user.uid)) retry()
    },
  })
}
