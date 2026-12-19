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

import { readFileSync } from 'node:fs'
import { CONTENT_BY_LEVEL } from '../contentCounts.js'

it('matches every public level count to the published bundles', () => {
  const read = (file: string) => JSON.parse(readFileSync(file, 'utf8'))
  for (const [level, counts] of Object.entries(CONTENT_BY_LEVEL)) {
    const key = level.toLowerCase()
    expect(counts).toEqual({
      words: read(`public/data/vocab/v1/${key}_units.json`).units.flatMap((u: any) => u.words).length,
      stories: read(`public/data/reading/v1/${key}_stories.json`).length,
      kanji: read(`content/kanji/${key}.json`).length,
    })
  }
})
