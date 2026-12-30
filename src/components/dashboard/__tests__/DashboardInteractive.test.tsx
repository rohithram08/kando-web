import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'

const mockNavigate = vi.fn()
const mockInitializeProgress = vi.fn()
const mockLoadAllProgress = vi.fn()
const mockSyncGoals = vi.fn().mockResolvedValue(null)
const mockDismissToday = vi.fn().mockResolvedValue(undefined)

let authState: any
let progressState: any
let readingState: any
let goalsState: any

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router-dom')>()
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  }
})

vi.mock('../../../store/authStore', () => ({
  useAuthStore: (selector?: (s: any) => any) =>
    selector ? selector(authState) : authState,
}))

vi.mock('../../../store/progressStore', () => ({
  useProgressStore: (selector?: (s: any) => any) =>
    selector ? selector(progressState) : progressState,
}))

vi.mock('../../../store/readingStore', () => ({
  useReadingStore: (selector?: (s: any) => any) =>
    selector ? selector(readingState) : readingState,
}))

vi.mock('../../../store/settingsStore', () => ({
  useSettingsStore: (selector?: (s: any) => any) => {
    const state = {
      displayLanguage: 'en',
      explanationLanguage: 'en',
      nativeLanguage: 'en',
      dailyGoal: 50,
      updateSettings: vi.fn(),
    }
    return selector ? selector(state) : state
  },
}))

vi.mock('../../../store/dailyGoalsStore', () => ({
  GOAL_THRESHOLDS: { lesson: 1, review: 10, kanji: 5, chat: 1 },
  useDailyGoalsStore: (selector?: (s: any) => any) =>
    selector ? selector(goalsState) : goalsState,
}))

vi.mock('../../../data/reading/loader', () => ({
  useReadingStories: () => ({
    stories: [
      { id: 'story_n5_1', title: 'First Day', englishTitle: 'First Day', level: 'N5', sentences: [{}, {}, {}], quiz: [] },
    ],
    loading: false,
  }),
}))

vi.mock('../../../hooks/useStudyLevel', () => ({
  useStudyLevel: () => ({
    unlocked: ['N5'],
    studyLevel: 'N5',
    nextLevel: 'N4',
  }),
}))

vi.mock('../../../api/users', () => ({
  getLevelStatus: vi.fn().mockResolvedValue({
    coverage: {
      percent: 45,
      threshold: 70,
      categories: {
        vocabulary: { done: 50, total: 100 },
        kanji: { done: 20, total: 80 },
        grammar: { done: 10, total: 40 },
        reading: { done: 1, total: 10 },
      },
    },
    readyToLevelUp: false,
  }),
  getPlacementStatus: vi.fn().mockResolvedValue({
    enabled: true,
    minPoolPerLevel: 24,
    poolCounts: { N4: 30 },
  }),
  promoteLevel: vi.fn(),
}))

vi.mock('../../../api/learning', () => ({
  getInsights: vi.fn().mockResolvedValue({
    insights: {
      windowDays: 14,
      confidence: 'medium',
      overall: { accuracy: 0.85, attempts: 20 },
      plan: { newItemsCap: 10 },
      leeches: [],
      suggestions: [],
    },
    evidence: [],
  }),
}))

vi.mock('../../../api/progress', () => ({
  getStreakHistory: vi.fn().mockResolvedValue([]),
}))

vi.mock('../../../api/listening', () => ({
  getStudyTimeSummary: vi.fn().mockResolvedValue({ totalSeconds: 1200 }),
}))

vi.mock('../../../api/vocabUnits', () => ({
  fetchUnitsByLevel: vi.fn().mockResolvedValue({
    units: [
      {
        id: 'u1',
        words: [{ id: 'w1', display: '水', reading: 'みず', meanings: { en: 'water' } }],
      },
    ],
  }),
}))

vi.mock('../ProgressChart', () => ({
  default: ({ level }: { level: string }) => (
    <div data-testid="mock-progress-chart">ProgressChart ({level})</div>
  ),
}))

