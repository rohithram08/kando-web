// src/utils/nextAction.js
//
// Decides the ONE thing a learner should do next. The dashboard hero shows
// this as a single primary button ("Start → ~5 min") so nobody has to pick
// between 15+ sections before they have learned anything.
//
// Pure function: no store or router access, so it is trivially testable.

const SECONDS_PER_REVIEW = 15

/** Rough minutes for a review session, clamped to a sensible 1–10 range. */
export function estimateReviewMinutes(dueCount) {
  const minutes = Math.ceil((dueCount * SECONDS_PER_REVIEW) / 60)
  return Math.min(10, Math.max(1, minutes))
}

/** True when the learner has not done anything yet (no XP, kana, kanji, vocab or stories). */
export function isNewLearner({ completedStories = 0, kanjiLearned = 0, vocabLearned = 0, kanaLearned = 0, xp = 0 } = {}) {
  return xp <= 0 && completedStories <= 0 && kanjiLearned <= 0 && vocabLearned <= 0 && kanaLearned <= 0
}

/**
 * @param {object} p
 * @param {number} p.srsDue            cards due for review right now
 * @param {number} p.completedStories  graded-reader stories finished
 * @param {number} p.kanjiLearned
 * @param {number} p.vocabLearned
 * @param {number} p.xp                total XP
 * @returns {{id:string, path:string, minutes:number, titleKey:string, titleParams?:object, title:string, hintKey:string, hint:string}}
 */
export function getNextAction({ srsDue = 0, completedStories = 0, kanjiLearned = 0, vocabLearned = 0, kanaLearned = 0, xp = 0 } = {}) {
  if (isNewLearner({ completedStories, kanjiLearned, vocabLearned, kanaLearned, xp })) {
    return {
      id: 'start-kana',
      path: '/kana',
      minutes: 5,
      titleKey: 'dashboard.next_start_kana',
      title: 'Start with Hiragana',
      hintKey: 'dashboard.next_start_kana_hint',
      hint: 'Your first 5-minute lesson. No experience needed.',
    }
  }

  if (srsDue > 0) {
    const minutes = estimateReviewMinutes(srsDue)
    return {
      id: 'review',
      path: '/review',
      minutes,
      // Reuses the existing counted string so every locale already has it.
      titleKey: 'dashboard.reviews_due',
      titleParams: { count: srsDue },
      title: `${srsDue} ${srsDue === 1 ? 'Review' : 'Reviews'} Due`,
      hintKey: 'dashboard.next_review_hint',
      hint: 'Reviewing on time is what makes words stick.',
    }
  }

  return {
    id: 'read',
    path: '/reading',
    minutes: 5,
    titleKey: 'dashboard.continue_lesson',
    title: 'Continue Graded Reader',
    hintKey: 'dashboard.next_read_hint',
    hint: 'Read a short story at your level.',
  }
}
