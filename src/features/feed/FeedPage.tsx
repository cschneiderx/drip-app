import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Bell, Bookmark, Heart, RotateCcw, Sparkles, Users, X } from 'lucide-react'
import { Button, buttonStyles, EmptyState, ErrorState, Skeleton, usePageTitle } from '../../components/ui'
import { APP_NAME } from '../../config'
import { track } from '../../lib/analytics'
import { errorMessage } from '../../lib/errors'
import { photoQuery } from '../../lib/photos'
import { cn } from '../../lib/cn'
import { toast } from '../../lib/toast'
import { isOutfitTag, OUTFIT_TAGS, type Outfit, type OutfitTag } from '../../types'
import { useLoginPrompt } from '../auth/LoginPrompt'
import { useViewer } from '../auth/session'
import { useNotifications } from '../notifications/hooks'
import { useBlocks, useFollowing } from '../social/hooks'
import { useFeed, useFollowingFeed, useLikedIds, useSavedIds, useToggleLike, useToggleSave } from '../outfits/hooks'
import { buildDeck } from './deck'
import { NextCardPreview, SwipeCard, type Decision, type SwipeCardHandle } from './SwipeCard'
import { usePassed } from './usePassed'

interface HistoryEntry {
  outfit: Outfit
  decision: Decision
}

const EMPTY: Set<string> = new Set()

export default function FeedPage() {
  const { uid } = useViewer()
  // troca de conta recomeça a pilha do zero
  return <Feed key={uid} uid={uid} />
}

