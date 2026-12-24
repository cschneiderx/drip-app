import { describe, expect, it } from 'vitest'
import type { Outfit } from '../../types'
import { buildDeck } from './deck'

const outfit = (id: string, uploaderId = 'other'): Outfit => ({
  id,
  uploaderId,
  images: ['x.jpg'],
  description: '',
  tags: [],
  uploaderName: '',
  uploaderUsername: 'u',
  uploaderPhotoURL: null,
  createdAt: 0,
  likes: 0,
})

describe('buildDeck', () => {
  it('remove duplicados, próprios, curtidos e passados mantendo a ordem', () => {
    const deck = buildDeck([outfit('a'), outfit('b', 'me'), outfit('c'), outfit('a'), outfit('d'), outfit('e')], {
      me: 'me',
      liked: new Set(['c']),
      passed: new Set(['d']),
    })
    expect(deck.map((o) => o.id)).toEqual(['a', 'e'])
  })

  it('esconde os looks de quem foi bloqueado', () => {
    const deck = buildDeck([outfit('a', 'chata'), outfit('b')], {
      me: 'me',
      liked: new Set(),
      passed: new Set(),
      blocked: new Set(['chata']),
    })
    expect(deck.map((o) => o.id)).toEqual(['b'])
  })

  it('desfazer (tirar do conjunto) devolve o card para o topo', () => {
    const all = [outfit('a'), outfit('b')]
    expect(buildDeck(all, { me: 'me', liked: new Set(['a']), passed: new Set() })[0]?.id).toBe('b')
    expect(buildDeck(all, { me: 'me', liked: new Set(), passed: new Set() })[0]?.id).toBe('a')
  })
})
