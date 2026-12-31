import React from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MockExamPage from '../MockExamPage';
import ExamRubyText from '../../components/mockExam/ExamRubyText';
import MockExamIllustration from '../../components/mockExam/MockExamIllustration';
import ListeningAutoPlayer from '../../components/mockExam/ListeningAutoPlayer';
import * as mockExamsApi from '../../api/mockExams';
import type { MockExamResultDto } from '../../api/contracts/api-contracts';

vi.mock('../../api/mockExams', () => ({
  fetchMockExamOverview: vi.fn(),
  startMockExamAttemptApi: vi.fn(),
  fetchActiveMockSectionApi: vi.fn(),
  submitMockSectionApi: vi.fn(),
  abandonMockAttemptApi: vi.fn(),
  fetchMockExamResultApi: vi.fn(),
  fetchSignedMockAudioBlobUrl: vi.fn(),
}));

const SYNTHETIC_OVERVIEW: mockExamsApi.MockExamOverviewResponse = {
  brandTitle: 'Nihongo Master Mock Exam',
  officialDisclaimer: 'Unofficial study mock assessment (not official JEES/JLPT).',
  studyLevel: 'N5',
  activeAttempt: null,
  levels: [
    {
      level: 'N5',
      levelUnlocked: true,
      sections: [
        { key: 'vocabulary', order: 0, titleJa: '文字・語彙', titleEn: 'Vocabulary', durationSec: 1200 },
        { key: 'grammar_reading', order: 1, titleJa: '文法・読解', titleEn: 'Grammar & Reading', durationSec: 2400 },
        { key: 'listening', order: 2, titleJa: '聴解', titleEn: 'Listening', durationSec: 1800 },
      ],
      passThresholds: {
        totalMin: 80,
        totalMax: 180,
        langReadMin: 38,
        langReadMax: 120,
        listeningMin: 19,
        listeningMax: 60,
      },
      officialPapers: [
        {
          paperId: 'n5-official-01',
          paperNumber: 1,
          title: 'Synthetic Official Paper 1',
          questionCount: 3,
          totalMinutes: 90,
          cooldownRetryAt: null,
          latestSummary: null,
        },
      ],
      practicePool: {
        available: true,
        paperId: 'n5-practice-pool',
        totalQuestions: 3,
        remainingEligibleQuestions: 3,
        maxExposuresPerQuestion: 3,
        latestAttemptId: null,
      },
    },
    {
      level: 'N4',
      levelUnlocked: false,
      sections: [
        { key: 'vocabulary', order: 0, titleJa: '文字・語彙', titleEn: 'Vocabulary', durationSec: 1500 },
        { key: 'grammar_reading', order: 1, titleJa: '文法・読解', titleEn: 'Grammar & Reading', durationSec: 3000 },
        { key: 'listening', order: 2, titleJa: '聴解', titleEn: 'Listening', durationSec: 2100 },
      ],
      passThresholds: {
        totalMin: 90,
        totalMax: 180,
        langReadMin: 38,
        langReadMax: 120,
        listeningMin: 19,
        listeningMax: 60,
      },
      officialPapers: [
        {
          paperId: 'n4-official-01',
          paperNumber: 1,
          title: 'Synthetic Locked N4 Paper 1',
          questionCount: 3,
          totalMinutes: 110,
          cooldownRetryAt: null,
          latestSummary: null,
        },
      ],
      practicePool: {
        available: true,
        paperId: 'n4-practice-pool',
        totalQuestions: 3,
        remainingEligibleQuestions: 3,
        maxExposuresPerQuestion: 3,
        latestAttemptId: null,
      },
    },
  ],
};

