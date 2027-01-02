import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import DailyGoal from '../../dashboard/DailyGoal'
import ProgressChart from '../../dashboard/ProgressChart'
import Navbar from '../Navbar'
import ReadingStudioHeader from '../../reading/ReadingStudioHeader'
import StoryReader from '../../reading/StoryReader'
import { shortStory } from '../../reading/__tests__/fixtures/shortStory'
import { useAuthStore } from '../../../store/authStore'
import { useDailyGoalsStore } from '../../../store/dailyGoalsStore'
import { useProgressStore } from '../../../store/progressStore'

vi.mock('../../../api/progress', () => ({
  getStreakHistory: vi.fn().mockResolvedValue([]),
  getProgress: vi.fn().mockResolvedValue({}),
}))

vi.mock('../../../services/audioService', () => ({
  audioService: {
    speak: vi.fn(),
    stop: vi.fn(),
    isSupported: vi.fn().mockReturnValue(true),
    hasJapaneseVoice: vi.fn().mockReturnValue(true),
  },
}))

beforeEach(() => {
  useAuthStore.setState({
    user: { id: 'u-mobile', email: 'mobile@example.com', username: 'MobileLearner', currentLevel: 'N5' },
    profile: { id: 'u-mobile', username: 'MobileLearner', avatarId: 'avatar-1', currentLevel: 'N5' },
  } as any)
  useDailyGoalsStore.setState({
    date: '2026-12-30',
    lesson: 1,
    review: 2,
    kanji: 1,
    chat: 0,
    dismissed: false,
    serverSynced: true,
    targets: { lesson: 1, review: 10, kanji: 5, chat: 1 },
    syncFromServer: vi.fn().mockResolvedValue(null),
  } as any)
  useProgressStore.setState({
    dailyXP: 10,
    totalXP: 100,
    userLevel: 2,
    streak: 3,
    isStreakFrozen: false,
  } as any)
})

afterEach(() => cleanup())

describe('Mobile layout & touch-control regressions', () => {
  it('places Daily Goals title before Dismiss today and marks Dismiss today inline', () => {
    render(<DailyGoal />)
    const heading = screen.getByRole('heading', { name: 'Daily Goals' })
    const dismiss = screen.getByRole('button', { name: 'Dismiss today' })
    expect(Boolean(heading.compareDocumentPosition(dismiss) & Node.DOCUMENT_POSITION_FOLLOWING)).toBe(true)
    expect(dismiss).toHaveAttribute('data-inline-token')
  })

  it('uses a responsive 2-column mobile stats grid and compact metric controls in ProgressChart', () => {
    const { container } = render(<ProgressChart level="N5" />)
    expect(container.querySelector('.grid.grid-cols-2.sm\\:grid-cols-4')).toBeTruthy()
    const allBtn = screen.getByRole('button', { name: 'All' })
    expect(allBtn).toHaveAttribute('data-compact-control')
  })

  it('keeps Navbar avatar status dot outside overflow-hidden and tags compact icon controls', () => {
    render(
      <MemoryRouter>
        <Navbar onMobileMenuToggle={() => {}} />
      </MemoryRouter>
    )
    const avatarBtn = screen.getByRole('button', { name: /profile menu/i })
    expect(avatarBtn.className).not.toContain('overflow-hidden')
    expect(avatarBtn).toHaveAttribute('data-compact-control')
    expect(screen.getByRole('button', { name: 'Toggle menu' })).toHaveAttribute('data-compact-control')
    expect(screen.getByRole('button', { name: 'Search' })).toHaveAttribute('data-compact-control')
  })

  it('renders StoryReader controls wrapped cleanly with inline sentence token markers', () => {
    const { container } = render(
      <StoryReader
        story={shortStory}
        initialProgress={{ storyId: shortStory.id, status: 'not_started', lastSentenceIndex: 0 }}
        onBack={() => {}}
      />
    )
    expect(container.querySelector('.flex-wrap.items-center.justify-between')).toBeTruthy()
    const inlineToken = container.querySelector('button[data-inline-token]')
    expect(inlineToken).toBeTruthy()
    const speedBtn = screen.getByRole('button', { name: '0.8×' })
    expect(speedBtn).toHaveAttribute('data-compact-control')
  })

  it('keeps the level selector responsive without a second reader mode', () => {
    const { container } = render(
      <ReadingStudioHeader
        level="N5"
        unlocked={['N5', 'N4']}
        onSelectLevel={() => {}}
        starsEarned={3}
        starsTotal={30}
        completedLabel="1 mastered"
        onContinueNext={() => {}}
        continueLabel="Read next story"
      />
    )
    expect(container.querySelector('nav[aria-label="Story level filter"]')).toHaveClass('flex-wrap')
    expect(container.querySelector('button[aria-pressed="true"]')).toHaveTextContent('N5')
    expect(container.textContent).not.toContain('Level practice')
  })
})
