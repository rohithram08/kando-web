import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import React from 'react'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'
import LevelPlacementModal from '../LevelPlacementModal'
import * as usersApi from '../../../api/users'

vi.mock('../../../api/users', async (importOriginal) => {
  const actual = await importOriginal<typeof usersApi>()
  return {
    ...actual,
    startPlacementAttempt: vi.fn(),
    submitPlacementAttempt: vi.fn(),
  }
})

describe('LevelPlacementModal — Server-Graded Placement', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => cleanup())

  it('renders server-provided questions, submits answers, and shows score without answer breakdown', async () => {
    const onClose = vi.fn()
    const onPassed = vi.fn()

    vi.mocked(usersApi.startPlacementAttempt).mockResolvedValue({
      attemptId: 'att-123',
      targetLevel: 'N4',
      totalQuestions: 2,
      passScore: 2,
      minDurationSeconds: 0,
      issuedAt: new Date().toISOString(),
      questions: [
        { id: 'q1', category: 'grammar', question: 'Q1 stem', questionRomaji: 'q1', options: ['A1', 'B1', 'C1', 'D1'] },
        { id: 'q2', category: 'kanji', question: 'Q2 stem', questionRomaji: 'q2', options: ['A2', 'B2', 'C2', 'D2'] },
      ],
    })

    vi.mocked(usersApi.submitPlacementAttempt).mockResolvedValue({
      attemptId: 'att-123',
      targetLevel: 'N4',
      score: 2,
      totalQuestions: 2,
      passScore: 2,
      passed: true,
      currentLevel: 'N4',
      studyLevel: 'N4',
      unlockedLevels: ['N5', 'N4'],
    })

    render(<LevelPlacementModal isOpen={true} targetLevel="N4" onClose={onClose} onPassed={onPassed} />)

    await waitFor(() => expect(screen.getByText('Q1 stem')).toBeDefined())
    fireEvent.click(screen.getByText('B1'))
    fireEvent.click(screen.getByRole('button', { name: /Next/i }))

    await waitFor(() => expect(screen.getByText('Q2 stem')).toBeDefined())
    fireEvent.click(screen.getByText('A2'))
    fireEvent.click(screen.getByRole('button', { name: /Submit Test/i }))

    await waitFor(() => expect(screen.getByText(/Congratulations!/i)).toBeDefined())
    expect(usersApi.submitPlacementAttempt).toHaveBeenCalledWith('att-123', [1, 0])
    expect(onPassed).toHaveBeenCalledTimes(1)
  })

  it('shows translated notice on PLACEMENT_DISABLED and PLACEMENT_POOL_INSUFFICIENT without crashing', async () => {
    const onClose = vi.fn()
    vi.mocked(usersApi.startPlacementAttempt).mockRejectedValueOnce({
      code: 'PLACEMENT_DISABLED',
      message: 'Placement testing is temporarily disabled by server configuration.',
    })

    const { unmount } = render(<LevelPlacementModal isOpen={true} targetLevel="N4" onClose={onClose} />)
    await waitFor(() =>
      expect(screen.getByText(/Placement testing is currently disabled/i)).toBeDefined(),
    )
    unmount()

    vi.mocked(usersApi.startPlacementAttempt).mockRejectedValueOnce({
      code: 'PLACEMENT_POOL_INSUFFICIENT',
      message: 'Pool insufficient',
    })
    render(<LevelPlacementModal isOpen={true} targetLevel="N4" onClose={onClose} />)
    await waitFor(() =>
      expect(screen.getByText(/being prepared and is not ready yet/i)).toBeDefined(),
    )
    fireEvent.click(screen.getAllByRole('button', { name: /Close/i })[1])
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})
