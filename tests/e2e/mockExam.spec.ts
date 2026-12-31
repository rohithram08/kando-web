import fs from 'node:fs';
import { test, expect, type Page } from '@playwright/test';

const localChromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
if (!process.env.CI && process.platform === 'win32' && fs.existsSync(localChromePath)) {
  test.use({ launchOptions: { executablePath: localChromePath } });
}

const MOCK_USER = {
  id: 'u-mock-e2e',
  email: 'mock-e2e@example.com',
  username: 'MockLearner',
  nativeLanguage: 'English',
  currentLevel: 'N5',
  studyLevel: 'N5',
  avatarUrl: null,
  avatarId: 'avatar-1',
  avatarConfig: null,
  xpPoints: 100,
  streakDays: 2,
  timezone: 'UTC',
  timezoneUserSet: true,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};

function tinySilentWav(): Buffer {
  const sampleRate = 8000;
  const numSamples = 800;
  const dataBytes = numSamples * 2;
  const buf = Buffer.alloc(44 + dataBytes);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);
  return buf;
}

function syntheticSection(mode: 'official' | 'practice', sectionKey: 'vocabulary' | 'grammar_reading' | 'listening') {
  const meta = {
    vocabulary: { idx: 0, titleEn: 'Vocabulary', titleJa: '文字・語彙', durationSec: 1200 },
    grammar_reading: { idx: 1, titleEn: 'Grammar & Reading', titleJa: '文法・読解', durationSec: 2400 },
    listening: { idx: 2, titleEn: 'Listening', titleJa: '聴解', durationSec: 1800 },
  }[sectionKey];

  return {
    attemptId: `att-e2e-${mode}`,
    paperId: mode === 'official' ? 'n5-official-01' : 'n5-practice-pool',
    paperTitle: mode === 'official' ? 'Synthetic Official N5 Paper 1' : 'Synthetic Practice Drill',
    level: 'N5',
    mode,
    status: 'in_progress',
    currentSectionIndex: meta.idx,
    sectionKey,
    sectionTitleEn: meta.titleEn,
    sectionTitleJa: meta.titleJa,
    durationSec: meta.durationSec,
    sectionStartedAt: new Date().toISOString(),
    sectionDeadlineAt: mode === 'official' ? new Date(Date.now() + 900_000).toISOString() : null,
    sectionsOverview: [
      { key: 'vocabulary', order: 0, titleJa: '文字・語彙', titleEn: 'Vocabulary', durationSec: 1200, completed: meta.idx > 0 },
      { key: 'grammar_reading', order: 1, titleJa: '文法・読解', titleEn: 'Grammar & Reading', durationSec: 2400, completed: meta.idx > 1 },
      { key: 'listening', order: 2, titleJa: '聴解', titleEn: 'Listening', durationSec: 1800, completed: false },
    ],
    questions: [
      {
        id: `syn-${sectionKey}-1`,
        sectionKey,
        mondaiNo: 1,
        questionOrder: 1,
        questionType: sectionKey === 'listening' ? 'listening_task' : 'kanji_reading',
        passageId: null,
        passageRuby: null,
        promptRuby: `E2E Synthetic ${sectionKey} prompt`,
        options: ['Opt 1', 'Opt 2', 'Opt 3', 'Opt 4'],
        audioUrl: sectionKey === 'listening' ? '/api/mock-exams/audio/syn-aud-1?token=e2etok' : null,
        illustrationKey: sectionKey === 'listening' ? 'grid4:clock_0815|clock_0830|clock_0900|clock_0915' : null,
        answerPauseSec: 1,
      },
    ],
  };
}