function makeSection(
  mode: 'official' | 'practice',
  sectionKey: 'vocabulary' | 'grammar_reading' | 'listening',
): mockExamsApi.ActiveMockSectionResponse {
  const futureDeadline = mode === 'official' ? new Date(Date.now() + 600_000).toISOString() : null;
  const startedAt = new Date().toISOString();
  const titles = {
    vocabulary: { en: 'Vocabulary', ja: '文字・語彙', idx: 0, dur: 1200 },
    grammar_reading: { en: 'Grammar & Reading', ja: '文法・読解', idx: 1, dur: 2400 },
    listening: { en: 'Listening', ja: '聴解', idx: 2, dur: 1800 },
  }[sectionKey];

  return {
    attemptId: `att-${mode}-1`,
    paperId: mode === 'official' ? 'n5-official-01' : 'n5-practice-pool',
    paperTitle: mode === 'official' ? 'Synthetic Official Paper 1' : 'Synthetic Practice Pool',
    level: 'N5',
    mode,
    status: 'in_progress',
    currentSectionIndex: titles.idx,
    sectionKey,
    sectionTitleEn: titles.en,
    sectionTitleJa: titles.ja,
    durationSec: titles.dur,
    sectionStartedAt: startedAt,
    sectionDeadlineAt: futureDeadline,
    sectionsOverview: [
      { key: 'vocabulary', order: 0, titleJa: '文字・語彙', titleEn: 'Vocabulary', durationSec: 1200, completed: titles.idx > 0 },
      { key: 'grammar_reading', order: 1, titleJa: '文法・読解', titleEn: 'Grammar & Reading', durationSec: 2400, completed: titles.idx > 1 },
      { key: 'listening', order: 2, titleJa: '聴解', titleEn: 'Listening', durationSec: 1800, completed: false },
    ],
    questions: [
      {
        id: `q-${sectionKey}-1`,
        sectionKey,
        mondaiNo: 1,
        questionOrder: 1,
        questionType: sectionKey === 'listening' ? 'listening_task' : 'kanji_reading',
        passageId: null,
        passageRuby: null,
        promptRuby: `Synthetic ${sectionKey} prompt 1`,
        options: ['Synthetic opt A', 'Synthetic opt B', 'Synthetic opt C', 'Synthetic opt D'],
        audioUrl: sectionKey === 'listening' ? '/api/mock-exams/audio/a1?token=sig' : null,
        illustrationKey: sectionKey === 'listening' ? 'grid4:bread|milk|apple|banana' : null,
        answerPauseSec: 2,
      },
    ],
  };
}

function makeResult(mode: 'official' | 'practice'): MockExamResultDto {
  return {
    attemptId: `att-${mode}-1`,
    completedAt: '2026-12-31T12:00:00Z',
    learnerName: 'Test Learner',
    report: {
      brandTitle: 'Nihongo Master Mock Exam',
      officialNotice: 'Unofficial study estimate (Nihongo Master Mock Exam).',
      scoreLabel: 'Estimated Score',
      level: 'N5',
      mode,
      paperId: mode === 'official' ? 'n5-official-01' : 'n5-practice-pool',
      paperTitle: mode === 'official' ? 'Synthetic Official Paper 1' : 'Synthetic Practice Drill',
      scaledTotal: 142,
      scaledMax: 180,
      passScoreMin: 80,
      passed: mode === 'official',
      totalElapsedMs: 125_000,
      elapsedMsBySection: { vocabulary: 40_000, grammar_reading: 50_000, listening: 35_000 },
      sectionScores: {
        vocabulary: { rawCorrect: 1, rawTotal: 1, accuracyPct: 100 },
        grammar_reading: { rawCorrect: 1, rawTotal: 1, accuracyPct: 100 },
        listening: {
          rawCorrect: 1,
          rawTotal: 1,
          scaledScore: 47,
          scaledMax: 60,
          minRequired: 19,
          passed: true,
        },
        langAndReadingCombined: {
          rawCorrect: 2,
          rawTotal: 2,
          scaledScore: 95,
          scaledMax: 120,
          minRequired: 38,
          passed: true,
        },
      },
      subAreaBands: [
        { subArea: 'kanji_reading', label: 'Kanji Reading', correct: 1, total: 1, accuracyPct: 100, band: 'A', studyRoute: '/kanji' },
        { subArea: 'listening_task', label: 'Listening: Task', correct: 1, total: 1, accuracyPct: 100, band: 'A', studyRoute: '/listening' },
      ],
      weakAreaLinks: [{ subArea: 'grammar_form', label: 'Grammar', route: '/grammar' }],
    },
    certificate:
      mode === 'official'
        ? {
            certificateCode: 'NM-N5-TEST-0001',
            title: 'Certificate of Achievement (Unofficial)',
            learnerName: 'Test Learner',
            level: 'N5',
            estimatedScore: 142,
            maxScore: 180,
            issuedAt: '2026-12-31T12:00:00Z',
            audioCredit: 'VOICEVOX Nemo',
          }
        : null,
    questionReview:
      mode === 'practice'
        ? [
            {
              id: 'q-vocab-1',
              sectionKey: 'vocabulary',
              mondaiNo: 1,
              questionOrder: 1,
              subArea: 'kanji_reading',
              passageRuby: null,
              promptRuby: 'Synthetic practice item',
              options: ['Choice 1', 'Choice 2', 'Choice 3', 'Choice 4'],
              userAnswerIndex: 0,
              correctAnswerIndex: 0,
              isCorrect: true,
              explanation: 'Synthetic explanation shown in practice review only.',
              audioUrl: null,
            },
          ]
        : null,
  };
}

