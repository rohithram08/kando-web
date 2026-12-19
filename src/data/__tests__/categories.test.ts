import { describe, expect, it } from 'vitest'
import { categorizeItems, VOCAB_CATEGORIES } from '../categories.js'

describe('curriculum categories', () => {
  it('keeps topic membership when Tamil or Hindi definitions are displayed', () => {
    const words = [{ id: '1', meaning: 'Water' }, { id: '2', meaning: 'Teacher' }]
    for (const translated of ['தண்ணீர்', 'पानी']) {
      const categories = categorizeItems(words, VOCAB_CATEGORIES, () => translated)
      expect(categories.get('food')).toEqual([words[0]])
      expect(categories.get('people')).toEqual([words[1]])
      expect(categories.has('other')).toBe(false)
    }
  })

  it('matches whole phrases, literal punctuation and alternatives without substring matches', () => {
    const words = ['ice cream', 'ICE CREAMS', 'farm', 'Arm!', 'A+B', 'aaab'].map((meaning, id) => ({ id, meaning }))
    const categories = categorizeItems(words, [{ id: 'topic', keywords: ['arm/ice cream', 'a+b'] }], () => '')
    expect(categories.get('topic')).toEqual([words[0], words[3], words[4]])
    expect(categories.get('other')).toEqual([words[1], words[2], words[5]])
  })

  it('keeps secondary tag and part-of-speech matches when a definition is missing', () => {
    const entries = [{ id: '1', pos: 'Verb', tags: ['past'] }]
    const groups = [
      { id: 'words', posMatch: ['verb'] },
      { id: 'patterns', tagMatch: ['past'] },
      { id: 'place', keywords: ['station'] },
    ]
    const fallback = () => 'Station'
    expect([...categorizeItems(entries, groups, fallback).keys()]).toEqual(['words', 'place'])
    expect([...categorizeItems(entries, groups, fallback, 'grammar').keys()]).toEqual(['patterns', 'place'])
  })
})