async function setupMockExamRoutes(page: Page) {
  await page.context().addCookies([{ name: 'kando_session', value: '1', url: 'http://127.0.0.1:4173' }]);

  await page.route('**/api/**', async (route) => {
    const url = new URL(route.request().url());
    const path = url.pathname;

    if (path === '/api/auth/bootstrap') return route.fulfill({ status: 404, json: {} });
    if (path === '/api/auth/me') return route.fulfill({ json: MOCK_USER });
    if (path === '/api/goals/today') {
      return route.fulfill({ json: { dayKey: '2026-12-31', timezone: 'UTC', dismissed: false, goals: [] } });
    }
    if (path === '/api/progress') {
      return route.fulfill({
        json: {
          totalXP: 100,
          streakDays: 2,
          userLevel: 2,
          jlptLevel: 'N5',
          lessonsCompleted: 0,
          kanjiLearned: 0,
          vocabLearned: 0,
          cardsReviewed: 0,
          cardsMastered: 0,
          srsReviewsDue: 0,
        },
      });
    }
    if (path === '/api/users/alerts/inbox') {
      return route.fulfill({ json: { alerts: [], unreadCount: 0, nextCursor: null } });
    }
    if (path === '/api/users/level-status') {
      return route.fulfill({
        json: {
          studyLevel: 'N5',
          unlocked: ['N5'],
          nextLevel: 'N4',
          readyToLevelUp: false,
        },
      });
    }

    if (path === '/api/mock-exams/overview') {
      return route.fulfill({
        json: {
          brandTitle: 'Nihongo Master Mock Exam',
          officialDisclaimer: 'Unofficial Nihongo Master Mock Exam.',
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
                  title: 'Synthetic Official N5 Paper 1',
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
              officialPapers: [],
              practicePool: {
                available: false,
                paperId: null,
                totalQuestions: 0,
                remainingEligibleQuestions: 0,
                maxExposuresPerQuestion: 3,
                latestAttemptId: null,
              },
            },
          ],
        },
      });
    }

    if (path === '/api/mock-exams/attempts' && route.request().method() === 'POST') {
      const body = route.request().postDataJSON() as { mode: 'official' | 'practice' };
      return route.fulfill({ status: 201, json: syntheticSection(body.mode, 'vocabulary') });
    }

    if (path.endsWith('/sections/vocabulary/submit')) {
      const isOfficial = path.includes('att-e2e-official');
      return route.fulfill({
        json: { completed: false, nextSection: syntheticSection(isOfficial ? 'official' : 'practice', 'grammar_reading') },
      });
    }
    if (path.endsWith('/sections/grammar_reading/submit')) {
      const isOfficial = path.includes('att-e2e-official');
      return route.fulfill({
        json: { completed: false, nextSection: syntheticSection(isOfficial ? 'official' : 'practice', 'listening') },
      });
    }
    if (path.endsWith('/sections/listening/submit')) {
      const isOfficial = path.includes('att-e2e-official');
      return route.fulfill({
        json: {
          completed: true,
          result: {
            attemptId: isOfficial ? 'att-e2e-official' : 'att-e2e-practice',
            completedAt: '2026-12-31T12:00:00Z',
            learnerName: 'MockLearner',
            report: {
              brandTitle: 'Nihongo Master Mock Exam',
              officialNotice: 'Unofficial study estimate.',
              scoreLabel: 'Estimated Score',
              level: 'N5',
              mode: isOfficial ? 'official' : 'practice',
              paperId: isOfficial ? 'n5-official-01' : 'n5-practice-pool',
              paperTitle: isOfficial ? 'Synthetic Official N5 Paper 1' : 'Synthetic Practice Drill',
              scaledTotal: 150,
              scaledMax: 180,
              passScoreMin: 80,
              passed: isOfficial,
              totalElapsedMs: 90_000,
              elapsedMsBySection: { vocabulary: 30_000, grammar_reading: 30_000, listening: 30_000 },
              sectionScores: {
                vocabulary: { rawCorrect: 1, rawTotal: 1, accuracyPct: 100 },
                grammar_reading: { rawCorrect: 1, rawTotal: 1, accuracyPct: 100 },
                listening: { rawCorrect: 1, rawTotal: 1, scaledScore: 50, scaledMax: 60, minRequired: 19, passed: true },
                langAndReadingCombined: {
                  rawCorrect: 2,
                  rawTotal: 2,
                  scaledScore: 100,
                  scaledMax: 120,
                  minRequired: 38,
                  passed: true,
                },
              },
              subAreaBands: [
                { subArea: 'kanji_reading', label: 'Kanji Reading', correct: 1, total: 1, accuracyPct: 100, band: 'A', studyRoute: '/kanji' },
              ],
              weakAreaLinks: [],
            },
            certificate: isOfficial
              ? {
                  certificateCode: 'NM-E2E-N5-01',
                  title: 'Certificate of Achievement (Unofficial)',
                  learnerName: 'MockLearner',
                  level: 'N5',
                  estimatedScore: 150,
                  maxScore: 180,
                  issuedAt: '2026-12-31T12:00:00Z',
                  audioCredit: 'VOICEVOX Nemo',
                }
              : null,
            questionReview: isOfficial
              ? null
              : [
                  {
                    id: 'syn-vocabulary-1',
                    sectionKey: 'vocabulary',
                    mondaiNo: 1,
                    questionOrder: 1,
                    subArea: 'kanji_reading',
                    passageRuby: null,
                    promptRuby: 'E2E Synthetic vocabulary prompt',
                    options: ['Opt 1', 'Opt 2', 'Opt 3', 'Opt 4'],
                    userAnswerIndex: 0,
                    correctAnswerIndex: 0,
                    isCorrect: true,
                    explanation: 'Synthetic review rationale.',
                    audioUrl: null,
                  },
                ],
          },
        },
      });
    }

    if (path.startsWith('/api/mock-exams/audio/')) {
      return route.fulfill({
        status: 200,
        contentType: 'audio/wav',
        body: tinySilentWav(),
      });
    }

    return route.fulfill({ json: {} });
  });
}

