import { getCurriculumMeaning } from '../../i18n';
import type { KanjiProgress } from '../../types/models';
import { shuffleArray } from '../../utils/shuffle';

export interface KanjiExampleItem {
  optional?: boolean;
  vocabularyId?: string;
  word: string;
  reading: string;
  romaji?: string;
  meaning: string;
}

export interface KanjiEntry {
  mnemonic?: import('./kanjiMnemonics').KanjiMnemonicInfo;
  id: string;
  aliasIds?: string[];
  kanji: string;
  meaning: string;
  meaning_ta?: string;
  meaning_hi?: string;
  level: string;
  strokeCount?: number;
  radical?: string;
  readings?: {
    on?: string[];
    kun?: string[];
  };
  examples?: KanjiExampleItem[];
}

export function dedupeKanjiList(items: KanjiEntry[]): KanjiEntry[] {
  const byChar = new Map<string, KanjiEntry>();
  for (const item of items) {
    if (!item?.kanji) continue;
    const existing = byChar.get(item.kanji);
    if (!existing) {
      byChar.set(item.kanji, { ...item, aliasIds: [item.id] });
      continue;
    }
    const mergedAliases = Array.from(new Set([...(existing.aliasIds || [existing.id]), item.id]));
    const seenExamples = new Set((existing.examples || []).map((e) => e.word));
    const extraExamples = (item.examples || []).filter((e) => !seenExamples.has(e.word));
    const mergedOn = Array.from(new Set([...(existing.readings?.on || []), ...(item.readings?.on || [])]));
    const mergedKun = Array.from(new Set([...(existing.readings?.kun || []), ...(item.readings?.kun || [])]));
    byChar.set(item.kanji, {
      ...existing,
      aliasIds: mergedAliases,
      radical: existing.radical?.trim() ? existing.radical : item.radical,
      readings: { on: mergedOn, kun: mergedKun },
      examples: [...(existing.examples || []), ...extraExamples],
    });
  }
  return Array.from(byChar.values());
}

export type KanjiLearningStatus = 'mastered' | 'learning' | 'unstarted';

export type QuizFormatId = 'recall' | 'matching' | 'meaning' | 'reading' | 'vocab';

export interface QuizQuestionItem {
  id: string;
  format: Exclude<QuizFormatId, 'matching'>;
  kanjiItem: KanjiEntry;
  prompt: string;
  subPrompt?: string;
  badgeText?: string;
  correctAnswer: string;
  choices: string[];
  explanation: string;
  audioText?: string;
}

export interface MatchingPairItem {
  id: string;
  kanji: string;
  hiragana: string;
  meaning: string;
  kanjiItem: KanjiEntry;
}

export function getKanjiKey(item: Pick<KanjiEntry, 'id' | 'kanji'>): string {
  return item.id || item.kanji;
}

export function getKanjiProgressEntry(
  item: Pick<KanjiEntry, 'id' | 'kanji' | 'aliasIds'>,
  progressMap: Record<string, KanjiProgress>
): KanjiProgress | undefined {
  if (!progressMap) return undefined;
  if (progressMap[item.id]) return progressMap[item.id];
  if (item.aliasIds) {
    for (const aliasId of item.aliasIds) {
      if (progressMap[aliasId]) return progressMap[aliasId];
    }
  }
  return progressMap[item.kanji];
}

export function getKanjiStatus(
  item: Pick<KanjiEntry, 'id' | 'kanji' | 'aliasIds'>,
  progressMap: Record<string, KanjiProgress>
): KanjiLearningStatus {
  const entry = getKanjiProgressEntry(item, progressMap);
  if (!entry) return 'unstarted';
  if (entry.mastered || (entry.recognitionLevel || 0) >= 5) return 'mastered';
  if ((entry.recognitionLevel || 0) > 0 || (entry.reviewCount || 0) > 0) return 'learning';
  return 'unstarted';
}

export function katakanaToHiragana(input: string): string {
  if (!input) return '';
  let out = '';
  for (let i = 0; i < input.length; i++) {
    const code = input.charCodeAt(i);
    if (code >= 0x30a1 && code <= 0x30f6) {
      out += String.fromCharCode(code - 0x60);
    } else {
      out += input[i];
    }
  }
  return out;
}

