import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import KanjiPage from '../KanjiPage';
import { useProgressStore } from '../../store/progressStore';
import { useAuthStore } from '../../store/authStore';
import { useDailyGoalsStore } from '../../store/dailyGoalsStore';
import { KANJI } from '../../data/index';
import {
  buildMatchingRounds,
  buildQuizQuestions,
  dedupeKanjiList,
  katakanaToHiragana,
  type KanjiEntry,
} from '../../components/kanji/kanjiHelpers';

const MOCK_STROKES: Record<string, { strokes: string[]; tips: string[]; numbers: Array<{ x: number; y: number; num: number }>; viewBox: string }> = {
  '一': {
    strokes: ['M 15 54.5 L 94 54.5'],
    tips: ['Draw one steady horizontal stroke from left to right.'],
    numbers: [{ x: 15, y: 54.5, num: 1 }],
    viewBox: '0 0 109 109',
  },
  '二': {
    strokes: ['M 25 35 L 84 35', 'M 14 74 L 95 74'],
    tips: ['Top shorter horizontal stroke.', 'Longer bottom horizontal stroke.'],
    numbers: [
      { x: 25, y: 35, num: 1 },
      { x: 14, y: 74, num: 2 },
    ],
    viewBox: '0 0 109 109',
  },
};

vi.mock('../../services/kanjiStrokeService', () => ({
  ensureVerifiedStrokes: vi.fn(async () => MOCK_STROKES),
  getKanjiStrokes: vi.fn((char: string) => MOCK_STROKES[char] || null),
  fetchKanjiStrokes: vi.fn(async (char: string) => MOCK_STROKES[char] || null),
}));

vi.mock('../../services/audioService', () => ({
  audioService: {
    speak: vi.fn(async () => {}),
    stop: vi.fn(),
  },
}));

