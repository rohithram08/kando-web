import { useLocation } from 'react-router-dom'

// Accept lesson names only. Never navigate to an arbitrary URL from a sign-in link.
export function useStudyDestination() {
  const { search } = useLocation()
  const start = new URLSearchParams(search).get('start')
  const lesson = start && ['kana', 'kanji', 'listening', 'reading', 'pictures'].includes(start) ? start : null
  return { destination: lesson ? '/' + lesson : '/dashboard', suffix: lesson ? '?start=' + lesson : '' }
}
