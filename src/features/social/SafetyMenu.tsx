import { useRef, useState } from 'react'
import { Ban, Flag, MoreHorizontal } from 'lucide-react'
import { Button, IconButton } from '../../components/ui'
import { toast } from '../../lib/toast'
import { useLoginPrompt } from '../auth/LoginPrompt'
import { useAuth } from '../auth/session'
import { REPORT_REASONS, type ReportReason } from './api'
import { useBlocks, useReport, useToggleBlock } from './hooks'

interface SafetyMenuProps {
  type: 'outfit' | 'user'
  targetId: string
  ownerId: string
  ownerUsername: string
}

/** Menu ⋯ com denunciar e bloquear. */
export function SafetyMenu(props: SafetyMenuProps) {
  const { state } = useAuth()
  const prompt = useLoginPrompt()
  if (state.status === 'ready') return <Menu {...props} />
  return (
    <IconButton
      label="Mais opções"
      icon={MoreHorizontal}
      onClick={() => prompt({ title: 'Entre para denunciar ou bloquear' })}
    />
  )
}

function Menu({ type, targetId, ownerId, ownerUsername }: SafetyMenuProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [reason, setReason] = useState<ReportReason>('impropria')
  const [view, setView] = useState<'menu' | 'report'>('menu')
  const { blocked } = useBlocks()
  const toggleBlock = useToggleBlock(ownerId)
  const sendReport = useReport()
  const isBlocked = blocked.has(ownerId)
  const close = () => dialog.current?.close()

  return (
    <>
      <IconButton
        label="Mais opções"
        icon={MoreHorizontal}
        onClick={() => {
          setView('menu')
          dialog.current?.showModal()
        }}
      />
      <dialog
        ref={dialog}
        aria-label="Mais opções"
        onClick={(e) => e.target === dialog.current && close()}
        className="m-auto w-[min(22rem,calc(100%-2rem))] rounded-3xl bg-white p-6 shadow-2xl backdrop:bg-black/40"
      >
        {view === 'menu' ? (
          <div className="space-y-2">
            <Button variant="secondary" block icon={Flag} onClick={() => setView('report')}>
              {type === 'outfit' ? 'Denunciar look' : 'Denunciar perfil'}
            </Button>
            <Button
              variant="secondary"
              block
              icon={Ban}
              loading={toggleBlock.isPending}
              onClick={() =>
                toggleBlock.mutate(!isBlocked, {
                  onSuccess: () => {
                    toast.success(isBlocked ? `@${ownerUsername} desbloqueado` : `@${ownerUsername} bloqueado`)
                    close()
                  },
                })
              }
            >
              {isBlocked ? 'Desbloquear' : 'Bloquear'} @{ownerUsername}
            </Button>
            {!isBlocked && (
              <p className="px-1 pt-1 text-xs leading-relaxed text-neutral-500">
                Você deixa de ver os looks dessa pessoa no feed, e ela não consegue mais seguir você.
              </p>
            )}
            <Button variant="ghost" block onClick={close}>
              Cancelar
            </Button>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              sendReport.mutate(
                { type, id: targetId, reason },
                { onSuccess: () => toast.success('Denúncia enviada. Obrigado!'), onSettled: close },
              )
            }}
          >
            <fieldset>
              <legend className="font-display mb-3 text-xl font-bold">Qual é o problema?</legend>
              {REPORT_REASONS.map((r) => (
                <label key={r.id} className="flex cursor-pointer items-center gap-3 py-2 text-sm">
                  <input
                    type="radio"
                    name="reason"
                    checked={reason === r.id}
                    autoFocus={reason === r.id} // o botão que abriu o formulário saiu da tela
                    onChange={() => setReason(r.id)}
                    className="size-4 accent-neutral-900"
                  />
                  {r.label}
                </label>
              ))}
            </fieldset>
            <div className="mt-5 flex flex-wrap gap-2 *:flex-1">
              <Button variant="secondary" block onClick={close}>
                Cancelar
              </Button>
              <Button type="submit" block loading={sendReport.isPending}>
                Denunciar
              </Button>
            </div>
          </form>
        )}
      </dialog>
    </>
  )
}
