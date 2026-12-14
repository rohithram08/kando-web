import React, { useMemo, useState, useEffect, useCallback } from 'react'
import {
  ArrowRight,
  Award,
  CheckCircle2,
  Flame,
  Plane,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
  Zap,
} from 'lucide-react'
import { audioService } from '../../services/audioService'
import { shuffleArray } from '../../utils/shuffle'

export const JAPAN_MILESTONES = [
  { pct: 0, kanji: '成田', name: 'Narita Arrival', subtitle: 'First steps & essential introductions' },
  { pct: 25, kanji: '渋谷', name: 'Shibuya Crossing', subtitle: 'Ordering food & asking directions' },
  { pct: 50, kanji: '京都', name: 'Kyoto Temples', subtitle: 'Polite requests & cultural nuance' },
  { pct: 75, kanji: '大阪', name: 'Osaka Shinkansen', subtitle: 'Fluent opinions & storytelling' },
  { pct: 100, kanji: '富士山', name: 'Mt. Fuji Summit', subtitle: 'Victory — JLPT level mastered!' },
] as const

export function getJapanMilestone(pct: number) {
  let current: (typeof JAPAN_MILESTONES)[number] = JAPAN_MILESTONES[0]
  let next: (typeof JAPAN_MILESTONES)[number] | null = JAPAN_MILESTONES[1] ?? null
  for (let i = 0; i < JAPAN_MILESTONES.length; i++) {
    if (pct >= JAPAN_MILESTONES[i].pct) {
      current = JAPAN_MILESTONES[i]
      next = JAPAN_MILESTONES[i + 1] ?? null
    }
  }
  return { current, next }
}

function splitSentenceIntoTiles(sentence: string): string[] {
  const clean = sentence.trim()
  if (clean.length < 6) return []
  // Split after common Japanese particle/clause boundaries or ~3-4 char chunks
  const parts = clean
    .split(/(?<=[はがをにでへとからまで、。])/)
    .map((p) => p.trim())
    .filter(Boolean)

  if (parts.length >= 3 && parts.length <= 6) {
    return parts
  }
  // Deterministic 3-4 chunk fallback so tile builder never overflows
  const targetChunks = 4
  const chunkSize = Math.max(2, Math.ceil(clean.length / targetChunks))
  const chunks: string[] = []
  for (let i = 0; i < clean.length; i += chunkSize) {
    chunks.push(clean.slice(i, i + chunkSize))
  }
  return chunks.length >= 3 ? chunks : []
}

export interface GrammarPatternItem {
  id: string
  pattern: string
  romaji?: string
  meaning: string
  level: string
  formation?: string
  explanation?: string
  examples?: Array<{ jp: string; reading?: string; en?: string }>
  tags?: string[]
}

interface DrillStep {
  item: GrammarPatternItem
  kind: 'context-match' | 'meaning-recall' | 'tile-builder'
  promptExample?: { jp: string; reading?: string; en?: string }
  choices?: string[]
  correctAnswer: string
  tiles?: string[]
}

interface GrammarMissionDrillProps {
  title: string
  patterns: GrammarPatternItem[]
  allLevelPatterns: GrammarPatternItem[]
  progressMap: Record<string, { status?: string }>
  milestonePct: number
  onExit: () => void
  onCompletePatternIds: (passedIds: string[]) => Promise<{ xpAwarded: number }>
}

