import { describe, expect, it } from 'vitest'
import { normalizeUsername, sanitizeUsernameInput, usernameCandidates, usernameError } from './username'

describe('normalizeUsername', () => {
  it('remove acentos, espaços e caracteres inválidos', () => {
    expect(normalizeUsername('  João Côrtes! ')).toBe('joao_cortes')
    expect(normalizeUsername('Maria-Clara.Silva')).toBe('maria_clara.silva')
  })

  it('remove pontos e _ das pontas e pontos repetidos', () => {
    expect(normalizeUsername('..ana...b__')).toBe('ana.b')
  })

  it('limita a 24 caracteres', () => {
    expect(normalizeUsername('a'.repeat(40))).toHaveLength(24)
  })
})

describe('sanitizeUsernameInput', () => {
  it('permite ponto no fim enquanto digita', () => {
    expect(sanitizeUsernameInput('Ana.')).toBe('ana.')
  })
})

describe('usernameError', () => {
  it('valida tamanho e caracteres', () => {
    expect(usernameError('ab')).toMatch(/Mínimo/)
    expect(usernameError('Abc')).toMatch(/minúsculas/)
    expect(usernameError('ana.silva_99')).toBeNull()
  })
})

describe('usernameCandidates', () => {
  it('usa o nome base primeiro e depois variações com sufixo', () => {
    const list = usernameCandidates('Ana Silva', 'UID123', () => 0.5)
    expect(list[0]).toBe('ana_silva')
    expect(list.slice(1).every((c) => /^ana_silva_\d{4}$/.test(c))).toBe(true)
    expect(list.every((c) => usernameError(c) === null)).toBe(true)
  })

  it('gera fallback quando o base é curto demais', () => {
    expect(usernameCandidates('!', 'AbC9xYz')[0]).toBe('user_abc9xy')
  })

  it('candidatos sempre cabem no limite', () => {
    const list = usernameCandidates('x'.repeat(50), 'uid')
    expect(list.every((c) => c.length <= 24 && usernameError(c) === null)).toBe(true)
  })
})
