import { useEffect, useState, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { ArrowLeft, Loader2, type LucideIcon } from 'lucide-react'
import { APP_NAME } from '../config'
import { cn } from '../lib/cn'
import { errorMessage } from '../lib/errors'

// ---------- Button ----------

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger'

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-neutral-900 text-white hover:bg-neutral-800',
  secondary: 'bg-white text-neutral-900 border border-neutral-200 hover:border-neutral-400',
  ghost: 'text-neutral-600 hover:bg-neutral-100',
  danger: 'bg-red-600 text-white hover:bg-red-700',
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  loading?: boolean
  icon?: LucideIcon
  block?: boolean
}

export function buttonStyles(variant: Variant = 'primary', block?: boolean) {
  return cn(
    'inline-flex items-center justify-center gap-2 rounded-2xl px-5 py-3 text-sm font-semibold transition active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 aria-disabled:pointer-events-none aria-disabled:opacity-40',
    VARIANTS[variant],
    block && 'w-full',
  )
}

export function Button({
  variant = 'primary',
  loading,
  icon: Icon,
  block,
  className,
  children,
  type = 'button',
  onClick,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      // `disabled` tiraria o foco do botão enquanto espera, e o teclado voltaria ao começo da página
      aria-disabled={loading || undefined}
      onClick={loading ? (e) => e.preventDefault() : onClick}
      className={cn(buttonStyles(variant, block), className)}
      {...props}
    >
      {loading ? <Loader2 size={16} className="animate-spin" /> : Icon && <Icon size={16} />}
      {children}
    </button>
  )
}

// ---------- Avatar ----------

export function Avatar({
  src,
  name,
  size = 40,
  className,
}: {
  src: string | null
  name: string
  size?: number
  className?: string
}) {
  const [failed, setFailed] = useState(false)
  const style: CSSProperties = { width: size, height: size, fontSize: size * 0.4 }
  if (src && !failed) {
    return (
      <img
        src={src}
        alt=""
        style={style}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={cn('shrink-0 rounded-full object-cover', className)}
      />
    )
  }
  return (
    <span
      style={style}
      aria-hidden
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full bg-neutral-200 font-semibold text-neutral-500 uppercase',
        className,
      )}
    >
      {name.replace(/^@/, '').charAt(0) || '?'}
    </span>
  )
}

// ---------- Loading ----------

export function Spinner({ className }: { className?: string }) {
  return <Loader2 aria-label="Carregando" className={cn('animate-spin text-neutral-400', className)} />
}

export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div style={style} className={cn('animate-pulse rounded-2xl bg-neutral-200/70', className)} />
}

export function Splash() {
  return (
    <div className="flex h-dvh items-center justify-center bg-neutral-950">
      <span className="font-display animate-pulse text-4xl font-bold tracking-tight text-white">{APP_NAME}</span>
    </div>
  )
}

// ---------- Estados vazios / erro ----------

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon
  title: string
  description?: ReactNode
  action?: ReactNode
  className?: string
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center px-8 py-16 text-center', className)}>
      <div className="mb-4 flex size-16 items-center justify-center rounded-full bg-neutral-100">
        <Icon size={26} className="text-neutral-400" />
      </div>
      <p className="font-display mb-2 text-xl text-neutral-800 italic">{title}</p>
      {description && <p className="max-w-xs text-sm leading-relaxed text-neutral-500">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, onRetry, className }: { error: unknown; onRetry?: () => void; className?: string }) {
  return (
    <div role="alert" className={cn('flex flex-col items-center justify-center gap-3 px-8 py-16 text-center', className)}>
      <p className="font-display text-xl text-neutral-800 italic">Não deu para carregar</p>
      <p className="max-w-xs text-sm text-neutral-500">{errorMessage(error)}</p>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry} className="mt-2">
          Tentar de novo
        </Button>
      )}
    </div>
  )
}

// ---------- Cabeçalho ----------

export function usePageTitle(title: string) {
  useEffect(() => {
    document.title = title === APP_NAME ? APP_NAME : `${title} · ${APP_NAME}`
  }, [title])
}

export function PageHeader({
  title,
  tabTitle = title,
  back,
  right,
  className,
}: {
  title: string
  /** Título da aba, quando o da tela identifica alguém: a medição envia o título da aba. */
  tabTitle?: string
  back?: boolean
  right?: ReactNode
  className?: string
}) {
  const navigate = useNavigate()
  usePageTitle(tabTitle)
  return (
    <header
      className={cn(
        'pt-safe sticky top-0 z-20 border-b border-neutral-100 bg-white/90 backdrop-blur-md',
        className,
      )}
    >
      <div className="flex h-16 items-center gap-3 px-4">
        {back && (
          <IconButton
            label="Voltar"
            onClick={() => (history.length > 1 ? navigate(-1) : navigate('/feed'))}
            icon={ArrowLeft}
          />
        )}
        <h1 className={cn('min-w-0 flex-1 truncate', back ? 'text-base font-semibold' : 'font-display text-2xl font-bold')}>
          {title}
        </h1>
        {right}
      </div>
    </header>
  )
}

export function IconButton({
  label,
  icon: Icon,
  className,
  size = 18,
  ...props
}: { label: string; icon: LucideIcon; size?: number } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'relative flex size-10 shrink-0 items-center justify-center rounded-full bg-neutral-100 text-neutral-700 transition after:absolute after:-inset-0.5 active:scale-90 disabled:opacity-40',
        className,
      )}
      {...props}
    >
      <Icon size={size} />
    </button>
  )
}

export function UserChip({
  uid,
  username,
  photoURL,
  className,
  light,
}: {
  uid: string
  username: string
  photoURL: string | null
  className?: string
  light?: boolean
}) {
  return (
    <Link
      to={`/user/${uid}`}
      onClick={(e) => e.stopPropagation()}
      className={cn(
        'relative flex min-w-0 items-center gap-2 rounded transition after:absolute after:inset-x-0 after:-inset-y-2 active:opacity-70',
        light && 'focus-visible:outline-white',
        className,
      )}
    >
      <Avatar src={photoURL} name={username} size={28} className={light ? 'ring-1 ring-white/30' : undefined} />
      <span className={cn('truncate text-xs font-semibold', light ? 'text-white/90' : 'text-neutral-800')}>
        @{username}
      </span>
    </Link>
  )
}
