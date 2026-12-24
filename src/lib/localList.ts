/** Lista de strings no localStorage, tolerante a falhas (modo privado, cota cheia etc). */
export function readList(key: string): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []
  } catch {
    return []
  }
}

export function writeList(key: string, values: string[], max = 1000) {
  try {
    if (values.length === 0) localStorage.removeItem(key)
    else localStorage.setItem(key, JSON.stringify(values.slice(-max)))
  } catch {
    // armazenamento indisponível — segue só em memória
  }
}
