import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Flame,
  HelpCircle,
  Lightbulb,
  Puzzle,
  RotateCcw,
  Search,
  Sparkles,
  Volume2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Scene from './Scene';
import { load } from './Pictures';
import { choices as buildQuizChoices, cleanMnemonicDeck, gap, story } from './cards';
import { studyPool } from './VocabularyStudy';
import { unlockedLevels } from '../../utils/levelAccess';
import { cardSwipe } from '../../utils/cardSwipe';
import { shuffleArray } from '../../utils/shuffle';
import { audioService } from '../../services/audioService';
import { useSRSStore } from '../../store/srsStore';
import { useSettingsStore } from '../../store/settingsStore';
import { useLocaleDataStore } from '../../i18n/translationResolver';
import { normalizeLocale } from '../../i18n';
import { sentenceMeaning, wordMeaning } from '../../content/wordLanguage';
import './pictures.css';

export interface MemoryCardItem {
  id: string;
  word: string;
  level: string;
  index: number;
  meaning: string;
  reading: string;
  romaji?: string;
  duplicate?: boolean;
  beats: string[];
  scene: string[];
  keys?: string[];
  clue: string[];
  cue: string;
  component?: [string, string];
  literal?: boolean;
  example?: [string, string, string];
  practiceKind?: string;
  flag?: string;
}

export type MnemonicStudyMode = 'explore' | 'build' | 'picture-word' | 'cloze';

interface VocabMnemonicStudioProps {
  level: string;
  initialMode?: MnemonicStudyMode;
  unitWordIds?: string[];
  unitTitle?: string;
}

const MODE_LABELS: Array<{ id: MnemonicStudyMode; label: string; hint: string }> = [
  { id: 'explore', label: 'Explore & Recall', hint: 'Tap sound pictures to decode' },
  { id: 'build', label: 'Sound Builder', hint: 'Assemble the reading from sound clues' },
  { id: 'picture-word', label: 'Picture → Word', hint: 'Match the visual clue to Japanese' },
  { id: 'cloze', label: 'Fill Sentence', hint: 'Complete the real usage sentence' },
];

