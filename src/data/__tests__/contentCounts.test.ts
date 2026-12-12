import { describe, it, expect } from 'vitest'
import { KANJI } from '../index.js'
import { BUNDLED_KANJI_COUNT } from '../contentCounts.js'

describe('contentCounts', () => {
  it('BUNDLED_KANJI_COUNT matches the real bundled kanji (update contentCounts.js if this fails)', () => {
    const actual = Object.values(KANJI as Record<string, unknown[]>).reduce(
      (sum, list) => sum + (Array.isArray(list) ? list.length : 0),
      0,
    )
    expect(BUNDLED_KANJI_COUNT).toBe(actual)
  })
})
