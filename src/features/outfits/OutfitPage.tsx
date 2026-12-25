import { useRef, useState } from 'react'
import { useReducedMotion } from 'motion/react'
import { Link, useNavigate, useParams } from 'react-router'
import { Bookmark, ChevronLeft, ChevronRight, Heart, SearchX, Share2, Trash2 } from 'lucide-react'
import { ConfirmDialog } from '../../components/ConfirmDialog'
import { Photo } from '../../components/Photo'
import { buttonStyles, EmptyState, ErrorState, IconButton, PageHeader, Skeleton, UserChip } from '../../components/ui'
import { cn } from '../../lib/cn'
import { formatCount, plural, timeAgo } from '../../lib/format'
import { reloadIfMissing } from '../../lib/queryClient'
import { qk } from '../../lib/queryKeys'
import { shareLink } from '../../lib/share'
import { toast } from '../../lib/toast'
import type { Outfit } from '../../types'
import { useLoginPrompt } from '../auth/LoginPrompt'
import { useViewer } from '../auth/session'
import { SafetyMenu } from '../social/SafetyMenu'
import { useDeleteOutfit, useLikedIds, useOutfit, useSavedIds, useToggleLike, useToggleSave } from './hooks'

export default function OutfitPage() {
  const { id = '' } = useParams()
  const outfit = useOutfit(id)

  return (
    <div className="min-h-full pb-8">
      <PageHeader back tabTitle="Outfit" title={outfit.data ? `@${outfit.data.uploaderUsername}` : 'Outfit'} />
      {outfit.isPending ? (
        <div className="space-y-4 p-4">
          <Skeleton className="aspect-[3/4] w-full rounded-3xl" />
          <Skeleton className="h-4 w-2/3" />
        </div>
      ) : outfit.isLoadingError ? (
        <ErrorState error={outfit.error} onRetry={() => void outfit.refetch()} />
      ) : !outfit.data ? (
        <EmptyState
          icon={SearchX}
          title="Outfit não encontrado"
          description="Ele pode ter sido apagado."
          action={
            <Link to="/feed" className={buttonStyles()}>
              Explorar o feed
            </Link>
          }
        />
      ) : (
        <OutfitDetail outfit={outfit.data} />
      )}
    </div>
  )
}

function OutfitDetail({ outfit }: { outfit: Outfit }) {
  const { uid } = useViewer()
  const prompt = useLoginPrompt()
  const navigate = useNavigate()
  const likes = useLikedIds()
  const saves = useSavedIds()
  const toggleLike = useToggleLike()
  const toggleSave = useToggleSave()
  const remove = useDeleteOutfit()
  const [confirming, setConfirming] = useState(false)

  const liked = likes.data?.has(outfit.id) ?? false
  const saved = saves.data?.includes(outfit.id) ?? false
  const mine = outfit.uploaderId === uid

  return (
    <article>
      <Carousel images={outfit.images} alt={outfit.description} />

      <div className="flex flex-wrap items-center gap-2 px-4 pt-4">
        <button
          type="button"
          onClick={() => {
            if (!uid) prompt({ title: 'Entre para curtir este look', like: outfit })
            else if (!reloadIfMissing(qk.likes(uid))) toggleLike.mutate({ outfit, liked: !liked })
          }}
          aria-label={`Curtir, ${plural(outfit.likes, 'curtida')}`}
          aria-pressed={liked}
          disabled={mine || (!!uid && likes.isPending)}
          className={cn(
            'relative flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-semibold transition after:absolute after:-inset-1 active:scale-95 disabled:opacity-60',
            liked ? 'border-like bg-like text-white' : 'border-neutral-200',
          )}
        >
          <Heart size={16} className={liked ? 'fill-white' : 'text-like'} />
          {formatCount(outfit.likes)}
        </button>
        <IconButton
          label={saved ? 'Remover dos salvos' : 'Salvar'}
          icon={Bookmark}
          onClick={() => {
            if (!uid) prompt({ title: 'Entre para salvar este look', save: outfit })
            else if (!reloadIfMissing(qk.saves(uid))) toggleSave.mutate({ outfit, saved: !saved })
          }}
          className={saved ? '[&_svg]:fill-neutral-900' : undefined}
        />
        <IconButton label="Compartilhar" icon={Share2} onClick={() => void shareLink(`/outfit/${outfit.id}`, outfit.description)} />
        {!mine && (
          <SafetyMenu
            type="outfit"
            targetId={outfit.id}
            ownerId={outfit.uploaderId}
            ownerUsername={outfit.uploaderUsername}
          />
        )}
        {mine && (
          <IconButton
            label="Apagar outfit"
            icon={Trash2}
            onClick={() => setConfirming(true)}
            className="ml-auto text-red-500"
          />
        )}
      </div>

      <div className="space-y-3 px-4 pt-4">
        <div className="flex items-center justify-between gap-3">
          <UserChip uid={outfit.uploaderId} username={outfit.uploaderUsername} photoURL={outfit.uploaderPhotoURL} />
          {outfit.createdAt > 0 && <time className="shrink-0 text-xs text-neutral-500">{timeAgo(outfit.createdAt)}</time>}
        </div>
        {outfit.description && <p className="font-display text-lg leading-snug italic">{outfit.description}</p>}
        {outfit.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {outfit.tags.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => navigate(`/feed?estilo=${encodeURIComponent(tag)}`)}
                className="rounded-full border border-neutral-200 px-2.5 py-1 text-[0.6875rem] font-semibold tracking-wider text-neutral-500 uppercase"
              >
                {tag}
              </button>
            ))}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={confirming}
        title="Apagar outfit?"
        description="As fotos serão removidas e isso não pode ser desfeito."
        confirmLabel="Apagar"
        danger
        loading={remove.isPending}
        onClose={() => setConfirming(false)}
        onConfirm={() =>
          remove.mutate(outfit, {
            onSuccess: () => {
              toast.success('Outfit apagado')
              navigate('/profile', { replace: true })
            },
          })
        }
      />
    </article>
  )
}

