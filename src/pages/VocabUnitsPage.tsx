import {cardSwipe} from '../utils/cardSwipe'
import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  BookmarkPlus,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Layers,
  LayoutGrid,
  Lightbulb,
  List,
  Lock,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  Star,
  Volume2,
  X,
  Zap,
} from 'lucide-react'
import VocabMnemonicStudio, { InlineWordMnemonic, type MnemonicStudyMode } from '../features/pictures/VocabMnemonicStudio'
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
import { LEVEL_META } from '../data/levels'
import { useLevelState } from '../hooks/useStudyLevel'
import { audioService } from '../services/audioService'
import { useSRSStore } from '../store/srsStore'
import { useProgressStore } from '../store/progressStore'
import { useSettingsStore } from '../store/settingsStore'
import { normalizeLocale } from '../i18n'
import { shuffleArray } from '../utils/shuffle'

type ViewMode = 'grid' | 'detail' | 'quiz' | 'summary'
type DetailTab = 'flashcards' | 'mnemonics' | 'list'
type StudioTab = 'units' | 'mnemonics'
type QuizKind = 'jp-to-en' | 'en-to-jp'

const ALL_LEVELS: JlptLevel[] = ['N5', 'N4', 'N3', 'N2', 'N1']

interface QuizQuestion {
  word: VocabUnitWord
  kind: QuizKind
  choices: string[]
  canonical?: Map<string,string>
  correctAnswer: string
}

function inferLevelFromUnitId(unitId?: string): JlptLevel | null {
  const m = unitId?.match(/^n([1-5])-u\d{2}$/i)
  return m ? (`N${m[1]}` as JlptLevel) : null
}

import {useLocaleDataStore} from '../i18n/translationResolver'
import {wordMeaning,sentenceMeaning} from '../content/wordLanguage'
function meaningFor(w:VocabUnitWord,lang:string){
  return w.translations?.[lang]?.meaning || wordMeaning(w.id,w.meaning,lang)
}

