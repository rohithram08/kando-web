import React, { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  Layers,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Volume2,
} from 'lucide-react'
import toast from 'react-hot-toast'
import SEO from '../components/common/SEO'
import {
  completeVocabUnit,
  fetchUnitProgress,
  fetchUnitsByLevel,
  type JlptLevel,
  type VocabUnit,
  type VocabUnitProgressRow,
  type VocabUnitsBundle,
  type VocabUnitWord,
} from '../api/vocabUnits'
import { audioService } from '../services/audioService'
import { useSRSStore } from '../store/srsStore'
import { useSettingsStore } from '../store/settingsStore'
import { normalizeLocale } from '../i18n'
import { shuffleArray } from '../utils/shuffle'

type ViewMode = 'grid' | 'detail' | 'quiz' | 'summary'

interface QuizQuestion {
  word: VocabUnitWord
  choices: string[]
  correctAnswer: string
}

const LEVELS: JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1']

function inferLevelFromUnitId(unitId?: string): JlptLevel {
  const m = unitId?.match(/^n([1-5])-u\d{2}$/i)
  return m ? (`N${m[1]}` as JlptLevel) : 'N5'
}

export default function VocabUnitsPage() {
  const { unitId } = useParams<{ unitId?: string }>()
  const navigate = useNavigate()
  const { addCardToSRS, isCardInSRS } = useSRSStore()
  const displayLanguage = useSettingsStore((s) => s.displayLanguage || s.nativeLanguage)
  const activeLang = normalizeLocale(displayLanguage)

  const [selectedLevel, setSelectedLevel] = useState<JlptLevel>(() => inferLevelFromUnitId(unitId))
  const [bundle, setBundle] = useState<VocabUnitsBundle | null>(null)
  const [progressMap, setProgressMap] = useState<Record<string, VocabUnitProgressRow>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [selectedUnit, setSelectedUnit] = useState<VocabUnit | null>(null)
  const [mode, setMode] = useState<ViewMode>('grid')
  const [questions, setQuestions] = useState<QuizQuestion[]>([])
  const [qIndex, setQIndex] = useState(0)
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null)
  const [correctCount, setCorrectCount] = useState(0)
  const [missedWords, setMissedWords] = useState<VocabUnitWord[]>([])
  const [saving, setSaving] = useState(false)
  const [lastResult, setLastResult] = useState<{ score: number; stars: number } | null>(null)

  useEffect(() => {
    let alive = true
    setLoading(true)
    const levelToLoad = unitId ? inferLevelFromUnitId(unitId) : selectedLevel
    if (unitId && levelToLoad !== selectedLevel) {
      setSelectedLevel(levelToLoad)
    }
    Promise.all([fetchUnitsByLevel(levelToLoad), fetchUnitProgress()])
      .then(([data, prog]) => {
        if (!alive) return
        setBundle(data)
        const map: Record<string, VocabUnitProgressRow> = {}
        for (const row of prog) map[row.unitId] = row
        setProgressMap(map)
        if (unitId) {
          const found = data.units.find((u) => u.id === unitId)
          if (found) {
            setSelectedUnit(found)
            setMode('detail')
          }
        } else {
          setSelectedUnit(null)
          setMode('grid')
        }
        setError(null)
      })
      .catch((err) => {
        if (!alive) return
        setError(err instanceof Error ? err.message : 'Failed to load vocabulary units.')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [unitId, selectedLevel])

  const levelPrefix = selectedLevel.toLowerCase() + '-'
  const totalStars = useMemo(
    () =>
      Object.values(progressMap)
        .filter((r) => r.unitId.startsWith(levelPrefix))
        .reduce((sum, r) => sum + (r.stars || 0), 0),
    [progressMap, levelPrefix],
  )
  const completedCount = useMemo(
    () =>
      Object.values(progressMap).filter(
        (r) => r.unitId.startsWith(levelPrefix) && r.status === 'completed',
      ).length,
    [progressMap, levelPrefix],
  )

  const openUnit = (unit: VocabUnit) => {
    setSelectedUnit(unit)
    setMode('detail')
    navigate(`/vocab-units/${unit.id}`, { replace: true })
  }

  const backToGrid = () => {
    setSelectedUnit(null)
    setMode('grid')
    setLastResult(null)
    navigate('/vocab-units', { replace: true })
  }

  const startQuiz = (unit: VocabUnit) => {
    const allMeanings = unit.words.map((w) => w.meaning)
    const built: QuizQuestion[] = shuffleArray(unit.words).map((word) => {
      const distractors = shuffleArray(allMeanings.filter((m) => m !== word.meaning)).slice(0, 3)
      const choices = shuffleArray([word.meaning, ...distractors])
      return { word, choices, correctAnswer: word.meaning }
    })
    setQuestions(built)
    setQIndex(0)
    setSelectedChoice(null)
    setCorrectCount(0)
    setMissedWords([])
    setLastResult(null)
    setMode('quiz')
  }

  const handleSelectChoice = (choice: string) => {
    if (selectedChoice !== null) return
    setSelectedChoice(choice)
    const current = questions[qIndex]
    if (choice === current.correctAnswer) {
      setCorrectCount((c) => c + 1)
    } else {
      setMissedWords((prev) => [...prev, current.word])
    }
  }

  const handleNextQuestion = async () => {
    if (!selectedUnit) return
    if (qIndex + 1 < questions.length) {
      setQIndex((i) => i + 1)
      setSelectedChoice(null)
      return
    }

    // Finish quiz & save progress
    setSaving(true)
    const total = questions.length
    const score = total > 0 ? Math.round((correctCount / total) * 100) : 0
    const localStars = score >= 90 ? 3 : score >= 70 ? 2 : score >= 50 ? 1 : 0
    setLastResult({ score, stars: localStars })
    setMode('summary')

    try {
      const res = await completeVocabUnit(selectedUnit.id, {
        correctCount,
        totalCount: total,
        wordsMastered: correctCount,
      })
      setProgressMap((prev) => ({ ...prev, [selectedUnit.id]: res.unit }))
      setLastResult({ score: res.attemptScore, stars: res.attemptStars })
    } catch {
      toast.error('Saved locally — sign in or check connection to sync unit stars.')
    } finally {
      setSaving(false)
    }
  }

  const handleSendMissedToSRS = () => {
    if (missedWords.length === 0) return
    let added = 0
    for (const w of missedWords) {
      if (!isCardInSRS(w.id)) {
        addCardToSRS('vocabulary', w.id, w.word)
        added += 1
      }
    }
    toast.success(
      added > 0 ? `Added ${added} word(s) to your SRS Review deck!` : 'Those words are already in your SRS deck.',
    )
  }

  const getLocalizedBetaMeaning = (w: VocabUnitWord) => {
    if (activeLang === 'ta' && w.translations?.ta?.meaning) return w.translations.ta
    if (activeLang === 'hi' && w.translations?.hi?.meaning) return w.translations.hi
    return null
  }

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto py-12 text-center text-muted-foreground">
        Loading N5 Vocabulary Units...
      </div>
    )
  }

  if (error || !bundle) {
    return (
      <div className="max-w-3xl mx-auto py-12 text-center space-y-4">
        <p className="text-destructive font-medium">{error || 'Unable to load vocabulary units.'}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
        >
          Retry
        </button>
      </div>
    )
  }

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      <SEO
        title={`${selectedLevel} Vocabulary Units`}
        description={`Learn JLPT ${selectedLevel} Japanese vocabulary in focused 8-12 word themed units with audio, examples, and quick recall quizzes.`}
        path="/vocab-units"
      />

      {/* Header */}
      <div className="rounded-2xl p-6 bg-gradient-to-r from-indigo-600 via-sky-600 to-cyan-500 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-90">
              <Layers className="w-4 h-4" />
              <span>{selectedLevel} • Approximate Level</span>
            </div>
            <h1 className="text-2xl font-bold">Vocabulary Units</h1>
            <p className="text-sm opacity-90">
              {bundle.unitCount} themed units • {bundle.totalWords} words • 5–6 min each
            </p>
          </div>
          <div className="flex items-center gap-4 bg-white/15 backdrop-blur-sm rounded-xl px-4 py-2.5">
            <div className="text-center">
              <div className="text-lg font-bold">{completedCount}/{bundle.unitCount}</div>
              <div className="text-2xs opacity-85">Completed</div>
            </div>
            <div className="w-px h-8 bg-white/25" />
            <div className="text-center">
              <div className="text-lg font-bold flex items-center gap-1">
                <Star className="w-4 h-4 fill-amber-300 text-amber-300" />
                {totalStars}
              </div>
              <div className="text-2xs opacity-85">Stars</div>
            </div>
          </div>
        </div>
      </div>

      {/* Level Selector */}
      {mode === 'grid' && (
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="JLPT Level">
          {LEVELS.map((lvl) => {
            const active = lvl === selectedLevel
            return (
              <button
                key={lvl}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedLevel(lvl)}
                className={`px-4 py-2 rounded-xl text-sm font-bold transition-colors border ${
                  active
                    ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                    : 'bg-surface text-muted-foreground border-border hover:text-foreground'
                }`}
              >
                {lvl}
              </button>
            )
          })}
        </div>
      )}

      {/* Grid View */}
      {mode === 'grid' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>
              Derived dictionary data licensed under{' '}
              <a
                href="https://creativecommons.org/licenses/by-sa/4.0/"
                target="_blank"
                rel="noreferrer"
                className="underline hover:text-foreground"
              >
                CC BY-SA 4.0
              </a>
              .{' '}
              <Link to="/credits" className="underline hover:text-foreground">
                View data credits
              </Link>
              .
            </span>
            <Link to="/vocabulary" className="underline hover:text-foreground">
              Switch to full Vocabulary explorer →
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {bundle.units.map((unit) => {
              const prog = progressMap[unit.id]
              const stars = prog?.stars ?? 0
              const isDone = prog?.status === 'completed'
              return (
                <button
                  key={unit.id}
                  type="button"
                  onClick={() => openUnit(unit)}
                  className="text-left rounded-2xl border border-border bg-surface p-4 hover:border-primary/50 hover:shadow-md transition-all flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
                        Unit {unit.order}
                      </span>
                      <div className="flex items-center gap-0.5" aria-label={`${stars} of 3 stars`}>
                        {[1, 2, 3].map((n) => (
                          <Star
                            key={n}
                            className={`w-4 h-4 ${
                              n <= stars ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/30'
                            }`}
                          />
                        ))}
                      </div>
                    </div>
                    <h2 className="font-bold text-base text-foreground flex items-center gap-1.5">
                      {unit.title}
                      {isDone && <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />}
                    </h2>
                    <p className="text-xs text-muted-foreground line-clamp-2">{unit.goal}</p>
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground pt-2 border-t border-border/60">
                    <span className="flex items-center gap-1">
                      <BookOpen className="w-3.5 h-3.5" />
                      {unit.wordCount} words
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      ~{unit.estMinutes} min
                    </span>
                  </div>
                </button>
              )
            })}
          </div>
        </div>
      )}

      {/* Unit Detail View */}
      {mode === 'detail' && selectedUnit && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={backToGrid}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="w-4 h-4" />
              All N5 Units
            </button>
            <button
              type="button"
              onClick={() => startQuiz(selectedUnit)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold shadow-sm hover:opacity-95"
            >
              <Play className="w-4 h-4" />
              Start Quick Quiz ({selectedUnit.wordCount} words)
            </button>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5 space-y-1">
            <div className="text-xs font-bold text-primary uppercase">Unit {selectedUnit.order} • N5 (Approximate)</div>
            <h2 className="text-xl font-bold text-foreground">{selectedUnit.title}</h2>
            <p className="text-sm text-muted-foreground">{selectedUnit.goal}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {selectedUnit.words.map((w) => {
              const betaTr = getLocalizedBetaMeaning(w)
              return (
                <div
                  key={w.id}
                  className="rounded-xl border border-border bg-surface p-4 flex flex-col justify-between gap-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-lg font-bold text-foreground">{w.word}</div>
                      <div className="text-xs text-muted-foreground">
                        {w.reading} {w.romaji ? `• ${w.romaji}` : ''}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => audioService.speak(w.word)}
                      aria-label={`Listen to ${w.word}`}
                      className="p-2 rounded-lg border border-border hover:bg-muted transition-colors"
                    >
                      <Volume2 className="w-4 h-4 text-primary" />
                    </button>
                  </div>
                  <div className="text-sm font-medium text-foreground">{w.meaning}</div>
                  {betaTr && (
                    <div className="text-xs text-muted-foreground flex items-center gap-1.5">
                      <span>{betaTr.meaning}</span>
                      {betaTr.beta && (
                        <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-400 text-2xs font-semibold">
                          Beta
                        </span>
                      )}
                    </div>
                  )}
                  {w.example?.jp && (
                    <div className="text-xs text-muted-foreground pt-2 border-t border-border/50">
                      <div className="text-foreground/90">{w.example.jp}</div>
                      {w.example.en && <div>{w.example.en}</div>}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
      )}

      {/* Quiz Session Flow */}
      {mode === 'quiz' && selectedUnit && questions[qIndex] && (
        <div className="max-w-xl mx-auto rounded-2xl border border-border bg-surface p-6 space-y-5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Unit {selectedUnit.order}: {selectedUnit.title}</span>
            <span>Question {qIndex + 1} / {questions.length}</span>
          </div>

          <div className="text-center py-4 space-y-2">
            <div className="text-3xl font-bold text-foreground">{questions[qIndex].word.word}</div>
            <div className="text-sm text-muted-foreground">{questions[qIndex].word.reading}</div>
            <button
              type="button"
              onClick={() => audioService.speak(questions[qIndex].word.word)}
              className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline"
            >
              <Volume2 className="w-3.5 h-3.5" />
              Listen
            </button>
          </div>

          <div className="space-y-2.5">
            {questions[qIndex].choices.map((choice) => {
              const isSelected = selectedChoice === choice
              const isCorrect = choice === questions[qIndex].correctAnswer
              let style = 'border-border bg-background hover:border-primary/60'
              if (selectedChoice !== null) {
                if (isCorrect) style = 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                else if (isSelected) style = 'border-destructive bg-destructive/10 text-destructive'
              }
              return (
                <button
                  key={choice}
                  type="button"
                  disabled={selectedChoice !== null}
                  onClick={() => handleSelectChoice(choice)}
                  className={`w-full text-left px-4 py-3 rounded-xl border text-sm font-medium transition-colors ${style}`}
                >
                  {choice}
                </button>
              )
            })}
          </div>

          {selectedChoice !== null && (
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={handleNextQuestion}
                className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
              >
                {qIndex + 1 < questions.length ? 'Next Word →' : 'Finish Unit'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Completion Summary */}
      {mode === 'summary' && selectedUnit && lastResult && (
        <div className="max-w-xl mx-auto rounded-2xl border border-border bg-surface p-6 text-center space-y-5">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-primary/10 text-primary">
            <Sparkles className="w-7 h-7" />
          </div>
          <div className="space-y-1">
            <h2 className="text-xl font-bold text-foreground">Unit {selectedUnit.order} Complete!</h2>
            <p className="text-sm text-muted-foreground">{selectedUnit.title}</p>
          </div>

          <div className="flex items-center justify-center gap-2">
            {[1, 2, 3].map((n) => (
              <Star
                key={n}
                className={`w-8 h-8 ${
                  n <= lastResult.stars ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/30'
                }`}
              />
            ))}
          </div>

          <div className="text-2xl font-black text-foreground">
            {lastResult.score}% ({correctCount}/{questions.length})
          </div>
          {saving && <p className="text-xs text-muted-foreground">Syncing progress...</p>}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {missedWords.length > 0 && (
              <button
                type="button"
                onClick={handleSendMissedToSRS}
                className="px-4 py-2.5 rounded-xl border border-primary text-primary text-sm font-semibold hover:bg-primary/5"
              >
                Add {missedWords.length} Missed to SRS
              </button>
            )}
            <button
              type="button"
              onClick={() => startQuiz(selectedUnit)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-border text-sm font-semibold hover:bg-muted"
            >
              <RotateCcw className="w-4 h-4" />
              Retry Unit
            </button>
            <button
              type="button"
              onClick={backToGrid}
              className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
            >
              Back to Units
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
