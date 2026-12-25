import { useCallback, useState, type ImgHTMLAttributes } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ImageOff } from 'lucide-react'
import { cn } from '../lib/cn'
import { photoQuery } from '../lib/photos'

type PhotoProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & { src: string | undefined }

/** Avisa uma vez, quando o elemento está chegando perto da tela. */
function useNear(skip: boolean) {
  const [near, setNear] = useState(skip || typeof IntersectionObserver === 'undefined')
  const ref = useCallback((el: Element | null) => {
    if (!el) return
    const observer = new IntersectionObserver(([entry]) => entry?.isIntersecting && setNear(true), { rootMargin: '200px' })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return { near, ref: near ? undefined : ref }
}

/** <img> que entende tanto URLs quanto fotos guardadas no Firestore. Com loading="lazy", só busca ao chegar perto da tela. */
export function Photo({ src = '', className, alt = '', ...props }: PhotoProps) {
  const { near, ref } = useNear(props.loading !== 'lazy')
  const { data, isPending, isError } = useQuery({ ...photoQuery(src), enabled: !!src && near })
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null)

  if (src && isPending) return <div ref={ref} className={cn('animate-pulse bg-neutral-300/60', className)} />
  if (!data || isError || brokenUrl === data) {
    return (
      <div
        role="img"
        aria-label={alt || 'Foto indisponível'}
        className={cn('flex items-center justify-center bg-neutral-200 text-neutral-400', className)}
      >
        <ImageOff size={22} />
      </div>
    )
  }
  return <img {...props} src={data} alt={alt} className={className} onError={() => setBrokenUrl(data)} />
}