export function normalizeReadingToken(raw: string): string {
  return katakanaToHiragana(raw.trim()).replace(/[.\-\s・]/g, '');
}

export function getCleanReadings(item: KanjiEntry) {
  const on = (item.readings?.on || [])
    .map((r) => (r || '').trim())
    .filter((r) => r && r !== '-' && r !== '—');
  const kun = (item.readings?.kun || [])
    .map((r) => (r || '').trim())
    .filter((r) => r && r !== '-' && r !== '—');

  const onHiragana = Array.from(new Set(on.map((r) => normalizeReadingToken(r)).filter(Boolean)));
  const kunHiragana = Array.from(new Set(kun.map((r) => normalizeReadingToken(r)).filter(Boolean)));
  const allHiragana = Array.from(new Set([...kunHiragana, ...onHiragana]));

  return {
    on,
    kun,
    onHiragana,
    kunHiragana,
    allHiragana,
  };
}

export function getPrimaryReadingInfo(item: KanjiEntry): {
  hiragana: string;
  readingType: 'kun' | 'on' | null;
  display: string;
} {
  const { kun, on, kunHiragana, onHiragana } = getCleanReadings(item);
  if (kun.length > 0 && kunHiragana[0]) {
    return {
      hiragana: kunHiragana[0],
      readingType: 'kun',
      display: kun[0],
    };
  }
  if (on.length > 0 && onHiragana[0]) {
    return {
      hiragana: onHiragana[0],
      readingType: 'on',
      display: `${onHiragana[0]} (${on[0]})`,
    };
  }
  return { hiragana: '', readingType: null, display: '' };
}

export function getKanjiLocalizedMeaning(item: KanjiEntry, activeLang: string): string {
  return getCurriculumMeaning(item, activeLang) || item.meaning || '';
}

function pickDistinctDistractors(
  correct: string,
  candidates: string[],
  forbiddenSet: Set<string>,
  count = 3
): string[] {
  const chosen: string[] = [];
  const seen = new Set<string>([correct.toLowerCase()]);
  for (const cand of shuffleArray(candidates)) {
    const trimmed = cand.trim();
    if (!trimmed) continue;
    const lower = trimmed.toLowerCase();
    if (seen.has(lower) || forbiddenSet.has(trimmed) || forbiddenSet.has(lower)) continue;
    seen.add(lower);
    chosen.push(trimmed);
    if (chosen.length >= count) break;
  }
  return chosen;
}

/**
 * Compute per-level Kanji dashboard metrics strictly from real dataset & progress store.
 */
export function computeKanjiDashboardStats(
  items: KanjiEntry[],
  progressMap: Record<string, KanjiProgress>
) {
  let learned = 0;
  let learning = 0;
  let unstarted = 0;
  const recentItems: Array<{ item: KanjiEntry; entry: KanjiProgress }> = [];
  const weakItems: KanjiEntry[] = [];

  for (const item of items) {
    const entry = getKanjiProgressEntry(item, progressMap);
    const status = getKanjiStatus(item, progressMap);
    if (status === 'mastered') {
      learned += 1;
    } else if (status === 'learning') {
      learning += 1;
      weakItems.push(item);
    } else {
      unstarted += 1;
    }
    if (entry && (entry.lastReviewedAt || entry.createdAt)) {
      recentItems.push({ item, entry });
    }
  }

  recentItems.sort((a, b) => {
    const tA = new Date(a.entry.lastReviewedAt || a.entry.createdAt || 0).getTime();
    const tB = new Date(b.entry.lastReviewedAt || b.entry.createdAt || 0).getTime();
    return tB - tA;
  });

  const total = items.length;
  const percentMastered = total > 0 ? Math.round((learned / total) * 100) : 0;

  return {
    total,
    learned,
    learning,
    unstarted,
    percentMastered,
    recentlyStudied: recentItems.slice(0, 6).map((r) => r.item),
    needsPractice: weakItems.slice(0, 8),
  };
}

