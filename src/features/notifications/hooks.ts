import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../lib/queryKeys'
import { useViewer } from '../auth/session'
import { useBlocks } from '../social/hooks'
import { fetchNotifications, markAllRead } from './api'
import { groupNotifications, type AppNotification } from './group'

/** `fresh` (tela) aceita avisos lidos há até 1 minuto; o sininho, há até 5. Cada busca lê até 60 documentos. */
export function useNotifications({ fresh = false } = {}) {
  const { uid } = useViewer()
  const blocks = useBlocks()
  const query = useQuery({
    queryKey: qk.notifications(uid),
    queryFn: () => fetchNotifications(uid),
    enabled: !!uid,
    refetchOnWindowFocus: true,
    ...(fresh && { staleTime: 60_000 }),
  })
  // sem saber quem está bloqueado, não mostra (nem marca como lido) aviso nenhum
  const failed = [query, blocks].filter((q) => q.isLoadingError)
  const data = blocks.data ? query.data : undefined
  const groups = groupNotifications(data ?? [], blocks.blocked)
  return {
    data,
    groups,
    hasUnread: groups.some((g) => g.unread),
    isPending: failed.length === 0 && (query.isPending || blocks.isPending),
    error: failed[0]?.error ?? null,
    refetch: () => failed.forEach((q) => void q.refetch()),
  }
}

export function useMarkAllRead() {
  const { uid } = useViewer()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (ids: string[]) => markAllRead(uid, ids),
    onSuccess: () =>
      qc.setQueryData<AppNotification[]>(qk.notifications(uid), (list) => list?.map((n) => ({ ...n, read: true }))),
    meta: { silent: true },
  })
}