export default function GrammarMissionDrill({
  title,
  patterns,
  allLevelPatterns,
  progressMap,
  milestonePct,
  onExit,
  onCompletePatternIds,
}: GrammarMissionDrillProps) {
  const buildSteps = useCallback((): DrillStep[] => {
    const sourcePool = patterns.length > 0 ? patterns : allLevelPatterns
    if (sourcePool.length === 0) return []

    const unmastered = sourcePool.filter((p) => progressMap[p.id]?.status !== 'mastered')
    const picked = shuffleArray(unmastered.length >= 5 ? unmastered : sourcePool).slice(0, Math.min(5, sourcePool.length))
    const distractorPool = allLevelPatterns.length >= 4 ? allLevelPatterns : sourcePool

    return picked.map((item, idx) => {
      const ex = item.examples?.find((e) => e.jp && e.en) || item.examples?.[0]
      const tiles = ex?.jp ? splitSentenceIntoTiles(ex.jp) : []

      if (idx === picked.length - 1 && tiles.length >= 3) {
        return {
          item,
          kind: 'tile-builder',
          promptExample: ex,
          tiles: shuffleArray(tiles),
          correctAnswer: ex!.jp.trim(),
        }
      }

      if (idx % 2 === 0 && ex?.jp && ex?.en) {
        const wrong = shuffleArray(distractorPool.filter((p) => p.id !== item.id))
          .slice(0, 3)
          .map((p) => p.pattern)
        return {
          item,
          kind: 'context-match',
          promptExample: ex,
          choices: shuffleArray([item.pattern, ...wrong]),
          correctAnswer: item.pattern,
        }
      }

      const wrong = shuffleArray(distractorPool.filter((p) => p.id !== item.id && p.meaning !== item.meaning))
        .slice(0, 3)
        .map((p) => p.meaning)
      return {
        item,
        kind: 'meaning-recall',
        promptExample: ex,
        choices: shuffleArray([item.meaning, ...wrong]),
        correctAnswer: item.meaning,
      }
    })
  }, [patterns, allLevelPatterns, progressMap])

  const [steps, setSteps] = useState<DrillStep[]>(() => buildSteps())
  const [stepIdx, setStepIdx] = useState(0)
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null)
  const [selectedTileIdxs, setSelectedTileIdxs] = useState<number[]>([])
  const [tileSubmitted, setTileSubmitted] = useState(false)
  const [combo, setCombo] = useState(0)
  const [bestCombo, setBestCombo] = useState(0)
  const [passedIds, setPassedIds] = useState<string[]>([])
  const [correctTotal, setCorrectTotal] = useState(0)
  const [finished, setFinished] = useState(false)
  const [xpAwarded, setXpAwarded] = useState<number | null>(null)

  const currentStep = steps[stepIdx]

  const isAnswerChecked =
    currentStep?.kind === 'tile-builder' ? tileSubmitted : selectedChoice !== null

  const builtSentence = useMemo(() => {
    if (!currentStep?.tiles) return ''
    return selectedTileIdxs.map((i) => currentStep.tiles![i]).join('')
  }, [currentStep, selectedTileIdxs])

  const isCurrentCorrect = useMemo(() => {
    if (!currentStep || !isAnswerChecked) return false
    if (currentStep.kind === 'tile-builder') {
      return builtSentence === currentStep.correctAnswer
    }
    return selectedChoice === currentStep.correctAnswer
  }, [currentStep, isAnswerChecked, builtSentence, selectedChoice])

  const recordOutcome = useCallback(
    (correct: boolean, patternId: string) => {
      if (correct) {
        setCorrectTotal((c) => c + 1)
        setPassedIds((prev) => (prev.includes(patternId) ? prev : [...prev, patternId]))
        setCombo((prev) => {
          const next = prev + 1
          setBestCombo((b) => Math.max(b, next))
          return next
        })
      } else {
        setCombo(0)
      }
    },
    [],
  )

  const handleChoose = useCallback(
    (choice: string) => {
      if (!currentStep || selectedChoice !== null) return
      setSelectedChoice(choice)
      recordOutcome(choice === currentStep.correctAnswer, currentStep.item.id)
    },
    [currentStep, selectedChoice, recordOutcome],
  )

  const handleCheckTiles = useCallback(() => {
    if (!currentStep || tileSubmitted || selectedTileIdxs.length === 0) return
    setTileSubmitted(true)
    recordOutcome(builtSentence === currentStep.correctAnswer, currentStep.item.id)
  }, [currentStep, tileSubmitted, selectedTileIdxs.length, builtSentence, recordOutcome])

  const handleAdvance = useCallback(async () => {
    if (stepIdx + 1 < steps.length) {
      setStepIdx((i) => i + 1)
      setSelectedChoice(null)
      setSelectedTileIdxs([])
      setTileSubmitted(false)
      return
    }
    setFinished(true)
    const res = await onCompletePatternIds(passedIds)
    setXpAwarded(res.xpAwarded)
  }, [stepIdx, steps.length, onCompletePatternIds, passedIds])

  const handleRestart = () => {
    setSteps(buildSteps())
    setStepIdx(0)
    setSelectedChoice(null)
    setSelectedTileIdxs([])
    setTileSubmitted(false)
    setCombo(0)
    setBestCombo(0)
    setPassedIds([])
    setCorrectTotal(0)
    setFinished(false)
    setXpAwarded(null)
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (finished || !currentStep) return
      if (currentStep.kind !== 'tile-builder' && selectedChoice === null && ['1', '2', '3', '4'].includes(e.key)) {
        const c = currentStep.choices?.[Number(e.key) - 1]
        if (c) handleChoose(c)
      } else if (isAnswerChecked && e.key === 'Enter') {
        e.preventDefault()
        void handleAdvance()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [finished, currentStep, selectedChoice, isAnswerChecked, handleChoose, handleAdvance])

  if (steps.length === 0) {
    return (
      <div className="rounded-2xl border border-border bg-surface p-8 text-center space-y-3">
        <p className="text-sm text-muted-foreground">No grammar patterns available for this mission yet.</p>
        <button
          type="button"
          onClick={onExit}
          className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold"
        >
          Back to Road to Japan
        </button>
      </div>
    )
  }

  const { current: milestone, next: nextMilestone } = getJapanMilestone(milestonePct)

  if (finished) {
    const pct = Math.round((correctTotal / steps.length) * 100)
    const victory = pct >= 60
    return (
      <div className="max-w-2xl mx-auto rounded-2xl border border-border bg-surface p-6 text-center space-y-5 shadow-sm">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br from-rose-500 to-amber-500 text-white shadow-md">
          {victory ? <Award className="w-8 h-8" /> : <Sparkles className="w-8 h-8" />}
        </div>

        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/15 text-rose-700 dark:text-rose-300 text-xs font-bold">
            <span>勝</span>
            <span>{victory ? 'Mission Victory!' : 'Mission Complete — Keep Training!'}</span>
          </div>
          <h2 className="text-2xl font-black text-foreground">{title}</h2>
          <p className="text-sm text-muted-foreground">
            One step closer to Japan: <strong className="text-foreground">{milestone.kanji} {milestone.name}</strong>
            {nextMilestone ? ` → Next stop: ${nextMilestone.name}` : ' (Summit Reached!)'}
          </p>
        </div>

        <div className="grid grid-cols-3 gap-3 max-w-md mx-auto">
          <div className="rounded-xl border border-border bg-background p-3">
            <div className="text-xl font-black text-foreground">{pct}%</div>
            <div className="text-2xs text-muted-foreground">{correctTotal}/{steps.length} Correct</div>
          </div>
          <div className="rounded-xl border border-border bg-background p-3">
            <div className="text-xl font-black text-sky-700 dark:text-sky-300 flex items-center justify-center gap-1">
              <Zap className="w-4 h-4" />
              {xpAwarded === null ? '…' : `+${xpAwarded}`}
            </div>
            <div className="text-2xs text-muted-foreground">WAVE XP</div>
          </div>
          <div className="rounded-xl border border-border bg-background p-3">
            <div className="text-xl font-black text-amber-800 dark:text-amber-300 flex items-center justify-center gap-1">
              <Flame className="w-4 h-4" />
              {bestCombo}
            </div>
            <div className="text-2xs text-muted-foreground">Best Combo</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={handleRestart}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-border bg-surface text-sm font-semibold hover:bg-muted"
          >
            <RotateCcw className="w-4 h-4" />
            New Mission Set
          </button>
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
          >
            <Plane className="w-4 h-4" />
            Back to Japan Road
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto rounded-2xl border border-border bg-surface p-6 space-y-5 shadow-sm">
      <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <div className="flex items-center gap-2 font-semibold text-foreground">
          <Plane className="w-4 h-4 text-primary" />
          <span>{title}</span>
        </div>
        <div className="flex items-center gap-3">
          {combo >= 2 && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 font-bold">
              <Flame className="w-3.5 h-3.5" />
              {combo}x Combo
            </span>
          )}
          <span>Step {stepIdx + 1} / {steps.length}</span>
        </div>
      </div>

      <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-indigo-500 to-rose-500 transition-all duration-300"
          style={{ width: `${((stepIdx + (isAnswerChecked ? 1 : 0)) / steps.length) * 100}%` }}
        />
      </div>

      {/* Question Prompt */}
      {currentStep.kind === 'context-match' && currentStep.promptExample && (
        <div className="space-y-4">
          <div className="text-center space-y-2 py-2">
            <span className="text-2xs uppercase tracking-wider font-bold text-primary px-2.5 py-1 rounded-full bg-primary/10">
              Sentence Spotlight — Pick the Pattern
            </span>
            <div className="text-2xl font-bold text-foreground pt-2">
              {currentStep.promptExample.jp}
            </div>
            {currentStep.promptExample.en && (
              <div className="text-sm text-muted-foreground">{currentStep.promptExample.en}</div>
            )}
            <button
              type="button"
              onClick={() => audioService.speak(currentStep.promptExample!.jp)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Listen to Japanese
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {currentStep.choices?.map((choice, idx) => {
              const isSelected = selectedChoice === choice
              const isRight = choice === currentStep.correctAnswer
              let cls = 'border-border bg-background hover:border-primary/60'
              if (selectedChoice !== null) {
                if (isRight) cls = 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                else if (isSelected) cls = 'border-destructive bg-destructive/10 text-destructive'
              }
              return (
                <button
                  key={choice}
                  type="button"
                  disabled={selectedChoice !== null}
                  onClick={() => handleChoose(choice)}
                  className={`text-left px-4 py-3 rounded-xl border text-sm font-bold transition-colors flex items-center gap-2.5 ${cls}`}
                >
                  <span className="text-xs font-mono opacity-60">{idx + 1}.</span>
                  <span>{choice}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {currentStep.kind === 'meaning-recall' && (
        <div className="space-y-4">
          <div className="text-center space-y-2 py-2">
            <span className="text-2xs uppercase tracking-wider font-bold text-primary px-2.5 py-1 rounded-full bg-primary/10">
              Pattern Meaning — Choose the Sense
            </span>
            <div className="text-3xl font-black text-foreground pt-2">{currentStep.item.pattern}</div>
            {currentStep.item.formation && (
              <div className="text-xs font-mono text-muted-foreground bg-muted/60 inline-block px-3 py-1 rounded-lg">
                {currentStep.item.formation}
              </div>
            )}
            {currentStep.promptExample?.jp && (
              <div>
                <button
                  type="button"
                  onClick={() => audioService.speak(currentStep.promptExample!.jp)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Hear example
                </button>
              </div>
            )}
          </div>

          <div className="space-y-2">
            {currentStep.choices?.map((choice, idx) => {
              const isSelected = selectedChoice === choice
              const isRight = choice === currentStep.correctAnswer
              let cls = 'border-border bg-background hover:border-primary/60'
              if (selectedChoice !== null) {
                if (isRight) cls = 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                else if (isSelected) cls = 'border-destructive bg-destructive/10 text-destructive'
              }
              return (
                <button
                  key={choice}
                  type="button"
                  disabled={selectedChoice !== null}
                  onClick={() => handleChoose(choice)}
                  className={`w-full text-left px-4 py-3 rounded-xl border text-sm font-medium transition-colors flex items-center gap-2.5 ${cls}`}
                >
                  <span className="text-xs font-mono opacity-60">{idx + 1}.</span>
                  <span>{choice}</span>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {currentStep.kind === 'tile-builder' && currentStep.tiles && (
        <div className="space-y-4">
          <div className="text-center space-y-2 py-2">
            <span className="text-2xs uppercase tracking-wider font-bold text-rose-700 dark:text-rose-300 px-2.5 py-1 rounded-full bg-rose-500/15">
              Boss Step — Build the Japanese Sentence
            </span>
            <div className="text-lg font-bold text-foreground pt-1">
              {currentStep.promptExample?.en || currentStep.item.meaning}
            </div>
            <div className="text-xs text-muted-foreground">
              Using pattern: <strong className="text-foreground">{currentStep.item.pattern}</strong>
            </div>
          </div>

          {/* Assembly tray */}
          <div className="min-h-[58px] rounded-xl border-2 border-dashed border-border bg-background p-3 flex flex-wrap items-center gap-2">
            {selectedTileIdxs.length === 0 ? (
              <span className="text-xs text-muted-foreground">Tap Japanese tiles below in natural order…</span>
            ) : (
              selectedTileIdxs.map((tileIdx) => (
                <button
                  key={`picked-${tileIdx}`}
                  type="button"
                  disabled={tileSubmitted}
                  onClick={() => setSelectedTileIdxs((prev) => prev.filter((x) => x !== tileIdx))}
                  className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-sm font-bold shadow-xs"
                >
                  {currentStep.tiles![tileIdx]}
                </button>
              ))
            )}
          </div>

          {/* Tile bank */}
          <div className="flex flex-wrap items-center justify-center gap-2">
            {currentStep.tiles.map((tile, idx) => {
              const used = selectedTileIdxs.includes(idx)
              return (
                <button
                  key={`bank-${idx}`}
                  type="button"
                  disabled={used || tileSubmitted}
                  onClick={() => setSelectedTileIdxs((prev) => [...prev, idx])}
                  className={`px-3.5 py-2 rounded-xl border text-sm font-bold transition-all ${
                    used
                      ? 'border-border/40 bg-muted/40 text-transparent select-none'
                      : 'border-border bg-surface hover:border-primary text-foreground shadow-xs'
                  }`}
                >
                  {tile}
                </button>
              )
            })}
          </div>

          {!tileSubmitted && (
            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={() => setSelectedTileIdxs([])}
                className="text-xs font-semibold text-muted-foreground hover:text-foreground"
              >
                Reset tiles
              </button>
              <button
                type="button"
                disabled={selectedTileIdxs.length < currentStep.tiles.length}
                onClick={handleCheckTiles}
                className="px-5 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold disabled:opacity-40"
              >
                Check Sentence
              </button>
            </div>
          )}
        </div>
      )}

      {/* Feedback footer */}
      {isAnswerChecked && (
        <div
          className={`rounded-xl border p-4 space-y-2 ${
            isCurrentCorrect
              ? 'border-emerald-500/40 bg-emerald-500/10'
              : 'border-destructive/40 bg-destructive/10'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-foreground">
              {isCurrentCorrect ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  <span>Nice! +1 step closer to Japan</span>
                </>
              ) : (
                <>
                  <XCircle className="w-4 h-4 text-destructive" />
                  <span>Answer: {currentStep.correctAnswer}</span>
                </>
              )}
            </div>
            {currentStep.promptExample?.jp && (
              <button
                type="button"
                onClick={() => audioService.speak(currentStep.promptExample!.jp)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
              >
                <Volume2 className="w-3.5 h-3.5" />
                Hear
              </button>
            )}
          </div>
          {currentStep.item.explanation && (
            <p className="text-xs text-muted-foreground">{currentStep.item.explanation}</p>
          )}
          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={handleAdvance}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
            >
              <span>{stepIdx + 1 < steps.length ? 'Next Step' : 'Claim Victory'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
