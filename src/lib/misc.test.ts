import { describe, expect, it } from 'vitest'
import { fitWithin } from './image'
import { plural, timeAgo } from './format'

describe('fitWithin', () => {
  it('não aumenta imagens pequenas', () => {
    expect(fitWithin({ width: 800, height: 600 }, 1600)).toEqual({ width: 800, height: 600 })
  })
  it('reduz pelo maior lado mantendo proporção', () => {
    expect(fitWithin({ width: 3000, height: 4000 }, 1600)).toEqual({ width: 1200, height: 1600 })
    expect(fitWithin({ width: 4000, height: 1000 }, 1600)).toEqual({ width: 1600, height: 400 })
  })
})

describe('format', () => {
  it('plural', () => {
    expect(plural(1, 'look')).toBe('1 look')
    expect(plural(3, 'look')).toBe('3 looks')
  })
  it('timeAgo', () => {
    const now = 1_000_000_000_000
    expect(timeAgo(now - 10_000, now)).toBe('agora')
    expect(timeAgo(now - 2 * 3_600_000, now)).toBe('há 2 horas')
  })
})
