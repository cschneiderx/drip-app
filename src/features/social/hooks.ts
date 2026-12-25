import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { track } from '../../lib/analytics'
import { requireServer } from '../../lib/firestore'
import { qk } from '../../lib/queryKeys'
import { useSession, useViewer } from '../auth/session'
import { fetchBlocks, fetchFollowCounts, fetchFollowing, report, setBlocked, setFollow, type ReportReason } from './api'

const NONE: ReadonlySet<string> = new Set()

export function useBlocks() {
  const { uid } = useViewer()
  const query = useQuery({ queryKey: qk.blocks(uid), queryFn: () => fetchBlocks(uid), enabled: !!uid, staleTime: Infinity })
  return { ...query, blocked: (query.data ?? NONE) as ReadonlySet<string> }
}

export function useFollowing(enabled = true) {
  const { uid } = useViewer()
  return useQuery({ queryKey: qk.following(uid), queryFn: () => fetchFollowing(uid), enabled: enabled && !!uid, staleTime: Infinity })
}

export function useFollowCounts(target: string) {
  const { uid } = useViewer()
  return useQuery({ queryKey: qk.followCounts(target), queryFn: () => fetchFollowCounts(target), enabled: !!uid && !!target })
}

export function useToggleFollow(target: string) {
  const { profile } = useViewer()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (follow: boolean) => {
      if (!profile) return
      await requireServer(profile.uid)
      await setFollow(profile, target, follow)
    },
    onSuccess: (_data, follow) => {
      if (follow) track('follow')
      const uid = profile?.uid ?? ''
      qc.setQueryData<string[]>(qk.following(uid), (ids = []) => {
        const others = ids.filter((id) => id !== target)
        return follow ? [target, ...others] : others
      })
      void qc.invalidateQueries({ queryKey: ['followCounts'] })
      void qc.invalidateQueries({ queryKey: qk.followingFeed(uid) })
    },
  })
}

export function useToggleBlock(target: string) {
  const { user } = useSession()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (blocked: boolean) => {
      await requireServer(user.uid)
      await setBlocked(user.uid, target, blocked)
    },
    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: qk.blocks(user.uid) }),
        qc.invalidateQueries({ queryKey: qk.following(user.uid) }),
        qc.invalidateQueries({ queryKey: ['followCounts'] }),
      ]),
  })
}

export function useReport() {
  const { user } = useSession()
  return useMutation({
    mutationFn: (r: { type: 'outfit' | 'user'; id: string; reason: ReportReason }) =>
      report(user.uid, r.type, r.id, r.reason),
  })
}