function Feed({ uid }: { uid: string }) {
  usePageTitle(APP_NAME)
  const guest = !uid
  const prompt = useLoginPrompt()
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const rawTag = params.get('estilo')
  const tag: OutfitTag | null = isOutfitTag(rawTag) ? rawTag : null

  const onlyFollowing = params.has('seguindo') && !guest

  const following = useFollowing(onlyFollowing)
  const blocks = useBlocks()
  const { hasUnread } = useNotifications()
  const tagFeed = useFeed(tag, !onlyFollowing)
  const followingFeed = useFollowingFeed(following.data, onlyFollowing)
  const feed = onlyFollowing ? followingFeed : tagFeed
  const likes = useLikedIds()
  const saves = useSavedIds()
  const passed = usePassed(uid)
  const toggleLike = useToggleLike()
  const toggleSave = useToggleSave()

  const cardRef = useRef<SwipeCardHandle>(null)
  const stack = useRef<HTMLElement>(null)
  const [history, setHistory] = useState<HistoryEntry[]>([])

  // Sem curtidas e bloqueios, a pilha mostraria looks já curtidos ou de gente bloqueada
  const needed = [feed, ...(guest ? [] : [likes, blocks]), ...(onlyFollowing ? [following] : [])]
  const failed = needed.find((q) => q.isLoadingError)
  const loading = !failed && needed.some((q) => q.isPending)
  const ready = !failed && !loading
  const retry = () => needed.forEach((q) => q.isLoadingError && void q.refetch())

  const { blocked } = blocks
  const liked = likes.data ?? EMPTY
  const all = useMemo(() => feed.data?.pages.flatMap((p) => p.items) ?? [], [feed.data])
  const deck = useMemo(
    () => (ready ? buildDeck(all, { me: uid, liked, passed: passed.ids, blocked }) : []),
    [ready, all, uid, liked, passed.ids, blocked],
  )
  const current = deck[0]
  const next = deck[1]
  const isSaved = !!current && (saves.data ?? []).includes(current.id)

  // Busca a próxima página antes do baralho acabar
  const { hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } = feed
  useEffect(() => {
    // se falhou, só tenta de novo quando a pessoa pedir ou a internet voltar
    if (ready && deck.length < 4 && hasNextPage && !isFetchingNextPage && !isFetchNextPageError) void fetchNextPage()
  }, [ready, deck.length, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage])

  // Pré-carrega as próximas imagens
  useEffect(() => {
    // só a capa dos próximos: cada foto conta na cota grátis de leituras
    deck.slice(1, 4).forEach((o) => o.images[0] && void qc.prefetchQuery(photoQuery(o.images[0])))
  }, [deck, qc])

  useEffect(() => track('view_feed'), [])

  const canDecide = useCallback(
    (decision: Decision) => {
      if (decision === 'pass' || !guest || !current) return true
      prompt({ title: 'Entre para curtir este look', like: current })
      return false
    },
    [current, guest, prompt],
  )

  const decide = useCallback(
    (decision: Decision) => {
      if (!current) return
      const outfit = current
      track(decision === 'like' ? 'swipe_like' : 'swipe_pass')
      if (decision === 'like') {
        toggleLike.mutate(
          { outfit, liked: true },
          // like rejeitado: o card volta à pilha, então não há o que desfazer
          { onError: () => setHistory((h) => h.filter((e) => e.outfit.id !== outfit.id)) },
        )
      } else passed.add(outfit.id)
      setHistory((h) => [...h.slice(-19), { outfit, decision }])
      // o que tinha o foco vai sumir (o card) ou desligar (os botões, no último look): ele fica na pilha
      if (!next || document.activeElement?.closest('article')) stack.current?.focus()
    },
    [current, next, passed, toggleLike],
  )

  const undo = useCallback(() => {
    const last = history.at(-1)
    if (!last) return
    if (last.decision === 'like') toggleLike.mutate({ outfit: last.outfit, liked: false })
    else passed.remove(last.outfit.id)
    setHistory((h) => h.slice(0, -1))
    if (history.length === 1) stack.current?.focus() // o botão vai desligar
  }, [history, passed, toggleLike])

  const save = useCallback(() => {
    if (!current) return
    if (guest) return prompt({ title: 'Entre para salvar este look', save: current })
    toggleSave.mutate({ outfit: current, saved: !isSaved })
    if (!isSaved) toast.save('Salvo na coleção')
  }, [current, guest, isSaved, prompt, toggleSave])

  // Atalhos de teclado (desktop). Sem letras: elas disparariam sozinhas para quem dita por voz (WCAG 2.1.4)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      // segurar a tecla não decide vários looks, e Alt+← continua sendo o voltar do navegador
      if (e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return
      if (document.querySelector('dialog[open]')) return
      // nas listas de estilos e do menu, as setas são de quem está nelas
      if (e.target instanceof Element && e.target.closest('input, textarea, nav')) return
      if (e.key === 'ArrowRight') cardRef.current?.swipe('like')
      else if (e.key === 'ArrowLeft') cardRef.current?.swipe('pass')
      else if (e.key === 'ArrowDown') save()
      else if (e.key === 'Backspace') undo()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [save, undo])

  const showFollowing = () => {
    if (guest) return prompt({ title: 'Entre para seguir pessoas' })
    setHistory([])
    setParams({ seguindo: '1' }, { replace: true })
  }

  const setTag = (value: OutfitTag | null) => {
    setHistory([])
    setParams(value ? { estilo: value } : {}, { replace: true })
  }

  const lookForMore = async () => {
    const { isError, error } = await feed.refetch()
    if (isError) toast.error(errorMessage(error))
  }

  const exhausted = ready && !current && !hasNextPage && !isFetchingNextPage
  const nothingPosted = exhausted && !onlyFollowing && all.filter((o) => o.uploaderId !== uid).length === 0

  return (
    <div className="pt-safe flex h-full flex-col">
      <header className="flex shrink-0 items-center justify-between px-5 pt-5 pb-3">
        <h1 className="font-display text-2xl font-bold tracking-tight">{APP_NAME}</h1>
        {guest ? (
          <Button className="px-4 py-2" onClick={() => prompt({ title: `Entre no ${APP_NAME}` })}>
            Entrar
          </Button>
        ) : (
          <Link
            to="/notifications"
            aria-label={hasUnread ? 'Notificações (há novas)' : 'Notificações'}
            className="relative flex size-10 items-center justify-center rounded-full bg-neutral-100 text-neutral-700 after:absolute after:-inset-0.5"
          >
            <Bell size={18} />
            {hasUnread && <span className="absolute top-2 right-2.5 size-2 rounded-full bg-red-500" />}
          </Link>
        )}
      </header>

      <nav aria-label="Filtrar por estilo" className="scrollbar-none -mt-2 -mb-1 flex shrink-0 gap-2 overflow-x-auto px-4 pt-2 pb-3">
        <TagChip active={!tag && !onlyFollowing} onClick={() => setTag(null)}>
          todos
        </TagChip>
        <TagChip active={onlyFollowing} onClick={showFollowing}>
          seguindo
        </TagChip>
        {OUTFIT_TAGS.map((t) => (
          <TagChip key={t} active={tag === t} onClick={() => setTag(t)}>
            {t}
          </TagChip>
        ))}
      </nav>

      <p role="status" className="sr-only">
        {current
          ? `Look de @${current.uploaderUsername}${current.description && `: ${current.description}`}`
          : exhausted && 'Não há mais looks aqui.'}
      </p>

      {/* sem min-h-0: com letra grande ou janela baixa, a tela rola em vez de um texto cobrir o outro */}
      <section
        ref={stack}
        tabIndex={-1}
        aria-label="Looks"
        className={cn('relative flex-1 px-4 pt-1 outline-none', current && 'min-h-60')}
      >
        {failed ? (
          <ErrorState error={failed.error} onRetry={retry} className="h-full" />
        ) : ready && !current && isFetchNextPageError && !isFetchingNextPage ? (
          <ErrorState error={feed.error} onRetry={() => void fetchNextPage()} className="h-full" />
        ) : loading || (!current && !exhausted) ? (
          <Skeleton className="size-full rounded-3xl" />
        ) : exhausted && onlyFollowing && all.length === 0 ? (
          <EmptyState
            icon={Users}
            title={following.data?.length ? 'Nenhum look deles ainda' : 'Você ainda não segue ninguém'}
            description="Abra o perfil de quem tem um estilo que você gosta e toque em Seguir."
            action={<Button onClick={() => setTag(null)}>Ver todos os looks</Button>}
            className="h-full"
          />
        ) : nothingPosted ? (
          <EmptyState
            icon={Sparkles}
            title={tag ? `Nada de ${tag} ainda` : 'Nenhum look por aqui ainda'}
            description="Seja a primeira pessoa a postar um outfit."
            action={
              <Link to="/upload" className={buttonStyles()}>
                Postar outfit
              </Link>
            }
            className="h-full"
          />
        ) : exhausted ? (
          <EmptyState
            icon={RotateCcw}
            title="Você viu tudo!"
            description={tag ? `Acabaram os looks de ${tag}.` : 'Volte mais tarde para ver novos looks.'}
            action={
              <div className="flex flex-col gap-2">
                {passed.ids.size > 0 && (
                  <button type="button" className={buttonStyles()} onClick={passed.clear}>
                    Rever os que passei
                  </button>
                )}
                {(tag || onlyFollowing) && (
                  <button type="button" className={buttonStyles('secondary')} onClick={() => setTag(null)}>
                    {tag ? 'Ver todos os estilos' : 'Ver todos os looks'}
                  </button>
                )}
                {!tag && !onlyFollowing && (
                  <Button variant="secondary" loading={feed.isFetching} onClick={() => void lookForMore()}>
                    Procurar novos looks
                  </Button>
                )}
              </div>
            }
            className="h-full"
          />
        ) : (
          current && (
            <div className="relative size-full">
              {next && <NextCardPreview key={next.id} outfit={next} />}
              <SwipeCard
                key={current.id}
                ref={cardRef}
                outfit={current}
                canDecide={canDecide}
                onDecision={decide}
                onOpen={() => navigate(`/outfit/${current.id}`)}
              />
            </div>
          )
        )}
      </section>

      <div className="flex shrink-0 items-center justify-center gap-4 py-4">
        <ActionButton label="Desfazer" shortcut="Backspace" hint="⌫" onClick={undo} disabled={history.length === 0} small>
          <RotateCcw size={18} className="text-amber-500" />
        </ActionButton>
        <ActionButton label="Passar" shortcut="ArrowLeft" hint="←" onClick={() => cardRef.current?.swipe('pass')} disabled={!current}>
          <X size={26} strokeWidth={2.5} className="text-pass" />
        </ActionButton>
        <ActionButton label="Curtir" shortcut="ArrowRight" hint="→" onClick={() => cardRef.current?.swipe('like')} disabled={!current}>
          <Heart size={26} strokeWidth={2.5} className="text-like" />
        </ActionButton>
        <ActionButton
          label={isSaved ? 'Remover dos salvos' : 'Salvar'}
          shortcut="ArrowDown"
          hint="↓"
          onClick={save}
          disabled={!current}
          small
          active={isSaved}
        >
          <Bookmark size={18} className={isSaved ? 'fill-white text-white' : 'text-neutral-600'} />
        </ActionButton>
      </div>
    </div>
  )
}

function TagChip({ active, onClick, children }: { active: boolean; onClick: () => void; children: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={cn(
        'relative shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition after:absolute after:-inset-x-1 after:-inset-y-[7px]',
        active ? 'border-neutral-900 bg-neutral-900 text-white' : 'border-neutral-200 bg-white text-neutral-500',
      )}
    >
      {children}
    </button>
  )
}

function ActionButton({
  label,
  shortcut,
  hint,
  onClick,
  disabled,
  small,
  active,
  children,
}: {
  label: string
  /** tecla, para o leitor de tela; `hint` é como ela aparece na dica do mouse */
  shortcut: string
  hint: string
  onClick: () => void
  disabled?: boolean
  small?: boolean
  active?: boolean
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      aria-label={label}
      aria-keyshortcuts={shortcut}
      title={`${label} (${hint})`}
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'flex items-center justify-center rounded-full border shadow-md transition active:scale-90 disabled:opacity-30 disabled:shadow-none',
        small ? 'size-11' : 'size-15',
        active ? 'border-neutral-900 bg-neutral-900' : 'border-neutral-200 bg-white',
      )}
    >
      {children}
    </button>
  )
}
