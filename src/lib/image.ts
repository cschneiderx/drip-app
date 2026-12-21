export interface Size {
  width: number
  height: number
}

/** Redimensiona mantendo a proporção para que o maior lado seja no máximo `max`. */
export function fitWithin({ width, height }: Size, max: number): Size {
  if (width <= max && height <= max) return { width, height }
  const scale = max / Math.max(width, height)
  return { width: Math.round(width * scale), height: Math.round(height * scale) }
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality))
}

/** Cada foto vira um documento do Firestore (limite de 1 MB), então precisa ser leve. */
export const MAX_PHOTO_BYTES = 350 * 1024
const ATTEMPTS = [[1280, 0.8], [1280, 0.65], [1080, 0.6], [900, 0.5], [720, 0.4]] as const

/**
 * Comprime a foto no navegador antes do upload (WebP, ou JPEG como fallback).
 * Respeita a orientação EXIF e descarta metadados (como localização GPS).
 */
export async function compressImage(file: File): Promise<Blob> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new Error(`Não foi possível ler "${file.name}". Use JPG, PNG ou WebP.`)
  }

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Seu navegador não suporta processamento de imagem.')
  try {
    for (const [max, quality] of ATTEMPTS) {
      const { width, height } = fitWithin(bitmap, max)
      canvas.width = width
      canvas.height = height
      // fundo branco: PNG transparente não vira preto em JPEG
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, width, height)
      ctx.drawImage(bitmap, 0, 0, width, height)
      let blob = await canvasToBlob(canvas, 'image/webp', quality)
      if (blob?.type !== 'image/webp') blob = await canvasToBlob(canvas, 'image/jpeg', quality)
      if (blob && blob.size <= MAX_PHOTO_BYTES) return blob
    }
  } finally {
    bitmap.close()
  }
  throw new Error('Não foi possível reduzir essa foto. Tente outra.')
}
