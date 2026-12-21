import { useSyncExternalStore } from 'react'

export type ToastKind = 'success' | 'error' | 'like' | 'save'

export interface ToastItem {
  id: number
  kind: ToastKind
  message: string
}

let items: ToastItem[] = []
let nextId = 0
const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((listener) => listener())
}

export function dismissToast(id: number) {
  items = items.filter((t) => t.id !== id)
  emit()
}

function push(kind: ToastKind, message: string) {
  const id = ++nextId
  items = [...items.slice(-2), { id, kind, message }]
  emit()
  setTimeout(() => dismissToast(id), kind === 'error' ? 4000 : 2200)
}

/** Pode ser chamado de qualquer lugar: componentes, mutations, serviços. */
export const toast = {
  success: (message: string) => push('success', message),
  error: (message: string) => push('error', message),
  like: (message: string) => push('like', message),
  save: (message: string) => push('save', message),
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function useToasts(): ToastItem[] {
  return useSyncExternalStore(subscribe, () => items)
}
