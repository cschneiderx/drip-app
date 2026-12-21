export interface AppNotification {
  id: string
  type: 'like' | 'follow'
  outfitId: string | null
  actorId: string
  actorUsername: string
  actorPhotoURL: string | null
  createdAt: number
  read: boolean
}

export interface NotificationGroup {
  key: string
  type: 'like' | 'follow'
  outfitId: string | null
  /** quem agiu por último */
  latest: AppNotification
  count: number
  unread: boolean
}

/** Junta curtidas do mesmo look numa linha só. A lista chega da mais nova para a mais antiga. */
export function groupNotifications(list: AppNotification[], blocked: ReadonlySet<string>): NotificationGroup[] {
  const groups = new Map<string, NotificationGroup>()
  for (const n of list) {
    if (blocked.has(n.actorId)) continue
    const key = n.type === 'like' ? `like_${n.outfitId}` : n.id
    const group = groups.get(key)
    if (group) {
      group.count += 1
      group.unread ||= !n.read
    } else {
      groups.set(key, { key, type: n.type, outfitId: n.outfitId, latest: n, count: 1, unread: !n.read })
    }
  }
  return [...groups.values()]
}

export function groupText({ type, latest, count }: NotificationGroup): string {
  if (type === 'follow') return `@${latest.actorUsername} começou a seguir você`
  if (count === 1) return `@${latest.actorUsername} curtiu seu look`
  return `@${latest.actorUsername} e mais ${count - 1} ${count === 2 ? 'pessoa' : 'pessoas'} curtiram seu look`
}
