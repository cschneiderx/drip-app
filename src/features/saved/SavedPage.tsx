import { Link } from 'react-router'
import { Bookmark, X } from 'lucide-react'
import { buttonStyles, EmptyState, ErrorState, PageHeader, Skeleton } from '../../components/ui'
import { Photo } from '../../components/Photo'
import { focusNeighbor } from '../../lib/focus'
import { plural } from '../../lib/format'
import { toast } from '../../lib/toast'
import { useSavedOutfits, useToggleSave } from '../outfits/hooks'

const RATIOS = ['3/4', '1/1', '3/5']

export default function SavedPage() {
  const saved = useSavedOutfits()
  const toggleSave = useToggleSave()

  return (
    <div className="min-h-full pb-8">
      <PageHeader
        title="Salvos"
        right={saved.data && <span className="text-sm text-neutral-500">{plural(saved.data.length, 'look')}</span>}
      />

      {saved.isPending ? (
        <div className="columns-2 gap-2 px-3 pt-3">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="mb-2 w-full break-inside-avoid" style={{ aspectRatio: RATIOS[i % 3] }} />
          ))}
        </div>
      ) : saved.isLoadingError ? (
        <ErrorState error={saved.error} onRetry={() => void saved.refetch()} />
      ) : saved.data.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="Nada salvo ainda"
          description="Toque no marcador no feed para guardar seus looks favoritos aqui."
          action={
            <Link to="/feed" className={buttonStyles()}>
              Explorar o feed
            </Link>
          }
        />
      ) : (
        <ul className="columns-2 gap-2 px-3 pt-3">
          {saved.data.map((outfit, i) => (
            <li
              key={outfit.id}
              className="relative mb-2 break-inside-avoid overflow-hidden rounded-2xl bg-neutral-200 outline-offset-2 outline-neutral-900 has-[a:focus-visible]:outline-2"
              style={{ aspectRatio: RATIOS[i % 3] }}
            >
              <Link to={`/outfit/${outfit.id}`} className="block size-full">
                <Photo
                  src={outfit.images[0]}
                  alt={outfit.description || 'Outfit salvo'}
                  loading="lazy"
                  decoding="async"
                  className="size-full object-cover"
                />
                <span className="absolute inset-x-0 bottom-0 truncate bg-linear-to-t from-black/70 to-transparent p-2.5 pt-6 text-[0.6875rem] font-semibold text-white">
                  @{outfit.uploaderUsername}
                </span>
              </Link>
              <button
                type="button"
                aria-label={`Remover dos salvos: ${outfit.description || `look de @${outfit.uploaderUsername}`}`}
                onClick={(e) => {
                  focusNeighbor(e.currentTarget)
                  toggleSave.mutate({ outfit, saved: false }, { onSuccess: () => toast.success('Removido dos salvos') })
                }}
                className="focus-photo absolute top-2 right-2 flex size-8 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm transition after:absolute after:-inset-1.5 active:scale-90"
              >
                <X size={14} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