/**
 * Build accurate quiz questions across Meaning, Reading (hiragana), Vocabulary, or Recall formats.
 */
export function buildQuizQuestions(
  pool: KanjiEntry[],
  format: Exclude<QuizFormatId, 'matching'>,
  questionCount: number,
  activeLang: string
): QuizQuestionItem[] {
  if (!pool || pool.length === 0) return [];

  const allMeanings = pool
    .map((k) => getKanjiLocalizedMeaning(k, activeLang))
    .filter(Boolean);

  const allHiraganaReadings = Array.from(
    new Set(pool.flatMap((k) => getCleanReadings(k).allHiragana))
  ).filter(Boolean);

  const allVocabExamples = pool.flatMap((k) =>
    (k.examples || [])
      .filter((ex) => !ex.optional && ex.word && ex.reading && ex.meaning)
      .map((ex) => ({ kanjiItem: k, example: ex }))
  );

  const shuffledPool = shuffleArray(pool);
  const questions: QuizQuestionItem[] = [];

  if (format === 'recall') {
    for (const item of shuffledPool.slice(0, questionCount)) {
      const meaning = getKanjiLocalizedMeaning(item, activeLang);
      const { on, kun } = getCleanReadings(item);
      const primary = getPrimaryReadingInfo(item);
      const readingParts: string[] = [];
      if (on.length) readingParts.push(`On: ${on.join('・')}`);
      if (kun.length) readingParts.push(`Kun: ${kun.join('・')}`);
      questions.push({
        id: `recall-${getKanjiKey(item)}`,
        format: 'recall',
        kanjiItem: item,
        prompt: item.kanji,
        subPrompt: primary.hiragana ? `Hint available on flip` : undefined,
        badgeText: `${item.level}${item.strokeCount ? ` · ${item.strokeCount} strokes` : ''}`,
        correctAnswer: meaning,
        choices: [],
        explanation: `${meaning}${readingParts.length ? ` — ${readingParts.join(' | ')}` : ''}`,
        audioText: primary.hiragana || item.kanji,
      });
    }
    return questions;
  }

  if (format === 'meaning') {
    for (const item of shuffledPool) {
      if (questions.length >= questionCount) break;
      const correct = getKanjiLocalizedMeaning(item, activeLang);
      if (!correct) continue;
      const distractors = pickDistinctDistractors(
        correct,
        allMeanings,
        new Set([correct.toLowerCase()]),
        3
      );
      if (distractors.length < 3) continue;
      const { on, kun } = getCleanReadings(item);
      questions.push({
        id: `meaning-${getKanjiKey(item)}`,
        format: 'meaning',
        kanjiItem: item,
        prompt: item.kanji,
        subPrompt: [...kun.slice(0, 1), ...on.slice(0, 1)].join(' / ') || undefined,
        badgeText: item.level,
        correctAnswer: correct,
        choices: shuffleArray([correct, ...distractors]),
        explanation: `${item.kanji} means "${correct}"${
          kun.length || on.length ? ` (${[...kun, ...on].slice(0, 3).join(', ')})` : ''
        }.`,
        audioText: getPrimaryReadingInfo(item).hiragana || item.kanji,
      });
    }
    return questions;
  }

  if (format === 'reading') {
    for (const item of shuffledPool) {
      if (questions.length >= questionCount) break;
      const { onHiragana, kunHiragana, allHiragana, on, kun } = getCleanReadings(item);
      const preferKun = kunHiragana.length > 0 && (onHiragana.length === 0 || questions.length % 2 === 0);
      const readingType: 'kun' | 'on' | null = preferKun
        ? 'kun'
        : onHiragana.length > 0
          ? 'on'
          : kunHiragana.length > 0
            ? 'kun'
            : null;
      if (!readingType) continue;

      const correct = readingType === 'kun' ? kunHiragana[0] : onHiragana[0];
      if (!correct) continue;
      const forbidden = new Set<string>(allHiragana);
      const distractors = pickDistinctDistractors(correct, allHiraganaReadings, forbidden, 3);
      if (distractors.length < 3) continue;

      const meaning = getKanjiLocalizedMeaning(item, activeLang);
      const label = readingType === 'kun' ? "Kun'yomi reading (hiragana)" : "On'yomi reading (in hiragana)";
      const nativeNote =
        readingType === 'on' && on[0] ? ` (katakana: ${on[0]})` : '';
      questions.push({
        id: `reading-${getKanjiKey(item)}-${readingType}`,
        format: 'reading',
        kanjiItem: item,
        prompt: item.kanji,
        subPrompt: meaning,
        badgeText: label,
        correctAnswer: correct,
        choices: shuffleArray([correct, ...distractors]),
        explanation: `${item.kanji} (${meaning}) has ${
          readingType === 'kun' ? `kun'yomi "${kun[0]}"` : `on'yomi "${correct}"${nativeNote}`
        }.`,
        audioText: correct,
      });
    }
    return questions;
  }

  // format === 'vocab'
  const usedKanjiIds = new Set<string>();
  const vocabReadings = Array.from(new Set(allVocabExamples.map((v) => v.example.reading)));
  const vocabMeanings = Array.from(new Set(allVocabExamples.map((v) => v.example.meaning)));

  for (const entry of shuffleArray(allVocabExamples)) {
    if (questions.length >= questionCount) break;
    const key = getKanjiKey(entry.kanjiItem);
    if (usedKanjiIds.has(key)) continue;

    const askMeaning = questions.length % 2 === 1;
    const correct = askMeaning ? entry.example.meaning : entry.example.reading;
    const candidatePool = askMeaning ? vocabMeanings : vocabReadings;
    const distractors = pickDistinctDistractors(
      correct,
      candidatePool,
      new Set([correct.toLowerCase()]),
      3
    );
    if (distractors.length < 3) continue;

    usedKanjiIds.add(key);
    questions.push({
      id: `vocab-${key}-${entry.example.word}`,
      format: 'vocab',
      kanjiItem: entry.kanjiItem,
      prompt: entry.example.word,
      subPrompt: askMeaning
        ? `Reading: ${entry.example.reading}`
        : `Meaning: ${entry.example.meaning}`,
      badgeText: askMeaning ? 'Vocabulary Meaning' : 'Vocabulary Reading (Hiragana)',
      correctAnswer: correct,
      choices: shuffleArray([correct, ...distractors]),
      explanation: `${entry.example.word} (${entry.example.reading}) means "${entry.example.meaning}" — features Kanji ${entry.kanjiItem.kanji}.`,
      audioText: entry.example.reading || entry.example.word,
    });
  }

  return questions;
}

