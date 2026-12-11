// src/hooks/useIsNewLearner.js
// Cheap, store-only check used by navigation to hide advanced sections from
// someone who has not learned anything yet. Reading progress comes from the
// reader store so a returning user is never mistaken for a new one.
import { useProgressStore } from '../store/progressStore'
import { useReadingStore } from '../store/readingStore'
import { isNewLearner } from '../utils/nextAction'

export function useIsNewLearner() {
  const xp = useProgressStore((s) => s.totalXP || 0)
  const kanjiLearned = useProgressStore((s) => s.kanjiLearned || 0)
  const vocabLearned = useProgressStore((s) => s.vocabLearned || 0)
  const kanaLearned = useProgressStore((s) => s.kanaLearned || 0)
  const readingProgress = useReadingStore((s) => s.progressMap)
  const completedStories = readingProgress ? Object.keys(readingProgress).length : 0
  return isNewLearner({ xp, kanjiLearned, vocabLearned, kanaLearned, completedStories })
}
