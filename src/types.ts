export const OUTFIT_TAGS = [
  'streetwear',
  'casual',
  'old money',
  'minimalista',
  'academia',
  'techwear',
  'y2k',
  'vintage',
  'darkwear',
  'quiet luxury',
] as const

export type OutfitTag = (typeof OUTFIT_TAGS)[number]

export const MAX_TAGS = 3
export const MAX_IMAGES = 4
export const MAX_DESCRIPTION = 200
export const MAX_BIO = 160
export const MAX_DISPLAY_NAME = 60

export function isOutfitTag(value: unknown): value is OutfitTag {
  return typeof value === 'string' && (OUTFIT_TAGS as readonly string[]).includes(value)
}

export interface UserProfile {
  uid: string
  username: string
  displayName: string | null
  photoURL: string | null
  bio: string
  createdAt: number
}

export interface Outfit {
  id: string
  images: string[]
  description: string
  tags: OutfitTag[]
  uploaderId: string
  uploaderName: string
  uploaderUsername: string
  uploaderPhotoURL: string | null
  createdAt: number
  likes: number
}
