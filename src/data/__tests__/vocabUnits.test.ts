// @vitest-environment node
import { describe, it, expect } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { generateVocabUnits } from '../../../scripts/build-vocab-units.mjs'

const ROOT = path.resolve(__dirname, '../../..')

describe('G3 N5 Vocab Units dataset & deterministic pipeline', () => {
  it('generates 24 themed N5 units with 8-12 unique attributed words each', () => {
    const file = path.join(ROOT, 'public/data/vocab/v1/n5_units.json')
    const credits = path.join(ROOT, 'public/data/vocab/v1/CREDITS.json')
    expect(fs.existsSync(file)).toBe(true)
    expect(fs.existsSync(credits)).toBe(true)

    const data = JSON.parse(fs.readFileSync(file, 'utf8'))
    expect(data.unitCount).toBe(24)
    expect(data.units).toHaveLength(24)
    expect(data.levelAccuracy).toBe('approximate')

    const seenIds = new Set<string>()
    for (const unit of data.units) {
      expect(unit.words.length).toBeGreaterThanOrEqual(8)
      expect(unit.words.length).toBeLessThanOrEqual(12)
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
  })

  it('rebuilds byte-identically on repeated runs', () => {
    const a = generateVocabUnits()
    const b = generateVocabUnits()
    expect(JSON.stringify(a.unitsPayload)).toBe(JSON.stringify(b.unitsPayload))
    expect(JSON.stringify(a.creditsPayload)).toBe(JSON.stringify(b.creditsPayload))
  })
})