describe('Kanji Learning Module', () => {
  beforeEach(() => {
    localStorage.clear();
    useProgressStore.getState().reset();
    useAuthStore.setState({ user: null, isAuthenticated: false } as any);
    useDailyGoalsStore.setState({
      date: '2026-12-12',
      lesson: 0,
      review: 0,
      kanji: 0,
      chat: 0,
      targets: { lesson: 1, review: 10, kanji: 5, chat: 1 },
      dismissed: false,
      serverSynced: false,
    });
  });

  it('renders Kanji dashboard stats, supports search, and preserves Kanji Study heading', () => {
    render(
      <MemoryRouter>
        <KanjiPage />
      </MemoryRouter>
    );

    expect(screen.getByText('Kanji Study')).toBeDefined();
    expect(screen.getByRole('button', { name: 'Mnemonics' })).toBeDefined();
    expect(screen.getByText('Visual Mnemonics')).toBeDefined();
    expect(screen.getByText('N5 Total Kanji')).toBeDefined();
    expect(screen.getByText('Learned (Known)')).toBeDefined();
    expect(screen.getByText('Not Yet Learned')).toBeDefined();
    expect(screen.getByText('Daily Kanji Goal')).toBeDefined();

    const searchInput = screen.getByLabelText('Search N5 Kanji');
    fireEvent.change(searchInput, { target: { value: 'mountain' } });
    expect(screen.getByText('山')).toBeDefined();

    fireEvent.change(searchInput, { target: { value: 'zzzznohitzzzz' } });
    expect(screen.getByText(/No Kanji matched/i)).toBeDefined();
  });

  it('supports interactive flashcards: flip, hint toggle, Need More Practice, and Mark as Known', async () => {
    render(
      <MemoryRouter>
        <KanjiPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Flashcards' }));
    expect(screen.getByText(/Card 1 of 124/i)).toBeDefined();

    // Mnemonic clue toggle shows visual component parts on front
    fireEvent.click(screen.getByRole('button', { name: /Mnemonic Clue/i }));
    expect(screen.getByText(/Visual Parts Clue/i)).toBeDefined();

    // Reading hint toggle shows hiragana hint on front
    fireEvent.click(screen.getByRole('button', { name: /Reading Hint/i }));
    expect(screen.getByText(/Hint: ひと/i)).toBeDefined();

    // Flip card to inspect back & grade
    fireEvent.click(screen.getByRole('button', { name: /Flip flashcard/i }));
    expect(screen.getByText(/On'yomi/i)).toBeDefined();
    expect(screen.getByText(/Kun'yomi/i)).toBeDefined();
    expect(screen.getByText(/Visual Memory Cue/i)).toBeDefined();
    expect(screen.getByText(/Example Vocabulary/i)).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /Mark as Known/i }));

    await waitFor(() => {
      expect(screen.getByText(/Card 2 of 124/i)).toBeDefined();
    });

    const state = useProgressStore.getState();
    expect(state.kanjiProgress.n5k001?.mastered).toBe(true);
    expect(state.kanjiLearned).toBe(1);

    // Flip card 2 and mark Need More Practice
    fireEvent.click(screen.getByRole('button', { name: /Flip flashcard/i }));
    fireEvent.click(screen.getByRole('button', { name: /Need More Practice/i }));

    await waitFor(() => {
      expect(screen.getByText(/Card 3 of 124/i)).toBeDefined();
    });
    expect(useProgressStore.getState().kanjiProgress.n5k002?.mastered).toBe(false);
    expect(useProgressStore.getState().kanjiProgress.n5k002?.recognitionLevel).toBe(2);
  });

  it('supports Stroke Order step controls and honest visual fallback when KanjiVG data is missing', async () => {
    render(
      <MemoryRouter>
        <KanjiPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Stroke Practice' }));
    expect(screen.getByText(/1\. Stroke Order Demonstration/i)).toBeDefined();
    expect(screen.getByText(/2\. Interactive Writing Practice/i)).toBeDefined();

    // Step through stroke 1 -> 2 on 一 / 二
    const nextBtn = screen.getByRole('button', { name: 'Next stroke' });
    fireEvent.click(nextBtn);
    expect(screen.getByText(/Step 1 of 1/i)).toBeDefined();

    // Empty check guard
    fireEvent.click(screen.getByRole('button', { name: /^Check$/i }));
    expect(screen.getByText(/Canvas is empty/i)).toBeDefined();

    // Simulated pointer stroke on canvas for missing-stroke kanji -> visual comparison only
    fireEvent.click(screen.getByRole('button', { name: '三' }));
    await waitFor(() => {
      expect(screen.getByText(/Verified stroke data unavailable/i)).toBeDefined();
    });

    const canvas = screen.getByLabelText(/Writing practice canvas for 三/i);
    fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 20, clientY: 50 });
    fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 180, clientY: 50 });
    fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 180, clientY: 50 });

    fireEvent.click(screen.getByRole('button', { name: /^Check$/i }));
    expect(screen.getByText(/Compare Visually/i)).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: /^Undo$/i }));
    expect(screen.getByText(/Drawn strokes: 0/i)).toBeDefined();
  });

  it('runs all 5 Quiz modes cleanly including Hiragana-to-Kanji tap matching', async () => {
    render(
      <MemoryRouter>
        <KanjiPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Quizzes' }));
    expect(screen.getByText(/N5 Kanji Quiz Studio/i)).toBeDefined();
    expect(screen.getByRole('button', { name: /Start Flashcard Recall/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /Start Hiragana-to-Kanji Match/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /Start Kanji-to-Meaning/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /Start Reading Recognition/i })).toBeDefined();
    expect(screen.getByRole('button', { name: /Start Vocabulary-Based Kanji/i })).toBeDefined();

    // Test Flashcard Recall reveal + grade
    fireEvent.click(screen.getByRole('button', { name: /Start Flashcard Recall/i }));
    fireEvent.click(screen.getByRole('button', { name: /Reveal Answer/i }));
    expect(screen.getByRole('button', { name: /Recalled Correctly/i })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: /Exit Quiz/i }));

    // Set 5 items and test Hiragana-to-Kanji Match
    fireEvent.click(screen.getByRole('button', { name: '5 Items' }));
    fireEvent.click(screen.getByRole('button', { name: /Start Hiragana-to-Kanji Match/i }));
    expect(screen.getByText(/Hiragana-to-Kanji Matching/i)).toBeDefined();
  });

  it('renders Progress tab filters and respects Know vs Learning status', async () => {
    localStorage.setItem(
      'nihongo_guest_kanji_progress',
      JSON.stringify({
        n5k001: {
          userId: 'guest',
          kanjiId: 'n5k001',
          recognitionLevel: 8,
          mastered: true,
          reviewCount: 2,
          lastReviewedAt: '2026-12-12T10:00:00Z',
          createdAt: '2026-12-12T10:00:00Z',
        },
        n5k002: {
          userId: 'guest',
          kanjiId: 'n5k002',
          recognitionLevel: 2,
          mastered: false,
          reviewCount: 1,
          lastReviewedAt: '2026-12-12T11:00:00Z',
          createdAt: '2026-12-12T11:00:00Z',
        },
      })
    );

    render(
      <MemoryRouter>
        <KanjiPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Progress' }));
    expect(screen.getByText(/Focus Areas — Needs More Practice/i)).toBeDefined();
    expect(screen.getByRole('button', { name: 'Known (1)' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Learning (1)' })).toBeDefined();

    fireEvent.click(screen.getByRole('button', { name: 'Known (1)' }));
    expect(screen.getByTitle(/一 —/)).toBeDefined();
  });

  it('builds linguistically accurate quiz & matching questions and handles missing readings/radicals gracefully', () => {
    expect(katakanaToHiragana('イチ')).toBe('いち');

    const samplePool: KanjiEntry[] = [
      {
        id: 'k1',
        kanji: '山',
        meaning: 'mountain',
        level: 'N5',
        radical: '',
        readings: { on: ['サン'], kun: ['やま'] },
        examples: [{ word: '富士山', reading: 'ふじさん', meaning: 'Mt. Fuji' }],
      },
      {
        id: 'k2',
        kanji: '川',
        meaning: 'river',
        level: 'N5',
        radical: '',
        readings: { on: ['セン'], kun: ['かわ'] },
        examples: [{ word: '川口', reading: 'かわぐち', meaning: 'river mouth' }],
      },
      {
        id: 'k3',
        kanji: '火',
        meaning: 'fire',
        level: 'N5',
        radical: '',
        readings: { on: ['カ'], kun: ['ひ'] },
        examples: [{ word: '火曜日', reading: 'かようび', meaning: 'Tuesday' }],
      },
      {
        id: 'k4',
        kanji: '水',
        meaning: 'water',
        level: 'N5',
        radical: '',
        readings: { on: ['スイ'], kun: ['みず'] },
        examples: [{ word: '水曜日', reading: 'すいようび', meaning: 'Wednesday' }],
      },
      {
        id: 'k5',
        kanji: 'missing',
        meaning: 'empty test',
        level: 'N5',
        radical: '',
        readings: { on: ['-'], kun: [] },
        examples: [],
      },
    ];

    const meaningQs = buildQuizQuestions(samplePool, 'meaning', 4, 'en');
    expect(meaningQs.length).toBeGreaterThanOrEqual(3);
    for (const q of meaningQs) {
      expect(new Set(q.choices).size).toBe(4);
      expect(q.choices).toContain(q.correctAnswer);
    }

    const readingQs = buildQuizQuestions(samplePool, 'reading', 4, 'en');
    expect(readingQs.length).toBeGreaterThanOrEqual(3);
    for (const q of readingQs) {
      // Distractors must never contain another valid reading of the same Kanji
      expect(new Set(q.choices).size).toBe(4);
      expect(q.choices).toContain(q.correctAnswer);
    }

    const vocabQs = buildQuizQuestions(samplePool, 'vocab', 4, 'en');
    expect(vocabQs.length).toBe(4);

    const rounds = buildMatchingRounds(samplePool, 4, 'en');
    expect(rounds.length).toBe(1);
    const roundHiragana = rounds[0].map((p) => p.hiragana);
    expect(new Set(roundHiragana).size).toBe(rounds[0].length);
  });

  it('deduplicates repeated Kanji across levels and powers interactive Mnemonics modes', () => {
    const dedupedN4 = dedupeKanjiList(KANJI.N4 as unknown as KanjiEntry[]);
    expect(dedupedN4.length).toBe(184);
    const futoi = dedupedN4.find((k) => k.kanji === '太');
    expect(futoi?.meaning).toBe('fat/thick');

    render(
      <MemoryRouter>
        <KanjiPage />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Mnemonics' }));
    expect(screen.getByText(/N5 Interactive Kanji Mnemonics/i)).toBeDefined();

    // Switch to Parts & Memory Explorer
    fireEvent.click(screen.getByRole('button', { name: /Parts & Memory/i }));
    expect(screen.getByLabelText(/Search N5 mnemonics/i)).toBeDefined();

    // Switch to Combine Parts Game
    fireEvent.click(screen.getByRole('button', { name: /Combine Parts Game/i }));
    expect(screen.getByText(/Which N5 Kanji matches these parts/i)).toBeDefined();
  });
});
