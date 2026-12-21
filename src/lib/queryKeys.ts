import type { OutfitTag } from '../types'

export const qk = {
  profile: (uid: string) => ['profile', uid] as const,
  outfits: ['outfits'] as const,
  feed: (tag: OutfitTag | null) => ['outfits', 'feed', tag ?? 'all'] as const,
  followingFeed: (uid: string) => ['outfits', 'feed', 'following', uid] as const,
  photo: (id: string) => ['photo', id] as const,
  blocks: (uid: string) => ['blocks', uid] as const,
  following: (uid: string) => ['following', uid] as const,
  followCounts: (uid: string) => ['followCounts', uid] as const,
  notifications: (uid: string) => ['notifications', uid] as const,
  userOutfits: (uid: string) => ['outfits', 'user', uid] as const,
  outfit: (id: string) => ['outfits', 'detail', id] as const,
  likes: (uid: string) => ['likes', uid] as const,
  saves: (uid: string) => ['saves', uid] as const,
  savedOutfits: (uid: string) => ['saves', uid, 'outfits'] as const,
}