export default function VocabUnitsPage() {
  const { unitId } = useParams<{ unitId?: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { addCardToSRS, isCardInSRS } = useSRSStore()
  const applyServerReward = useProgressStore((s) => s.applyServerReward)
  const displayLanguage = useSettingsStore((s) => s.displayLanguage || s.nativeLanguage)
  const activeLang = normalizeLocale(displayLanguage)
  const localeVersion = useLocaleDataStore(state=>state.version)

  const initialTabParam = searchParams.get('tab') === 'mnemonics' ? 'mnemonics' : 'units'
  const rawModeParam = searchParams.get('mode')
  const initialMnemonicMode: MnemonicStudyMode =
    rawModeParam === 'build' || rawModeParam === 'picture-word' || rawModeParam === 'cloze' || rawModeParam === 'explore'
      ? rawModeParam
      : rawModeParam === 'recall'
        ? 'picture-word'
        : 'explore'
  const [studioTab, setStudioTab] = useState<StudioTab>(unitId ? 'units' : initialTabParam)

  const [selectedLevel, setSelectedLevel, levelAccess] = useLevelState() as [
    JlptLevel,
    (l: JlptLevel) => void,
    {
      studyLevel: JlptLevel
      unlocked: JlptLevel[]
      isUnlocked: (l: JlptLevel) => boolean
      nextLevel: JlptLevel | null
    },
  ]

  const [bundle, setBundle] = useState<VocabUnitsBundle | null>(null)
  const [progressMap, setProgressMap] = useState<Record<string, VocabUnitProgressRow>>({})
  const [loading, setLoading] = useState(true)
  const [loadingLevel, setLoadingLevel] = useState<JlptLevel>(selectedLevel)
  const [error, setError] = useState<string | null>(null)

  const [selectedUnit, setSelectedUnit] = useState<VocabUnit | null>(null)
  const [mode, setMode] = useState<ViewMode>('grid')
  const [detailTab, setDetailTab] = useState<DetailTab>('flashcards')
  const [searchQuery, setSearchQuery] = useState('')

  // Interactive Flashcard deck state
  const [cardIdx, setCardIdx] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [knownWordIds, setKnownWordIds] = useState<Record<string, boolean>>({})

  // Interactive Mixed Quiz state
  const [questions, setQuestions] = useState<QuizQuestion[]>([])
  const [qIndex, setQIndex] = useState(0)
  const [selectedChoice, setSelectedChoice] = useState<string | null>(null)
  const [correctCount, setCorrectCount] = useState(0)
  const [combo, setCombo] = useState(0)
  const [bestCombo, setBestCombo] = useState(0)
  const [missedWords, setMissedWords] = useState<VocabUnitWord[]>([])
  const choices = useRef<string[]>([])
  const submitting = useRef(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const [progressFailed, setProgressFailed] = useState(false)
  const [progressRequest, setProgressRequest] = useState(0)
  const [saving, setSaving] = useState(false)
  const [lastResult, setLastResult] = useState<{
    score: number
    stars: number
    awardedXp: number
    duplicateXp?: boolean
  } | null>(null)

  // Determine active level to display, enforcing lock on deep links
  const urlLevel = inferLevelFromUnitId(unitId)
  const isUrlLocked = urlLevel !== null && !levelAccess.isUnlocked(urlLevel)
  const activeLevel: JlptLevel = urlLevel && levelAccess.isUnlocked(urlLevel) ? urlLevel : selectedLevel

  useEffect(() => {
    if (isUrlLocked && urlLevel) {
      toast.error(`JLPT ${urlLevel} is locked. Study ${levelAccess.studyLevel} or pass the placement test to unlock it.`)
      navigate('/vocabulary', { replace: true })
    }
  }, [isUrlLocked, urlLevel, levelAccess.studyLevel, navigate])

  // Load saved server unit progress once on mount (never wipes newly completed stars when closing a unit)
  useEffect(() => {
    let alive = true
    fetchUnitProgress().then((rows) => {
      if (!alive) return
      setProgressFailed(false)
      setProgressMap((prev) => {
        const merged: Record<string, VocabUnitProgressRow> = { ...prev }
        for (const r of rows) {
          const existing = merged[r.unitId]
          if (!existing || (r.stars ?? 0) >= (existing.stars ?? 0)) {
            merged[r.unitId] = r
          }
        }
        return merged
      })
    }).catch(() => {
      if (alive) setProgressFailed(true)
    })
    return () => {
      alive = false
    }
  }, [progressRequest])

  // Fetch static unit JSON only when the selected unlocked JLPT level changes
  useEffect(() => {
    let alive = true
    setLoadingLevel(activeLevel)
    setLoading(true)
    fetchUnitsByLevel(activeLevel)
      .then((data) => {
        if (!alive) return
        setBundle(data)
        setError(null)
      })
      .catch((err) => {
        if (!alive) return
        setError(err instanceof Error ? err.message : `Failed to load ${activeLevel} vocabulary units.`)
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [activeLevel])

  // Sync deep-linked unitId once bundle is loaded
  useEffect(() => {
    if (!bundle || !unitId || isUrlLocked) return
    const found = bundle.units.find((u) => u.id === unitId)
    if (found && selectedUnit?.id !== found.id) {
      setSelectedUnit(found)
      setCardIdx(0)
      setFlipped(false)
      setKnownWordIds({})
      setDetailTab('flashcards')
      setMode('detail')
    }
  }, [bundle, unitId, isUrlLocked, selectedUnit?.id])

  const levelPrefix = activeLevel.toLowerCase() + '-'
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
  const nextRecommendedUnitId = useMemo(
    () => bundle?.units.find((u) => progressMap[u.id]?.status !== 'completed')?.id ?? bundle?.units[0]?.id,
    [bundle, progressMap],
  )

  const filteredUnits = useMemo(() => {
    // An in-flight translation can change which units match the current query.
    void localeVersion
    if (!bundle) return []
    const q = searchQuery.trim().toLowerCase()
    if (!q) return bundle.units.map((unit) => ({ unit, matchedWords: [] as VocabUnitWord[] }))
    const results: { unit: VocabUnit; matchedWords: VocabUnitWord[] }[] = []
    for (const unit of bundle.units) {
      const unitMatches =
        unit.title.toLowerCase().includes(q) ||
        unit.goal.toLowerCase().includes(q) ||
        `unit ${unit.order}`.includes(q)
      const matchedWords = unit.words.filter(
        (w) =>
          w.word.toLowerCase().includes(q) ||
          w.reading.toLowerCase().includes(q) ||
          (w.romaji || '').toLowerCase().includes(q) ||
          w.meaning.toLowerCase().includes(q) || meaningFor(w,activeLang).toLowerCase().includes(q),
      )
      if (unitMatches || matchedWords.length > 0) {
        results.push({ unit, matchedWords: matchedWords.slice(0, 3) })
      }
    }
    return results
  }, [bundle, searchQuery, activeLang, localeVersion])

  const handleSelectLevel = (lvl: JlptLevel) => {
    if (!levelAccess.isUnlocked(lvl)) {
      toast.error(`JLPT ${lvl} is locked. Unlock it by mastering ${levelAccess.studyLevel} or passing Placement.`)
      return
    }
    setSelectedUnit(null)
    setMode('grid')
    setSelectedLevel(lvl)
    if (unitId) navigate('/vocabulary', { replace: true })
  }

  const openUnit = useCallback(
    (unit: VocabUnit) => {
      setStudioTab('units')
      setSelectedUnit(unit)
      setCardIdx(0)
      setFlipped(false)
      setKnownWordIds({})
      setDetailTab('flashcards')
      setLastResult(null)
      setMode('detail')
      navigate(`/vocabulary/${unit.id}`, { replace: true })
    },
    [navigate],
  )

  const backToGrid = useCallback(() => {
    setSelectedUnit(null)
    setMode('grid')
    setLastResult(null)
    navigate('/vocabulary', { replace: true })
  }, [navigate])

  const startQuiz = useCallback((unit: VocabUnit) => {
    choices.current = []
    setSaveFailed(false)
    const localized = unit.words.map(w=>({...w,meaning:meaningFor(w,activeLang)}))
    const allMeanings = [...new Set(localized.map(w=>w.meaning))]
    const english = new Map(unit.words.map(w=>[w.id,w.meaning]))
    const mapped = new Map(localized.map(w=>[w.meaning, english.get(w.id)!]))
    const allWords = [...new Set(unit.words.map((w) => `${w.word} (${w.reading})`))]
    const quizWords = shuffleArray(localized).slice(0, 12)
    const built: QuizQuestion[] = quizWords.map((word, idx) => {
      const kind: QuizKind = idx % 2 === 0 ? 'jp-to-en' : 'en-to-jp'
      if (kind === 'jp-to-en') {
        const distractors = shuffleArray(allMeanings.filter((m) => m !== word.meaning && mapped.get(m)!==english.get(word.id))).slice(0, 3)
        const choices = shuffleArray([word.meaning, ...distractors])
        // A shared translation must resolve to this question's sense.
        const canonical = new Map(mapped)
        canonical.set(word.meaning, english.get(word.id)!)
        return { word, kind, choices, canonical, correctAnswer: word.meaning }
      }
      const correctLabel = `${word.word} (${word.reading})`
      const distractors = shuffleArray(allWords.filter((label) => label !== correctLabel && !localized.some(w => w.meaning===word.meaning && w.word+' ('+w.reading+')'===label))).slice(0, 3)
      const choices = shuffleArray([correctLabel, ...distractors])
      return { word, kind, choices, correctAnswer: correctLabel }
    })
    setQuestions(built)
    setQIndex(0)
    setSelectedChoice(null)
    setCorrectCount(0)
    setCombo(0)
    setBestCombo(0)
    setMissedWords([])
    setLastResult(null)
    setMode('quiz')
  }, [activeLang])

  const handleSelectChoice = useCallback(
    (choice: string) => {
      if (selectedChoice !== null) return
      const current = questions[qIndex]
      if (!current || choices.current[qIndex] !== undefined) return
      choices.current[qIndex] = current.canonical?.get(choice) ?? choice
      setSelectedChoice(choice)
      if (choice === current.correctAnswer) {
        setCorrectCount((c) => c + 1)
        setCombo((prev) => {
          const next = prev + 1
          setBestCombo((b) => Math.max(b, next))
          return next
        })
      } else {
        setCombo(0)
        setMissedWords((prev) => [...prev, current.word])
      }
    },
    [selectedChoice, questions, qIndex],
  )

  const handleNextQuestion = useCallback(async () => {
    if (!selectedUnit || submitting.current || choices.current[qIndex] === undefined) return
    if (qIndex + 1 < questions.length) {
      setQIndex((i) => i + 1)
      setSelectedChoice(null)
      return
    }

    submitting.current = true
    setSaveFailed(false)
    setSaving(true)
    const total = questions.length
    const finalCorrect = correctCount
    const score = total > 0 ? Math.round((finalCorrect / total) * 100) : 0
    const localStars = score >= 90 ? 3 : score >= 70 ? 2 : score >= 50 ? 1 : 0
    setLastResult({ score, stars: localStars, awardedXp: 0 })
    setMode('summary')

    try {
      const res = await completeVocabUnit(selectedUnit.id, {
        answers: questions.map(({ word }, i) => ({ wordId: word.id, choice: choices.current[i] })),
      })
      setProgressMap((prev) => ({ ...prev, [selectedUnit.id]: res.unit }))
      setLastResult({
        score: res.attemptScore,
        stars: res.attemptStars,
        awardedXp: res.awardedXp ?? 0,
        duplicateXp: res.duplicateXp,
      })
      if (typeof res.totalXP === 'number') {
        applyServerReward({
          totalXP: res.totalXP,
          userLevel: res.userLevel,
          streakDays: res.streakDays,
          xpGained: res.awardedXp ?? 0,
        })
      }
    } catch {
      setSaveFailed(true)
    } finally {
      submitting.current = false
      setSaving(false)
    }
  }, [selectedUnit, qIndex, questions, correctCount, applyServerReward])

  // Keyboard navigation in Flashcard & Quiz modes
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.repeat || e.isComposing || e.altKey || e.ctrlKey || e.metaKey ||
          (e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable=true]'))) return
      if (mode === 'detail' && detailTab === 'flashcards' && selectedUnit) {
        if (e.code === 'Space') {
          e.preventDefault()
          setFlipped((f) => !f)
        } else if (e.key === 'ArrowRight') {
          setFlipped(false)
          setCardIdx((i) => Math.min(selectedUnit.words.length - 1, i + 1))
        } else if (e.key === 'ArrowLeft') {
          setFlipped(false)
          setCardIdx((i) => Math.max(0, i - 1))
        }
      } else if (mode === 'quiz' && questions[qIndex]) {
        if (selectedChoice === null && ['1', '2', '3', '4'].includes(e.key)) {
          const choice = questions[qIndex].choices[Number(e.key) - 1]
          if (choice) handleSelectChoice(choice)
        } else if (selectedChoice !== null && e.key === 'Enter') {
          e.preventDefault()
          void handleNextQuestion()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [mode, detailTab, selectedUnit, questions, qIndex, selectedChoice, handleSelectChoice, handleNextQuestion])

  const [addingMissed, setAddingMissed] = useState(false)
  const handleSendMissedToSRS = async () => {
    const missing = missedWords.filter(w => !isCardInSRS(w.id))
    if (!missing.length || addingMissed) return
    setAddingMissed(true)
    try {
      for (const w of missing) await addCardToSRS('vocabulary', w.id, w.word)
    } finally {
      setAddingMissed(false)
    }
  }



  if (loading && !bundle) {
    return (
      <div className="max-w-5xl mx-auto py-12 text-center text-muted-foreground">
        Loading {loadingLevel} Vocabulary Units...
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

  const levelMeta = LEVEL_META[activeLevel] || LEVEL_META.N5
  const currentCard = selectedUnit?.words[cardIdx]
  const knownCount = selectedUnit ? selectedUnit.words.filter((w) => knownWordIds[w.id]).length : 0
  const nextUnitObj =
    selectedUnit && bundle
      ? bundle.units.find((u) => u.order === selectedUnit.order + 1) ?? null
      : null

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      {progressFailed && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-border bg-surface p-4 text-sm">
          <span>Your saved stars are temporarily unavailable. You can still study.</span>
          <button type="button" onClick={() => setProgressRequest(n => n + 1)} className="text-primary font-bold underline">Reload progress</button>
        </div>
      )}
      <SEO
        title={`${activeLevel} Vocabulary Studio`}
        description={`Learn JLPT ${activeLevel} Japanese vocabulary in themed units with interactive picture mnemonics, flashcards, audio, and quizzes.`}
        path="/vocabulary"
      />

      {/* Header */}
      <div className={`rounded-2xl p-4 sm:p-6 bg-gradient-to-r ${levelMeta.gradient} text-white shadow-sm`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider opacity-90">
              <Layers className="w-4 h-4" />
              <span>{activeLevel} • Vocabulary Studio</span>
            </div>
            <h1 className="text-2xl font-bold">{levelMeta.label}</h1>
            <p className="text-sm opacity-90">
              {bundle.unitCount} themed units • {bundle.totalWords} words • Interactive mnemonics, flashcards &amp; quizzes
            </p>
            {activeLang !== 'en' && (
              <p className="text-xs opacity-80">
                Includes machine-assisted translations where human review is still in progress.
              </p>
            )}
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
                {totalStars}/{bundle.unitCount * 3}
              </div>
              <div className="text-2xs opacity-85">Stars</div>
            </div>
          </div>
        </div>
        <div className="mt-4 w-full h-1.5 rounded-full bg-white/20 overflow-hidden">
          <div
            className="h-full bg-white/90 transition-all duration-500"
            style={{ width: `${bundle.unitCount > 0 ? Math.round((completedCount / bundle.unitCount) * 100) : 0}%` }}
          />
        </div>
      </div>

      {/* Primary Studio View Switch + JLPT Level Selector */}
      {mode === 'grid' && (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:inline-flex rounded-xl border border-border bg-muted/40 p-1 gap-1" role="tablist" aria-label="Vocabulary study view">
            <button
              type="button"
              role="tab"
              data-compact-control
              aria-selected={studioTab === 'units'}
              onClick={() => {
                setStudioTab('units')
                if (searchParams.has('tab') || searchParams.has('mode')) {
                  setSearchParams({}, { replace: true })
                }
              }}
              className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
                studioTab === 'units'
                  ? 'bg-surface text-foreground shadow-xs border border-border'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <LayoutGrid className="w-4 h-4 shrink-0" />
              <span>Themed Units</span>
            </button>
            <button
              type="button"
              role="tab"
              data-compact-control
              aria-selected={studioTab === 'mnemonics'}
              onClick={() => {
                setStudioTab('mnemonics')
                setSearchParams({ tab: 'mnemonics' }, { replace: true })
              }}
              className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors ${
                studioTab === 'mnemonics'
                  ? 'bg-surface text-foreground shadow-xs border border-border'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              <Lightbulb className="w-4 h-4 shrink-0 text-amber-500" />
              <span>Interactive Mnemonics</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="JLPT Level">
              {ALL_LEVELS.map((lvl) => {
                const unlocked = levelAccess.isUnlocked(lvl)
                const active = lvl === activeLevel
                return (
                  <button
                    key={lvl}
                    type="button"
                    role="tab"
                    data-compact-control
                    aria-selected={active}
                    aria-disabled={!unlocked}
                    title={
                      unlocked
                        ? `Open ${lvl} Vocabulary`
                        : `Locked — reach JLPT ${lvl} to unlock`
                    }
                    onClick={() => handleSelectLevel(lvl)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold transition-colors border ${
                      !unlocked
                        ? 'bg-muted/40 text-muted-foreground/60 border-border/60 cursor-not-allowed'
                        : active
                          ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                          : 'bg-surface text-muted-foreground border-border hover:text-foreground'
                    }`}
                  >
                    {!unlocked && <Lock className="w-3.5 h-3.5 shrink-0" />}
                    <span>{lvl}</span>
                  </button>
                )
              })}
            </div>
            {levelAccess.nextLevel && (
              <span className="text-xs text-muted-foreground">
                Study level: <strong className="text-foreground">{levelAccess.studyLevel}</strong> •{' '}
                {levelAccess.nextLevel} locked until level-up
              </span>
            )}
          </div>

          {studioTab === 'units' && (
            <div className="relative">
              <Search className="w-4 h-4 text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={`Search units or words in ${activeLevel} (Japanese, reading, romaji, meaning)...`}
                aria-label={`Search ${activeLevel} units or words`}
                className="w-full pl-10 pr-9 py-2.5 rounded-xl border border-border bg-surface text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-muted-foreground hover:text-foreground"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Interactive Mnemonics Full-Level Studio */}
      {mode === 'grid' && studioTab === 'mnemonics' && (
        <VocabMnemonicStudio level={activeLevel} initialMode={initialMnemonicMode} />
      )}

      {/* Grid View */}
      {mode === 'grid' && studioTab === 'units' && loading && (
        <div className="py-12 text-center text-muted-foreground">
          Loading {loadingLevel} Vocabulary Units...
        </div>
      )}

      {mode === 'grid' && studioTab === 'units' && !loading && filteredUnits.length === 0 && (
        <div className="rounded-2xl border border-border bg-surface p-8 text-center space-y-2">
          <p className="text-sm font-medium text-foreground">
            No units or words match &ldquo;{searchQuery}&rdquo; in {activeLevel}.
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="text-xs font-semibold text-primary hover:underline"
          >
            Clear search
          </button>
        </div>
      )}

      {mode === 'grid' && studioTab === 'units' && !loading && filteredUnits.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredUnits.map(({ unit, matchedWords }) => {
            const prog = progressMap[unit.id]
            const stars = prog?.stars ?? 0
            const isDone = prog?.status === 'completed'
            const isNext = unit.id === nextRecommendedUnitId && !isDone
            return (
              <button
                key={unit.id}
                type="button"
                onClick={() => openUnit(unit)}
                className={`text-left rounded-2xl border bg-surface p-4 hover:shadow-md transition-all flex flex-col justify-between gap-3 ${
                  isNext
                    ? 'border-primary ring-1 ring-primary/30'
                    : isDone
                      ? 'border-emerald-500/40 hover:border-emerald-500'
                      : 'border-border hover:border-primary/50'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary">
                        Unit {unit.order}
                      </span>
                      {isNext && (
                        <span className="text-2xs font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300">
                          Up Next
                        </span>
                      )}
                    </div>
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
                  {matchedWords.length > 0 && (
                    <div className="pt-1 flex flex-wrap gap-1.5">
                      {matchedWords.map((mw) => (
                        <span
                          key={mw.id}
                          className="text-2xs px-2 py-0.5 rounded-md bg-muted text-foreground font-medium"
                        >
                          {mw.word} • {meaningFor(mw,activeLang)}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between text-xs text-muted-foreground pt-2 border-t border-border/60">
                  <span className="flex items-center gap-1">
                    <BookOpen className="w-3.5 h-3.5" />
                    {unit.wordCount} words
                  </span>
                  {prog?.bestScore ? (
                    <span className="font-semibold text-emerald-500">Best: {prog.bestScore}%</span>
                  ) : (
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      ~{unit.estMinutes} min
                    </span>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      )}

      {/* Unit Detail View (Interactive Flip Cards + All Words List) */}
      {mode === 'detail' && selectedUnit && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={backToGrid}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="w-4 h-4" />
              All {activeLevel} Units
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-border bg-surface p-1 gap-1">
                <button
                  type="button"
                  data-compact-control
                  onClick={() => setDetailTab('flashcards')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    detailTab === 'flashcards'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                  Flip Cards
                </button>
                <button
                  type="button"
                  data-compact-control
                  onClick={() => setDetailTab('mnemonics')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    detailTab === 'mnemonics'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <Lightbulb className="w-3.5 h-3.5" />
                  Mnemonics
                </button>
                <button
                  type="button"
                  data-compact-control
                  onClick={() => setDetailTab('list')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    detailTab === 'list'
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  Word List
                </button>
              </div>
              <button
                type="button"
                disabled={saving}
                onClick={() => startQuiz(selectedUnit)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold shadow-sm hover:opacity-95"
              >
                <Play className="w-4 h-4" />
                Start Quiz ({Math.min(12, selectedUnit.wordCount)} questions)
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-border bg-surface p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="text-xs font-bold text-primary uppercase">
                Unit {selectedUnit.order} • {activeLevel}
              </div>
              <h2 className="text-xl font-bold text-foreground">{selectedUnit.title}</h2>
              <p className="text-sm text-muted-foreground">{selectedUnit.goal}</p>
            </div>
            <div className="text-right text-xs text-muted-foreground">
              <div>Checked: <strong className="text-foreground">{knownCount}/{selectedUnit.wordCount}</strong></div>
              <div>Reward: <strong className="text-primary">Up to +12 WAVE XP</strong></div>
            </div>
          </div>

          {/* Interactive Unit Mnemonics */}
          {detailTab === 'mnemonics' && (
            <VocabMnemonicStudio
              level={activeLevel}
              unitWordIds={selectedUnit.words.map((w) => w.id)}
              unitTitle={`Unit ${selectedUnit.order}: ${selectedUnit.title}`}
            />
          )}

          {/* Interactive Flashcards */}
          {detailTab === 'flashcards' && currentCard && (
            <div className="max-w-xl mx-auto space-y-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Card {cardIdx + 1} of {selectedUnit.words.length}</span>
                <span>Click card or press Space to flip</span>
              </div>

              <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
                <div
                  className="h-full bg-primary transition-all duration-300"
                  style={{ width: `${((cardIdx + 1) / selectedUnit.words.length) * 100}%` }}
                />
              </div>

              <div
                style={{userSelect:'none', touchAction:'pan-y pinch-zoom'}}
                {...cardSwipe(step=>{if(!flipped) setFlipped(true); else {setCardIdx(i=>Math.max(0,Math.min(selectedUnit.words.length-1,i+step)));setFlipped(false)}})}
                className="min-h-64 rounded-2xl border-2 border-border bg-surface p-6 flex flex-col items-center justify-center text-center hover:border-primary/50 transition-all shadow-sm space-y-4"
              >
                <button
                  type="button"
                  onClick={() => setFlipped((f) => !f)}
                  aria-label={flipped ? `Show front of ${currentCard.word}` : `Flip card for ${currentCard.word}`}
                  className="w-full flex flex-col items-center justify-center text-center cursor-pointer rounded-xl py-2 hover:bg-muted/30 transition-colors space-y-2"
                >
                  {!flipped ? (
                    <>
                      <span className="text-2xs uppercase tracking-wider font-bold text-muted-foreground px-2.5 py-0.5 rounded-full bg-muted">
                        {currentCard.pos}
                      </span>
                      <div className="text-4xl font-bold text-foreground">{currentCard.word}</div>
                      <div className="text-base text-muted-foreground">
                        {currentCard.reading} {currentCard.romaji ? `• ${currentCard.romaji}` : ''}
                      </div>
                    </>
                  ) : (
                    <>
                      <span className="text-2xs uppercase tracking-wider font-bold text-primary px-2.5 py-0.5 rounded-full bg-primary/10">
                        Meaning &amp; Usage
                      </span>
                      <div className="text-2xl font-bold text-foreground">{meaningFor(currentCard,activeLang)}</div>

                      {currentCard.example?.jp && (
                        <div className="w-full rounded-xl bg-muted/40 p-3 text-sm space-y-1">
                          <div className="font-medium text-foreground">{currentCard.example.jp}</div>
                          {currentCard.example.en && (
                            <div className="text-xs text-muted-foreground">{sentenceMeaning(currentCard.id,currentCard.example.en,activeLang)}</div>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </button>

                {!flipped ? (
                  <button
                    type="button"
                    onClick={() => audioService.speak(currentCard.word)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-border text-xs font-semibold hover:bg-muted"
                  >
                    <Volume2 className="w-3.5 h-3.5 text-primary" />
                    Listen
                  </button>
                ) : (
                  currentCard.example?.jp && (
                    <button
                      type="button"
                      onClick={() => audioService.speak(currentCard.example!.jp)}
                      className="inline-flex items-center gap-1 text-2xs text-primary font-semibold hover:underline"
                    >
                      <Volume2 className="w-3 h-3" />
                      Hear sentence
                    </button>
                  )
                )}

                <InlineWordMnemonic
                  key={currentCard.id}
                  wordId={currentCard.id}
                  level={activeLevel}
                  activeLang={activeLang}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={cardIdx === 0}
                    onClick={() => {
                      setFlipped(false)
                      setCardIdx((i) => Math.max(0, i - 1))
                    }}
                    aria-label="Previous card"
                    className="p-2.5 rounded-xl border border-border bg-surface hover:bg-muted disabled:opacity-40"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    disabled={cardIdx >= selectedUnit.words.length - 1}
                    onClick={() => {
                      setFlipped(false)
                      setCardIdx((i) => Math.min(selectedUnit.words.length - 1, i + 1))
                    }}
                    aria-label="Next card"
                    className="p-2.5 rounded-xl border border-border bg-surface hover:bg-muted disabled:opacity-40"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (!isCardInSRS(currentCard.id)) {
                        addCardToSRS('vocabulary', currentCard.id, currentCard.word)
                      } else {
                        toast('Already in your SRS deck')
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-surface text-xs font-semibold hover:bg-muted"
                  >
                    {isCardInSRS(currentCard.id) ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                        In SRS
                      </>
                    ) : (
                      <>
                        <BookmarkPlus className="w-3.5 h-3.5 text-primary" />
                        Add to SRS
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setKnownWordIds((prev) => ({ ...prev, [currentCard.id]: true }))
                      if (cardIdx < selectedUnit.words.length - 1) {
                        setFlipped(false)
                        setCardIdx((i) => i + 1)
                      } else {
                        startQuiz(selectedUnit)
                      }
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
                  >
                    <Check className="w-3.5 h-3.5" />
                    {cardIdx < selectedUnit.words.length - 1 ? 'Got It → Next' : 'Ready for Quiz →'}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Full Word List */}
          {detailTab === 'list' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {selectedUnit.words.map((w) => {

                const inDeck = isCardInSRS(w.id)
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
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => audioService.speak(w.word)}
                          aria-label={`Listen to ${w.word}`}
                          className="p-2 rounded-lg border border-border hover:bg-muted transition-colors"
                        >
                          <Volume2 className="w-4 h-4 text-primary" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (!inDeck) {
                              addCardToSRS('vocabulary', w.id, w.word)
                            }
                          }}
                          aria-label={`Save ${w.word} to SRS`}
                          className="p-2 rounded-lg border border-border hover:bg-muted transition-colors"
                        >
                          {inDeck ? (
                            <Check className="w-4 h-4 text-emerald-500" />
                          ) : (
                            <BookmarkPlus className="w-4 h-4 text-muted-foreground" />
                          )}
                        </button>
                      </div>
                    </div>
                    <div className="text-sm font-medium text-foreground">{meaningFor(w,activeLang)}</div>

                    {w.example?.jp && (
                      <div className="text-xs text-muted-foreground pt-2 border-t border-border/50">
                        <div className="text-foreground/90">{w.example.jp}</div>
                        {w.example.en && <div>{sentenceMeaning(w.id,w.example.en,activeLang)}</div>}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Interactive Mixed Quiz */}
      {mode === 'quiz' && selectedUnit && questions[qIndex] && (
        <div className="max-w-xl mx-auto rounded-2xl border border-border bg-surface p-6 space-y-5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Unit {selectedUnit.order}: {selectedUnit.title}</span>
            <div className="flex items-center gap-3">
              {combo >= 2 && (
                <span className="inline-flex items-center gap-1 text-amber-500 font-bold">
                  <Flame className="w-3.5 h-3.5" />
                  {combo} streak
                </span>
              )}
              <span>Question {qIndex + 1} / {questions.length}</span>
            </div>
          </div>

          <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
            <div
              className="h-full bg-primary transition-all duration-300"
              style={{ width: `${((qIndex + (selectedChoice ? 1 : 0)) / questions.length) * 100}%` }}
            />
          </div>

          <div className="text-center py-3 space-y-2">
            {questions[qIndex].kind === 'jp-to-en' ? (
              <>
                <div className="text-2xs uppercase tracking-wider font-semibold text-muted-foreground">
                  Choose the meaning
                </div>
                <div className="text-3xl font-bold text-foreground">{questions[qIndex].word.word}</div>
                <div className="text-sm text-muted-foreground">{questions[qIndex].word.reading}</div>
              </>
            ) : (
              <>
                <div className="text-2xs uppercase tracking-wider font-semibold text-muted-foreground">
                  Choose the Japanese word
                </div>
                <div className="text-2xl font-bold text-foreground">{questions[qIndex].word.meaning}</div>
              </>
            )}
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
            {questions[qIndex].choices.map((choice, idx) => {
              const isSelected = selectedChoice === choice
              const isCorrect = choice === questions[qIndex].correctAnswer
              let style = 'border-border bg-background hover:border-primary/60'
              if (selectedChoice !== null) {
                if (isCorrect) style = 'border-emerald-500 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
                else if (isSelected) style = 'border-destructive bg-destructive/10 text-destructive'
              }
              return (
                <button
                  key={choice}
                  type="button"
                  disabled={selectedChoice !== null}
                  onClick={() => handleSelectChoice(choice)}
                  className={`w-full text-left px-4 py-3 rounded-xl border text-sm font-medium transition-colors flex items-center gap-3 ${style}`}
                >
                  <span className="text-xs font-mono opacity-60">{idx + 1}.</span>
                  <span>{choice}</span>
                </button>
              )
            })}
          </div>

          {selectedChoice !== null && (
            <div className="space-y-3 pt-2 border-t border-border/60">
              {questions[qIndex].word.example?.jp && (
                <div className="text-xs text-muted-foreground">
                  <strong className="text-foreground">{questions[qIndex].word.example.jp}</strong>
                  {questions[qIndex].word.example.en ? ` — ${sentenceMeaning(questions[qIndex].word.id,questions[qIndex].word.example.en,activeLang)}` : ''}
                </div>
              )}
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleNextQuestion}
                  className="px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold"
                >
                  {qIndex + 1 < questions.length ? 'Next Word →' : 'Finish Unit'}
                </button>
              </div>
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
            <h2 className="text-xl font-bold text-foreground">
              {lastResult.stars ? `Unit ${selectedUnit.order} Complete!` : 'Keep practicing'}
            </h2>
            {!lastResult.stars && <p className="text-sm text-muted-foreground">Score 50% to earn your first star.</p>}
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

          <div className="space-y-2">
            <div className="text-2xl font-black text-foreground">
              {lastResult.score}% ({correctCount}/{questions.length})
            </div>
            <div className="flex items-center justify-center gap-3 text-xs font-semibold">
              {lastResult.awardedXp > 0 ? (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-sky-500/15 text-sky-700 dark:text-sky-300">
                  <Zap className="w-3.5 h-3.5" />+{lastResult.awardedXp} WAVE XP
                </span>
              ) : lastResult.duplicateXp ? (
                <span className="text-muted-foreground">Daily XP already claimed for this unit — great review!</span>
              ) : null}
              {bestCombo >= 3 && (
                <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300">
                  <Flame className="w-3.5 h-3.5" />
                  Best streak: {bestCombo}
                </span>
              )}
            </div>
          </div>

          {saving && <p role="status" className="text-sm text-muted-foreground">Saving your score…</p>}
          {saveFailed && (
            <div role="alert" className="space-y-2 rounded-card border border-border bg-muted p-4 text-sm">
              <p>We couldn’t confirm your score was saved. Check your connection and retry before leaving.</p>
              <button type="button" onClick={handleNextQuestion} className="font-bold text-primary underline">Retry save</button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            {missedWords.length > 0 && (
              <button
                type="button"
                disabled={addingMissed || missedWords.every(w => isCardInSRS(w.id))}
                onClick={handleSendMissedToSRS}
                className="px-4 py-2.5 rounded-xl border border-primary text-primary text-sm font-semibold hover:bg-primary/5"
              >
                {addingMissed ? 'Adding words…' : missedWords.every(w => isCardInSRS(w.id)) ? 'Missed words in SRS' : 'Add missed words to SRS'}
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={() => startQuiz(selectedUnit)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-border text-sm font-semibold hover:bg-muted"
            >
              <RotateCcw className="w-4 h-4" />
              Retry Unit
            </button>
            {nextUnitObj && (
              <button
                type="button"
                disabled={saving}
                onClick={() => openUnit(nextUnitObj)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-semibold"
              >
                <span>Next Unit</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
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