vi.mock('../StudyProgressAnalytics', () => ({
  default: () => <div data-testid="mock-study-analytics">StudyProgressAnalytics</div>,
}))

vi.mock('../LearningInsightsCard', () => ({
  default: () => <div data-testid="mock-learning-insights">LearningInsightsCard</div>,
}))

vi.mock('../PracticeBoard', () => ({
  default: ({ level, close }: { level: string; close: () => void }) => (
    <div role="dialog" aria-label={`Practice board ${level}`}>
      <span>PracticeBoardMock ({level})</span>
      <button type="button" onClick={close}>Close practice</button>
    </div>
  ),
}))

import Dashboard from '../Dashboard'

function renderDashboard() {
  return render(
    <MemoryRouter>
      <Dashboard />
    </MemoryRouter>,
  )
}

describe('Dashboard Interactive Restructure', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    authState = {
      user: { id: 'u1' },
      profile: { username: 'kando_learner', displayName: 'Aoi', studyLevel: 'N5', xpPoints: 180 },
      refreshProfile: vi.fn(),
    }
    progressState = {
      totalXP: 180,
      dailyXP: 42,
      streak: 4,
      jlptLevel: 'N5',
      kanjiLearned: 14,
      vocabLearned: 52,
      kanaLearned: 46,
      srsReviewsDue: 5,
      streakFreezes: 2,
      isStreakFrozen: false,
      frozenDates: [],
      brokenStreakInfo: null,
      isActiveToday: true,
      initialized: true,
      summaryFailed: false,
      loading: false,
      initializeProgress: mockInitializeProgress,
      checkAndMaintainStreak: vi.fn(),
      awardDailyGoalXP: vi.fn().mockResolvedValue(null),
    }
    readingState = {
      progressMap: {
        story_n5_1: { completed: false, sentenceIndex: 1 },
      },
      loadAllProgress: mockLoadAllProgress,
    }
    goalsState = {
      date: '2026-12-29',
      lesson: 0,
      review: 3,
      kanji: 2,
      chat: 0,
      targets: { lesson: 1, review: 10, kanji: 5, chat: 1 },
      dismissed: false,
      serverSynced: true,
      syncFromServer: mockSyncGoals,
      dismissToday: mockDismissToday,
    }
  })

  it('renders StreakCard, DailyGoal, Study Level & Promotion, and core launchpad cards cleanly without flower blossom', async () => {
    const { container } = renderDashboard()

    expect(screen.getByText('42/50 Wave XP')).toBeInTheDocument()
    expect(screen.getByText('Jelly Streak')).toBeInTheDocument()
    expect(screen.getByText('Daily Goals')).toBeInTheDocument()
    const coreRegion = screen.getByRole('region', { name: 'Core Study Tools' })
    expect(within(coreRegion).getByText('Kana Studio')).toBeInTheDocument()
    expect(within(coreRegion).getByText('Graded Reader')).toBeInTheDocument()
    expect(within(coreRegion).getByText('Grammar')).toBeInTheDocument()
    expect(within(coreRegion).getByText('Koe Lab (声ラボ)')).toBeInTheDocument()

    // Ensure KandoSlimeLogo renders without the optional sakura blossom flower
    const mascot = container.querySelector('[aria-label="Kando Slime Logo"]')
    expect(mascot).toBeInTheDocument()
    expect(mascot?.innerHTML).not.toContain('#fbcfe8')

    await waitFor(
      () => {
        expect(screen.getByText('Study Level & Promotion')).toBeInTheDocument()
        expect(screen.getByRole('button', { name: /Take N4 Placement Test/i })).toBeInTheDocument()
      },
      { timeout: 5000 },
    )
  })

  it('cycles Kando companion study tips interactively and opens PracticeBoard', async () => {
    renderDashboard()

    const tipButton = screen.getByRole('button', { name: /Cycle Kando companion study tip/i })
    expect(screen.getByText('がんばって！')).toBeInTheDocument()
    fireEvent.click(tipButton)
    expect(screen.getByText('一歩ずつ！')).toBeInTheDocument()
    fireEvent.click(tipButton)
    expect(screen.getByText('復習タイム！')).toBeInTheDocument()

    const practiceBtn = screen.getByRole('button', { name: /Practice board · N5/i })
    fireEvent.click(practiceBtn)
    expect(await screen.findByRole('dialog')).toBeInTheDocument()
    expect(screen.getByText('PracticeBoardMock (N5)')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Close practice/i }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(practiceBtn).toHaveFocus()
  })

  it('keeps focus and the selected analytics view together during keyboard navigation', async () => {
    renderDashboard()
    const activity = await screen.findByRole('tab', { name: /14-Day Activity/ })
    const insights = screen.getByRole('tab', { name: /Learning Insights/ })
    const skills = screen.getByRole('tab', { name: /Skills & JLPT/ })
    activity.focus()
    fireEvent.keyDown(activity, { key: 'ArrowLeft' })
    expect(skills).toHaveFocus()
    expect(skills).toHaveAttribute('tabindex', '0')
    expect(activity).toHaveAttribute('tabindex', '-1')
    expect(screen.getByRole('tabpanel', { name: /Skills & JLPT/ })).toHaveAttribute('id', 'analytics-view')
    fireEvent.keyDown(skills, { key: 'ArrowRight' })
    expect(activity).toHaveFocus()
    fireEvent.keyDown(activity, { key: 'ArrowRight' })
    expect(insights).toHaveFocus()
    fireEvent.keyDown(insights, { key: 'End' })
    expect(skills).toHaveFocus()
    fireEvent.keyDown(skills, { key: 'Home' })
    expect(activity).toHaveFocus()
    fireEvent.keyDown(activity, { key: 'ArrowRight', altKey: true })
    expect(activity).toHaveAttribute('aria-selected', 'true')
  })

  it('moves focus to the level progress section after jumping to it', () => {
    renderDashboard()
    fireEvent.click(screen.getByRole('button', { name: /N5 · Lv/ }))
    expect(document.getElementById('level-progress-section')).toHaveFocus()
  })

  it('switches Analytics Workbench cleanly across Activity, Insights, and Skills tabs', async () => {
    renderDashboard()

    expect(await screen.findByTestId('mock-progress-chart', {}, { timeout: 5000 })).toBeInTheDocument()
    expect(screen.queryByTestId('mock-learning-insights')).not.toBeInTheDocument()
    expect(screen.queryByTestId('mock-study-analytics')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: /Learning Insights/i }))
    expect(await screen.findByTestId('mock-learning-insights', {}, { timeout: 5000 })).toBeInTheDocument()
    expect(screen.queryByTestId('mock-progress-chart')).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: /Skills & JLPT/i }))
    expect(await screen.findByTestId('mock-study-analytics', {}, { timeout: 5000 })).toBeInTheDocument()
    expect(screen.queryByTestId('mock-learning-insights')).not.toBeInTheDocument()
  })

  it('navigates cleanly from KPI cards and Next Up CTA', () => {
    renderDashboard()

    fireEvent.click(screen.getByTestId('next-action'))
    expect(mockNavigate).toHaveBeenCalledWith('/review')

    fireEvent.click(screen.getByRole('button', { name: /Kanji Learned/i }))
    expect(mockNavigate).toHaveBeenCalledWith('/kanji')
  })

  it('renders loading status and error retry guard cleanly', () => {
    progressState.initialized = false
    progressState.loading = true
    const { rerender } = renderDashboard()
    expect(screen.getByRole('status')).toBeInTheDocument()

    progressState.loading = false
    progressState.summaryFailed = true
    rerender(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>,
    )
    expect(screen.getByRole('alert')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Retry/i }))
    expect(mockInitializeProgress).toHaveBeenCalledWith('u1', authState.profile)
  })
})
