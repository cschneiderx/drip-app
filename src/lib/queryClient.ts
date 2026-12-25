import { MutationCache, onlineManager, QueryClient, type QueryKey } from '@tanstack/react-query'
import { errorMessage } from './errors'
import { toast } from './toast'

// O React Query só percebe a queda da internet com o app aberto; aqui, também quando ele já abre sem
if (typeof navigator !== 'undefined' && navigator.onLine === false) onlineManager.setOnline(false)

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60_000, // cada releitura conta na cota grátis; o que a pessoa muda já atualiza a tela na hora
      gcTime: 10 * 60_000,
      retry: 1,
      refetchOnWindowFocus: false,
      // sem internet, tenta mesmo assim: vem o que está guardado no aparelho ou um erro. O padrão espera para sempre
      networkMode: 'always',
      refetchOnReconnect: true,
    },
    mutations: { networkMode: 'always' },
  },
  // Toda mutation que falhar mostra um toast (a menos que peça silêncio via meta)
  mutationCache: new MutationCache({
    onError: (error, _vars, _ctx, mutation) => {
      if (mutation.meta?.silent) return
      toast.error(errorMessage(error))
    },
  }),
})

/**
 * A lista não carregou: avisa, busca de novo e devolve true, para a ação não gravar às cegas.
 * Lê o estado na hora: a tela só redesenha pelos campos que usa, e pode não saber que houve erro.
 */
export function reloadIfMissing(queryKey: QueryKey): boolean {
  const state = queryClient.getQueryState(queryKey)
  if (state?.status !== 'error' || state.data !== undefined) return false
  toast.error(errorMessage(state.error))
  void queryClient.refetchQueries({ queryKey, exact: true })
  return true
}