test.describe('Nihongo Master Mock Exam E2E (mocked API, synthetic fixtures)', () => {
  test('Official Exam progresses through 3 timed sections with confirmation modals and renders certificate', async ({ page }) => {
    await setupMockExamRoutes(page);
    await page.goto('/mock-exam');

    await expect(page.getByRole('heading', { name: 'Nihongo Master Mock Exam' })).toBeVisible();
    await page.getByRole('button', { name: /Begin Official Exam/i }).click();

    await expect(page.getByText('E2E Synthetic vocabulary prompt')).toBeVisible();
    await expect(page.getByText(/Time Left:/i)).toBeVisible();
    await page.getByRole('button', { name: /Opt 1/i }).click();
    await page.getByRole('button', { name: /Submit Section/i }).click();

    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: /Confirm & Start Next Section/i }).click();

    await expect(page.getByText('E2E Synthetic grammar_reading prompt')).toBeVisible();
    await page.getByRole('button', { name: /Submit Section/i }).click();

    await expect(page.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: /Confirm & Start Next Section/i }).click();

    await expect(page.getByText('E2E Synthetic listening prompt')).toBeVisible();
    await page.getByRole('button', { name: /Submit Listening/i }).click();

    await expect(page.getByText('NM-E2E-N5-01')).toBeVisible();
    await expect(page.getByText(/Official Exam Mode keeps question items and answer keys private/i)).toBeVisible();
    await expect(page.getByText('Practice Question-by-Question Review')).toHaveCount(0);
  });

  test('Practice Mode uses untimed stopwatch and reveals per-question review', async ({ page }) => {
    await setupMockExamRoutes(page);
    await page.goto('/mock-exam');

    await page.getByRole('button', { name: /Start Practice Drill/i }).click();
    await expect(page.getByText(/Elapsed:/i)).toBeVisible();
    await page.getByRole('button', { name: /Submit Section/i }).click();

    await page.getByRole('button', { name: /Confirm & Start Next Section/i }).click();
    await page.getByRole('button', { name: /Submit Section/i }).click();
    await page.getByRole('button', { name: /Confirm & Start Next Section/i }).click();

    await page.getByRole('button', { name: /Submit Listening/i }).click();
    await expect(page.getByText('Practice Question-by-Question Review')).toBeVisible();
    await expect(page.getByText('Synthetic review rationale.')).toBeVisible();
  });
});
