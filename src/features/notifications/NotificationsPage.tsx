import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { Bell } from 'lucide-react'
import { Avatar, buttonStyles, EmptyState, ErrorState, PageHeader, Skeleton } from '../../components/ui'
import { timeAgo } from '../../lib/format'
import { groupText } from './group'
import { useMarkAllRead, useNotifications } from './hooks'

export default function NotificationsPage() {
  const { data, groups, isPending, error, refetch } = useNotifications({ fresh: true })
  const { mutate } = useMarkAllRead()

  // Marca como lido ao sair, para o destaque continuar visível durante a leitura
  const unread = useRef<string[]>([])
  useEffect(() => {
    unread.current = (data ?? []).filter((n) => !n.read).map((n) => n.id)
  }, [data])
  useEffect(
    () => () => {
      if (unread.current.length > 0) mutate(unread.current)
    },
    [mutate],
  )

  return (
    <div className="min-h-full pb-8">
      <PageHeader back title="Notificações" />
      {isPending ? (
        <div className="space-y-3 p-5">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-14" />
          ))}
        </div>
      ) : error ? (
        <ErrorState error={error} onRetry={refetch} />
      ) : groups.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="Nada por aqui ainda"
          description="Curtidas e novos seguidores aparecem aqui."
          action={
            <Link to="/feed" className={buttonStyles()}>
              Explorar o feed
            </Link>
          }
        />
      ) : (
        <ul>
          {groups.map((g) => (
            <li key={g.key}>
              <Link
                to={g.type === 'like' ? `/outfit/${g.outfitId}` : `/user/${g.latest.actorId}`}
                className="flex items-center gap-3 px-5 py-3 transition hover:bg-neutral-50"
              >
                <Avatar src={g.latest.actorPhotoURL} name={g.latest.actorUsername} size={40} />
                <span className={g.unread ? 'flex-1 text-sm font-semibold' : 'flex-1 text-sm text-neutral-600'}>
                  {groupText(g)}
                  <time className="block text-xs font-normal text-neutral-500">{timeAgo(g.latest.createdAt)}</time>
                </span>
                {g.unread && <span role="img" aria-label="Não lida" className="size-2 rounded-full bg-red-500" />}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
