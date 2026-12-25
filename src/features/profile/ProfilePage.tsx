import { useMemo } from 'react'
import { Link, useParams } from 'react-router'
import { Ban, Grid3x3, LogOut, Pencil, Share2, UserCheck, UserPlus, UserX } from 'lucide-react'
import { OutfitGrid, OutfitGridSkeleton } from '../../components/OutfitGrid'
import { Avatar, Button, buttonStyles, EmptyState, ErrorState, IconButton, PageHeader, Skeleton } from '../../components/ui'
import { formatCount } from '../../lib/format'
import { reloadIfMissing } from '../../lib/queryClient'
import { qk } from '../../lib/queryKeys'
import { shareLink } from '../../lib/share'
import { useLoginPrompt } from '../auth/LoginPrompt'
import { useAuth, useViewer } from '../auth/session'
import { useSavedIds, useUserOutfits } from '../outfits/hooks'
import { SafetyMenu } from '../social/SafetyMenu'
import { useBlocks, useFollowCounts, useFollowing, useToggleFollow } from '../social/hooks'
import { useProfile } from './hooks'
import { InstallButton } from './InstallButton'

/** `/profile` (o seu) e `/user/:uid` (de outra pessoa) usam a mesma tela. */
export default function ProfilePage() {
  const { uid: paramUid } = useParams()
  const { uid: viewerUid } = useViewer()
  const prompt = useLoginPrompt()
  const { signOut } = useAuth()
  const uid = paramUid ?? viewerUid
  const mine = uid === viewerUid

  const profile = useProfile(uid)
  const outfits = useUserOutfits(uid)
  const saves = useSavedIds()
  const counts = useFollowCounts(uid)
  const following = useFollowing(!mine)
  const toggleFollow = useToggleFollow(uid)
  const { blocked } = useBlocks()
  const isBlocked = blocked.has(uid)
  const follows = following.data?.includes(uid) ?? false
  const likesReceived = useMemo(() => (outfits.data ?? []).reduce((sum, o) => sum + o.likes, 0), [outfits.data])

  const header = (
    <PageHeader
      tabTitle="Perfil"
      back={!!paramUid}
      title={paramUid ? (profile.data ? `@${profile.data.username}` : 'Perfil') : 'Perfil'}
      right={
        <div className="flex gap-2">
          {profile.data && (
            <IconButton
              label="Compartilhar perfil"
              icon={Share2}
              onClick={() => void shareLink(`/user/${uid}`, `@${profile.data?.username}`)}
            />
          )}
          {!mine && profile.data && (
            <SafetyMenu type="user" targetId={uid} ownerId={uid} ownerUsername={profile.data.username} />
          )}
          {mine && !paramUid && (
            <IconButton label="Sair" icon={LogOut} onClick={() => void signOut()} className="text-neutral-500" />
          )}
        </div>
      }
    />
  )

  if (profile.isLoadingError) {
    return (
      <>
        {header}
        <ErrorState error={profile.error} onRetry={() => void profile.refetch()} />
      </>
    )
  }
  if (profile.data === null) {
    return (
      <>
        {header}
        <EmptyState
          icon={UserX}
          title="Usuário não encontrado"
          description="Esse perfil não existe ou foi removido."
          action={
            <Link to="/feed" className={buttonStyles()}>
              Explorar o feed
            </Link>
          }
        />
      </>
    )
  }

  const p = profile.data
  const stats = [
    { label: 'Outfits', value: outfits.data?.length },
    { label: 'Likes', value: outfits.data ? likesReceived : undefined },
    ...(mine ? [{ label: 'Salvos', value: saves.data?.length }] : []),
  ]

  return (
    <div className="min-h-full pb-8">
      {header}

      <section className="flex flex-col items-center px-5 pt-6 pb-6 text-center">
        {p ? (
          <Avatar src={p.photoURL} name={p.username} size={92} className="mb-4 shadow-md ring-4 ring-neutral-50" />
        ) : (
          <Skeleton className="mb-4 size-[92px] rounded-full" />
        )}
        {p ? (
          <>
            <h2 className="text-lg font-semibold">@{p.username}</h2>
            {p.displayName && <p className="text-sm text-neutral-500">{p.displayName}</p>}
            {p.bio ? (
              <p className="mt-2 max-w-xs text-sm leading-relaxed whitespace-pre-line text-neutral-600">{p.bio}</p>
            ) : (
              mine && <p className="mt-2 text-sm text-neutral-500 italic">Sem bio ainda.</p>
            )}
            {viewerUid && (
              <p className="mt-3 text-sm text-neutral-500">
                <b className="text-neutral-900">{counts.data ? formatCount(counts.data.followers) : '–'}</b>{' '}
                {counts.data?.followers === 1 ? 'seguidor' : 'seguidores'}
                <span className="mx-2">·</span>
                <b className="text-neutral-900">{counts.data ? formatCount(counts.data.following) : '–'}</b> seguindo
              </p>
            )}
            {!mine && !isBlocked && (
              <Button
                className="mt-4 py-2"
                variant={follows ? 'secondary' : 'primary'}
                icon={follows ? UserCheck : UserPlus}
                loading={toggleFollow.isPending || (!!viewerUid && following.isPending)}
                onClick={() => {
                  if (!viewerUid) prompt({ title: `Entre para seguir @${p.username}`, follow: uid })
                  else if (!reloadIfMissing(qk.following(viewerUid))) toggleFollow.mutate(!follows)
                }}
              >
                {follows ? 'Seguindo' : 'Seguir'}
              </Button>
            )}
            {mine && (
              <Link to="/profile/edit" className={buttonStyles('secondary') + ' mt-4 py-2'}>
                <Pencil size={14} /> Editar perfil
              </Link>
            )}
            {mine && <InstallButton />}
          </>
        ) : (
          <Skeleton className="h-5 w-32" />
        )}
      </section>

      <dl className={`mx-5 mb-7 grid gap-2 ${stats.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
        {stats.map(({ label, value }) => (
          <div key={label} className="flex flex-col-reverse items-center gap-1 rounded-2xl bg-neutral-50 py-4">
            <dt className="text-[10px] font-semibold tracking-widest text-neutral-500 uppercase">{label}</dt>
            <dd className="text-2xl font-bold tracking-tight">{value === undefined ? '–' : formatCount(value)}</dd>
          </div>
        ))}
      </dl>

      <section className="px-5">
        <h3 className="mb-3 flex items-center gap-2 text-xs font-semibold tracking-widest text-neutral-500 uppercase">
          <Grid3x3 size={14} /> {mine ? 'Meus outfits' : 'Outfits'}
        </h3>
        {isBlocked ? (
          <EmptyState icon={Ban} title="Você bloqueou esta pessoa" description="Desbloqueie pelo menu ⋯ para ver os looks." />
        ) : outfits.isPending ? (
          <OutfitGridSkeleton />
        ) : outfits.isLoadingError ? (
          <ErrorState error={outfits.error} onRetry={() => void outfits.refetch()} />
        ) : outfits.data.length === 0 ? (
          <EmptyState
            icon={Grid3x3}
            title="Nenhum outfit ainda"
            className="rounded-2xl border-2 border-dashed border-neutral-100 py-12"
            action={
              mine && (
                <Link to="/upload" className={buttonStyles()}>
                  Postar o primeiro
                </Link>
              )
            }
          />
        ) : (
          <OutfitGrid outfits={outfits.data} />
        )}
      </section>

      {mine && (
        <footer className="mt-10 flex justify-center gap-4 text-xs text-neutral-500">
          <Link to="/termos" className="relative after:absolute after:-inset-x-2 after:-inset-y-3">
            Termos
          </Link>
          <Link to="/privacidade" className="relative after:absolute after:-inset-x-2 after:-inset-y-3">
            Privacidade
          </Link>
        </footer>
      )}
    </div>
  )
}
