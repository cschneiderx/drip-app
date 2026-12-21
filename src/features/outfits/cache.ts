import type { QueryClient } from '@tanstack/react-query'
import type { Outfit } from '../../types'
import type { FeedPage } from './api'

type Mapper = (outfit: Outfit) => Outfit | null

function isOutfit(value: unknown): value is Outfit {
  return !!value && typeof value === 'object' && 'images' in value && 'uploaderId' in value
}

function isInfinite(value: unknown): value is { pages: FeedPage[]; pageParams: unknown[] } {
  return !!value && typeof value === 'object' && 'pages' in value && Array.isArray(value.pages)
}

/** Aplica `fn` a todo outfit dentro de qualquer formato de cache que usamos. */
function mapData(data: unknown, fn: Mapper): unknown {
  if (isOutfit(data)) return fn(data)
  if (Array.isArray(data) && data.some(isOutfit)) {
    return data.map((o) => (isOutfit(o) ? fn(o) : o)).filter((o) => o !== null)
  }
  if (isInfinite(data)) {
    return {
      ...data,
      pages: data.pages.map((p) => ({ ...p, items: p.items.map(fn).filter((o): o is Outfit => o !== null) })),
    }
  }
  return data
}

const PREFIXES = [['outfits'], ['saves']]

export function patchOutfit(qc: QueryClient, id: string, patch: (o: Outfit) => Outfit) {
  for (const queryKey of PREFIXES) {
    qc.setQueriesData({ queryKey }, (data: unknown) => mapData(data, (o) => (o.id === id ? patch(o) : o)))
  }
}

export function removeOutfit(qc: QueryClient, id: string) {
  for (const queryKey of PREFIXES) {
    qc.setQueriesData({ queryKey }, (data: unknown) => mapData(data, (o) => (o.id === id ? null : o)))
  }
}

/** Procura um outfit já carregado (feed, perfil, salvos) para abrir o detalhe instantaneamente. */
export function findCachedOutfit(qc: QueryClient, id: string): Outfit | undefined {
  let found: Outfit | undefined
  for (const queryKey of PREFIXES) {
    for (const [, data] of qc.getQueriesData({ queryKey })) {
      mapData(data, (o) => {
        if (o.id === id && o.images.length > 0) found ??= o
        return o
      })
    }
  }
  return found
}
