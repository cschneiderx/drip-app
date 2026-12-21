import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../lib/queryKeys'
import { useViewer } from '../auth/session'
import { useBlocks } from '../social/hooks'
import { fetchNotifications, markAllRead } from './api'
import { groupNotifications, type AppNotification } from './group'

/** `fresh` busca de novo ao abrir (tela); sem ele, reaproveita o que já foi lido (sininho). */
export function useNotifications({ fresh = false } = {}) {
  const { uid } = useViewer()
  const { blocked } = useBlocks()
  const query = useQuery({
    queryKey: qk.notifications(uid),
    queryFn: () => fetchNotifications(uid),
    enabled: !!uid,
    refetchOnWindowFocus: true,
    refetchOnMount: fresh ? 'always' : true,
  })
  const groups = groupNotifications(query.data ?? [], blocked)
  return { ...query, groups, hasUnread: groups.some((g) => g.unread) }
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
