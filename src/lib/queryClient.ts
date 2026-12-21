import { MutationCache, QueryClient } from '@tanstack/react-query'
import { errorMessage } from './errors'
import { toast } from './toast'

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 10 * 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
  // Toda mutation que falhar mostra um toast (a menos que peça silêncio via meta)
  mutationCache: new MutationCache({
    onError: (error, _vars, _ctx, mutation) => {
      if (mutation.meta?.silent) return
      toast.error(errorMessage(error))
    },
  }),
})