/**
 * Build unambiguous Hiragana-to-Kanji matching rounds (4 distinct pairs per round).
 */
export function buildMatchingRounds(
  pool: KanjiEntry[],
  totalPairs: number,
  activeLang: string
): MatchingPairItem[][] {
  if (!pool || pool.length < 2) return [];

  const roundSize = Math.min(4, pool.length);
  const targetRounds = Math.max(1, Math.ceil(totalPairs / roundSize));
  const candidates = shuffleArray(pool)
    .map((item) => {
      const info = getPrimaryReadingInfo(item);
      return {
        item,
        hiragana: info.hiragana,
        meaning: getKanjiLocalizedMeaning(item, activeLang),
      };
    })
    .filter((c) => Boolean(c.hiragana));

  const rounds: MatchingPairItem[][] = [];
  const usedKeys = new Set<string>();

  for (let r = 0; r < targetRounds; r++) {
    const usedReadingsInRound = new Set<string>();
    const roundPairs: MatchingPairItem[] = [];

    for (const c of candidates) {
      const key = getKanjiKey(c.item);
      if (usedKeys.has(key) || usedReadingsInRound.has(c.hiragana)) continue;
      usedKeys.add(key);
      usedReadingsInRound.add(c.hiragana);
      roundPairs.push({
        id: key,
        kanji: c.item.kanji,
        hiragana: c.hiragana,
        meaning: c.meaning,
        kanjiItem: c.item,
      });
      if (roundPairs.length >= roundSize) break;
    }

    if (roundPairs.length >= 2) {
      rounds.push(roundPairs);
    }
    if (usedKeys.size >= candidates.length) break;
  }

  return rounds;
}
