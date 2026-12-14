import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Eye,
  PenTool,
  RotateCcw,
  Shuffle,
  Volume2,
  XCircle,
} from 'lucide-react';
import { audioService } from '../../services/audioService';
import { shuffleArray } from '../../utils/shuffle';
import {
  buildMatchingRounds,
  buildQuizQuestions,
  getKanjiKey,
  type KanjiEntry,
  type MatchingPairItem,
  type QuizFormatId,
  type QuizQuestionItem,
} from './kanjiHelpers';

interface KanjiQuizHubTabProps {
  level: string;
  items: KanjiEntry[];
  activeLang: string;
  onRecordQuizOutcome: (item: KanjiEntry, correct: boolean) => Promise<void>;
  onOpenStrokeLab: (item: KanjiEntry) => void;
}

interface QuizMistake {
  kanjiItem: KanjiEntry;
  prompt: string;
  expected: string;
  chosen: string;
  explanation: string;
}

const QUIZ_MODES: Array<{
  id: QuizFormatId;
  title: string;
  subtitle: string;
  badge: string;
}> = [
  {
    id: 'recall',
    title: 'Flashcard Recall',
    subtitle: 'See the Kanji, recall meaning & readings mentally, then reveal and grade yourself.',
    badge: 'Active Recall',
  },
  {
    id: 'matching',
    title: 'Hiragana-to-Kanji Match',
    subtitle: 'Pair hiragana readings with matching Kanji via tap-to-match or drag & drop.',
    badge: 'Interactive Match',
  },
  {
    id: 'meaning',
    title: 'Kanji-to-Meaning',
    subtitle: 'Identify the accurate meaning for each target Kanji from 4 distinct options.',
    badge: 'Recognition',
  },
  {
    id: 'reading',
    title: 'Reading Recognition',
    subtitle: 'Identify the exact Onyomi or Kunyomi reading using hiragana choices.',
    badge: 'On & Kun Hiragana',
  },
  {
    id: 'vocab',
    title: 'Vocabulary-Based Kanji',
    subtitle: 'Test Kanji inside real Japanese compound vocabulary words and meanings.',
    badge: 'In Context',
  },
];

