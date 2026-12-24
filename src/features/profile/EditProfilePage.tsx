import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { Check, Loader2, X } from 'lucide-react'
import { Avatar, Button, PageHeader } from '../../components/ui'
import { cn } from '../../lib/cn'
import { toast } from '../../lib/toast'
import { sanitizeUsernameInput, usernameError, USERNAME_MAX } from '../../lib/username'
import { MAX_BIO, MAX_DISPLAY_NAME } from '../../types'
import { useSession } from '../auth/session'
import { DeleteAccount } from '../account/DeleteAccount'
import { isUsernameAvailable } from './api'
import { useUpdateProfile } from './hooks'

type Availability = 'idle' | 'checking' | 'free' | 'taken'

export default function EditProfilePage() {
  const { profile } = useSession()
  const navigate = useNavigate()
  const update = useUpdateProfile()

  const [username, setUsername] = useState(profile.username)
  const [displayName, setDisplayName] = useState(profile.displayName ?? '')
  const [bio, setBio] = useState(profile.bio)
  const [availability, setAvailability] = useState<Availability>('idle')

  const formatError = usernameError(username)
  const changedUsername = username !== profile.username

  // Verifica disponibilidade com debounce, e de novo se o salvar falhar (alguém pode ter pego o nome)
  const saveFailed = update.isError
  useEffect(() => {
    if (!changedUsername || formatError) return
    let cancelled = false
    const timer = setTimeout(() => {
      setAvailability('checking')
      isUsernameAvailable(username, profile.uid)
        .then((free) => !cancelled && setAvailability(free ? 'free' : 'taken'))
        .catch(() => !cancelled && setAvailability('idle'))
    }, 400)
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [username, changedUsername, formatError, profile.uid, saveFailed])

  const status: Availability = !changedUsername || formatError ? 'idle' : availability
  const error = formatError ?? (status === 'taken' ? 'Esse username já está em uso.' : null)
  const canSave = !error && status !== 'checking' && !update.isPending

  const submit = () => {
    if (!canSave) return
    update.mutate(
      { username, displayName, bio },
      {
        onSuccess: () => {
          toast.success('Perfil atualizado')
          navigate('/profile', { replace: true })
        },
        onError: () => setAvailability('idle'),
      },
    )
  }

  return (
    <div className="min-h-full pb-8">
      <PageHeader back title="Editar perfil" />

      <form
        className="space-y-5 px-5 pt-6"
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <div className="flex justify-center pb-2">
          <Avatar src={profile.photoURL} name={username} size={80} />
        </div>

        <Field label="Username" htmlFor="username" error={error} hint={status === 'free' ? 'Disponível' : undefined}>
          <div className="relative">
            <span className="absolute top-1/2 left-4 -translate-y-1/2 text-sm text-neutral-500">@</span>
            <input
              id="username"
              value={username}
              onChange={(e) => {
                setAvailability('idle')
                setUsername(sanitizeUsernameInput(e.target.value))
              }}
              maxLength={USERNAME_MAX}
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              aria-invalid={!!error}
              aria-describedby="username-ajuda"
              className={inputClass(!!error) + ' pr-10 pl-8'}
            />
            <span className="absolute top-1/2 right-4 -translate-y-1/2">
              {status === 'checking' && <Loader2 size={16} className="animate-spin text-neutral-400" />}
              {status === 'free' && <Check size={16} className="text-like" />}
              {status === 'taken' && <X size={16} className="text-pass" />}
            </span>
          </div>
        </Field>

        <Field label="Nome" htmlFor="displayName">
          <input
            id="displayName"
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            maxLength={MAX_DISPLAY_NAME}
            placeholder="Como você quer aparecer"
            className={inputClass(false)}
          />
        </Field>

        <Field label="Bio" htmlFor="bio" hint={`${bio.length}/${MAX_BIO}`}>
          <textarea
            id="bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={MAX_BIO}
            rows={3}
            placeholder="Conte algo sobre seu estilo…"
            className={inputClass(false) + ' resize-none'}
          />
        </Field>

        <div className="flex flex-wrap gap-2 pt-2 *:flex-1">
          <Button variant="secondary" block onClick={() => navigate(-1)} disabled={update.isPending}>
            Cancelar
          </Button>
          <Button type="submit" block loading={update.isPending} disabled={!canSave}>
            Salvar
          </Button>
        </div>
      </form>

      <DeleteAccount />
    </div>
  )
}

function inputClass(invalid: boolean) {
  return cn(
    'w-full rounded-xl bg-neutral-50 px-4 py-3 text-sm placeholder:text-neutral-500 focus:ring-2 focus:outline-none',
    invalid ? 'ring-2 ring-pass/40 focus:ring-red-600' : 'focus:ring-neutral-900/50',
  )
}

function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string
  htmlFor: string
  error?: string | null
  hint?: string
  children: React.ReactNode
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-[0.625rem] font-semibold tracking-widest text-neutral-500 uppercase">
        {label}
      </label>
      {children}
      {/* a caixa existe sempre: o leitor de tela só avisa o que muda dentro dela. Contador de letras não é aviso */}
      <div id={`${htmlFor}-ajuda`} aria-live={error === undefined ? undefined : 'polite'}>
        {(error || hint) && (
          <p className={cn('mt-1.5 text-xs', error ? 'text-red-600' : 'text-neutral-500')}>{error ?? hint}</p>
        )}
      </div>
    </div>
  )
}