describe('Mock Exam components and workflows (synthetic fixtures)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(mockExamsApi.fetchMockExamOverview).mockResolvedValue(SYNTHETIC_OVERVIEW);
    vi.mocked(mockExamsApi.fetchSignedMockAudioBlobUrl).mockResolvedValue('blob:mock-audio-1');
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => undefined);
    if (!URL.revokeObjectURL) {
      URL.revokeObjectURL = vi.fn();
    } else {
      vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    }
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('ExamRubyText renders furigana ruby elements and double-underlined focus spans', () => {
    const { container } = render(
      <ExamRubyText text="[[てすと]] {合成|ごうせい} ぶん" />,
    );
    const rt = container.querySelector('rt');
    expect(rt?.textContent).toBe('ごうせい');
    const underlined = container.querySelector('.border-double');
    expect(underlined?.textContent).toBe('てすと');
  });

  it('MockExamIllustration renders grid4, clock, calendar, scene, and flyer modes', () => {
    const { rerender } = render(
      <MockExamIllustration illustrationKey="grid4:clock_0830|cal_04|apple|banana" />,
    );
    expect(screen.getByRole('img', { name: '8:30' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: '4' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'apple' })).toBeInTheDocument();

    rerender(<MockExamIllustration illustrationKey="grid4:notebook|ruler|ticket|cup" />);
    expect(screen.getByRole('img', { name: 'notebook' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'ruler' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'ticket' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'cup' })).toBeInTheDocument();

    rerender(<MockExamIllustration illustrationKey="scene:borrow_pen_arrow" />);
    expect(screen.getByRole('img', { name: 'borrow_pen_arrow' })).toBeInTheDocument();

    rerender(
      <MockExamIllustration
        illustrationKey="flyer:notice"
        passageRuby={'[FLYER]\nTITLE: Synthetic Notice\nROW: Item A | 10:00\nNOTE: Synthetic note'}
      />,
    );
    expect(screen.getByText('Synthetic Notice')).toBeInTheDocument();
    expect(screen.getByText('Synthetic note')).toBeInTheDocument();
  });

  it('ListeningAutoPlayer auto-plays and advances in official mode after answer gap', async () => {
    vi.useFakeTimers();
    const onDone = vi.fn();

    const { container } = render(
      <ListeningAutoPlayer
        questionId="q1"
        audioUrl="/api/mock-exams/audio/a1?token=sig"
        answerPauseSec={2}
        mode="official"
        autoAdvance
        onTrackFinishedAndGapElapsed={onDone}
      />,
    );

    await act(async () => {
      await Promise.resolve();
    });

    const audio = container.querySelector('audio') as HTMLAudioElement;
    expect(audio).toBeTruthy();

    act(() => {
      fireEvent.ended(audio);
    });
    expect(screen.getByText(/Answer Time Remaining/i)).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(2200);
    });
    expect(onDone).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('Official Exam enforces section break confirmation and hides answer key on completion', async () => {
    vi.mocked(mockExamsApi.startMockExamAttemptApi).mockResolvedValue(makeSection('official', 'vocabulary'));
    vi.mocked(mockExamsApi.submitMockSectionApi)
      .mockResolvedValueOnce({ completed: false, nextSection: makeSection('official', 'grammar_reading') })
      .mockResolvedValueOnce({ completed: false, nextSection: makeSection('official', 'listening') })
      .mockResolvedValueOnce({ completed: true, result: makeResult('official') });

    render(
      <MemoryRouter>
        <MockExamPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText('Synthetic Official Paper 1')).toBeInTheDocument();
    });

    // Locked level N4 keeps Begin Official Exam disabled while Practice remains open
    fireEvent.click(screen.getByRole('button', { name: 'N4' }));
    expect(screen.getByRole('button', { name: /Begin Official Exam/i })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'N5' }));

    fireEvent.click(screen.getByRole('button', { name: /Begin Official Exam/i }));

    await waitFor(() => {
      expect(screen.getByText('Synthetic vocabulary prompt 1')).toBeInTheDocument();
    });
    expect(screen.getByText(/Time Left/i)).toBeInTheDocument();

    fireEvent.click(screen.getByText('Synthetic opt A'));
    fireEvent.click(screen.getByRole('button', { name: /Submit Section/i }));

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Confirm & Start Next Section/i }));

    await waitFor(() => {
      expect(screen.getByText('Synthetic grammar_reading prompt 1')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit Section/i }));

    await waitFor(() => {
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Confirm & Start Next Section/i }));

    await waitFor(() => {
      expect(screen.getByText('Synthetic listening prompt 1')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit Listening/i }));

    await waitFor(() => {
      expect(screen.getByText(/NM-N5-TEST-0001/)).toBeInTheDocument();
    });
    expect(screen.getByText(/Official Exam Mode keeps question items and answer keys private/i)).toBeInTheDocument();
    expect(screen.queryByText(/Practice Question-by-Question Review/i)).toBeNull();
    expect(screen.getAllByText(/VOICEVOX Nemo/).length).toBeGreaterThanOrEqual(1);
  });

  it('Practice Mode uses untimed stopwatch and shows full question review with no certificate', async () => {
    vi.mocked(mockExamsApi.startMockExamAttemptApi).mockResolvedValue(makeSection('practice', 'vocabulary'));
    vi.mocked(mockExamsApi.submitMockSectionApi)
      .mockResolvedValueOnce({ completed: false, nextSection: makeSection('practice', 'grammar_reading') })
      .mockResolvedValueOnce({ completed: false, nextSection: makeSection('practice', 'listening') })
      .mockResolvedValueOnce({ completed: true, result: makeResult('practice') });

    render(
      <MemoryRouter>
        <MockExamPage />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Start Practice Drill/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Start Practice Drill/i }));

    await waitFor(() => {
      expect(screen.getByText(/Elapsed:/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Submit Section/i }));
    await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Confirm & Start Next Section/i }));

    await waitFor(() => {
      expect(screen.getByText('Synthetic grammar_reading prompt 1')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit Section/i }));
    await waitFor(() => expect(screen.getByRole('dialog')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /Confirm & Start Next Section/i }));

    await waitFor(() => {
      expect(screen.getByText('Synthetic listening prompt 1')).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Submit Listening/i }));

    await waitFor(() => {
      expect(screen.getByText(/Practice Question-by-Question Review/i)).toBeInTheDocument();
    });
    expect(screen.getByText(/Synthetic explanation shown in practice review only/i)).toBeInTheDocument();
    expect(screen.queryByText(/Certificate of Achievement/i)).toBeNull();
  });
});
