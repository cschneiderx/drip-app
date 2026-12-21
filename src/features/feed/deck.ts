import type { Outfit } from '../../types'

interface DeckFilter {
  me: string
  liked: ReadonlySet<string>
  passed: ReadonlySet<string>
  blocked?: ReadonlySet<string>
}

/**
 * Monta a pilha de cards: remove duplicados, os próprios posts e tudo que o
 * usuário já curtiu ou passou. Como a pilha é derivada (sem índice), curtir,
 * passar e desfazer são só mudanças nesses conjuntos.
 */
export function buildDeck(outfits: Outfit[], { me, liked, passed, blocked }: DeckFilter): Outfit[] {
  const seen = new Set<string>()
  const deck: Outfit[] = []
  for (const outfit of outfits) {
    if (seen.has(outfit.id)) continue
    seen.add(outfit.id)
    if (outfit.uploaderId === me || blocked?.has(outfit.uploaderId) || liked.has(outfit.id) || passed.has(outfit.id)) continue
    deck.push(outfit)
  }
  return deck
}