function Carousel({ images, alt }: { images: string[]; alt: string }) {
  const [index, setIndex] = useState(0)
  const scroller = useRef<HTMLDivElement>(null)
  const reduceMotion = useReducedMotion()
  const many = images.length > 1
  const scrollTo = (i: number) => {
    const el = scroller.current
    if (!el) return
    el.scrollTo({ left: i * el.clientWidth, behavior: reduceMotion ? 'auto' : 'smooth' })
    // na primeira e na última foto a seta some: o foco fica nas fotos, que rolam com ← →
    if (i === 0 || i === images.length - 1) el.focus({ preventScroll: true })
  }

  return (
    <div className="relative mx-4 mt-4 overflow-hidden rounded-3xl bg-neutral-900 outline-offset-2 outline-neutral-900 has-[[role=group]:focus-visible]:outline-2">
      <div
        ref={scroller}
        {...(many && { role: 'group', 'aria-label': 'Fotos do look', tabIndex: 0 })}
        className="scrollbar-none flex aspect-[3/4] snap-x snap-mandatory overflow-x-auto"
        onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
      >
        {images.map((src, i) => (
          <Photo
            key={src}
            src={src}
            alt={i === 0 ? alt || 'Outfit' : `${alt || 'Outfit'} — foto ${i + 1}`}
            className="size-full shrink-0 snap-center object-cover"
            decoding="async"
          />
        ))}
      </div>
      {many && (
        <>
          <p aria-live="polite" className="sr-only">
            Foto {index + 1} de {images.length}
          </p>
          <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center gap-1.5">
            {images.map((_, i) => (
              <span
                key={i}
                className={cn('h-1.5 rounded-full transition-all', i === index ? 'w-5 bg-white' : 'w-1.5 bg-white/50')}
              />
            ))}
          </div>
          <NavArrow side="left" hidden={index === 0} onClick={() => scrollTo(index - 1)} />
          <NavArrow side="right" hidden={index === images.length - 1} onClick={() => scrollTo(index + 1)} />
        </>
      )}
    </div>
  )
}

function NavArrow({
  side,
  hidden,
  onClick,
}: {
  side: 'left' | 'right'
  hidden: boolean
  onClick: () => void
}) {
  if (hidden) return null
  const Icon = side === 'left' ? ChevronLeft : ChevronRight
  return (
    <button
      type="button"
      aria-label={side === 'left' ? 'Foto anterior' : 'Próxima foto'}
      onClick={onClick}
      className={cn(
        'focus-photo absolute top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 text-white backdrop-blur-sm after:absolute after:-inset-1',
        side === 'left' ? 'left-3' : 'right-3',
      )}
    >
      <Icon size={18} />
    </button>
  )
}
