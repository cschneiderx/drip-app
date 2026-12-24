import { useCallback, useImperativeHandle, useRef, useState, type Ref } from 'react'
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type PanInfo } from 'motion/react'
import { Heart } from 'lucide-react'
import { Photo } from '../../components/Photo'
import { UserChip } from '../../components/ui'
import { cn } from '../../lib/cn'
import { formatCount } from '../../lib/format'
import type { Outfit } from '../../types'

export type Decision = 'like' | 'pass'

export interface SwipeCardHandle {
  swipe: (decision: Decision) => void
}

interface SwipeCardProps {
  outfit: Outfit
  onDecision: (decision: Decision) => void
  onOpen: () => void
  /** devolver false cancela o swipe e o card volta (ex.: visitante tentando curtir) */
  canDecide: (decision: Decision) => boolean
  ref?: Ref<SwipeCardHandle>
}

const THRESHOLD = 110

export function SwipeCard({ outfit, onDecision, onOpen, canDecide, ref }: SwipeCardProps) {
  const x = useMotionValue(0)
  const rotate = useTransform(x, [-300, 300], [-16, 16])
  const likeOpacity = useTransform(x, [25, THRESHOLD], [0, 1])
  const passOpacity = useTransform(x, [-THRESHOLD, -25], [1, 0])
  const reduceMotion = useReducedMotion()
  const leaving = useRef(false)
  const dragged = useRef(false)
  const [photo, setPhoto] = useState(0)

  const backToCenter = useCallback(
    () => animate(x, 0, reduceMotion ? { duration: 0 } : { type: 'spring', stiffness: 500, damping: 32 }),
    [reduceMotion, x],
  )

  const fly = useCallback(
    async (decision: Decision) => {
      if (leaving.current) return
      if (!canDecide(decision)) {
        backToCenter()
        return
      }
      leaving.current = true
      const target = (decision === 'like' ? 1 : -1) * (window.innerWidth + 300)
      const animation = animate(x, target, reduceMotion ? { duration: 0 } : { duration: 0.3, ease: [0.32, 0.72, 0, 1] })
      // fallback: se a aba estiver em segundo plano o rAF pausa e a animação não termina
      await Promise.race([animation, new Promise((resolve) => setTimeout(resolve, 400))])
      onDecision(decision)
    },
    [backToCenter, canDecide, onDecision, reduceMotion, x],
  )

  useImperativeHandle(ref, () => ({ swipe: fly }), [fly])

  const handleDragEnd = (_: unknown, info: PanInfo) => {
    const power = info.offset.x + info.velocity.x * 0.15
    if (power > THRESHOLD) void fly('like')
    else if (power < -THRESHOLD) void fly('pass')
    else backToCenter()
    // o "click" que segue o fim do drag não deve trocar foto/abrir detalhe
    setTimeout(() => (dragged.current = false), 50)
  }

  const handleTap = (zone: 'prev' | 'open' | 'next') => {
    if (dragged.current || leaving.current) return
    if (zone === 'open') onOpen()
    else if (zone === 'prev') setPhoto((i) => Math.max(0, i - 1))
    else setPhoto((i) => Math.min(outfit.images.length - 1, i + 1))
  }

  const multi = outfit.images.length > 1

  return (
    <motion.article
      style={{ x, rotate }}
      drag="x"
      dragSnapToOrigin={false}
      dragElastic={0.9}
      dragConstraints={{ left: 0, right: 0 }}
      onDragStart={() => (dragged.current = true)}
      onDragEnd={handleDragEnd}
      initial={{ scale: 0.95, y: 10 }}
      animate={{ scale: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
      aria-label={`Outfit de @${outfit.uploaderUsername}`}
      className="absolute inset-0 cursor-grab touch-pan-y overflow-hidden rounded-3xl bg-neutral-900 shadow-2xl outline-offset-2 outline-neutral-900 select-none active:cursor-grabbing has-[button:focus-visible]:outline-2"
    >
      <Photo
        key={photo}
        src={outfit.images[photo]}
        alt={outfit.description || 'Outfit'}
        draggable={false}
        decoding="async"
        className="pointer-events-none size-full object-cover"
      />

      {/* zonas de toque: ← foto | abrir detalhe | foto → */}
      <div className="absolute inset-0 z-10 flex">
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          className={cn('h-full', multi ? 'w-1/3' : 'w-0')}
          onClick={() => handleTap('prev')}
        />
        <button
          type="button"
          aria-label="Ver detalhes"
          className="h-full flex-1"
          onClick={() => handleTap('open')}
        />
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          className={cn('h-full', multi ? 'w-1/3' : 'w-0')}
          onClick={() => handleTap('next')}
        />
      </div>

      {multi && (
        <div className="pointer-events-none absolute inset-x-4 top-3 z-20 flex gap-1">
          {outfit.images.map((_, i) => (
            <span
              key={i}
              className={cn('h-1 flex-1 rounded-full transition', i === photo ? 'bg-white' : 'bg-white/35')}
            />
          ))}
        </div>
      )}

      <motion.span
        aria-hidden
        style={{ opacity: likeOpacity }}
        className="font-display pointer-events-none absolute top-12 left-6 z-20 -rotate-12 rounded-lg border-4 border-like px-3 py-1 text-3xl font-bold text-like"
      >
        GOSTEI
      </motion.span>
      <motion.span
        aria-hidden
        style={{ opacity: passOpacity }}
        className="font-display pointer-events-none absolute top-12 right-6 z-20 rotate-12 rounded-lg border-4 border-pass px-3 py-1 text-3xl font-bold text-pass"
      >
        PASSAR
      </motion.span>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-64 bg-linear-to-t from-black/90 via-black/46 to-transparent" />

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 p-5">
        {outfit.tags.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-1.5">
            {outfit.tags.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-white/40 bg-black/30 px-2.5 py-0.5 text-[0.625rem] font-semibold tracking-widest text-white/85 uppercase"
              >
                {tag}
              </span>
            ))}
          </div>
        )}
        {outfit.description && (
          <p className="font-display mb-3 line-clamp-2 text-base leading-snug text-white italic">
            {outfit.description}
          </p>
        )}
        <div className="flex items-center justify-between gap-3">
          <UserChip
            uid={outfit.uploaderId}
            username={outfit.uploaderUsername}
            photoURL={outfit.uploaderPhotoURL}
            light
            className="pointer-events-auto"
          />
          <span className="flex items-center gap-1 text-xs text-white/70">
            <Heart size={12} className="fill-white/70" />
            {formatCount(outfit.likes)}
            <span className="sr-only"> curtidas</span>
          </span>
        </div>
      </div>
    </motion.article>
  )
}

/** Card de trás, estático — dá profundidade à pilha. */
export function NextCardPreview({ outfit }: { outfit: Outfit }) {
  return (
    <div
      aria-hidden
      className="absolute inset-0 translate-y-2.5 scale-95 overflow-hidden rounded-3xl bg-neutral-900"
    >
      <Photo src={outfit.images[0]} alt="" draggable={false} className="size-full object-cover opacity-60" />
    </div>
  )
}