export default function KanjiQuizHubTab({
  level,
  items,
  activeLang,
  onRecordQuizOutcome,
  onOpenStrokeLab,
}: KanjiQuizHubTabProps) {
  const [selectedFormat, setSelectedFormat] = useState<QuizFormatId | null>(null);
  const [questionCount, setQuestionCount] = useState<number>(8);

  // Standard 4-mode question session
  const [questions, setQuestions] = useState<QuizQuestionItem[]>([]);
  const [qIndex, setQIndex] = useState(0);
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null);
  const [recallRevealed, setRecallRevealed] = useState(false);

  // Matching session state
  const [matchingRounds, setMatchingRounds] = useState<MatchingPairItem[][]>([]);
  const [roundIdx, setRoundIdx] = useState(0);
  const [shuffledRight, setShuffledRight] = useState<MatchingPairItem[]>([]);
  const [pickedReadingId, setPickedReadingId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<string[]>([]);
  const [wrongPairFlash, setWrongPairFlash] = useState<{ leftId: string; rightId: string } | null>(null);
  const [firstTryFailedIds, setFirstTryFailedIds] = useState<string[]>([]);

  // Shared results & completion
  const [correctCount, setCorrectCount] = useState(0);
  const [totalAnswered, setTotalAnswered] = useState(0);
  const [mistakes, setMistakes] = useState<QuizMistake[]>([]);
  const [completed, setCompleted] = useState(false);
  const [emptyPoolNotice, setEmptyPoolNotice] = useState<string | null>(null);

  const startStandardQuiz = (format: Exclude<QuizFormatId, 'matching'>, customPool?: KanjiEntry[]) => {
    const pool = customPool || items;
    const built = buildQuizQuestions(pool, format, questionCount, activeLang);
    if (built.length === 0) {
      setEmptyPoolNotice(`Not enough ${level} items with distinct choices for this quiz mode yet.`);
      return;
    }
    setEmptyPoolNotice(null);
    setSelectedFormat(format);
    setQuestions(built);
    setQIndex(0);
    setSelectedChoice(null);
    setRecallRevealed(false);
    setCorrectCount(0);
    setTotalAnswered(0);
    setMistakes([]);
    setCompleted(false);
  };

  const startMatchingQuiz = (customPool?: KanjiEntry[]) => {
    const pool = customPool || items;
    const targetPairs = Math.max(4, Math.min(questionCount, pool.length));
    const rounds = buildMatchingRounds(pool, targetPairs, activeLang);
    if (rounds.length === 0) {
      setEmptyPoolNotice(`Not enough ${level} Kanji with distinct hiragana readings for matching.`);
      return;
    }
    setEmptyPoolNotice(null);
    setSelectedFormat('matching');
    setMatchingRounds(rounds);
    setRoundIdx(0);
    setShuffledRight(shuffleArray(rounds[0]));
    setPickedReadingId(null);
    setMatchedIds([]);
    setWrongPairFlash(null);
    setFirstTryFailedIds([]);
    setCorrectCount(0);
    setTotalAnswered(0);
    setMistakes([]);
    setCompleted(false);
  };

  const launchMode = (format: QuizFormatId) => {
    if (format === 'matching') {
      startMatchingQuiz();
    } else {
      startStandardQuiz(format);
    }
  };

  const handleSubmitChoice = (choice: string) => {
    const current = questions[qIndex];
    if (!current || selectedChoice !== null) return;
    setSelectedChoice(choice);

    const isRight = choice === current.correctAnswer;
    setTotalAnswered((n) => n + 1);
    if (isRight) {
      setCorrectCount((c) => c + 1);
    } else {
      setMistakes((prev) => [
        ...prev,
        {
          kanjiItem: current.kanjiItem,
          prompt: current.prompt,
          expected: current.correctAnswer,
          chosen: choice,
          explanation: current.explanation,
        },
      ]);
    }
    void onRecordQuizOutcome(current.kanjiItem, isRight).catch(() => {});
  };

  const handleRecallGrade = (knewIt: boolean) => {
    const current = questions[qIndex];
    if (!current || selectedChoice !== null) return;
    setSelectedChoice(knewIt ? current.correctAnswer : '__missed__');
    setTotalAnswered((n) => n + 1);
    if (knewIt) {
      setCorrectCount((c) => c + 1);
    } else {
      setMistakes((prev) => [
        ...prev,
        {
          kanjiItem: current.kanjiItem,
          prompt: current.prompt,
          expected: current.correctAnswer,
          chosen: 'Marked for review',
          explanation: current.explanation,
        },
      ]);
    }
    void onRecordQuizOutcome(current.kanjiItem, knewIt).catch(() => {});
    if (qIndex + 1 >= questions.length) {
      setCompleted(true);
    } else {
      setQIndex((i) => i + 1);
      setSelectedChoice(null);
      setRecallRevealed(false);
    }
  };

  const handleNextQuestion = () => {
    if (qIndex + 1 >= questions.length) {
      setCompleted(true);
    } else {
      setQIndex((i) => i + 1);
      setSelectedChoice(null);
      setRecallRevealed(false);
    }
  };

  // Matching handler (used by both Tap-to-Match AND Drag-and-Drop)
  const attemptMatchPair = (leftId: string, rightId: string) => {
    const currentRound = matchingRounds[roundIdx] || [];
    const targetPair = currentRound.find((p) => p.id === leftId);
    const chosenKanjiPair = currentRound.find((p) => p.id === rightId);
    if (!targetPair || !chosenKanjiPair || matchedIds.includes(leftId)) return;

    if (leftId === rightId) {
      const nextMatched = [...matchedIds, leftId];
      setMatchedIds(nextMatched);
      setPickedReadingId(null);
      setWrongPairFlash(null);

      const cleanFirstTry = !firstTryFailedIds.includes(leftId);
      setTotalAnswered((n) => n + 1);
      if (cleanFirstTry) {
        setCorrectCount((c) => c + 1);
      }
      void onRecordQuizOutcome(targetPair.kanjiItem, cleanFirstTry).catch(() => {});

      if (nextMatched.length >= currentRound.length) {
        if (roundIdx + 1 >= matchingRounds.length) {
          setCompleted(true);
        } else {
          const nextIdx = roundIdx + 1;
          setRoundIdx(nextIdx);
          setShuffledRight(shuffleArray(matchingRounds[nextIdx]));
          setMatchedIds([]);
          setPickedReadingId(null);
        }
      }
    } else {
      setWrongPairFlash({ leftId, rightId });
      setFirstTryFailedIds((prev) => (prev.includes(leftId) ? prev : [...prev, leftId]));
      setMistakes((prev) => {
        if (prev.some((m) => getKanjiKey(m.kanjiItem) === leftId)) return prev;
        return [
          ...prev,
          {
            kanjiItem: targetPair.kanjiItem,
            prompt: `${targetPair.hiragana} → ${targetPair.kanji}`,
            expected: targetPair.kanji,
            chosen: chosenKanjiPair.kanji,
            explanation: `${targetPair.kanji} ("${targetPair.meaning}") is read ${targetPair.hiragana}.`,
          },
        ];
      });
    }
  };

  const accuracyPct = totalAnswered > 0 ? Math.round((correctCount / totalAnswered) * 100) : 0;

  const uniqueMistakeKanji = useMemo(() => {
    const map = new Map<string, KanjiEntry>();
    for (const m of mistakes) {
      map.set(getKanjiKey(m.kanjiItem), m.kanjiItem);
    }
    return Array.from(map.values());
  }, [mistakes]);

  // ── Mode Selection Landing ──
  if (!selectedFormat) {
    return (
      <div className="space-y-5">
        <div className="card p-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-foreground">{level} Kanji Quiz Studio</h2>
            <p className="text-xs text-muted-foreground">
              Choose session length and launch any of the 5 interactive assessment modes.
            </p>
          </div>
          <div className="flex items-center gap-1.5" role="group" aria-label="Quiz length">
            {[5, 8, 12, 15].map((len) => (
              <button
                key={len}
                type="button"
                onClick={() => setQuestionCount(len)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${
                  questionCount === len
                    ? 'bg-purple-600 text-white'
                    : 'bg-muted text-muted-foreground hover:text-foreground'
                }`}
              >
                {len} Items
              </button>
            ))}
          </div>
        </div>

        {emptyPoolNotice && (
          <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs font-semibold text-amber-800 dark:text-amber-300">
            {emptyPoolNotice}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {QUIZ_MODES.map((mode) => (
            <div key={mode.id} className="card p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2">
                <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-500/15 text-purple-700 dark:text-purple-300">
                  {mode.badge}
                </span>
                <h3 className="text-base font-bold text-foreground">{mode.title}</h3>
                <p className="text-xs text-muted-foreground leading-relaxed">{mode.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => launchMode(mode.id)}
                className="w-full py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold transition-colors"
              >
                Start {mode.title}
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // ── Completion Summary ──
  if (completed) {
    return (
      <div className="card p-6 sm:p-8 max-w-2xl mx-auto space-y-5">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mx-auto">
            <Award className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold text-foreground">Quiz Complete</h2>
          <p className="text-sm text-muted-foreground">
            Accuracy: <strong>{accuracyPct}%</strong> ({correctCount} / {totalAnswered} correct)
          </p>
        </div>

        {mistakes.length > 0 ? (
          <div className="space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
              Review Mistakes ({mistakes.length})
            </h3>
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {mistakes.map((m, i) => (
                <div
                  key={`${m.prompt}-${i}`}
                  className="rounded-xl border border-border bg-muted/30 p-3 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-bold text-foreground">
                      {m.prompt} → Expected: <span className="text-emerald-700 dark:text-emerald-300">{m.expected}</span>
                    </div>
                    <p className="text-muted-foreground">{m.explanation}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenStrokeLab(m.kanjiItem)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface border border-border hover:bg-muted font-semibold shrink-0"
                  >
                    <PenTool className="w-3 h-3" />
                    <span>Write</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-center text-sm font-semibold text-emerald-700 dark:text-emerald-300">
            Zero mistakes this round — strong recall on these {level} Kanji!
          </div>
        )}

        <div className="flex flex-wrap justify-center gap-2.5 pt-2">
          {uniqueMistakeKanji.length >= 2 && selectedFormat !== 'matching' && (
            <button
              type="button"
              onClick={() => startStandardQuiz(selectedFormat, uniqueMistakeKanji)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry Mistakes ({uniqueMistakeKanji.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => launchMode(selectedFormat)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold"
          >
            <Shuffle className="w-3.5 h-3.5" />
            <span>New Round</span>
          </button>
          <button
            type="button"
            onClick={() => setSelectedFormat(null)}
            className="px-4 py-2 rounded-xl border border-border bg-surface hover:bg-muted text-xs font-semibold text-foreground"
          >
            All Quiz Modes
          </button>
        </div>
      </div>
    );
  }

  // ── Mode 2: Hiragana-to-Kanji Matching UI ──
  if (selectedFormat === 'matching') {
    const currentRound = matchingRounds[roundIdx] || [];
    return (
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="card p-4 flex items-center justify-between gap-3">
          <div>
            <span className="text-xs font-bold text-purple-700 dark:text-purple-300 uppercase tracking-wider">
              Hiragana-to-Kanji Matching · Round {roundIdx + 1} / {matchingRounds.length}
            </span>
            <p className="text-xs text-muted-foreground mt-0.5">
              Tap a hiragana reading, then tap its matching Kanji (or drag &amp; drop on desktop).
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSelectedFormat(null)}
            className="px-3 py-1.5 rounded-xl border border-border bg-surface hover:bg-muted text-xs font-semibold"
          >
            Exit Quiz
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {/* Left column: Hiragana readings */}
          <div className="space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground px-1">
              Hiragana Reading
            </div>
            {currentRound.map((pair) => {
              const isMatched = matchedIds.includes(pair.id);
              const isPicked = pickedReadingId === pair.id;
              const isWrongFlash = wrongPairFlash?.leftId === pair.id;
              return (
                <button
                  key={`left-${pair.id}`}
                  type="button"
                  disabled={isMatched}
                  draggable={!isMatched}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', pair.id);
                    setPickedReadingId(pair.id);
                  }}
                  onClick={() => {
                    setWrongPairFlash(null);
                    setPickedReadingId(pair.id);
                  }}
                  className={`w-full p-4 rounded-2xl border text-left transition-all flex items-center justify-between gap-2 ${
                    isMatched
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 opacity-75'
                      : isWrongFlash
                        ? 'border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        : isPicked
                          ? 'border-purple-500 bg-purple-500/15 ring-2 ring-purple-500/30 text-foreground'
                          : 'border-border bg-surface hover:border-purple-400 text-foreground'
                  }`}
                >
                  <div>
                    <div className="text-lg font-bold">{pair.hiragana}</div>
                    <div className="text-xs text-muted-foreground">{pair.meaning}</div>
                  </div>
                  {isMatched && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                </button>
              );
            })}
          </div>

          {/* Right column: Kanji targets */}
          <div className="space-y-2.5">
            <div className="text-xs font-bold uppercase tracking-wider text-muted-foreground px-1">
              Matching Kanji
            </div>
            {shuffledRight.map((pair) => {
              const isMatched = matchedIds.includes(pair.id);
              const isWrongFlash = wrongPairFlash?.rightId === pair.id;
              return (
                <button
                  key={`right-${pair.id}`}
                  type="button"
                  disabled={isMatched}
                  onDragOver={(e) => {
                    if (!isMatched) e.preventDefault();
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    const draggedLeftId = e.dataTransfer.getData('text/plain') || pickedReadingId;
                    if (draggedLeftId) {
                      attemptMatchPair(draggedLeftId, pair.id);
                    }
                  }}
                  onClick={() => {
                    if (pickedReadingId) {
                      attemptMatchPair(pickedReadingId, pair.id);
                    }
                  }}
                  className={`w-full p-4 rounded-2xl border text-center transition-all flex items-center justify-center min-h-[74px] ${
                    isMatched
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 opacity-75'
                      : isWrongFlash
                        ? 'border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-300'
                        : pickedReadingId
                          ? 'border-purple-400/60 bg-surface hover:bg-purple-500/10 text-foreground'
                          : 'border-border bg-surface text-foreground'
                  }`}
                >
                  <span className="text-3xl font-bold">{pair.kanji}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  // ── Standard Question Modes (Recall / Meaning / Reading / Vocab) ──
  const currentQ = questions[qIndex];
  if (!currentQ) return null;

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="card p-4 flex items-center justify-between gap-3">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-purple-700 dark:text-purple-300">
            {currentQ.badgeText || selectedFormat}
          </span>
          <div className="text-xs text-muted-foreground mt-0.5">
            Question {qIndex + 1} of {questions.length} · Score: {correctCount}/{totalAnswered}
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSelectedFormat(null)}
          className="px-3 py-1.5 rounded-xl border border-border bg-surface hover:bg-muted text-xs font-semibold"
        >
          Exit Quiz
        </button>
      </div>

      <div className="h-2 w-full rounded-full bg-muted overflow-hidden">
        <div
          className="h-full rounded-full bg-purple-600 transition-all"
          style={{ width: `${Math.round(((qIndex + 1) / questions.length) * 100)}%` }}
        />
      </div>

      <div className="card p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="text-6xl font-bold text-foreground">{currentQ.prompt}</div>
          {currentQ.subPrompt && selectedFormat !== 'recall' && (
            <p className="text-sm font-medium text-muted-foreground">{currentQ.subPrompt}</p>
          )}
          {currentQ.audioText && (
            <div className="pt-1">
              <button
                type="button"
                aria-label="Listen to pronunciation"
                onClick={() => audioService.speak(currentQ.audioText!)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-muted hover:bg-muted/80 text-xs font-semibold text-foreground"
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>Listen</span>
              </button>
            </div>
          )}
        </div>

        {selectedFormat === 'recall' ? (
          !recallRevealed ? (
            <div className="text-center space-y-3">
              <p className="text-sm text-muted-foreground">
                Try to recall the meaning and readings for this character, then reveal the answer.
              </p>
              <button
                type="button"
                onClick={() => setRecallRevealed(true)}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold"
              >
                <Eye className="w-4 h-4" />
                <span>Reveal Answer</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-border bg-muted/40 p-4 text-center space-y-1">
                <div className="text-lg font-bold text-foreground">{currentQ.correctAnswer}</div>
                <p className="text-xs text-muted-foreground">{currentQ.explanation}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleRecallGrade(false)}
                  className="py-2.5 px-4 rounded-xl border border-amber-500/40 bg-amber-500/10 hover:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-sm font-semibold"
                >
                  Missed It — Review
                </button>
                <button
                  type="button"
                  onClick={() => handleRecallGrade(true)}
                  className="py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
                >
                  Recalled Correctly
                </button>
              </div>
            </div>
          )
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {currentQ.choices.map((choice) => {
                const answered = selectedChoice !== null;
                const isSelected = selectedChoice === choice;
                const isAnswer = choice === currentQ.correctAnswer;
                return (
                  <button
                    key={choice}
                    type="button"
                    disabled={answered}
                    onClick={() => handleSubmitChoice(choice)}
                    className={`p-4 rounded-2xl border text-left text-sm font-semibold transition-all flex items-center justify-between gap-2 ${
                      !answered
                        ? 'border-border bg-surface hover:border-purple-400 hover:bg-muted/30 text-foreground'
                        : isAnswer
                          ? 'border-emerald-500 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : isSelected
                            ? 'border-rose-500 bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            : 'border-border bg-muted/30 text-muted-foreground opacity-65'
                    }`}
                  >
                    <span>{choice}</span>
                    {answered && isAnswer && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                    {answered && isSelected && !isAnswer && <XCircle className="w-4 h-4 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {selectedChoice !== null && (
              <div className="space-y-3 pt-2">
                <div
                  className={`rounded-xl border p-3.5 text-xs ${
                    selectedChoice === currentQ.correctAnswer
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-rose-500/40 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  }`}
                >
                  <div className="font-bold text-sm mb-0.5">
                    {selectedChoice === currentQ.correctAnswer ? 'Correct!' : `Answer: ${currentQ.correctAnswer}`}
                  </div>
                  <p>{currentQ.explanation}</p>
                </div>

                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-sm font-semibold"
                >
                  <span>{qIndex + 1 >= questions.length ? 'See Quiz Results' : 'Next Question'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
