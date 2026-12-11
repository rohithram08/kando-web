import { describe, it, expect } from 'vitest'
import { getNextAction, estimateReviewMinutes } from '../nextAction'

describe('getNextAction', () => {
  it('sends a brand-new learner to kana', () => {
    const a = getNextAction({})
    expect(a.id).toBe('start-kana')
    expect(a.path).toBe('/kana')
    expect(a.minutes).toBe(5)
  })

  it('prioritises due reviews for returning learners', () => {
    const a = getNextAction({ srsDue: 12, xp: 300, vocabLearned: 20 })
    expect(a.id).toBe('review')
    expect(a.path).toBe('/review')
    expect(a.titleParams).toEqual({ count: 12 })
    expect(a.title).toBe('12 Reviews Due')
  })

  it('uses singular wording for one card', () => {
    expect(getNextAction({ srsDue: 1, xp: 10 }).title).toBe('1 Review Due')
  })

  it('falls back to the graded reader when nothing is due', () => {
    const a = getNextAction({ srsDue: 0, xp: 300, completedStories: 2 })
    expect(a.id).toBe('read')
    expect(a.path).toBe('/reading')
  })

  it('does not treat a learner with any progress as new', () => {
    expect(getNextAction({ kanjiLearned: 1 }).id).not.toBe('start-kana')
  })
})

describe('estimateReviewMinutes', () => {
  it('clamps between 1 and 10 minutes', () => {
    expect(estimateReviewMinutes(1)).toBe(1)
    expect(estimateReviewMinutes(20)).toBe(5)
    expect(estimateReviewMinutes(500)).toBe(10)
  })
})
