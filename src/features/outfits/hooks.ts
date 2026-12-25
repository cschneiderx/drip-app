import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { DocumentSnapshot } from 'firebase/firestore'
import { requireServer } from '../../lib/firestore'
import { qk } from '../../lib/queryKeys'
import { track } from '../../lib/analytics'
import { useSession, useViewer } from '../auth/session'
import type { Outfit, OutfitTag } from '../../types'
import {
  createOutfit,
  deleteOutfit,
  fetchFeedPage,
  fetchFollowingPage,
  fetchLikedIds,
  fetchOutfit,
  fetchOutfitsByIds,
  fetchSavedIds,
  fetchUserOutfits,
  setLike,
  setSaved,
  type NewOutfit,
} from './api'
import { findCachedOutfit, patchOutfit, removeOutfit } from './cache'

// ---------- leitura ----------

// Buscar o feed de novo relê todas as páginas já abertas. Quem quer novidade antes usa "Procurar novos looks".
const FEED_STALE = 30 * 60_000

export function useFeed(tag: OutfitTag | null, enabled = true) {
  return useInfiniteQuery({
    enabled,
    queryKey: qk.feed(tag),
    staleTime: FEED_STALE,
    queryFn: ({ pageParam }) => fetchFeedPage(tag, pageParam),
    initialPageParam: null as DocumentSnapshot | null,
    getNextPageParam: (last) => last.cursor,
  })
}

export function useFollowingFeed(following: string[] | undefined, enabled: boolean) {
  const { uid } = useViewer()
  return useInfiniteQuery({
    queryKey: qk.followingFeed(uid),
    staleTime: FEED_STALE,
    queryFn: ({ pageParam }) => fetchFollowingPage(following ?? [], pageParam),
    initialPageParam: null as DocumentSnapshot | null,
    getNextPageParam: (last) => last.cursor,
    enabled: enabled && !!uid && !!following,
  })
}

export function useUserOutfits(uid: string) {
  return useQuery({ queryKey: qk.userOutfits(uid), queryFn: () => fetchUserOutfits(uid) })
}

export function useOutfit(id: string) {
  const qc = useQueryClient()
  return useQuery({
    queryKey: qk.outfit(id),
    queryFn: () => fetchOutfit(id),
    placeholderData: () => findCachedOutfit(qc, id),
  })
}

export function useLikedIds() {
  const { uid } = useViewer()
  return useQuery({ queryKey: qk.likes(uid), queryFn: () => fetchLikedIds(uid), staleTime: Infinity, enabled: !!uid })
}

export function useSavedIds() {
  const { uid } = useViewer()
  return useQuery({ queryKey: qk.saves(uid), queryFn: () => fetchSavedIds(uid), staleTime: Infinity, enabled: !!uid })
}

export function useSavedOutfits() {
  const { user } = useSession()
  const qc = useQueryClient()
  return useQuery({
    queryKey: qk.savedOutfits(user.uid),
    queryFn: async () => {
      const ids = await qc.ensureQueryData({ queryKey: qk.saves(user.uid), queryFn: () => fetchSavedIds(user.uid) })
      return fetchOutfitsByIds(ids)
    },
  })
}

// ---------- mutations (otimistas) ----------

export function useToggleLike() {
  const { profile, uid } = useViewer()
  const qc = useQueryClient()
  const key = qk.likes(uid)

  return useMutation({
    mutationFn: async ({ outfit, liked }: { outfit: Outfit; liked: boolean }) => {
      if (profile) await setLike(profile, outfit, liked)
    },
    onMutate: async ({ outfit, liked }) => {
      await qc.cancelQueries({ queryKey: key })
      const previous = qc.getQueryData<Set<string>>(key)
      qc.setQueryData<Set<string>>(key, (ids) => {
        const next = new Set(ids)
        if (liked) next.add(outfit.id)
        else next.delete(outfit.id)
        return next
      })
      patchOutfit(qc, outfit.id, (o) => ({ ...o, likes: Math.max(0, o.likes + (liked ? 1 : -1)) }))
      return { previous }
    },
    onError: (_error, { outfit, liked }, context) => {
      qc.setQueryData(key, context?.previous)
      patchOutfit(qc, outfit.id, (o) => ({ ...o, likes: Math.max(0, o.likes + (liked ? -1 : 1)) }))
    },
  })
}

export function useToggleSave() {
  const { uid } = useViewer()
  const qc = useQueryClient()
  const idsKey = qk.saves(uid)
  const outfitsKey = qk.savedOutfits(uid)

  return useMutation({
    mutationFn: async ({ outfit, saved }: { outfit: Outfit; saved: boolean }) => {
      if (!uid) return
      await setSaved(uid, outfit.id, saved)
      if (saved) track('save')
    },
    onMutate: async ({ outfit, saved }) => {
      await qc.cancelQueries({ queryKey: idsKey })
      const previousIds = qc.getQueryData<string[]>(idsKey)
      const previousOutfits = qc.getQueryData<Outfit[]>(outfitsKey)
      // se a lista ainda não chegou, não inventa uma só com este look: busca de novo no fim
      if (previousIds) {
        qc.setQueryData<string[]>(idsKey, (ids = []) =>
          saved ? [outfit.id, ...ids.filter((id) => id !== outfit.id)] : ids.filter((id) => id !== outfit.id),
        )
      }
      if (previousOutfits) {
        qc.setQueryData<Outfit[]>(outfitsKey, (list = []) =>
          saved ? [outfit, ...list.filter((o) => o.id !== outfit.id)] : list.filter((o) => o.id !== outfit.id),
        )
      }
      return { previousIds, previousOutfits }
    },
    onError: (_error, _vars, context) => {
      qc.setQueryData(idsKey, context?.previousIds)
      qc.setQueryData(outfitsKey, context?.previousOutfits)
    },
    onSettled: (_data, _error, _vars, context) => {
      if (!context?.previousIds) void qc.invalidateQueries({ queryKey: idsKey })
    },
  })
}

export function useCreateOutfit() {
  const { profile } = useSession()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async ({ input, onProgress }: { input: NewOutfit; onProgress?: (f: number) => void }) => {
      await requireServer(profile.uid)
      return createOutfit(profile, input, onProgress)
    },
    onMutate: () => track('upload_started'),
    onSuccess: () => {
      track('upload_completed')
      return qc.invalidateQueries({ queryKey: qk.outfits })
    },
  })
}

export function useDeleteOutfit() {
  const { uid } = useViewer()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (outfit: Outfit) => {
      await requireServer(uid)
      await deleteOutfit(outfit)
    },
    onSuccess: (_data, outfit) => {
      removeOutfit(qc, outfit.id)
      qc.setQueryData<string[]>(qk.saves(uid), (ids) => ids?.filter((id) => id !== outfit.id))
      qc.removeQueries({ queryKey: qk.outfit(outfit.id) })
    },
  })
}
