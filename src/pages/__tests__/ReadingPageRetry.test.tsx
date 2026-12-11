import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import ReadingPage from '../ReadingPage'

const retryMock = vi.fn()

vi.mock('../../data/reading/loader', () => ({
  useReadingStories: () => ({
    stories: [],
    loading: false,
    error: true,
    retry: retryMock,
  }),
  getStoryByIdAsync: vi.fn().mockResolvedValue(null),
}))

vi.mock('../../hooks/useStudyLevel', () => ({
  useStudyLevel: () => ({
    studyLevel: 'N5',
    unlocked: ['N5'],
    isUnlocked: (lvl: string) => lvl === 'N5',
  }),
}))

vi.mock('../../store/authStore', () => ({
  useAuthStore: () => ({ user: { id: 'u1', studyLevel: 'N5' } }),
}))

vi.mock('../../store/readingStore', () => ({
  useReadingStore: () => ({
    progressMap: {},
    loading: false,
    loadAllProgress: vi.fn().mockResolvedValue(undefined),
  }),
}))

vi.mock('../../i18n', () => ({
  useI18n: () => ({
    t: (_key: string, fallback?: string | Record<string, unknown>, alt?: string) =>
      typeof fallback === 'string' ? fallback : (alt ?? _key),
    locale: 'en',
  }),
}))

describe('ReadingPage failed story fetch retry state', () => {
  beforeEach(() => {
    retryMock.mockReset()
  })

  it('shows a translated error notice and calls retry when Retry is clicked', () => {
    render(
      <MemoryRouter>
        <ReadingPage />
      </MemoryRouter>
    )

    expect(screen.getByRole('alert')).toBeTruthy()
    expect(screen.getByText('Could not load reading stories')).toBeTruthy()
    const retryBtn = screen.getByRole('button', { name: 'Retry' })
    fireEvent.click(retryBtn)
    expect(retryMock).toHaveBeenCalledTimes(1)
  })
})
