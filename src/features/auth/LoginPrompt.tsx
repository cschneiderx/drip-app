import { createContext, use, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useQueryClient, type QueryKey } from '@tanstack/react-query'
import { X } from 'lucide-react'
import { IconButton } from '../../components/ui'
import { track } from '../../lib/analytics'
import { errorMessage } from '../../lib/errors'
import { qk } from '../../lib/queryKeys'
import { toast } from '../../lib/toast'
import type { Outfit } from '../../types'
import { fetchLikedIds, setLike, setSaved } from '../outfits/api'
import { fetchFollowing, setFollow } from '../social/api'
import { GoogleButton } from './GoogleButton'
import { useAuth } from './session'

/** O que a pessoa queria fazer quando pedimos login — concluímos logo depois. */
export interface LoginIntent {
  title: string
  like?: Outfit
  save?: Outfit
  /** uid de quem a pessoa queria seguir */
  follow?: string
}

const PromptContext = createContext<((intent: LoginIntent) => void) | null>(null)

export function LoginPromptProvider({ children }: { children: ReactNode }) {
  const { state } = useAuth()
  const qc = useQueryClient()
  const dialog = useRef<HTMLDialogElement>(null)
  const pending = useRef<LoginIntent | null>(null)
  const [title, setTitle] = useState('')

  const prompt = useCallback((intent: LoginIntent) => {
    pending.current = intent
    setTitle(intent.title)
    track('login_prompt_shown')
    if (!dialog.current?.open) dialog.current?.showModal()
  }, [])

  useEffect(() => {
    if (state.status === 'error' || state.status === 'deleting') dialog.current?.close()
    if (state.status !== 'ready') return
    const intent = pending.current
    pending.current = null
    dialog.current?.close()
    if (!intent) return
    const { profile } = state
    // Cancela antes: se a tela ainda estiver na primeira busca, ela traria a lista de antes da ação
    const refresh = async (queryKey: QueryKey) => {
      await qc.cancelQueries({ queryKey })
      await qc.invalidateQueries({ queryKey })
    }
    const finish = async () => {
      if (intent.like && intent.like.uploaderId !== profile.uid) {
        const liked = await fetchLikedIds(profile.uid)
        if (!liked.has(intent.like.id)) {
          await setLike(profile, intent.like, true)
          track('swipe_like')
        }
        await Promise.all([refresh(qk.likes(profile.uid)), refresh(qk.outfit(intent.like.id))]) // lista e contador
        toast.like('Curtido!')
      }
      if (intent.save) {
        await setSaved(profile.uid, intent.save.id, true)
        track('save')
        await refresh(qk.saves(profile.uid))
        toast.save('Salvo na coleção')
      }
      if (intent.follow && intent.follow !== profile.uid) {
        const following = await fetchFollowing(profile.uid)
        if (!following.includes(intent.follow)) {
          await setFollow(profile, intent.follow, true)
          track('follow')
        }
        await Promise.all([
          refresh(qk.following(profile.uid)),
          refresh(qk.followCounts(intent.follow)),
          refresh(qk.followingFeed(profile.uid)),
        ])
        toast.success('Seguindo!')
      }
    }
    finish().catch((error: unknown) => toast.error(errorMessage(error)))
  }, [state, qc])

  return (
    <PromptContext value={prompt}>
      {children}
      <dialog
        ref={dialog}
        aria-labelledby="login-title"
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        onClose={() => {
          if (state.status !== 'loading') pending.current = null
        }}
        className="mx-auto mt-auto mb-0 w-full max-w-md rounded-t-3xl bg-white p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] shadow-2xl backdrop:bg-black/50 sm:mb-auto sm:rounded-3xl"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2 id="login-title" className="font-display text-2xl font-bold">
              {title}
            </h2>
            <p className="mt-1 text-sm text-neutral-500">É grátis e leva poucos segundos.</p>
          </div>
          <IconButton label="Fechar" icon={X} onClick={() => dialog.current?.close()} />
        </div>
        <GoogleButton />
        <p className="mt-4 text-center text-xs leading-relaxed text-neutral-500">
          Ao continuar, você confirma que tem 18 anos ou mais e aceita os{' '}
          <Link to="/termos" onClick={() => dialog.current?.close()} className="underline">
            termos de uso
          </Link>{' '}
          e a{' '}
          <Link to="/privacidade" onClick={() => dialog.current?.close()} className="underline">
            política de privacidade
          </Link>
          .
        </p>
      </dialog>
    </PromptContext>
  )
}

export function useLoginPrompt() {
  const prompt = use(PromptContext)
  if (!prompt) throw new Error('useLoginPrompt precisa estar dentro de <LoginPromptProvider>')
  return prompt
}
