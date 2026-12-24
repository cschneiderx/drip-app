import { useEffect, useRef, useState, type DragEvent } from 'react'
import { useNavigate } from 'react-router'
import { ImagePlus, Send, Star, X } from 'lucide-react'
import { Button, PageHeader } from '../../components/ui'
import { cn } from '../../lib/cn'
import { focusNeighbor } from '../../lib/focus'
import { toast } from '../../lib/toast'
import { MAX_DESCRIPTION, MAX_IMAGES, MAX_TAGS, OUTFIT_TAGS, type OutfitTag } from '../../types'
import { useCreateOutfit } from './hooks'

interface Picked {
  file: File
  url: string
}

const ACCEPT = 'image/jpeg,image/png,image/webp,image/heic,image/heif,image/avif'

// Alguns aparelhos mandam a foto HEIC sem dizer o tipo: aí vale a extensão
const isPhoto = (f: File) => f.type.startsWith('image/') || (!f.type && /\.hei[cf]$/i.test(f.name))

export default function UploadPage() {
  const navigate = useNavigate()
  const create = useCreateOutfit()
  const [picked, setPicked] = useState<Picked[]>([])
  const [description, setDescription] = useState('')
  const [tags, setTags] = useState<OutfitTag[]>([])
  const [progress, setProgress] = useState(0)
  const [dragOver, setDragOver] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  // Libera as URLs de preview ao sair da página
  const pickedRef = useRef(picked)
  useEffect(() => {
    pickedRef.current = picked
  }, [picked])
  useEffect(() => () => pickedRef.current.forEach((p) => URL.revokeObjectURL(p.url)), [])

  const addFiles = (list: FileList | null) => {
    const files = Array.from(list ?? [])
    const images = files.filter(isPhoto)
    if (images.length < files.length) toast.error('Só dá para postar fotos. Use JPG, PNG ou WebP.')
    const room = MAX_IMAGES - picked.length
    if (images.length > room) toast.error(`Máximo de ${MAX_IMAGES} fotos por outfit.`)
    const accepted = images.slice(0, room).map((file) => ({ file, url: URL.createObjectURL(file) }))
    setPicked((prev) => [...prev, ...accepted])
  }

  const remove = (index: number) => {
    setPicked((prev) => {
      const target = prev[index]
      if (target) URL.revokeObjectURL(target.url)
      return prev.filter((_, i) => i !== index)
    })
  }

  const makeCover = (index: number) =>
    setPicked((prev) => {
      const target = prev[index]
      return target ? [target, ...prev.filter((_, i) => i !== index)] : prev
    })

  const toggleTag = (tag: OutfitTag) =>
    setTags((prev) => {
      if (prev.includes(tag)) return prev.filter((t) => t !== tag)
      if (prev.length >= MAX_TAGS) {
        toast.error(`Escolha até ${MAX_TAGS} estilos.`)
        return prev
      }
      return [...prev, tag]
    })

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    addFiles(e.dataTransfer.files)
  }

  const submit = () => {
    if (picked.length === 0) return
    setProgress(0)
    create.mutate(
      { input: { files: picked.map((p) => p.file), description, tags }, onProgress: setProgress },
      {
        onSuccess: (id) => {
          toast.success('Outfit publicado!')
          navigate(`/outfit/${id}`, { replace: true })
        },
      },
    )
  }

  const busy = create.isPending

  return (
    <div className="min-h-full pb-8">
      <PageHeader title="Postar outfit" />

      <form
        className="space-y-7 px-5 pt-6"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <fieldset disabled={busy} className="space-y-7">
          <section>
            <SectionLabel>
              Fotos ({picked.length}/{MAX_IMAGES})
            </SectionLabel>
            <div
              className={cn('grid grid-cols-3 gap-2 rounded-2xl transition', dragOver && 'ring-2 ring-neutral-900')}
              onDragOver={(e) => {
                e.preventDefault()
                setDragOver(true)
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
            >
              {picked.map((p, i) => (
                <div key={p.url} className="relative aspect-[3/4] overflow-hidden rounded-2xl bg-neutral-100">
                  <img src={p.url} alt={`Foto ${i + 1}`} className="size-full object-cover" />
                  {i === 0 ? (
                    <span className="absolute bottom-1.5 left-1.5 rounded-full bg-black/60 px-2 py-0.5 text-[0.625rem] font-semibold text-white">
                      capa
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => makeCover(i)}
                      aria-label={`Usar como capa a foto ${i + 1}`}
                      className="focus-photo absolute bottom-1.5 left-1.5 flex size-7 items-center justify-center rounded-full bg-black/60 after:absolute after:-inset-1.5"
                    >
                      <Star size={12} className="text-white" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      focusNeighbor(e.currentTarget)
                      remove(i)
                    }}
                    aria-label={`Remover foto ${i + 1}`}
                    className="focus-photo absolute top-1.5 right-1.5 flex size-7 items-center justify-center rounded-full bg-black/60 after:absolute after:-inset-1.5"
                  >
                    <X size={13} className="text-white" />
                  </button>
                </div>
              ))}

              {picked.length < MAX_IMAGES && (
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="flex aspect-[3/4] flex-col items-center justify-center gap-1.5 rounded-2xl border-2 border-dashed border-neutral-200 text-neutral-500 transition hover:border-neutral-400"
                >
                  <ImagePlus size={24} />
                  <span className="text-xs font-medium">Adicionar</span>
                </button>
              )}
            </div>
            <input
              ref={inputRef}
              type="file"
              accept={ACCEPT}
              multiple
              hidden
              onChange={(e) => {
                addFiles(e.target.files)
                e.target.value = ''
              }}
            />
          </section>

          <section>
            <label htmlFor="description">
              <SectionLabel>Descrição</SectionLabel>
            </label>
            <textarea
              id="description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Conte sobre esse look… peças, marcas, ocasião"
              maxLength={MAX_DESCRIPTION}
              rows={3}
              className="w-full resize-none rounded-2xl bg-neutral-50 px-4 py-3 text-sm text-neutral-800 placeholder:text-neutral-500 focus:ring-2 focus:ring-neutral-900/50 focus:outline-none"
            />
            <p className="mt-1 text-right text-xs text-neutral-500">
              {description.length}/{MAX_DESCRIPTION}
            </p>
          </section>

          <section>
            <SectionLabel id="estilo">
              Estilo (até {MAX_TAGS})
            </SectionLabel>
            <div role="group" aria-labelledby="estilo" className="flex flex-wrap gap-2">
              {OUTFIT_TAGS.map((tag) => {
                const on = tags.includes(tag)
                return (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleTag(tag)}
                    className={cn(
                      'relative rounded-full border px-3 py-1.5 text-xs font-semibold transition after:absolute after:-inset-1',
                      on
                        ? 'border-neutral-900 bg-neutral-900 text-white'
                        : 'border-neutral-200 bg-white text-neutral-500 hover:border-neutral-400',
                    )}
                  >
                    {tag}
                  </button>
                )
              })}
            </div>
          </section>
        </fieldset>

        <div className="space-y-3">
          {busy && (
            <div className="h-1.5 overflow-hidden rounded-full bg-neutral-100" aria-hidden>
              <div
                className="h-full rounded-full bg-neutral-900 transition-[width] duration-200"
                style={{ width: `${Math.max(5, progress * 100)}%` }}
              />
            </div>
          )}
          <Button type="submit" block loading={busy} icon={Send} disabled={picked.length === 0}>
            {busy ? `Publicando… ${Math.round(progress * 100)}%` : 'Publicar outfit'}
          </Button>
        </div>
      </form>
    </div>
  )
}

function SectionLabel({ id, children }: { id?: string; children: React.ReactNode }) {
  return <p id={id} className="mb-3 text-xs font-semibold tracking-widest text-neutral-500 uppercase">{children}</p>
}
