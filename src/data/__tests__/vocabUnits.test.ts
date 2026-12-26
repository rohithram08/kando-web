// @vitest-environment node
import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { generateVocabUnits } from '../../../scripts/build-vocab-units.mjs'

const ROOT = path.resolve(__dirname, '../../..')
const LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'] as const

describe('G3 N5-N1 Vocab Units dataset & deterministic pipeline', () => {
  it('includes 100% of each level vocabulary across 24 themed units with zero duplicates', () => {
    const credits = path.join(ROOT, 'public/data/vocab/v1/CREDITS.json')
    expect(fs.existsSync(credits)).toBe(true)

    for (const level of LEVELS) {
      const lower = level.toLowerCase()
      const file = path.join(ROOT, `public/data/vocab/v1/${lower}_units.json`)
      const rawFile = path.join(ROOT, `content/vocabulary/${lower}.json`)
      expect(fs.existsSync(file), `${level} units file`).toBe(true)

      const data = JSON.parse(fs.readFileSync(file, 'utf8'))
      const rawWords = JSON.parse(fs.readFileSync(rawFile, 'utf8'))
      expect(data.level).toBe(level)
      expect(data.unitCount).toBe(24)
      expect(data.units).toHaveLength(24)
      expect(data.totalWords).toBe(rawWords.length)
      expect(data.levelAccuracy).toBe('approximate')

      const seenIds = new Set<string>()
      for (const unit of data.units) {
        expect(unit.level).toBe(level)
        expect(unit.words.length).toBeGreaterThanOrEqual(50)
        for (const w of unit.words) {
          expect(seenIds.has(w.id)).toBe(false)
          seenIds.add(w.id)
          expect(w.word).toBeTruthy()
          expect(w.reading).toBeTruthy()
          expect(w.meaning).toBeTruthy()
          expect(w.source).toBeTruthy()
          expect(w.license).toBe('CC BY-SA 4.0')
          expect(w.sourceId).toBe(w.id)
          expect(w.retrievedAt).toBe('2026-12-12')
        }
      }
      expect(seenIds.size).toBe(rawWords.length)
    }
  })

  it('rebuilds byte-identically on repeated runs for all levels', () => {
    const a = generateVocabUnits()
    const b = generateVocabUnits()
    expect(JSON.stringify(a.byLevel)).toBe(JSON.stringify(b.byLevel))
    for (const level of LEVELS) {
      const file = path.join(ROOT, 'public/data/vocab/v1', level.toLowerCase() + '_units.json')
      expect(a.byLevel).toHaveProperty(level, JSON.parse(fs.readFileSync(file, 'utf8')))
    }
    expect(JSON.stringify(a.creditsPayload)).toBe(JSON.stringify(b.creditsPayload))
  })
})
