import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut, type User } from 'firebase/auth'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { track } from '../../lib/analytics'
import { auth, googleProvider } from '../../lib/firebase'
import { errorCode } from '../../lib/errors'
import { qk } from '../../lib/queryKeys'
import { isDeleting } from '../account/pending'
import { adoptGuestPassed } from '../feed/usePassed'
import { ensureProfile, getProfile } from '../profile/api'
import type { UserProfile } from '../../types'

type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'ready'; user: User; profile: UserProfile }
  | { status: 'deleting'; user: User }
  | { status: 'error'; user: User; error: unknown }

interface AuthContextValue {
  state: AuthState
  signIn: () => Promise<void>
  signOut: () => Promise<void>
  retry: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [state, setState] = useState<AuthState>({ status: 'loading' })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let current = 0
    return onAuthStateChanged(auth, async (user) => {
      const token = ++current
      if (!user) {
        queryClient.clear()
        setState({ status: 'signedOut' })
        return
      }
      // antes de ensureProfile, que recriaria o perfil já apagado
      if (isDeleting(user.uid)) {
        setState({ status: 'deleting', user })
        return
      }
      setState({ status: 'loading' })
      try {
        const { profile, created } = await ensureProfile(user)
        if (token !== current) return
        if (created) track('sign_up')
        adoptGuestPassed(user.uid)
        queryClient.setQueryData(qk.profile(user.uid), profile)
        setState({ status: 'ready', user, profile })
      } catch (error) {
        console.error('Falha ao carregar perfil', error)
        if (token === current) setState({ status: 'error', user, error })
      }
    })
  }, [queryClient, attempt])

  const signIn = useCallback(async () => {
    try {
      await signInWithPopup(auth, googleProvider)
      track('login')
    } catch (error) {
      const code = errorCode(error)
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return
      // Navegadores que bloqueiam popup (alguns in-app browsers / iOS): usa redirect
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        await signInWithRedirect(auth, googleProvider)
        return
      }
      throw error
    }
  }, [])

  const logout = useCallback(() => signOut(auth), [])
  const retry = useCallback(() => setAttempt((n) => n + 1), [])

  const value = useMemo(() => ({ state, signIn, signOut: logout, retry }), [state, signIn, logout, retry])
  return <AuthContext value={value}>{children}</AuthContext>
}

export function useAuth(): AuthContextValue {
  const ctx = use(AuthContext)
  if (!ctx) throw new Error('useAuth precisa estar dentro de <AuthProvider>')
  return ctx
}

/** Quem está vendo: pessoa logada, ou visitante (tudo nulo e `uid` vazio). */
export function useViewer(): { user: User | null; profile: UserProfile | null; uid: string } {
  const { state } = useAuth()
  const ready = state.status === 'ready' ? state : null
  const uid = ready?.user.uid ?? ''
  const { data } = useQuery({
    queryKey: qk.profile(uid),
    queryFn: async () => (await getProfile(uid)) ?? ready!.profile,
    initialData: ready?.profile,
    enabled: !!ready,
  })
  if (!ready) return { user: null, profile: null, uid: '' }
  return { user: ready.user, profile: data ?? ready.profile, uid: ready.user.uid }
}

/** Como useViewer, mas para telas que só existem com login. */
export function useSession(): { user: User; profile: UserProfile } {
  const { user, profile } = useViewer()
  if (!user || !profile) throw new Error('useSession usado fora de uma rota autenticada')
  return { user, profile }
}
