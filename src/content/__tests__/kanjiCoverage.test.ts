import strokes from '../../data/kanji/verifiedKanjiStrokes.json'
import {describe, expect, it} from 'vitest'
import {contentProvider} from '../provider'
import {kanjiReading,lookupKanjiReadings} from '../../kanjiWords'
import {bank} from '../../levelBank'
import {exampleWord} from '../../levelGuard'

describe('graded kanji vocabulary', () => {
  it('covers each study ID with a word using its own character and a reading', () => {
    const characters = new Set<string>()
    const seen = new Set<string>()
    const additions = []
    for(const [n, glyphs] of bank){
      const level = ('N'+n) as 'N5'|'N4'|'N3'|'N2'|'N1'
      for(const glyph of glyphs) characters.add(glyph)
      const rows=contentProvider.getKanji(level,'en')
      let added=0
      for(const row of rows){
        seen.add(row.id)
        const animation=strokes[row.kanji as keyof typeof strokes]
        expect(animation.strokes.length,row.id).toBe(row.strokeCount)
        expect(animation.strokes.every((d:string)=>/^M/i.test(d)),row.id).toBe(true)
        const example = row.examples?.find(ex=>ex.word.includes(row.kanji)&&ex.meaning&&ex.reading)
        expect(example, row.id).toBeDefined()
        const extra = kanjiReading(row.id,level,row.kanji)
        if (!extra) continue
        added++
        expect(row.examples).toContainEqual(extra)
        expect(lookupKanjiReadings(extra.word,level).some(hit=>hit.id===row.id)).toBe(true)
        for(const c of extra.word) if(/\p{Script=Han}/u.test(c))expect(characters.has(c),row.id).toBe(true)
      }
      additions.push(added)
    }
    expect(additions).toEqual([10,11,7,70,470])
    expect(seen.size).toBe(1880)
  })
  it('does not lower the general level guard or allow swapped IDs', () => {
    expect(kanjiReading('n5k025','N5','火')?.word).toBe('火よう日')
    expect(kanjiReading('n5k025','N4','火')).toBeUndefined()
    expect(kanjiReading('n5k025','N5','土')).toBeUndefined()
    expect(exampleWord('火曜日','N5')).toBe(false)
    expect(exampleWord('火よう日','N5')).toBe(false)
  })
})
