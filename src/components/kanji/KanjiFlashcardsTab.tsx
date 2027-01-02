import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Lightbulb,
  PenTool,
  RotateCcw,
  Shuffle,
  Sparkles,
  Volume2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { audioService } from '../../services/audioService';
import { shuffleArray } from '../../utils/shuffle';
import type { KanjiProgress } from '../../types/models';
import {
  getCleanReadings,
  getKanjiKey,
  getKanjiLocalizedMeaning,
  getKanjiStatus,
  getPrimaryReadingInfo,
  type KanjiEntry,
} from './kanjiHelpers';
import { getKanjiMnemonic } from './kanjiMnemonics';

type DeckFilter = 'all' | 'unstarted' | 'learning' | 'mastered';

interface KanjiFlashcardsTabProps {
  level: string;
  items: KanjiEntry[];
  progressMap: Record<string, KanjiProgress>;
  activeLang: string;
  initialKanji?: KanjiEntry | null;
  initialFilter?: DeckFilter;
  onRecordProgress: (item: KanjiEntry, recognitionLevel: number, mastered: boolean) => Promise<void>;
  onOpenStrokeLab: (item: KanjiEntry) => void;
}

export default function KanjiFlashcardsTab({
  level,
  items,
  progressMap,
  activeLang,
  initialKanji,
  initialFilter = 'all',
  onRecordProgress,
  onOpenStrokeLab,
}: KanjiFlashcardsTabProps) {
  const [filter, setFilter] = useState<DeckFilter>(initialFilter);
  const [shuffleSeed, setShuffleSeed] = useState(0);
  const [index, setIndex] = useState(0);
  const swipe = React.useRef<{ x: number; y: number } | null>(null);
  const [pendingGrade, setPendingGrade] = useState<boolean | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [showMnemonic, setShowMnemonic] = useState(false);
  const [sessionKnown, setSessionKnown] = useState<string[]>([]);
  const [sessionPractice, setSessionPractice] = useState<string[]>([]);
  const [sessionCompleted, setSessionCompleted] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setFilter(initialFilter);
    setIndex(0);
    setFlipped(false);
    setSessionCompleted(false);
  }, [level, initialFilter]);

  const deck = useMemo(() => {
    const filtered = items.filter((item) => {
      if (filter === 'all') return true;
      return getKanjiStatus(item, progressMap) === filter;
    });
    if (shuffleSeed > 0) {
      return shuffleArray(filtered);
    }
    return filtered;
    // Intentionally keep filter & shuffleSeed as main deck triggers so marking a card Known doesn't shift the array mid-deck
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, filter, shuffleSeed]);

  useEffect(() => {
    if (initialKanji && deck.length > 0) {
      const targetIdx = deck.findIndex((k) => getKanjiKey(k) === getKanjiKey(initialKanji));
      if (targetIdx >= 0) {
        setIndex(targetIdx);
        setFlipped(false);
        setSessionCompleted(false);
      }
    }
  }, [initialKanji, deck]);

  const currentCard = deck[index] || null;

  const handleRestart = useCallback((nextShuffle = false) => {
    setIndex(0);
    setFlipped(false);
    setSessionKnown([]);
    setSessionPractice([]);
    setSessionCompleted(false);
    if (nextShuffle) {
      setShuffleSeed((s) => s + 1);
    } else {
      setShuffleSeed(0);
    }
  }, []);

  const advanceCard = useCallback(() => {
    setFlipped(false);
    if (index + 1 >= deck.length) {
      setSessionCompleted(true);
    } else {
      setIndex((i) => i + 1);
    }
  }, [index, deck.length]);

  useEffect(() => { setPendingGrade(null); }, [currentCard, flipped]);

  const handlePrev = useCallback(() => {
    if (index > 0) {
      setIndex((i) => i - 1);
      setFlipped(false);
    }
  }, [index]);

  const handleNext = useCallback(() => {
    if (index + 1 < deck.length) {
      setIndex((i) => i + 1);
      setFlipped(false);
    }
  }, [index, deck.length]);

  const handleMarkStatus = useCallback(
    async (known: boolean) => {
      if (!currentCard || saving) return;
      const key = getKanjiKey(currentCard);
      setSaving(true);
      try {
        await onRecordProgress(currentCard, known ? 8 : 2, known);
        if (known) {
          setSessionKnown((prev) => (prev.includes(key) ? prev : [...prev, key]));
          setSessionPractice((prev) => prev.filter((id) => id !== key));
        } else {
          setSessionPractice((prev) => (prev.includes(key) ? prev : [...prev, key]));
          setSessionKnown((prev) => prev.filter((id) => id !== key));
        }
        advanceCard();
      } catch {
        toast.error('Could not save kanji status. Try again.');
      } finally {
        setSaving(false);
      }
    },
    [currentCard, saving, onRecordProgress, advanceCard]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
      if (pendingGrade !== null) {
        if (e.key === 'Escape') setPendingGrade(null);
        return;
      }
      if (sessionCompleted || !currentCard) return;

      if (e.code === 'Space' || e.key === 'Enter') {
        if (target?.tagName === 'BUTTON') return;
        e.preventDefault();
        setFlipped((f) => !f);
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === '1' && flipped) {
        e.preventDefault();
        handleMarkStatus(false);
      } else if (e.key === '2' && flipped) {
        e.preventDefault();
        handleMarkStatus(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pendingGrade, sessionCompleted, currentCard, flipped, handlePrev, handleNext, handleMarkStatus]);

  if (items.length === 0) {
    return (
      <div className="card p-8 text-center">
        <p className="text-sm font-semibold text-foreground">No Kanji available for {level}.</p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* ── Deck Controls ── */}
      <div className="card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Flashcard deck filter">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'unstarted', label: 'Not Started' },
              { id: 'learning', label: 'Need Practice' },
              { id: 'mastered', label: 'Known' },
            ] as const
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => {
                setFilter(f.id);
                setIndex(0);
                setFlipped(false);
                setSessionCompleted(false);
              }}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                filter === f.id
                  ? 'bg-purple-600 text-white'
                  : 'bg-muted text-muted-foreground hover:text-foreground'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            aria-pressed={showMnemonic}
            onClick={() => setShowMnemonic((m) => !m)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
              showMnemonic
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-800 dark:text-amber-300'
                : 'border-border bg-surface hover:bg-muted text-foreground'
            }`}
          >
            <Lightbulb className="w-3.5 h-3.5" />
            <span>{showMnemonic ? 'Hide Clue' : 'Mnemonic Clue'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowHint((h) => !h)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-surface hover:bg-muted text-xs font-semibold text-foreground transition-colors"
          >
            {showHint ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            <span>{showHint ? 'Hide Hint' : 'Reading Hint'}</span>
          </button>

          <button
            type="button"
            onClick={() => handleRestart(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-surface hover:bg-muted text-xs font-semibold text-foreground transition-colors"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>Shuffle</span>
          </button>

          <button
            type="button"
            onClick={() => handleRestart(false)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-surface hover:bg-muted text-xs font-semibold text-foreground transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Restart</span>
          </button>
        </div>
      </div>

      {deck.length === 0 ? (
        <div className="card p-8 text-center space-y-3">
          <p className="text-base font-bold text-foreground">No Kanji in this filter yet</p>
          <p className="text-sm text-muted-foreground">
            Switch back to "All" or study unstarted cards to build your deck.
          </p>
          <button
            type="button"
            onClick={() => setFilter('all')}
            className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold transition-colors"
          >
            Show All {level} Kanji
          </button>
        </div>
      ) : sessionCompleted ? (
        <div className="card p-8 text-center space-y-4 max-w-xl mx-auto">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mx-auto">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-foreground">Flashcard Session Complete</h2>
            <p className="text-sm text-muted-foreground mt-1">
              You reviewed {deck.length} {level} characters in this deck.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 text-left">
            <div className="rounded-xl p-3 bg-emerald-500/10 border border-emerald-500/20">
              <div className="text-xs font-semibold text-emerald-700 dark:text-emerald-300">Marked Known</div>
              <div className="text-2xl font-bold text-foreground mt-0.5">{sessionKnown.length}</div>
            </div>
            <div className="rounded-xl p-3 bg-amber-500/10 border border-amber-500/20">
              <div className="text-xs font-semibold text-amber-800 dark:text-amber-300">Need More Practice</div>
              <div className="text-2xl font-bold text-foreground mt-0.5">{sessionPractice.length}</div>
            </div>
          </div>
          <div className="flex flex-wrap justify-center gap-2 pt-2">
            {sessionPractice.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setFilter('learning');
                  handleRestart(false);
                }}
                className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-sm font-semibold transition-colors"
              >
                Drill Tough Cards ({sessionPractice.length})
              </button>
            )}
            <button
              type="button"
              onClick={() => handleRestart(true)}
              className="px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold transition-colors"
            >
              Shuffle & Study Again
            </button>
          </div>
        </div>
      ) : currentCard ? (
        <div className="max-w-2xl mx-auto space-y-4">
          {/* Session progress indicator */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>
                Card {index + 1} of {deck.length}
              </span>
              <span>
                Known: {sessionKnown.length} · Practice: {sessionPractice.length}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
              <div
                className="h-full rounded-full bg-purple-600 transition-all"
                style={{ width: `${Math.round(((index + 1) / deck.length) * 100)}%` }}
              />
            </div>
          </div>

          {/* Interactive Card Surface */}
          {(() => {
            const { on, kun, onHiragana } = getCleanReadings(currentCard);
            const meaning = getKanjiLocalizedMeaning(currentCard, activeLang);
            const primary = getPrimaryReadingInfo(currentCard);
            const currentStatus = getKanjiStatus(currentCard, progressMap);
            const mnemonic = getKanjiMnemonic({
              kanji: currentCard.kanji, mnemonic: currentCard.mnemonic,
              meaning,
              radical: currentCard.radical,
              strokeCount: currentCard.strokeCount,
            });

            return (
              <div className="card overflow-hidden" data-flashcard style={{ touchAction: 'pan-y pinch-zoom' }}
                onPointerDown={e => {
                  swipe.current = e.isPrimary && e.pointerType !== 'mouse' && !(e.target as HTMLElement).closest('button')
                    ? { x: e.clientX, y: e.clientY } : null;
                }}
                onPointerCancel={() => { swipe.current = null; }}
                onPointerUp={e => {
                  const start = swipe.current;
                  swipe.current = null;
                  if (!start || saving || Math.abs(e.clientY - start.y) > 42) return;
                  const delta = e.clientX - start.x;
                  if (Math.abs(delta) < 76) return;
                  if (!flipped) setFlipped(true);
                  else setPendingGrade(delta > 0);
                }}>
                {pendingGrade !== null && <div role="group" aria-label="Confirm flashcard grade" className="flex gap-3 p-3 items-center bg-muted">
                  <span role="status">{pendingGrade ? 'Remembered' : 'Practice again'}?</span>
                  <button type="button" className="px-3 py-2 underline" onClick={() => setPendingGrade(null)}>Undo</button>
                  <button type="button" disabled={saving} className="px-3 py-2 rounded-lg bg-foreground text-background"
                    onClick={() => { void handleMarkStatus(pendingGrade); setPendingGrade(null); }}>Save</button>
                </div>}
                <div className="flex items-center justify-between px-5 py-3 border-b border-border bg-muted/30">
                  <div className="flex items-center gap-2 text-xs font-semibold">
                    <span className="px-2 py-0.5 rounded-md bg-purple-500/15 text-purple-700 dark:text-purple-300">
                      {currentCard.level}
                    </span>
                    {currentCard.strokeCount ? (
                      <span className="text-muted-foreground">{currentCard.strokeCount} strokes</span>
                    ) : null}
                    {currentCard.radical?.trim() ? (
                      <span className="text-muted-foreground">Radical: {currentCard.radical}</span>
                    ) : null}
                  </div>

                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      currentStatus === 'mastered'
                        ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : currentStatus === 'learning'
                          ? 'bg-amber-500/15 text-amber-800 dark:text-amber-300'
                          : 'bg-muted text-muted-foreground'
                    }`}
                  >
                    {currentStatus === 'mastered'
                      ? 'Known'
                      : currentStatus === 'learning'
                        ? 'Needs Practice'
                        : 'New Card'}
                  </span>
                </div>

                {!flipped ? (
                  <div
                    role="button"
                    tabIndex={0}
                    aria-label={`Flip flashcard for ${currentCard.kanji}`}
                    onClick={() => setFlipped(true)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setFlipped(true);
                      }
                    }}
                    className="p-8 sm:p-12 flex flex-col items-center justify-center text-center cursor-pointer min-h-[280px] select-none hover:bg-muted/20 transition-colors"
                  >
                    <div className="text-7xl sm:text-8xl font-bold text-foreground tracking-tight">
                      {currentCard.kanji}
                    </div>

                    {showHint && primary.hiragana && (
                      <div className="mt-4 px-3 py-1 rounded-full bg-purple-500/15 text-purple-700 dark:text-purple-300 text-sm font-medium">
                        Hint: {primary.hiragana}
                      </div>
                    )}

                    {showMnemonic && (
                      <div className="mt-4 max-w-md w-full rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-left space-y-1.5">
                        <div className="text-2xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300 flex items-center justify-between">
                          <span>Visual Parts Clue</span>
                          {mnemonic.equation && <span>{mnemonic.equation}</span>}
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {mnemonic.parts.map((part, pIdx) => (
                            <span
                              key={`${part.glyph}-${pIdx}`}
                              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-surface border border-border text-xs"
                            >
                              <strong className="text-foreground">{part.glyph}</strong>
                              <span className="text-muted-foreground">{part.label}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="mt-5 flex items-center gap-3">
                      <button
                        type="button"
                        aria-label={`Listen to ${currentCard.kanji}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          audioService.speak(primary.hiragana || currentCard.kanji);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-muted hover:bg-muted/80 text-xs font-semibold text-foreground transition-colors"
                      >
                        <Volume2 className="w-3.5 h-3.5" />
                        <span>Pronounce</span>
                      </button>
                      <span className="text-xs text-muted-foreground">Tap or press Space to reveal. Then swipe left to practice or right if remembered.</span>
                    </div>
                  </div>
                ) : (
                  <div className="p-6 space-y-5 min-h-[280px]">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="flex items-center gap-4">
                        <button
                          type="button"
                          onClick={() => setFlipped(false)}
                          title="Flip back to front"
                          className="w-16 h-16 rounded-2xl bg-muted/70 border border-border flex items-center justify-center text-4xl font-bold text-foreground hover:border-purple-400 transition-colors"
                        >
                          {currentCard.kanji}
                        </button>
                        <div>
                          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                            Meaning
                          </div>
                          <h3 className="text-2xl font-bold text-foreground">{meaning}</h3>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenStrokeLab(currentCard)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-500/15 hover:bg-purple-500/25 text-purple-700 dark:text-purple-300 text-xs font-semibold transition-colors"
                      >
                        <PenTool className="w-3.5 h-3.5" />
                        <span>Practice Writing</span>
                      </button>
                    </div>

                    {/* Readings grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-xl border border-border bg-muted/30 p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
                            On&apos;yomi (音読み)
                          </span>
                          {on.length > 0 && (
                            <button
                              type="button"
                              aria-label="Listen to Onyomi"
                              onClick={() => audioService.speak(on[0])}
                              className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <div className="mt-1 text-base font-bold text-foreground">
                          {on.length > 0 ? on.join('・') : 'None'}
                        </div>
                        {onHiragana.length > 0 && (
                          <div className="text-xs text-muted-foreground mt-0.5">
                            Hiragana: {onHiragana.join('・')}
                          </div>
                        )}
                      </div>

                      <div className="rounded-xl border border-border bg-muted/30 p-3">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                            Kun&apos;yomi (訓読み)
                          </span>
                          {kun.length > 0 && (
                            <button
                              type="button"
                              aria-label="Listen to Kunyomi"
                              onClick={() => audioService.speak(kun[0])}
                              className="p-1 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <div className="mt-1 text-base font-bold text-foreground">
                          {kun.length > 0 ? kun.join('・') : 'None'}
                        </div>
                      </div>
                    </div>

                    {/* Memory Cue */}
                    <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 p-3 space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                        <span className="inline-flex items-center gap-1.5">
                          <Lightbulb className="w-3.5 h-3.5" />
                          <span>Visual Memory Cue</span>
                        </span>
                        {mnemonic.equation && <span>{mnemonic.equation}</span>}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {mnemonic.parts.map((part, pIdx) => (
                          <span
                            key={`${part.glyph}-${pIdx}`}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-surface border border-border text-xs"
                          >
                            <strong className="text-foreground">{part.glyph}</strong>
                            <span className="text-muted-foreground">{part.label}</span>
                          </span>
                        ))}
                      </div>
                      <p className="text-xs text-foreground/90 leading-relaxed">{mnemonic.hook}</p>
                    </div>

                    {/* Example vocabulary */}
                    {currentCard.examples?.some(ex=>!ex.optional) && (
                      <div className="space-y-2">
                        <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                          Example Vocabulary
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {(currentCard.examples || []).filter(ex=>!ex.optional).slice(0, 4).map((ex, i) => (
                            <div
                              key={`${ex.word}-${i}`}
                              className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-xs"
                            >
                              <div className="min-w-0">
                                <span className="font-bold text-sm text-foreground mr-1.5">{ex.word}</span>
                                <span className="text-purple-700 dark:text-purple-300 font-medium">{ex.reading}</span>
                                <div className="text-muted-foreground truncate">{ex.meaning}</div>
                              </div>
                              <button
                                type="button"
                                aria-label={`Listen to ${ex.word}`}
                                onClick={() => audioService.speak(ex.reading || ex.word)}
                                className="p-1.5 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground shrink-0"
                              >
                                <Volume2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Grading Buttons */}
                    <div className="grid grid-cols-2 gap-3 pt-2 border-t border-border">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleMarkStatus(false)}
                        className="py-2.5 px-4 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-sm font-semibold transition-colors disabled:opacity-50"
                      >
                        Need More Practice
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleMarkStatus(true)}
                        className="inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors disabled:opacity-50"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Mark as Known</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Bottom Card Nav */}
                <div className="flex items-center justify-between px-5 py-3 border-t border-border bg-muted/20">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={handlePrev}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-40 transition-colors"
                  >
                    <ChevronLeft className="w-4 h-4" />
                    <span>Previous</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFlipped((f) => !f)}
                    className="text-xs font-semibold text-purple-700 dark:text-purple-300 hover:underline"
                  >
                    {flipped ? 'Show Front' : 'Flip Card'}
                  </button>

                  <button
                    type="button"
                    disabled={index + 1 >= deck.length}
                    onClick={handleNext}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-foreground hover:bg-muted disabled:opacity-40 transition-colors"
                  >
                    <span>Next</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })()}

          <p className="text-center text-xs text-muted-foreground">
            Keyboard: Space to flip · ← / → to navigate · 1 Practice / 2 Known (when flipped)
          </p>
        </div>
      ) : null}
    </div>
  );
}
