import { STATIC_LISTENING_SCENARIOS as warmups } from './data/listening/scenarios'
import { describe, expect, it } from 'vitest'
import { listeningWithinLevel, exampleWord, withinLevel, safeExample } from './levelGuard.js'
import { bank } from './levelBank.js'

describe('cumulative study levels', () => {
  it('checks both the compound and the individual characters', () => {
    expect(exampleWord('四季','N5')).toBe(false)
    expect(withinLevel('映画を見ます。','N5')).toBe(false)
    expect(safeExample('映画を見ます。','N5')).toBe('えいがを見ます。')
    expect(safeExample('私は学生です。','N5')).toBe('わたしは学生です。')
    expect(safeExample('難解な未登録語','N5')).toBe('')
    expect(safeExample('𠮷','N1')).toBe('')
  })
  it('never allows a later kanji before its first level', () => {
    const seen = new Set<string>()
    for (const [level, characters] of bank) {
      for (const c of characters) {
        if (!seen.has(c) && level < 5) expect(withinLevel(c, 'N'+(level+1))).toBe(false)
        seen.add(c)
      }
    }
  })
})

it('checks each warm-up and excludes unlisted words and higher-level kanji', () => {
  expect(warmups).toHaveLength(26)
  for (const scenario of warmups) {
    for (const line of scenario.dialogue) {
      expect(listeningWithinLevel(line.text, scenario.level), scenario.id + ' ' + line.text).toBe(true)
    }
  }
  expect(listeningWithinLevel('ふくろは いりますか。','N5')).toBe(false)
  expect(listeningWithinLevel('映画を見ます。','N5')).toBe(false)
  expect(listeningWithinLevel('ううう未登録','N5')).toBe(false)
})
