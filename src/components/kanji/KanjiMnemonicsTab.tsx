import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  Flame,
  Layers,
  Lightbulb,
  PenTool,
  Play,
  Pause,
  Puzzle,
  RotateCcw,
  Search,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { audioService } from '../../services/audioService';
import { shuffleArray } from '../../utils/shuffle';
import { toRomaji } from '../../utils/romaji';
import { wordMeaning, machineMeaning } from '../../content/wordLanguage';
import { useLocaleDataStore } from '../../i18n/translationResolver';
import type { KanjiProgress } from '../../types/models';
import { paths as storyPaths, lessonSteps } from './lessonPaths.js';
import KanjiScene from './KanjiScene.jsx';
import './shapeLessons.css';
import {
  getCleanReadings,
  getKanjiKey,
  getKanjiLocalizedMeaning,
  getKanjiStatus,
  getPrimaryReadingInfo,
  type KanjiEntry,
} from './kanjiHelpers';
import { getKanjiMnemonic } from './kanjiMnemonics';

type MnemonicTabMode = 'stories' | 'explorer' | 'combine';
type ExplorerFilter = 'all' | 'unstarted' | 'learning' | 'mastered';

interface KanjiMnemonicsTabProps {
  level: string;
  items: KanjiEntry[];
  progressMap: Record<string, KanjiProgress>;
  activeLang: string;
  onOpenModal: (item: KanjiEntry, initialTab?: 'overview' | 'stroke') => void;
  onMarkPracticed: (item: KanjiEntry) => Promise<void> | void;
  onRecordProgress?: (
    item: KanjiEntry,
    recognitionLevel: number,
    mastered: boolean
  ) => Promise<void> | void;
  onOpenFlashcards?: (item: KanjiEntry) => void;
  onOpenStrokeLab: (item: KanjiEntry) => void;
}

const STORY_LOCALIZED_MEANINGS: Record<string, string[]> = {
  ta: [
    'வாய்',
    'நாள்',
    'கண்',
    'வெள்ளை',
    'நூறு',
    'பழைய',
    'அதிகாலை / சீக்கிரம்',
    'காலை',
    'மலர்',
    'மலை',
    'செவ்வாய்க்கிழமை',
    'நெருப்பு',
    'வாணவேடிக்கை',
    'எரிமலை',
    'தீச்சுடர்',
    'மரம்',
    'ஓய்வெடுக்க',
    'தோப்பு',
    'காடு',
  ],
  hi: [
    'मुँह',
    'दिन',
    'आँख',
    'सफ़ेद',
    'सौ',
    'पुराना',
    'जल्दी',
    'सुबह',
    'फूल',
    'पहाड़',
    'मंगलवार',
    'आग',
    'आतिशबाज़ी',
    'ज्वालामुखी',
    'लौ',
    'पेड़',
    'आराम करना',
    'उपवन',
    'जंगल',
  ],
};

const ALL_STORY_STEPS = storyPaths.flatMap((p) => p.steps);
const COMBINE_ROUND_LEN = 8;

interface CombineQuestion {
  target: KanjiEntry;
  meaning: string;
  clueParts: Array<{ glyph: string; label: string }>;
  clueEquation?: string;
  clueHook: string;
  choices: KanjiEntry[];
}

function maskTargetChar(text: string, kanji: string): string {
  if (!text || !kanji) return text;
  return text.split(kanji).join('□');
}

function buildCombineQuestions(
  items: KanjiEntry[],
  activeLang: string,
  count = COMBINE_ROUND_LEN
): CombineQuestion[] {
  if (items.length < 4) return [];

  const withRichParts: KanjiEntry[] = [];
  const withBasicParts: KanjiEntry[] = [];
  for (const item of items) {
    const info = getKanjiMnemonic(item);
    const hasDistinctPart = info.parts.some((p) => p.glyph !== item.kanji);
    if (hasDistinctPart && (info.parts.length >= 2 || info.equation)) {
      withRichParts.push(item);
    } else {
      withBasicParts.push(item);
    }
  }

  const orderedPool = [...shuffleArray(withRichParts), ...shuffleArray(withBasicParts)];
  const chosenTargets = orderedPool.slice(0, Math.min(count, orderedPool.length));

  return chosenTargets.map((target) => {
    const info = getKanjiMnemonic(target);
    const sameRadicalPool = items.filter(
      (candidate) =>
        candidate.kanji !== target.kanji &&
        target.radical &&
        candidate.radical === target.radical
    );
    const otherPool = items.filter((candidate) => candidate.kanji !== target.kanji);
    const distractors = [
      ...shuffleArray(sameRadicalPool),
      ...shuffleArray(otherPool),
    ]
      .filter(
        (candidate, idx, arr) =>
          arr.findIndex((c) => c.kanji === candidate.kanji) === idx
      )
      .slice(0, 3);

    return {
      target,
      meaning: getKanjiLocalizedMeaning(target, activeLang),
      clueParts: info.parts.map((part) => ({
        glyph: part.glyph === target.kanji ? '□' : maskTargetChar(part.glyph, target.kanji),
        label: part.label,
      })),
      clueEquation: info.equation
        ? maskTargetChar(info.equation, target.kanji)
        : undefined,
      clueHook: maskTargetChar(info.hook, target.kanji),
      choices: shuffleArray([target, ...distractors]),
    };
  });
}

