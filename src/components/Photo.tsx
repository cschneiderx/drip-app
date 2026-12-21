import { useState, type ImgHTMLAttributes } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ImageOff } from 'lucide-react'
import { cn } from '../lib/cn'
import { photoQuery } from '../lib/photos'

type PhotoProps = Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & { src: string | undefined }

/** <img> que entende tanto URLs quanto fotos guardadas no Firestore. */
export function Photo({ src = '', className, alt = '', ...props }: PhotoProps) {
  const { data, isPending, isError } = useQuery({ ...photoQuery(src), enabled: !!src })
  const [brokenUrl, setBrokenUrl] = useState<string | null>(null)

  if (src && isPending) return <div className={cn('animate-pulse bg-neutral-300/60', className)} />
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
