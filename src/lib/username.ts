export const USERNAME_MIN = 3
export const USERNAME_MAX = 24
const USERNAME_RE = /^[a-z0-9._]{3,24}$/

/** Converte qualquer texto num username válido (minúsculo, sem acento, só a-z 0-9 . _). */
export function normalizeUsername(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, '_')
    .replace(/[^a-z0-9._]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^[._]+|[._]+$/g, '')
    .slice(0, USERNAME_MAX)
}

/** Limpeza leve enquanto o usuário digita (não remove pontos/_ das pontas). */
export function sanitizeUsernameInput(raw: string): string {
  return raw
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9._]/g, '')
    .slice(0, USERNAME_MAX)
}

export function usernameError(username: string): string | null {
  if (username.length < USERNAME_MIN) return `Mínimo de ${USERNAME_MIN} caracteres.`
  if (username.length > USERNAME_MAX) return `Máximo de ${USERNAME_MAX} caracteres.`
  if (!USERNAME_RE.test(username)) return 'Use só letras minúsculas, números, ponto e _.'
  return null
}

/** Candidatos em ordem de preferência para reservar um username. */
export function usernameCandidates(base: string, uid: string, random = Math.random): string[] {
  let name = normalizeUsername(base)
  if (name.length < USERNAME_MIN) {
    name = `user_${uid.slice(0, 6).toLowerCase().replace(/[^a-z0-9]/g, '0')}`
  }
  const stem = name.slice(0, USERNAME_MAX - 5)
  const suffixed = Array.from({ length: 5 }, () => `${stem}_${Math.floor(1000 + random() * 9000)}`)
  return [name, ...suffixed]
}
