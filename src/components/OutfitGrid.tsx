import { Link } from 'react-router'
import { Heart, Images } from 'lucide-react'
import { formatCount } from '../lib/format'
import type { Outfit } from '../types'
import { Photo } from './Photo'
import { Skeleton } from './ui'

export function OutfitGrid({ outfits }: { outfits: Outfit[] }) {
  return (
    <ul className="grid grid-cols-3 gap-1.5">
      {outfits.map((outfit) => (
        <li key={outfit.id}>
          <Link
            to={`/outfit/${outfit.id}`}
            className="group relative block aspect-[3/4] overflow-hidden rounded-xl bg-neutral-200"
          >
            <Photo
              src={outfit.images[0]}
              alt={outfit.description || 'Outfit'}
              loading="lazy"
              decoding="async"
              className="size-full object-cover transition duration-300 group-hover:scale-105"
            />
            {outfit.images.length > 1 && (
              <Images size={14} className="absolute top-1.5 right-1.5 text-white drop-shadow" aria-hidden />
            )}
            <span className="absolute right-1.5 bottom-1.5 flex items-center gap-1 rounded-full bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white">
              <Heart size={9} className="fill-white" />
              {formatCount(outfit.likes)}
              <span className="sr-only"> curtidas</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

export function OutfitGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid grid-cols-3 gap-1.5">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className="aspect-[3/4] rounded-xl" />
      ))}
    </div>
  )
}
