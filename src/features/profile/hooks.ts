import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '../../lib/queryKeys'
import { useSession } from '../auth/session'
import { getProfile, updateProfile, type ProfilePatch } from './api'

export function useProfile(uid: string) {
  return useQuery({ queryKey: qk.profile(uid), queryFn: () => getProfile(uid) })
}

export function useUpdateProfile() {
  const { profile } = useSession()
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (patch: ProfilePatch) => updateProfile(profile, patch),
    onSuccess: (next) => {
      qc.setQueryData(qk.profile(next.uid), next)
      // nome do autor é desnormalizado nos posts
      void qc.invalidateQueries({ queryKey: qk.outfits })
    },
  })
}