export default function KanjiMnemonicsTab({
  level,
  items,
  progressMap,
  activeLang,
  onOpenModal,
  onMarkPracticed,
  onRecordProgress,
  onOpenFlashcards,
  onOpenStrokeLab,
}: KanjiMnemonicsTabProps) {
  const [mode, setMode] = useState<MnemonicTabMode>('stories');

  // ── Mode 1: Visual Shape Stories ──
  const [pathIdx, setPathIdx] = useState(0);
  const [stepIdx, setStepIdx] = useState(0);
  const [storyRecallHidden, setStoryRecallHidden] = useState(false);
  const [storyPlaying, setStoryPlaying] = useState(false);
  const [storyRomaji, setStoryRomaji] = useState(false);
  const [savedStoryIds, setSavedStoryIds] = useState<Record<string, 'saving' | 'done' | 'retry'>>({});

  // ── Mode 2: Parts & Memory Explorer ──
  const [search, setSearch] = useState('');
  const [explorerFilter, setExplorerFilter] = useState<ExplorerFilter>('all');
  const [selectedExplorerKey, setSelectedExplorerKey] = useState<string | null>(null);
  const [highlightedPartIdx, setHighlightedPartIdx] = useState<number | null>(null);
  const [explorerRecall, setExplorerRecall] = useState(false);
  const [gridLimit, setGridLimit] = useState(60);
  const [savingExplorer, setSavingExplorer] = useState(false);

  // ── Mode 3: Combine Parts Match ──
  const [combineSeed, setCombineSeed] = useState(0);
  const [combineIdx, setCombineIdx] = useState(0);
  const [combinePickedKanji, setCombinePickedKanji] = useState<string | null>(null);
  const [combineScore, setCombineScore] = useState(0);
  const [combineStreak, setCombineStreak] = useState(0);
  const [combineBestStreak, setCombineBestStreak] = useState(0);
  const [combineMissed, setCombineMissed] = useState<KanjiEntry[]>([]);
  const [combineDone, setCombineDone] = useState(false);

  useLocaleDataStore((s) => s.version);

  // Reset sub-states cleanly when JLPT level changes
  useEffect(() => {
    setPathIdx(0);
    setStepIdx(0);
    setStoryPlaying(false);
    setStoryRecallHidden(false);
    setSearch('');
    setExplorerFilter('all');
    setSelectedExplorerKey(null);
    setHighlightedPartIdx(null);
    setExplorerRecall(false);
    setGridLimit(60);
    setCombineSeed((s) => s + 1);
    setCombineIdx(0);
    setCombinePickedKanji(null);
    setCombineScore(0);
    setCombineStreak(0);
    setCombineBestStreak(0);
    setCombineMissed([]);
    setCombineDone(false);
  }, [level]);

  // Visual story steps for active path + level
  const activeSteps = useMemo(
    () => lessonSteps(pathIdx, level) as Array<string[]>,
    [pathIdx, level]
  );

  useEffect(() => {
    if (stepIdx >= activeSteps.length && activeSteps.length > 0) {
      setStepIdx(0);
    }
  }, [activeSteps.length, stepIdx]);

  useEffect(() => {
    if (!storyPlaying || activeSteps.length === 0) return;
    const timer = window.setTimeout(() => {
      if (stepIdx + 1 >= activeSteps.length) {
        setStoryPlaying(false);
      } else {
        setStepIdx((prev) => prev + 1);
      }
    }, 5500);
    const onHide = () => {
      if (document.hidden) setStoryPlaying(false);
    };
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [storyPlaying, stepIdx, activeSteps.length]);

  const currentStep = activeSteps[stepIdx] || null;
  const currentStoryItem = useMemo(() => {
    if (!currentStep) return null;
    const [word] = currentStep;
    return (
      items.find((k) => k.kanji === word[0]) ||
      items.find((k) => word.includes(k.kanji)) ||
      null
    );
  }, [currentStep, items]);

  const handleSelectStoryPath = (nextPathIdx: number) => {
    setStoryPlaying(false);
    audioService.stop();
    setPathIdx(nextPathIdx);
    setStepIdx(0);
    setStoryRecallHidden(false);
  };

  const handleStoryMove = (delta: number) => {
    const next = stepIdx + delta;
    if (next < 0 || next >= activeSteps.length) return;
    setStoryPlaying(false);
    audioService.stop();
    setStepIdx(next);
    setStoryRecallHidden(false);
  };

  const handlePracticeStoryItem = useCallback(async () => {
    if (!currentStoryItem) return;
    const id = getKanjiKey(currentStoryItem);
    const curState = savedStoryIds[id];
    if (curState === 'saving' || curState === 'done') return;
    setStoryPlaying(false);
    setSavedStoryIds((prev) => ({ ...prev, [id]: 'saving' }));
    try {
      await onMarkPracticed(currentStoryItem);
      setSavedStoryIds((prev) => ({ ...prev, [id]: 'done' }));
    } catch {
      setSavedStoryIds((prev) => ({ ...prev, [id]: 'retry' }));
    }
  }, [currentStoryItem, savedStoryIds, onMarkPracticed]);

  // Explorer filtered list
  const filteredExplorerItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (explorerFilter !== 'all' && getKanjiStatus(item, progressMap) !== explorerFilter) {
        return false;
      }
      if (!q) return true;
      const localized = getKanjiLocalizedMeaning(item, activeLang).toLowerCase();
      const mnem = getKanjiMnemonic(item);
      const partText = mnem.parts.map((p) => `${p.glyph} ${p.label}`).join(' ').toLowerCase();
      const readings = [
        ...(item.readings?.on || []),
        ...(item.readings?.kun || []),
      ]
        .join(' ')
        .toLowerCase();
      return (
        item.kanji.includes(q) ||
        localized.includes(q) ||
        (item.meaning || '').toLowerCase().includes(q) ||
        (item.radical || '').includes(q) ||
        readings.includes(q) ||
        partText.includes(q) ||
        mnem.hook.toLowerCase().includes(q)
      );
    });
  }, [items, explorerFilter, search, progressMap, activeLang]);

  const activeExplorerIdx = useMemo(() => {
    if (filteredExplorerItems.length === 0) return -1;
    if (!selectedExplorerKey) return 0;
    const found = filteredExplorerItems.findIndex(
      (item) => getKanjiKey(item) === selectedExplorerKey
    );
    return found >= 0 ? found : 0;
  }, [filteredExplorerItems, selectedExplorerKey]);

  const activeExplorerItem =
    activeExplorerIdx >= 0 ? filteredExplorerItems[activeExplorerIdx] : null;

  const handleSelectExplorerItem = (item: KanjiEntry) => {
    setSelectedExplorerKey(getKanjiKey(item));
    setHighlightedPartIdx(null);
    setExplorerRecall(false);
  };

  const handleExplorerStep = (delta: number) => {
    const nextIdx = activeExplorerIdx + delta;
    if (nextIdx < 0 || nextIdx >= filteredExplorerItems.length) return;
    handleSelectExplorerItem(filteredExplorerItems[nextIdx]);
  };

  const handleExplorerGrade = async (known: boolean) => {
    if (!activeExplorerItem || savingExplorer) return;
    setSavingExplorer(true);
    try {
      if (onRecordProgress) {
        await onRecordProgress(activeExplorerItem, known ? 8 : 3, known);
      } else {
        await onMarkPracticed(activeExplorerItem);
      }
      setExplorerRecall(false);
    } finally {
      setSavingExplorer(false);
    }
  };

  // Combine Parts Match deck
  const combineQuestions = useMemo(
    () => buildCombineQuestions(items, activeLang, COMBINE_ROUND_LEN),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [items, activeLang, combineSeed]
  );

  const activeCombineQ = combineQuestions[combineIdx] || null;

  const handleCombineRestart = () => {
    setCombineSeed((s) => s + 1);
    setCombineIdx(0);
    setCombinePickedKanji(null);
    setCombineScore(0);
    setCombineStreak(0);
    setCombineBestStreak(0);
    setCombineMissed([]);
    setCombineDone(false);
  };

  const handleCombineChoice = (choice: KanjiEntry) => {
    if (!activeCombineQ || combinePickedKanji !== null) return;
    setCombinePickedKanji(choice.kanji);
    const isCorrect = choice.kanji === activeCombineQ.target.kanji;
    if (isCorrect) {
      setCombineScore((s) => s + 1);
      setCombineStreak((prev) => {
        const next = prev + 1;
        setCombineBestStreak((best) => Math.max(best, next));
        return next;
      });
      const primary = getPrimaryReadingInfo(activeCombineQ.target);
      if (primary.hiragana) {
        void audioService.speak(primary.hiragana);
      }
    } else {
      setCombineStreak(0);
      setCombineMissed((prev) =>
        prev.some((k) => k.kanji === activeCombineQ.target.kanji)
          ? prev
          : [...prev, activeCombineQ.target]
      );
    }
  };

  const handleCombineNext = () => {
    if (combineIdx + 1 >= combineQuestions.length) {
      setCombineDone(true);
    } else {
      setCombineIdx((i) => i + 1);
      setCombinePickedKanji(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* ── Mode Switcher Bar ── */}
      <div className="card p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-foreground flex items-center gap-2">
            <Lightbulb className="w-5 h-5 text-amber-500" />
            <span>{level} Interactive Kanji Mnemonics</span>
          </h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            Build strong visual hooks from character shapes and component parts before drilling strokes.
          </p>
        </div>

        <div
          role="group"
          aria-label="Mnemonic study activities"
          className="flex flex-wrap gap-1.5"
        >
          <button
            type="button"
            data-compact-control
            aria-pressed={mode === 'stories'}
            onClick={() => setMode('stories')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
              mode === 'stories'
                ? 'bg-purple-700 text-white shadow-sm'
                : 'bg-muted text-muted-foreground hover:text-foreground'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Visual Shape Stories</span>
          </button>

          <button
            type="button"
            data-compact-control
            aria-pressed={mode === 'explorer'}
            onClick={() => setMode('explorer')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
              mode === 'explorer'
                ? 'bg-purple-700 text-white shadow-sm'
                : 'bg-muted text-muted-foreground hover:text-foreground'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Parts & Memory ({items.length})</span>
          </button>

          <button
            type="button"
            data-compact-control
            aria-pressed={mode === 'combine'}
            onClick={() => setMode('combine')}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
              mode === 'combine'
                ? 'bg-purple-700 text-white shadow-sm'
                : 'bg-muted text-muted-foreground hover:text-foreground'
            }`}
          >
            <Puzzle className="w-3.5 h-3.5" />
            <span>Combine Parts Game</span>
          </button>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════════════
          MODE 1: VISUAL SHAPE STORIES (NO DUPLICATE STROKE DECK)
         ══════════════════════════════════════════════════════════════════ */}
      {mode === 'stories' && (
        <div className="space-y-4">
          <div className="card p-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Shape story series">
              {storyPaths.map((p, idx) => (
                <button
                  key={p.title}
                  type="button"
                  data-compact-control
                  aria-pressed={pathIdx === idx}
                  onClick={() => handleSelectStoryPath(idx)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    pathIdx === idx
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'bg-muted text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {p.title}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs font-medium text-foreground cursor-pointer px-2.5 py-1.5 rounded-xl border border-border bg-surface">
                <input
                  type="checkbox"
                  checked={storyRomaji}
                  onChange={(e) => setStoryRomaji(e.target.checked)}
                />
                <span>Romaji</span>
              </label>
              <button
                type="button"
                data-compact-control
                onClick={() => {
                  if (stepIdx + 1 >= activeSteps.length && !storyPlaying) {
                    setStepIdx(0);
                  }
                  setStoryRecallHidden(false);
                  setStoryPlaying((p) => !p);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-300 text-xs font-semibold transition-colors"
              >
                {storyPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{storyPlaying ? 'Pause Story' : 'Auto-Play'}</span>
              </button>
            </div>
          </div>

          {currentStep ? (
            (() => {
              const [word, kana, en, hint, vocabId, sceneName, formula] = currentStep;
              const stepGlobalIdx = ALL_STORY_STEPS.indexOf(currentStep);
              const localizedPreset = STORY_LOCALIZED_MEANINGS[activeLang]?.[stepGlobalIdx];
              const gloss =
                localizedPreset ||
                (vocabId ? wordMeaning(vocabId, en, activeLang) : en);
              const draft = !localizedPreset && vocabId && machineMeaning(vocabId, activeLang);
              const isLast = stepIdx === activeSteps.length - 1;
              const storyKey = currentStoryItem ? getKanjiKey(currentStoryItem) : '';
              const savedState = storyKey ? savedStoryIds[storyKey] : undefined;
              const mnem = currentStoryItem ? getKanjiMnemonic(currentStoryItem) : null;

              return (
                <div className="card p-4 sm:p-6 space-y-5">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                    {/* Illustrated SVG Story Canvas */}
                    <div className="rounded-2xl bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 border border-indigo-400/20 p-4 flex items-center justify-center min-h-56 shadow-inner">
                      {storyRecallHidden ? (
                        <div className="text-center py-10 space-y-2">
                          <div className="text-5xl font-extrabold text-amber-200">?</div>
                          <p className="text-xs text-indigo-100/80">
                            Recall the shape & reading before revealing
                          </p>
                        </div>
                      ) : (
                        <div className="w-full max-w-xs mx-auto [&_.ks-scene]:w-full [&_.ks-scene]:h-auto">
                          <KanjiScene name={sceneName} key={sceneName} />
                        </div>
                      )}
                    </div>

                    {/* Interactive Story Step Controls */}
                    <div className="space-y-4">
                      <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
                        <span>
                          {storyPaths[pathIdx]?.title} · Step {stepIdx + 1} of {activeSteps.length}
                        </span>
                        {currentStoryItem && (
                          <button
                            type="button"
                            onClick={() => onOpenModal(currentStoryItem, 'overview')}
                            className="text-purple-700 dark:text-purple-300 hover:underline font-semibold"
                          >
                            Open {currentStoryItem.kanji} details →
                          </button>
                        )}
                      </div>

                      {/* Progression rail */}
                      <div className="flex gap-1.5" aria-hidden="true">
                        {activeSteps.map((s, idx) => (
                          <button
                            key={`${s[0]}-${idx}`}
                            type="button"
                            tabIndex={-1}
                            onClick={() => {
                              setStoryPlaying(false);
                              setStepIdx(idx);
                              setStoryRecallHidden(false);
                            }}
                            className={`h-2 flex-1 rounded-full transition-colors ${
                              idx <= stepIdx ? 'bg-amber-500' : 'bg-muted'
                            }`}
                          />
                        ))}
                      </div>

                      {formula && (
                        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 text-xs font-bold">
                          <span lang="ja">
                            {formula} = {storyRecallHidden ? '?' : word}
                          </span>
                        </div>
                      )}

                      <div aria-live="polite" aria-atomic="true" className="space-y-2">
                        {storyRecallHidden ? (
                          <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 space-y-1">
                            <div className="text-xl font-bold text-foreground" dir="auto">
                              {gloss}
                            </div>
                            {draft && (
                              <div className="text-xs text-muted-foreground">{en}</div>
                            )}
                            <p className="text-sm text-foreground/85">
                              Picture how the strokes build this meaning, then reveal to check!
                            </p>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <div className="flex flex-wrap items-center gap-3">
                              <span
                                lang="ja"
                                className="text-4xl sm:text-5xl font-extrabold text-foreground"
                              >
                                {word}
                              </span>
                              <div className="flex items-center gap-2">
                                <span
                                  lang="ja"
                                  className="text-lg font-bold text-purple-700 dark:text-purple-300"
                                >
                                  {kana}
                                </span>
                                {storyRomaji && kana && (
                                  <span className="text-xs font-mono text-muted-foreground">
                                    ({toRomaji(kana)})
                                  </span>
                                )}
                                {kana && (
                                  <button
                                    type="button"
                                    aria-label="Hear reading"
                                    onClick={() => {
                                      setStoryPlaying(false);
                                      void audioService.speak(kana);
                                    }}
                                    className="p-2 rounded-xl bg-muted hover:bg-purple-500/15 text-foreground transition-colors"
                                  >
                                    <Volume2 className="w-4 h-4" />
                                  </button>
                                )}
                              </div>
                            </div>
                            <div className="text-lg font-bold text-foreground" dir="auto">
                              {gloss}
                            </div>
                            {draft && (
                              <div className="text-xs text-muted-foreground">{en}</div>
                            )}
                            <p className="text-sm text-muted-foreground leading-relaxed">
                              {hint}
                            </p>
                            {mnem && mnem.parts.length > 0 && (
                              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                {mnem.parts.map((part, pIdx) => (
                                  <span
                                    key={`${part.glyph}-${pIdx}`}
                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-muted border border-border text-xs"
                                  >
                                    <strong className="text-foreground">{part.glyph}</strong>
                                    <span className="text-muted-foreground">{part.label}</span>
                                  </span>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Navigation controls */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          aria-label="Previous step"
                          disabled={stepIdx === 0}
                          onClick={() => handleStoryMove(-1)}
                          className="p-2.5 rounded-xl border border-border bg-surface hover:bg-muted disabled:opacity-40 text-foreground transition-colors"
                        >
                          <ArrowLeft className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setStoryPlaying(false);
                            audioService.stop();
                            setStoryRecallHidden((h) => !h);
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs sm:text-sm font-semibold transition-colors"
                        >
                          {storyRecallHidden ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                          <span>{storyRecallHidden ? 'Reveal Answer' : 'Test Myself'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            isLast ? handleSelectStoryPath(pathIdx) : handleStoryMove(1)
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-border bg-surface hover:bg-muted text-xs sm:text-sm font-semibold text-foreground transition-colors"
                        >
                          <span>{isLast ? 'Replay' : 'Next'}</span>
                          {isLast ? <RotateCcw className="w-4 h-4" /> : <ArrowRight className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Quick Handoff Footer */}
                  {!storyRecallHidden && currentStoryItem && (
                    <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setStoryPlaying(false);
                            onOpenStrokeLab(currentStoryItem);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-purple-500/30 bg-purple-500/10 hover:bg-purple-500/20 text-purple-700 dark:text-purple-300 text-xs font-semibold transition-colors"
                        >
                          <PenTool className="w-3.5 h-3.5" />
                          <span>Practice {currentStoryItem.kanji} Strokes →</span>
                        </button>
                        {onOpenFlashcards && (
                          <button
                            type="button"
                            onClick={() => {
                              setStoryPlaying(false);
                              onOpenFlashcards(currentStoryItem);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-surface hover:bg-muted text-xs font-semibold text-foreground transition-colors"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>Open in Flashcards</span>
                          </button>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={savedState === 'saving' || savedState === 'done'}
                        onClick={handlePracticeStoryItem}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-60 text-white text-xs font-semibold transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {savedState === 'saving'
                            ? 'Saving…'
                            : savedState === 'done'
                              ? 'Practiced ✓'
                              : savedState === 'retry'
                                ? 'Retry Save'
                                : 'Mark Practiced'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              );
            })()
          ) : (
            <div className="card p-6 text-center space-y-3">
              <p className="text-sm text-muted-foreground">
                No visual story steps unlocked at this level yet. Explore every {level} Kanji in Parts & Memory instead!
              </p>
              <button
                type="button"
                onClick={() => setMode('explorer')}
                className="px-4 py-2 rounded-xl bg-purple-700 text-white text-xs font-semibold"
              >
                Open Parts & Memory
              </button>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          MODE 2: PARTS & MEMORY EXPLORER (FULL DEDUPED LEVEL DECK)
         ══════════════════════════════════════════════════════════════════ */}
      {mode === 'explorer' && (
        <div className="space-y-4">
          <div className="card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 min-w-0">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={search}
                aria-label={`Search ${level} mnemonics`}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setSelectedExplorerKey(null);
                  setGridLimit(60);
                }}
                placeholder={`Search ${level} kanji, meaning, reading, or part…`}
                className="w-full pl-9 pr-8 py-2 rounded-xl border border-border bg-surface text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-purple-500/40"
              />
              {search && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter kanji status">
              {(
                [
                  ['all', 'All'],
                  ['unstarted', 'New'],
                  ['learning', 'Practicing'],
                  ['mastered', 'Known'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  data-compact-control
                  onClick={() => {
                    setExplorerFilter(id);
                    setSelectedExplorerKey(null);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                    explorerFilter === id
                      ? 'bg-purple-700 text-white'
                      : 'bg-muted text-muted-foreground hover:text-foreground'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {activeExplorerItem ? (
            (() => {
              const mnem = getKanjiMnemonic(activeExplorerItem);
              const meaning = getKanjiLocalizedMeaning(activeExplorerItem, activeLang);
              const { on, kun } = getCleanReadings(activeExplorerItem);
              const primary = getPrimaryReadingInfo(activeExplorerItem);
              const status = getKanjiStatus(activeExplorerItem, progressMap);

              return (
                <div className="card p-5 space-y-4">
                  {/* Top Bar */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-border">
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <span className="px-2 py-0.5 rounded-md bg-purple-500/15 text-purple-700 dark:text-purple-300">
                        {activeExplorerItem.level}
                      </span>
                      <span className="text-muted-foreground">
                        {activeExplorerIdx + 1} of {filteredExplorerItems.length}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full ${
                          status === 'mastered'
                            ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : status === 'learning'
                              ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                              : 'bg-muted text-muted-foreground'
                        }`}
                      >
                        {status === 'mastered'
                          ? 'Known'
                          : status === 'learning'
                            ? 'Needs Practice'
                            : 'New'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setExplorerRecall((r) => !r)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-surface hover:bg-muted text-xs font-semibold text-foreground transition-colors"
                      >
                        {explorerRecall ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        <span>{explorerRecall ? 'Show Meaning' : 'Test Recall'}</span>
                      </button>

                      <button
                        type="button"
                        aria-label="Previous character"
                        disabled={activeExplorerIdx <= 0}
                        onClick={() => handleExplorerStep(-1)}
                        className="p-1.5 rounded-xl border border-border bg-surface hover:bg-muted disabled:opacity-40 text-foreground"
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Next character"
                        disabled={activeExplorerIdx >= filteredExplorerItems.length - 1}
                        onClick={() => handleExplorerStep(1)}
                        className="p-1.5 rounded-xl border border-border bg-surface hover:bg-muted disabled:opacity-40 text-foreground"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Main Spotlight */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-center">
                    <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-muted/30 p-6 text-center space-y-3">
                      <div className="text-7xl font-extrabold text-foreground leading-none">
                        {activeExplorerItem.kanji}
                      </div>
                      <button
                        type="button"
                        aria-label={`Hear ${activeExplorerItem.kanji}`}
                        onClick={() =>
                          void audioService.speak(primary.hiragana || activeExplorerItem.kanji)
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface hover:bg-purple-500/15 border border-border text-xs font-semibold text-foreground transition-colors"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Hear Reading</span>
                      </button>
                    </div>

                    <div className="md:col-span-2 space-y-4">
                      {!explorerRecall ? (
                        <div>
                          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Meaning & Readings
                          </div>
                          <h3 className="text-2xl font-bold text-foreground mt-0.5">
                            {meaning}
                          </h3>
                          <div className="flex flex-wrap gap-2 mt-2 text-xs">
                            {on.length > 0 && (
                              <span className="px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-700 dark:text-sky-300 font-semibold">
                                On: {on.join('・')}
                              </span>
                            )}
                            {kun.length > 0 && (
                              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 font-semibold">
                                Kun: {kun.join('・')}
                              </span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="p-3.5 rounded-xl border border-amber-500/30 bg-amber-500/10 text-sm text-foreground">
                          Use the visual component parts and memory story below to recall the meaning & reading, then click <strong>Show Meaning</strong>.
                        </div>
                      )}

                      {/* Clickable Component Parts */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                            Visual Parts (tap any piece)
                          </span>
                          {mnem.equation && (
                            <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-purple-500/15 text-purple-700 dark:text-purple-300">
                              {mnem.equation}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {mnem.parts.map((part, pIdx) => {
                            const selected = highlightedPartIdx === pIdx;
                            return (
                              <button
                                key={`${part.glyph}-${pIdx}`}
                                type="button"
                                onClick={() =>
                                  setHighlightedPartIdx(selected ? null : pIdx)
                                }
                                className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-left transition-all ${
                                  selected
                                    ? 'border-purple-500 bg-purple-500/15 shadow-xs'
                                    : 'border-border bg-surface hover:border-purple-400'
                                }`}
                              >
                                <span className="text-lg font-extrabold text-foreground">
                                  {part.glyph}
                                </span>
                                <span className="text-xs font-medium text-muted-foreground">
                                  {part.label}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Memory Hook Callout */}
                      <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3.5 text-sm text-foreground leading-relaxed flex items-start gap-2.5">
                        <Lightbulb className="w-4 h-4 text-amber-600 dark:text-amber-300 shrink-0 mt-0.5" />
                        <span>{mnem.hook}</span>
                      </div>
                    </div>
                  </div>

                  {/* Action Footer */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-border">
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenStrokeLab(activeExplorerItem)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-purple-500/30 bg-purple-500/10 hover:bg-purple-500/20 text-purple-700 dark:text-purple-300 text-xs font-semibold transition-colors"
                      >
                        <PenTool className="w-3.5 h-3.5" />
                        <span>Practice Strokes</span>
                      </button>
                      {onOpenFlashcards && (
                        <button
                          type="button"
                          onClick={() => onOpenFlashcards(activeExplorerItem)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-surface hover:bg-muted text-xs font-semibold text-foreground transition-colors"
                        >
                          <BookOpen className="w-3.5 h-3.5" />
                          <span>Send to Flashcards</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onOpenModal(activeExplorerItem, 'overview')}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-surface hover:bg-muted text-xs font-semibold text-foreground transition-colors"
                      >
                        <span>Examples & Info</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={savingExplorer}
                        onClick={() => handleExplorerGrade(false)}
                        className="px-3 py-2 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-xs font-semibold disabled:opacity-50"
                      >
                        Needs Practice
                      </button>
                      <button
                        type="button"
                        disabled={savingExplorer}
                        onClick={() => handleExplorerGrade(true)}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Mark Known</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })()
          ) : (
            <div className="card p-8 text-center text-sm text-muted-foreground">
              No Kanji matched this filter in {level}.
            </div>
          )}

          {/* Compact Selector Grid */}
          {filteredExplorerItems.length > 0 && (
            <div className="card p-4 space-y-3">
              <div className="flex items-center justify-between text-xs text-muted-foreground font-semibold">
                <span>Browse {filteredExplorerItems.length} characters</span>
                <span>Tap any character to inspect its parts</span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 md:grid-cols-8 gap-2">
                {filteredExplorerItems.slice(0, gridLimit).map((item) => {
                  const key = getKanjiKey(item);
                  const selected =
                    activeExplorerItem && getKanjiKey(activeExplorerItem) === key;
                  const status = getKanjiStatus(item, progressMap);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleSelectExplorerItem(item)}
                      className={`relative rounded-xl border p-2.5 text-center transition-all ${
                        selected
                          ? 'border-purple-600 bg-purple-500/15 ring-2 ring-purple-500/30'
                          : 'border-border bg-surface hover:border-purple-400'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`w-2 h-2 rounded-full absolute top-1.5 right-1.5 ${
                          status === 'mastered'
                            ? 'bg-emerald-500'
                            : status === 'learning'
                              ? 'bg-amber-500'
                              : 'bg-muted-foreground/30'
                        }`}
                      />
                      <div className="text-2xl font-bold text-foreground">{item.kanji}</div>
                      <div className="text-2xs text-muted-foreground truncate mt-0.5">
                        {getKanjiLocalizedMeaning(item, activeLang)}
                      </div>
                    </button>
                  );
                })}
              </div>

              {filteredExplorerItems.length > gridLimit && (
                <div className="flex justify-center pt-1">
                  <button
                    type="button"
                    onClick={() => setGridLimit((l) => l + 60)}
                    className="px-4 py-2 rounded-xl border border-border bg-surface hover:bg-muted text-xs font-semibold text-foreground"
                  >
                    Show more ({filteredExplorerItems.length - gridLimit} remaining)
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════════
          MODE 3: COMBINE PARTS MATCH GAME
         ══════════════════════════════════════════════════════════════════ */}
      {mode === 'combine' && (
        <div className="max-w-2xl mx-auto">
          {combineQuestions.length === 0 ? (
            <div className="card p-8 text-center text-sm text-muted-foreground">
              Need at least 4 Kanji characters in this level to launch Combine Parts Game.
            </div>
          ) : combineDone ? (
            <div className="card p-6 sm:p-8 text-center space-y-5">
              <div className="w-12 h-12 rounded-2xl bg-purple-500/15 text-purple-700 dark:text-purple-300 flex items-center justify-center mx-auto">
                <Sparkles className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-foreground">
                  Combine Parts Round Complete!
                </h3>
                <p className="text-sm text-muted-foreground mt-1">
                  Score: {combineScore} / {combineQuestions.length} · Best Streak: {combineBestStreak}
                </p>
              </div>

              {combineMissed.length > 0 && (
                <div className="text-left space-y-2 rounded-xl border border-amber-500/25 bg-amber-500/10 p-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                    Review These Characters
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {combineMissed.map((k) => (
                      <button
                        key={getKanjiKey(k)}
                        type="button"
                        onClick={() => onOpenStrokeLab(k)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface border border-border text-xs font-semibold text-foreground hover:border-purple-400"
                      >
                        <span className="text-base font-bold">{k.kanji}</span>
                        <span>{getKanjiLocalizedMeaning(k, activeLang)}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleCombineRestart}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-sm font-semibold transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play New Round</span>
              </button>
            </div>
          ) : (
            activeCombineQ && (
              <div className="card p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
                  <span>
                    Clue {combineIdx + 1} of {combineQuestions.length}
                  </span>
                  <div className="flex items-center gap-3">
                    <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                      <Flame className="w-3.5 h-3.5" />
                      <span>Streak: {combineStreak}</span>
                    </span>
                    <span>
                      Score: {combineScore}
                    </span>
                  </div>
                </div>

                <div className="rounded-2xl border border-purple-500/25 bg-purple-500/10 p-5 text-center space-y-3">
                  <div className="text-xs font-bold uppercase tracking-wider text-purple-700 dark:text-purple-300">
                    Which {level} Kanji matches these parts & meaning?
                  </div>
                  <div className="text-2xl font-extrabold text-foreground">
                    {activeCombineQ.meaning}
                  </div>
                  <div className="flex flex-wrap justify-center gap-2 pt-1">
                    {activeCombineQ.clueParts.map((part, pIdx) => (
                      <span
                        key={`${part.glyph}-${pIdx}`}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface border border-border text-xs font-semibold"
                      >
                        <strong className="text-base text-foreground">{part.glyph}</strong>
                        <span className="text-muted-foreground">{part.label}</span>
                      </span>
                    ))}
                  </div>
                  <p className="text-xs sm:text-sm text-foreground/85 max-w-lg mx-auto">
                    {activeCombineQ.clueHook}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  {activeCombineQ.choices.map((choice) => {
                    const picked = combinePickedKanji !== null;
                    const isPicked = combinePickedKanji === choice.kanji;
                    const isTarget = choice.kanji === activeCombineQ.target.kanji;
                    const btnStyle = !picked
                      ? 'border-border bg-surface hover:border-purple-500 hover:bg-purple-500/5'
                      : isTarget
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-200'
                        : isPicked
                          ? 'border-rose-500 bg-rose-500/15 text-rose-800 dark:text-rose-200'
                          : 'border-border bg-surface opacity-60';

                    return (
                      <button
                        key={choice.kanji}
                        type="button"
                        disabled={picked}
                        onClick={() => handleCombineChoice(choice)}
                        className={`p-5 rounded-2xl border-2 text-center transition-all ${btnStyle}`}
                      >
                        <div className="text-4xl sm:text-5xl font-extrabold text-foreground">
                          {choice.kanji}
                        </div>
                        {picked && (
                          <div className="text-xs text-muted-foreground mt-1.5">
                            {getKanjiLocalizedMeaning(choice, activeLang)}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {combinePickedKanji !== null && (
                  <div className="pt-3 border-t border-border flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold">
                      {combinePickedKanji === activeCombineQ.target.kanji ? (
                        <span className="text-emerald-700 dark:text-emerald-300">
                          Nice! {getKanjiMnemonic(activeCombineQ.target).hook}
                        </span>
                      ) : (
                        <span className="text-rose-700 dark:text-rose-300">
                          That answer was{' '}
                          <strong>{activeCombineQ.target.kanji}</strong> (
                          {activeCombineQ.meaning}).
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 ml-auto">
                      <button
                        type="button"
                        onClick={() => onOpenStrokeLab(activeCombineQ.target)}
                        className="px-3 py-2 rounded-xl border border-border bg-surface hover:bg-muted text-xs font-semibold text-foreground"
                      >
                        Practice Strokes
                      </button>
                      <button
                        type="button"
                        onClick={handleCombineNext}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-xs font-semibold"
                      >
                        <span>
                          {combineIdx + 1 >= combineQuestions.length
                            ? 'See Results'
                            : 'Next Clue'}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}
