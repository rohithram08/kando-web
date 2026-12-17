import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import LevelProgressCard from '../LevelProgressCard';
import * as usersApi from '../../../api/users';

const mockRefreshProfile = vi.fn().mockResolvedValue(undefined);
const mockUpdateSettings = vi.fn();

vi.mock('../../../store/authStore', () => ({
  useAuthStore: () => ({
    user: { id: 'u1', email: 'learner@example.com' },
    profile: { studyLevel: 'N5', currentLevel: 'N5' },
    refreshProfile: mockRefreshProfile,
  }),
}));

vi.mock('../../../store/settingsStore', () => ({
  useSettingsStore: (selector: any) => selector({ jlptLevel: 'N5', updateSettings: mockUpdateSettings }),
}));

vi.mock('../../../utils/confettiHelper', () => ({
  triggerRateLimitedConfetti: vi.fn(),
}));

vi.mock('../../../api/users', async (importOriginal) => {
  const actual = await importOriginal<typeof usersApi>();
  return {
    ...actual,
    getLevelStatus: vi.fn(),
    getPlacementStatus: vi.fn(),
    promoteLevel: vi.fn(),
    startPlacementAttempt: vi.fn(),
  };
});

describe('LevelProgressCard — Promotion & Placement', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows coverage progress and launches Placement Test modal before 70%', async () => {
    vi.mocked(usersApi.getLevelStatus).mockResolvedValue({
      studyLevel: 'N5',
      unlocked: ['N5'],
      nextLevel: 'N4',
      readyToLevelUp: false,
      coverage: {
        percent: 25,
        threshold: 70,
        categories: {
          vocabulary: { done: 50, total: 240, percent: 21 },
          kanji: { done: 30, total: 124, percent: 24 },
          grammar: { done: 10, total: 40, percent: 25 },
          reading: { done: 1, total: 5, percent: 20 },
        },
      },
    });
    vi.mocked(usersApi.getPlacementStatus).mockResolvedValue({
      enabled: true,
      questionsPerAttempt: 8,
      passScore: 7,
      minPoolPerLevel: 24,
      cooldownMinutes: 15,
      dailyCap: 3,
      minDurationSeconds: 30,
      attemptsToday: 0,
      remainingToday: 3,
      poolCounts: { N4: 24, N3: 0, N2: 0, N1: 0 },
      currentLevel: 'N5',
      studyLevel: 'N5',
    });
    vi.mocked(usersApi.startPlacementAttempt).mockResolvedValue({
      attemptId: 'att-1',
      targetLevel: 'N4',
      totalQuestions: 1,
      passScore: 1,
      minDurationSeconds: 0,
      issuedAt: new Date().toISOString(),
      questions: [{ id: 'q1', category: 'grammar', question: 'N4 Stem', questionRomaji: '', options: ['A', 'B', 'C', 'D'] }],
    });

    render(<LevelProgressCard />);

    await waitFor(() => expect(screen.getByText('25%')).toBeDefined());
    expect(screen.queryByRole('button', { name: /Promote to N4/i })).toBeNull();

    const testBtn = screen.getByRole('button', { name: /Take N4 Placement Test/i });
    fireEvent.click(testBtn);

    await waitFor(() => expect(usersApi.startPlacementAttempt).toHaveBeenCalledWith('N4'));
    expect(screen.getByText('N4 Stem')).toBeDefined();
  });

  it('calls POST /users/promote-level when >= 70% mastery is reached', async () => {
    vi.mocked(usersApi.getLevelStatus).mockResolvedValue({
      studyLevel: 'N5',
      unlocked: ['N5'],
      nextLevel: 'N4',
      readyToLevelUp: true,
      coverage: {
        percent: 74,
        threshold: 70,
        categories: {
          vocabulary: { done: 180, total: 240, percent: 75 },
          kanji: { done: 90, total: 124, percent: 73 },
          grammar: { done: 30, total: 40, percent: 75 },
          reading: { done: 4, total: 5, percent: 80 },
        },
      },
    });
    vi.mocked(usersApi.getPlacementStatus).mockResolvedValue({
      enabled: true,
      questionsPerAttempt: 8,
      passScore: 7,
      minPoolPerLevel: 24,
      cooldownMinutes: 15,
      dailyCap: 3,
      minDurationSeconds: 30,
      attemptsToday: 0,
      remainingToday: 3,
      poolCounts: { N4: 0, N3: 0, N2: 0, N1: 0 },
      currentLevel: 'N5',
      studyLevel: 'N5',
    });
    vi.mocked(usersApi.promoteLevel).mockResolvedValue({
      promoted: true,
      previousLevel: 'N5',
      studyLevel: 'N4',
      currentLevel: 'N4',
      unlockedLevels: ['N5', 'N4'],
      coverage: null,
    });

    render(<LevelProgressCard />);

    const promoteBtn = await screen.findByRole('button', { name: /Promote to N4/i });
    fireEvent.click(promoteBtn);

    await waitFor(() => expect(usersApi.promoteLevel).toHaveBeenCalledTimes(1));
    expect(mockUpdateSettings).toHaveBeenCalledWith({ jlptLevel: 'N4' });
    expect(mockRefreshProfile).toHaveBeenCalled();
  });
});