export function InlineWordMnemonic({
  wordId,
  level,
  activeLang,
}: {
  wordId: string;
  level: string;
  activeLang: string;
}) {
  const [open, setOpen] = useState(false);
  const [deck, setDeck] = useState<{ art: Record<string, string>; card: MemoryCardItem | null } | null>(null);
  const [activeBeat, setActiveBeat] = useState<number | null>(null);
  const [attempt,retry] = useState(0);
  const localeVersion = useLocaleDataStore((s) => s.version);

  useEffect(() => {
    if (!open) return;
    setDeck(null);
    setActiveBeat(null);
    const ctrl = new AbortController();
    Promise.all([load('art', ctrl.signal), load(level, ctrl.signal)])
      .then(([art, rows]) => {
        if (ctrl.signal.aborted) return;
        const found = (rows as MemoryCardItem[]).find((r) => r.id === wordId) || null;
        setDeck({ art, card: found });
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setDeck({ art: {}, card: null });
      });
    return () => ctrl.abort();
  }, [open, level, wordId, attempt]);

  const localizedCard = useMemo(() => {
    void localeVersion;
    if (!deck?.card) return null;
    const raw = deck.card;
    return {
      ...raw,
      meaning: wordMeaning(raw.id, raw.meaning, activeLang),
    };
  }, [deck, activeLang, localeVersion]);

  return (
    <div className="w-full" onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        data-compact-control
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-muted/50 hover:bg-muted text-xs font-semibold text-foreground transition-colors"
      >
        <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
        <span>{open ? 'Hide Visual Mnemonic' : 'Show Visual & Sound Mnemonic'}</span>
      </button>

      {open && (
        <div className="mt-3 rounded-2xl border border-border bg-background/80 p-3 sm:p-4 text-left space-y-3">
          {!deck ? (
            <p className="text-xs text-muted-foreground">Loading visual clue…</p>
          ) : !localizedCard ? (
            <button type="button" onClick={() => retry(n=>n+1)} className="min-h-11 underline">Retry loading the mnemonic</button>
          ) : localizedCard.flag ? (
            <p className="text-sm">Available in the optional reference section of Picture words.</p>
          ) : (
            <>
              <div className="max-w-sm mx-auto">
                <Scene
                  card={localizedCard}
                  art={deck.art}
                  activeBeat={activeBeat}
                  onBeatClick={(idx: number, beat: string) => {
                    setActiveBeat(idx);
                    void audioService.speak(beat);
                  }}
                />
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed text-center">
                {story(localizedCard)}
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function VocabMnemonicStudio({
  level,
  initialMode = 'explore',
  unitWordIds,
  unitTitle,
}: VocabMnemonicStudioProps) {
  const displayLanguage = useSettingsStore((s) => s.displayLanguage || s.nativeLanguage);
  const activeLang = normalizeLocale(displayLanguage);
  const showRomaji = useSettingsStore((s) => s.romaji);
  const localeVersion = useLocaleDataStore((s) => s.version);
  const { addCardToSRS, isCardInSRS } = useSRSStore();

  const [deckState, setDeckState] = useState<{
    level: string;
    art: Record<string, string>;
    pool: MemoryCardItem[];
    error?: boolean;
  } | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [studyMode, setStudyMode] = useState<MnemonicStudyMode>(initialMode);
  const [index, setIndex] = useState(0);
  const [search, setSearch] = useState('');
  const [activeBeat, setActiveBeat] = useState<number | null>(null);
  const [testSelf, setTestSelf] = useState(false);
  const [revealedBeats, setRevealedBeats] = useState<number>(0);

  // Quiz & Sound Builder states
  const [quizChoice, setQuizChoice] = useState<string | null>(null);
  const [streak, setStreak] = useState(0);
  const [recalledIds, setRecalledIds] = useState<Record<string, boolean>>({});
  const [builderPicked, setBuilderPicked] = useState<number[]>([]);
  const [builderErrorIdx, setBuilderErrorIdx] = useState<number | null>(null);
  const advanceRef = useRef<() => void>(() => {});

  useEffect(() => {
    setStudyMode(initialMode);
  }, [initialMode]);

  useEffect(() => {
    const ctrl = new AbortController();
    const levelsToLoad = unitWordIds ? [level] : unlockedLevels(level);
    setDeckState(null);
    Promise.all([load('art', ctrl.signal), ...levelsToLoad.map((l) => load(l, ctrl.signal))])
      .then(([art, ...files]) => {
        if (ctrl.signal.aborted) return;
        let rawPool: MemoryCardItem[];
        if (unitWordIds) {
          const wanted = new Set(unitWordIds);
          const rows = (files[0] as MemoryCardItem[]).filter((r) => wanted.has(r.id));
          rawPool = rows.map((r, i) => ({ ...r, index: i }));
        } else {
          const decksByLevel = Object.fromEntries(levelsToLoad.map((l, i) => [l, files[i]]));
          rawPool = studyPool(level, decksByLevel) as MemoryCardItem[];
        }
        const cleaned = cleanMnemonicDeck(rawPool).map((row: MemoryCardItem, idx: number) => ({
          ...row,
          index: idx,
        }));
        setDeckState({ level, art, pool: cleaned });
        setIndex(0);
        setSearch('');
        setActiveBeat(null);
        setRevealedBeats(0);
        setQuizChoice(null);
        setBuilderPicked([]);
      })
      .catch(() => {
        if (!ctrl.signal.aborted) {
          setDeckState({ level, art: {}, pool: [], error: true });
        }
      });
    return () => ctrl.abort();
  }, [level, retryCount, unitWordIds]);

  const activeDeck = deckState?.level === level ? deckState : null;

  const localizedPool = useMemo(() => {
    void localeVersion;
    if (!activeDeck) return [];
    return activeDeck.pool.map((row) => ({
      ...row,
      meaning: wordMeaning(row.id, row.meaning, activeLang),
      example: row.example
        ? ([row.example[0], row.example[1], sentenceMeaning(row.id, row.example[2], activeLang)] as [
            string,
            string,
            string,
          ])
        : undefined,
    }));
  }, [activeDeck, activeLang, localeVersion]);

  const eligiblePool = useMemo(() => {
    if (studyMode === 'cloze') {
      return localizedPool.filter((c) => Boolean(gap(c)));
    }
    return localizedPool;
  }, [localizedPool, studyMode]);

  const safeIndex = eligiblePool.length > 0 ? Math.min(index, eligiblePool.length - 1) : 0;
  const currentCard = eligiblePool[safeIndex] || null;

  const searchHits = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return eligiblePool
      .filter((c) =>
        [c.word, c.reading, c.meaning, c.romaji || ''].join(' ').toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [eligiblePool, search]);

  const move = useCallback(
    (nextIdx: number) => {
      if (eligiblePool.length === 0) return;
      const wrapped = ((nextIdx % eligiblePool.length) + eligiblePool.length) % eligiblePool.length;
      setIndex(wrapped);
      setActiveBeat(null);
      setRevealedBeats(0);
      setQuizChoice(null);
      setBuilderPicked([]);
      setBuilderErrorIdx(null);
    },
    [eligiblePool.length]
  );

  advanceRef.current = () => move(safeIndex + 1);

  const quizOptions = useMemo(() => {
    if (!currentCard || (studyMode !== 'picture-word' && studyMode !== 'cloze')) return [];
    return buildQuizChoices(currentCard, localizedPool);
  }, [currentCard, localizedPool, studyMode]);

  const clozePrompt = useMemo(() => {
    if (!currentCard || studyMode !== 'cloze') return null;
    return gap(currentCard);
  }, [currentCard, studyMode]);

  // Interactive Sound Trail Builder tiles: exact card beats + 2 distractors
  const builderTiles = useMemo(() => {
    if (!currentCard || studyMode !== 'build') return [];
    const targetTiles = currentCard.beats.map((beat, stepIdx) => ({
      uid: `target-${stepIdx}`,
      stepIdx,
      beat,
      clue: currentCard.clue[stepIdx],
      icon: currentCard.scene[3 + stepIdx],
      isTarget: true,
    }));
    const existingBeats = new Set(currentCard.beats);
    const distractors: typeof targetTiles = [];
    for (let offset = 1; offset < localizedPool.length && distractors.length < 2; offset++) {
      const donor = localizedPool[(currentCard.index + offset * 7) % localizedPool.length];
      for (let bIdx = 0; bIdx < donor.beats.length && distractors.length < 2; bIdx++) {
        const beat = donor.beats[bIdx];
        if (!existingBeats.has(beat)) {
          existingBeats.add(beat);
          distractors.push({
            uid: `dist-${offset}-${bIdx}`,
            stepIdx: -1,
            beat,
            clue: donor.clue[bIdx],
            icon: donor.scene[3 + bIdx],
            isTarget: false,
          });
        }
      }
    }
    return shuffleArray([...targetTiles, ...distractors]);
  }, [currentCard, localizedPool, studyMode]);

  const buildCompleted = Boolean(
    currentCard && studyMode === 'build' && builderPicked.length === currentCard.beats.length
  );

  const handleTapBuilderTile = (tileIdx: number) => {
    if (!currentCard || buildCompleted) return;
    const tile = builderTiles[tileIdx];
    const nextExpectedStep = builderPicked.length;
    const expectedBeat = currentCard.beats[nextExpectedStep];
    if (tile.beat === expectedBeat && !builderPicked.includes(tileIdx)) {
      const next = [...builderPicked, tileIdx];
      setBuilderPicked(next);
      setBuilderErrorIdx(null);
      void audioService.speak(tile.beat);
      if (next.length === currentCard.beats.length) {
        setStreak((s) => s + 1);
        setRecalledIds((prev) => ({ ...prev, [currentCard.id]: true }));
        window.setTimeout(() => void audioService.speak(currentCard.word), 250);
      }
    } else {
      setBuilderErrorIdx(tileIdx);
      setStreak(0);
    }
  };

  const handleQuizAnswer = (chosenId: string) => {
    if (!currentCard || quizChoice !== null) return;
    setQuizChoice(chosenId);
    if (chosenId === currentCard.id) {
      setStreak((s) => s + 1);
      setRecalledIds((prev) => ({ ...prev, [currentCard.id]: true }));
      void audioService.speak(currentCard.word);
    } else {
      setStreak(0);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.repeat ||
        e.isComposing ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        (e.target instanceof Element && e.target.closest('input, textarea, select'))
      ) {
        return;
      }
      if ((studyMode === 'picture-word' || studyMode === 'cloze') && quizChoice === null && ['1', '2', '3', '4'].includes(e.key)) {
        const opt = quizOptions[Number(e.key) - 1];
        if (opt) handleQuizAnswer(opt.id);
      } else if (quizChoice !== null && e.key === 'Enter') {
        e.preventDefault();
        advanceRef.current();
      } else if (studyMode === 'explore' && e.key === 'ArrowRight') {
        e.preventDefault();
        advanceRef.current();
      } else if (studyMode === 'explore' && e.key === 'ArrowLeft' && safeIndex > 0) {
        e.preventDefault();
        move(safeIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  if (activeDeck?.error) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center space-y-3">
        <p className="text-sm font-medium text-foreground">
          Visual mnemonics could not load for {level}.
        </p>
        <button
          type="button"
          onClick={() => setRetryCount((n) => n + 1)}
          className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!activeDeck) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center text-sm text-muted-foreground">
        Preparing {unitTitle ? `${unitTitle} ` : `${level} `}interactive mnemonics…
      </div>
    );
  }

  if (!currentCard) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center space-y-3">
        <p className="text-sm text-muted-foreground">
          No sentence-gap puzzles available in this filter.
        </p>
        <button
          type="button"
          onClick={() => setStudyMode('explore')}
          className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
        >
          Switch to Explore Mode
        </button>
      </div>
    );
  }

  const inDeck = isCardInSRS(currentCard.id);
  const wordShown = !testSelf || revealedBeats >= currentCard.beats.length;
  const beatPictureUrl = (iconKey: string) =>
    activeDeck.art[iconKey]
      ? `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(
          `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 72">${activeDeck.art[iconKey]}</svg>`
        )}`
      : '';

  return (
    <div className="space-y-4">
      {/* Mode selector & live stats */}
      <div className="rounded-2xl border border-border bg-surface p-3 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div
            role="tablist"
            aria-label="Mnemonic study modes"
            className="grid grid-cols-2 sm:inline-flex gap-1.5 w-full sm:w-auto"
          >
            {MODE_LABELS.map((m) => (
              <button
                key={m.id}
                type="button"
                role="tab"
                data-compact-control
                aria-selected={studyMode === m.id}
                onClick={() => {
                  setStudyMode(m.id);
                  setIndex(0);
                  setQuizChoice(null);
                  setBuilderPicked([]);
                }}
                className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors border text-center ${
                  studyMode === m.id
                    ? 'bg-primary text-primary-foreground border-primary shadow-xs'
                    : 'bg-background text-muted-foreground border-border hover:text-foreground'
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 text-xs text-muted-foreground ml-auto">
            {streak >= 2 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 font-bold">
                <Flame className="w-3.5 h-3.5" />
                {streak} streak
              </span>
            )}
            <span className="font-semibold text-foreground tabular-nums">
              {Object.keys(recalledIds).length} practiced
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/60">
          <span className="text-xs font-medium text-muted-foreground">
            {unitTitle ? `${unitTitle} · ` : ''}
            {currentCard.level} · Word {safeIndex + 1} of {eligiblePool.length}
          </span>

          <div className="relative w-full sm:w-64">
            <Search className="w-3.5 h-3.5 text-muted-foreground absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Find a mnemonic word"
              placeholder="Find word or meaning…"
              className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-border bg-background text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        {search.trim() && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {searchHits.length > 0 ? (
              searchHits.map((hit) => {
                const pos = eligiblePool.findIndex((x) => x.id === hit.id);
                return (
                  <button
                    key={hit.id}
                    type="button"
                    data-compact-control
                    onClick={() => {
                      if (pos >= 0) move(pos);
                      setSearch('');
                    }}
                    className="px-2.5 py-1 rounded-lg border border-border bg-muted/50 hover:bg-muted text-xs font-medium text-foreground"
                  >
                    {hit.word} · {hit.reading} ({hit.meaning})
                  </button>
                );
              })
            ) : (
              <span className="text-xs text-muted-foreground">No matching words in this deck.</span>
            )}
          </div>
        )}
      </div>

      {/* Interactive Main Stage */}
      <div
        className="rounded-2xl border border-border bg-surface p-4 sm:p-6 shadow-xs"
        style={{ touchAction: 'pan-y pinch-zoom' }}
        {...cardSwipe((step) => {
          if (studyMode === 'explore') move(safeIndex + step);
        })}
      >
        {/* EXPLORE & INTERACTIVE DECODE */}
        {studyMode === 'explore' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-2xs font-bold uppercase tracking-wider text-primary">
                  Visual Cue &amp; Sound Trail
                </span>
                <button
                  type="button"
                  data-compact-control
                  onClick={() => {
                    setTestSelf((v) => !v);
                    setRevealedBeats(0);
                    setActiveBeat(null);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-border text-xs font-semibold hover:bg-muted"
                >
                  {testSelf ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  <span>{testSelf ? 'Show Word' : 'Recall Challenge'}</span>
                </button>
              </div>

              <Scene
                card={currentCard}
                art={activeDeck.art}
                hide={testSelf && revealedBeats < currentCard.beats.length}
                activeBeat={activeBeat}
                onBeatClick={(idx: number, beat: string) => {
                  setActiveBeat(idx);
                  void audioService.speak(beat);
                  if (testSelf && idx === revealedBeats) {
                    setRevealedBeats((r) => r + 1);
                  }
                }}
              />

              <p className="text-xs text-muted-foreground text-center">
                {testSelf && revealedBeats < currentCard.beats.length
                  ? `Tap beat ${revealedBeats + 1} of ${currentCard.beats.length} above to reveal step-by-step.`
                  : 'Tap any sound picture above to hear that syllable aloud.'}
              </p>

              {activeBeat !== null && currentCard.clue[activeBeat] && (
                <div className="rounded-xl bg-primary/10 border border-primary/20 px-3 py-2 text-xs text-center font-medium text-foreground">
                  Sound beat <strong lang="ja">{currentCard.beats[activeBeat]}</strong> — clue picture:{' '}
                  <strong>{currentCard.clue[activeBeat]}</strong>
                </div>
              )}
            </div>

            <div className="space-y-4">
              {wordShown ? (
                <>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                        {currentCard.level} Vocabulary
                      </div>
                      <h2 lang="ja" className="text-3xl sm:text-4xl font-extrabold text-foreground mt-0.5">
                        {currentCard.word}
                      </h2>
                      <p lang="ja" className="text-lg font-bold text-primary mt-0.5">
                        {currentCard.reading}
                      </p>
                      {showRomaji && currentCard.romaji && (
                        <p className="text-xs font-mono text-muted-foreground">{currentCard.romaji}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => audioService.speak(currentCard.word)}
                        aria-label={`Hear ${currentCard.word}`}
                        className="p-2.5 rounded-xl border border-border bg-background hover:bg-muted text-foreground"
                      >
                        <Volume2 className="w-4 h-4 text-primary" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!inDeck) {
                            void addCardToSRS('vocabulary', currentCard.id, currentCard.word);
                          } else {
                            toast('Already in your SRS review deck');
                          }
                        }}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-xl border border-border bg-background hover:bg-muted text-xs font-semibold"
                      >
                        {inDeck ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                            <span>In SRS</span>
                          </>
                        ) : (
                          <>
                            <BookmarkPlus className="w-3.5 h-3.5 text-primary" />
                            <span>Add to SRS</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="text-lg font-bold text-foreground" dir="auto">
                    {currentCard.meaning}
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-dashed border-primary/40 bg-primary/5 p-5 space-y-2 text-center">
                  <HelpCircle className="w-6 h-6 text-primary mx-auto" />
                  <div className="text-lg font-bold text-foreground" dir="auto">
                    {currentCard.meaning}
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Try saying the word from the picture clue, or tap the sound tiles left-to-right to unveil each beat ({revealedBeats}/{currentCard.beats.length}).
                  </p>
                  <button
                    type="button"
                    onClick={() => setRevealedBeats(currentCard.beats.length)}
                    className="px-3.5 py-1.5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold"
                  >
                    Reveal Full Answer
                  </button>
                </div>
              )}

              <div className="rounded-xl border border-border bg-muted/40 p-3.5 space-y-1">
                <div className="text-xs font-bold text-primary flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Memory Hook</span>
                </div>
                <p className="text-sm text-foreground leading-relaxed">{story(currentCard)}</p>
              </div>

              {currentCard.example && (
                <div className="rounded-xl border border-border bg-background/70 p-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-2xs uppercase font-bold tracking-wider text-muted-foreground">
                      Example Sentence
                    </span>
                    <button
                      type="button"
                      data-compact-control
                      onClick={() => audioService.speak(currentCard.example![0])}
                      aria-label="Hear example sentence"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      Listen
                    </button>
                  </div>
                  <p lang="ja" className="text-base font-semibold text-foreground">
                    {currentCard.example[0]}
                  </p>
                  {wordShown && (
                    <p className="text-xs text-muted-foreground">{currentCard.example[2]}</p>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* SOUND TRAIL BUILDER */}
        {studyMode === 'build' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div>
              <Scene card={currentCard} art={activeDeck.art} hide={!buildCompleted} />
            </div>
            <div className="space-y-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-primary uppercase">
                  <Puzzle className="w-3.5 h-3.5" />
                  <span>Tap the sound pictures in order</span>
                </div>
                <h2 className="text-2xl font-bold text-foreground" dir="auto">
                  {currentCard.meaning}
                </h2>
                <p className="text-xs text-muted-foreground">
                  Build the {currentCard.beats.length}-beat Japanese reading using the sound pictures.
                </p>
              </div>

              {/* Target slots */}
              <div className="flex flex-wrap gap-2" aria-label="Reading slots">
                {currentCard.beats.map((_, slotIdx) => {
                  const pickedTileIdx = builderPicked[slotIdx];
                  const filled = pickedTileIdx !== undefined;
                  const tile = filled ? builderTiles[pickedTileIdx] : null;
                  return (
                    <div
                      key={slotIdx}
                      className={`min-w-14 h-14 px-2.5 rounded-xl border-2 flex flex-col items-center justify-center text-sm font-bold ${
                        filled
                          ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                          : 'border-dashed border-border bg-muted/30 text-muted-foreground'
                      }`}
                    >
                      {tile ? (
                        <span lang="ja" className="text-base">{tile.beat}</span>
                      ) : (
                        <span className="text-xs">{slotIdx + 1}</span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Pickable sound clue tiles */}
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                {builderTiles.map((tile, tIdx) => {
                  const used = builderPicked.includes(tIdx);
                  const isErr = builderErrorIdx === tIdx;
                  const iconUrl = beatPictureUrl(tile.icon);
                  return (
                    <button
                      key={tile.uid}
                      type="button"
                      disabled={used || buildCompleted}
                      onClick={() => handleTapBuilderTile(tIdx)}
                      className={`rounded-xl border p-2 flex flex-col items-center gap-1 transition-all ${
                        used
                          ? 'opacity-40 border-emerald-500 bg-emerald-500/10'
                          : isErr
                            ? 'border-destructive bg-destructive/10 text-destructive'
                            : 'border-border bg-background hover:border-primary/60'
                      }`}
                    >
                      {iconUrl && <img src={iconUrl} alt={tile.clue} className="w-8 h-8" />}
                      <span className="text-xs font-semibold text-foreground">{tile.clue}</span>
                    </button>
                  );
                })}
              </div>

              {buildCompleted && (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 space-y-1">
                  <div className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                    Nice! You assembled {currentCard.word} ({currentCard.reading})
                  </div>
                  <p className="text-xs text-foreground">{story(currentCard)}</p>
                </div>
              )}

              {!buildCompleted && builderPicked.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setBuilderPicked([]);
                    setBuilderErrorIdx(null);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-foreground"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset tiles
                </button>
              )}
            </div>
          </div>
        )}

        {/* PICTURE -> WORD OR CLOZE QUIZ */}
        {(studyMode === 'picture-word' || studyMode === 'cloze') && (
          <div className="max-w-2xl mx-auto space-y-5">
            {studyMode === 'picture-word' ? (
              <div className="max-w-md mx-auto">
                <Scene card={currentCard} art={activeDeck.art} hide={quizChoice === null} />
                <p className="text-xs text-center text-muted-foreground mt-2">
                  Which Japanese word matches this visual mnemonic?
                </p>
              </div>
            ) : (
              clozePrompt && (
                <div className="rounded-xl border border-border bg-muted/40 p-5 text-center space-y-2">
                  <span className="text-2xs font-bold uppercase tracking-wider text-primary">
                    Complete the Sentence
                  </span>
                  <p lang="ja" className="text-xl sm:text-2xl font-bold text-foreground">
                    {clozePrompt[0]}
                  </p>
                  <p className="text-sm text-muted-foreground">{clozePrompt[1]}</p>
                </div>
              )
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {quizOptions.map((opt, idx) => {
                const chosen = quizChoice === opt.id;
                const isCorrect = opt.id === currentCard.id;
                let cls = 'border-border bg-background hover:border-primary/60';
                if (quizChoice !== null) {
                  if (isCorrect) {
                    cls = 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
                  } else if (chosen) {
                    cls = 'border-destructive bg-destructive/10 text-destructive';
                  }
                }
                return (
                  <button
                    key={opt.id}
                    type="button"
                    disabled={quizChoice !== null}
                    onClick={() => handleQuizAnswer(opt.id)}
                    className={`rounded-xl border p-3.5 text-left transition-colors flex items-center justify-between gap-2 ${cls}`}
                  >
                    <div className="min-w-0">
                      <span className="text-xs font-mono opacity-60 mr-2">{idx + 1}.</span>
                      <span lang="ja" className="text-lg font-bold">
                        {opt.word}
                      </span>
                      {quizChoice !== null && (
                        <span lang="ja" className="block text-xs text-muted-foreground mt-0.5">
                          {opt.reading} · {wordMeaning(opt.id, opt.meaning, activeLang)}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {quizChoice !== null && (
              <div className="rounded-xl border border-border bg-muted/40 p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <strong className="text-sm text-foreground">
                    {quizChoice === currentCard.id ? 'Correct!' : 'Review this one:'}{' '}
                    <span lang="ja">{currentCard.word}</span> ({currentCard.reading}) — {currentCard.meaning}
                  </strong>
                  <button
                    type="button"
                    data-compact-control
                    onClick={() => audioService.speak(currentCard.word)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline shrink-0"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    Listen
                  </button>
                </div>
                <p className="text-xs text-muted-foreground">{story(currentCard)}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer navigation */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={safeIndex === 0}
          onClick={() => move(safeIndex - 1)}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-border bg-surface text-sm font-semibold hover:bg-muted disabled:opacity-40"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Previous</span>
        </button>

        <button
          type="button"
          onClick={() => move(safeIndex + 1)}
          className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:opacity-95"
        >
          <span>{safeIndex + 1 >= eligiblePool.length ? 'Restart Deck' : 'Next Word'}</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}
