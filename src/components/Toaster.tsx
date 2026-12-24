import { useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { AnimatePresence, motion } from 'motion/react'
import { AlertCircle, Bookmark, CheckCircle2, Heart, X } from 'lucide-react'
import { dismissToast, useToasts, type ToastKind } from '../lib/toast'

const ICONS: Record<ToastKind, React.ReactNode> = {
  like: <Heart size={14} className="fill-like text-like" />,
  save: <Bookmark size={14} className="fill-white text-white" />,
  success: <CheckCircle2 size={14} className="text-like" />,
  error: <AlertCircle size={14} className="text-pass" />,
}

// Um diálogo aberto cobre a página e a deixa inerte: o aviso precisa nascer dentro dele para ser visto e lido.
const openDialog = () => document.querySelector('dialog[open]') ?? document.body
function onDialogClose(listener: () => void) {
  document.addEventListener('close', listener, true) // "close" não sobe, mas dá para capturar
  return () => document.removeEventListener('close', listener, true)
}

export function Toaster() {
  const toasts = useToasts()
  const host = useSyncExternalStore(onDialogClose, openDialog)
  return createPortal(
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[calc(0.75rem+env(safe-area-inset-top))] z-[200] flex flex-col items-center gap-2 px-4"
    >
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            layout
            initial={{ opacity: 0, y: -16, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            role={t.kind === 'error' ? 'alert' : undefined} // os outros já são lidos pelo aria-live de fora
            className="pointer-events-auto flex max-w-sm items-center gap-2 rounded-full bg-neutral-900 py-2.5 pr-3 pl-4 text-xs font-semibold text-white shadow-xl"
          >
            {ICONS[t.kind]}
            <span>{t.message}</span>
            <button
              type="button"
              aria-label="Fechar"
              onClick={() => dismissToast(t.id)}
              className="relative ml-1 text-white/40 transition after:absolute after:-inset-4 hover:text-white/80 focus-visible:outline-white"
            >
              <X size={12} />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>,
    host,
  )
}
