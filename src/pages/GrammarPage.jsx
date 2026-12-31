// src/pages/GrammarPage.jsx
import React, { useState, useMemo, useCallback, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  Search, BookMarked, Sparkles, Check, Play, Volume2, Plane, Compass, MapPin, Award,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { GRAMMAR, LEVEL_META, DATA_COUNTS } from '../data/index'
import { useThemeStore } from '../store/themeStore'
import { useSettingsStore } from '../store/settingsStore'
import { useAuthStore } from '../store/authStore'
import { useProgressStore } from '../store/progressStore'
import LevelSelector from '../components/common/LevelSelector'
import { useLevelState } from '../hooks/useStudyLevel'
import ParticleStudio from '../components/grammar/ParticleStudio'
import GrammarMissionDrill, {
  JAPAN_MILESTONES,
  getJapanMilestone,
} from '../components/grammar/GrammarMissionDrill'
import { audioService } from '../services/audioService'
import {
  getCurriculumMeaning,
  normalizeLocale,
  useI18n,
} from '../i18n'
import { GRAMMAR_CATEGORIES, categorizeItems } from '../data/categories'
import CategoryView from '../components/curriculum/CategoryView'
import GrammarDetailModal from '../components/curriculum/GrammarDetailModal'
import SEO from '../components/common/SEO'

const MISSION_THEMES = {
  particles: 'Tokyo Station & Directions',
  'verb-forms': 'Everyday Life in Shibuya',
  adjectives: 'Describing Food & Sights',
  requests: 'Polite Cafe & Shop Requests',
  'time-sequence': 'Planning Your Shinkansen Trip',
  reasoning: 'Explaining Reasons Naturally',
  expression: 'Sharing Dreams & Opinions',
  connecting: 'Smooth Conversation Flow',
  amounts: 'Shopping at Akihabara & Markets',
  giving: 'Gift-Giving & Hospitality',
  basics: 'Narita Arrival Essentials',
}

// ── Single grammar card ───────────────────────────────────────
const GrammarCard = React.forwardRef(function GrammarCard(
  { item, onOpenModal, progress },
  ref,
) {
  const { t } = useI18n()
  const { resolvedTheme } = useThemeStore()
  const isDark = resolvedTheme === 'dark'
  const showRomaji = useSettingsStore((s) => s.romaji)
  const displayLanguage = useSettingsStore((s) => s.displayLanguage || s.nativeLanguage)
  const activeLang = normalizeLocale(displayLanguage)
  const displayMeaning = getCurriculumMeaning(item, activeLang)
  const meta = LEVEL_META[item.level]
  const firstExample = item.examples?.[0]

  return (
    <motion.div
      ref={ref}
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      onClick={() => onOpenModal?.(item)}
      className="card transition-all hover:shadow-card-md hover:border-purple-300 dark:hover:border-purple-500/40 cursor-pointer group"
    >
      <div className="w-full text-left p-4 flex items-start gap-3">
        <span className={`mt-0.5 shrink-0 text-xs font-bold px-2 py-1 rounded-lg border ${
          isDark ? `${meta.darkBg} ${meta.darkBorder} ${meta.darkText}` : `${meta.lightBg} ${meta.lightBorder} ${meta.lightText}`
        }`}>
          {item.level}
        </span>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-lg font-bold text-foreground">{item.pattern}</span>
            {item.romaji && showRomaji && <span className="text-sm font-mono text-muted-foreground">{item.romaji}</span>}
          </div>
          <p className="text-sm mt-0.5 text-muted-foreground">{displayMeaning}</p>
          {firstExample?.jp && (
            <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground bg-muted/40 rounded-lg px-2.5 py-1.5">
              <button
                type="button"
                aria-label={`Listen to ${firstExample.jp}`}
                onClick={(e) => {
                  e.stopPropagation()
                  audioService.speak(firstExample.jp)
                }}
                className="p-1 rounded-md hover:bg-muted text-primary shrink-0"
              >
                <Volume2 className="w-3.5 h-3.5" />
              </button>
              <span className="truncate font-medium text-foreground/90">{firstExample.jp}</span>
              {firstExample.en && <span className="hidden sm:inline truncate opacity-75">— {firstExample.en}</span>}
            </div>
          )}
        </div>

        <div className="shrink-0 flex items-center gap-2">
          {progress?.status === 'mastered' ? (
            <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/20 font-medium flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              {t('common.mastered', 'Mastered')}
            </span>
          ) : progress?.status === 'studied' ? (
            <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20 font-medium flex items-center gap-1">
              <Check className="w-3.5 h-3.5 text-emerald-500" />
              {t('common.studied', 'Studied')}
            </span>
          ) : null}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              onOpenModal?.(item)
            }}
            className="px-2.5 py-1.5 rounded-xl text-xs font-semibold bg-purple-500/10 text-purple-700 dark:text-purple-300 hover:bg-purple-500/20 transition-colors border border-purple-500/20"
          >
            {t('common.details', 'View')}
          </button>
        </div>
      </div>
    </motion.div>
  )
})

// ── Page ──────────────────────────────────────────────────────
export default function GrammarPage() {
  const { t } = useI18n()
  const [level, setLevel, { unlocked }] = useLevelState()
  const [search, setSearch] = useState('')
  const [modalGrammar, setModalGrammar] = useState(null)
  const [activeTab, setActiveTab] = useState('missions') // 'missions' | 'drill' | 'studio'
  const [selectedCategory, setSelectedCategory] = useState(null)
  const [drillConfig, setDrillConfig] = useState(null)

  const user = useAuthStore((s) => s.user)
  const isGuest = !user?.id
  const { grammarProgress, loadGrammarProgress, recordGrammarProgress } = useProgressStore()
  const [savingMap, setSavingMap] = useState({})

  useEffect(() => {
    loadGrammarProgress(user?.id)
  }, [user?.id, loadGrammarProgress])

  const handleToggleStudied = useCallback(async (grammarId, targetStatus = 'studied') => {
    if (savingMap[grammarId]) return
    setSavingMap((prev) => ({ ...prev, [grammarId]: true }))
    try {
      const res = await recordGrammarProgress(user?.id, grammarId, targetStatus)
      if (res?.isGuest) {
        toast.success(
          targetStatus === 'mastered'
            ? 'Grammar marked as Mastered (Local only - sign in to sync)'
            : targetStatus === 'not_started'
              ? 'Grammar progress reset (Local only)'
              : 'Grammar marked as Studied (Local only - sign in to sync)',
        )
      } else if (res?.xpGained > 0) {
        toast.success(`+${res.xpGained} Wave XP! Progress saved.`)
      } else {
        toast.success(targetStatus === 'mastered' ? 'Grammar Mastered!' : 'Progress saved!')
      }
    } catch {
      toast.error('Could not save grammar progress. Please try again.')
    } finally {
      setSavingMap((prev) => ({ ...prev, [grammarId]: false }))
    }
  }, [user?.id, savingMap, recordGrammarProgress])

  const displayLanguage = useSettingsStore((s) => s.displayLanguage || s.nativeLanguage)
  const activeLang = normalizeLocale(displayLanguage)

  const patterns = useMemo(() => GRAMMAR[level] || [], [level])
  const meta = LEVEL_META[level] || LEVEL_META.N5

  const studiedCount = useMemo(() => {
    return patterns.filter((p) => {
      const st = grammarProgress[p.id]?.status
      return st === 'studied' || st === 'mastered'
    }).length
  }, [patterns, grammarProgress])

  const masteredCount = useMemo(() => {
    return patterns.filter((p) => grammarProgress[p.id]?.status === 'mastered').length
  }, [patterns, grammarProgress])

  const levelPct = useMemo(() => {
    if (patterns.length === 0) return 0
    return Math.round((studiedCount / patterns.length) * 100)
  }, [patterns.length, studiedCount])

  const { current: currentMilestone, next: nextMilestone } = useMemo(
    () => getJapanMilestone(levelPct),
    [levelPct],
  )

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return patterns
    return patterns.filter((g) => {
      const locMeaning = getCurriculumMeaning(g, activeLang).toLowerCase()
      return (
        g.pattern.toLowerCase().includes(q) ||
        g.meaning.toLowerCase().includes(q) ||
        locMeaning.includes(q) ||
        (g.explanation || '').toLowerCase().includes(q) ||
        (g.tags || []).some((tag) => tag.toLowerCase().includes(q))
      )
    })
  }, [patterns, search, activeLang])

  const getMeaning = useCallback(
    (item) => getCurriculumMeaning(item, activeLang),
    [activeLang],
  )

  const categorizedMap = useMemo(
    () => categorizeItems(filtered, GRAMMAR_CATEGORIES, getMeaning, 'grammar'),
    [filtered, getMeaning],
  )

  const categorySearchFn = useCallback(
    (item, q) => {
      const locMeaning = getCurriculumMeaning(item, activeLang).toLowerCase()
      return (
        item.pattern.toLowerCase().includes(q) ||
        item.meaning.toLowerCase().includes(q) ||
        locMeaning.includes(q) ||
        (item.explanation || '').toLowerCase().includes(q)
      )
    },
    [activeLang],
  )

  const currentCategoryDef = selectedCategory
    ? GRAMMAR_CATEGORIES.find((c) => c.id === selectedCategory) || null
    : null

  const handleLevelChange = useCallback((l) => {
    setLevel(l)
    setSearch('')
    setSelectedCategory(null)
    setDrillConfig(null)
    if (activeTab === 'drill') setActiveTab('missions')
  }, [setLevel, activeTab])

  const launchMission = useCallback((title, missionPatterns) => {
    setDrillConfig({ title, patterns: missionPatterns })
    setActiveTab('drill')
  }, [])

  const handleCompleteMissionPatterns = useCallback(
    async (passedIds) => {
      let totalXpAwarded = 0
      for (const grammarId of passedIds) {
        try {
          const res = await recordGrammarProgress(user?.id, grammarId, 'mastered', true)
          totalXpAwarded += res?.xpGained || 0
        } catch {
          // Continue awarding remaining items cleanly
        }
      }
      if (totalXpAwarded > 0) {
        toast.success(`Victory! Earned +${totalXpAwarded} Wave XP on your Road to Japan!`)
      }
      return { xpAwarded: totalXpAwarded }
    },
    [user?.id, recordGrammarProgress],
  )

  const renderGrammarCard = useCallback(
    (item) => (
      <GrammarCard
        key={item.id}
        item={item}
        onOpenModal={setModalGrammar}
        progress={grammarProgress[item.id]}
        onToggleStudied={handleToggleStudied}
        isSaving={Boolean(savingMap[item.id])}
        isGuest={isGuest}
      />
    ),
    [grammarProgress, handleToggleStudied, savingMap, isGuest],
  )

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-12">
      <SEO
        title={`JLPT ${level} Grammar — Road to Japan`}
        description={`Master JLPT ${level} Japanese grammar patterns through interactive missions, sentence-building drills, and Japan travel milestones.`}
        path="/grammar"
      />

      {/* Road to Japan Hero Banner */}
      <motion.div
        initial={{ opacity: 0, y: -16 }}
        animate={{ opacity: 1, y: 0 }}
        className={`bg-gradient-to-r ${meta.gradient} rounded-2xl p-4 sm:p-6 text-white relative overflow-hidden shadow-sm`}
      >
        <div
          className="absolute inset-0 opacity-10"
          style={{ backgroundImage: 'radial-gradient(circle at 85% 30%, white 0%, transparent 60%)' }}
        />
        <div className="relative space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider opacity-90">
                <Plane className="w-4 h-4" />
                <span>Road to Japan (日本への道) • {level}</span>
              </div>
              <h1 className="text-2xl font-black">{meta.label} Grammar</h1>
              <p className="text-sm opacity-90 max-w-xl">
                Build real Japanese sentences, unlock travel stamps from Narita to Mt. Fuji, and go for victory.
              </p>
            </div>

            <button
              type="button"
              onClick={() => launchMission(`${level} Quick Victory Mission`, patterns)}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white text-slate-900 text-sm font-extrabold shadow-md hover:bg-white/95 transition-transform active:scale-95 shrink-0"
            >
              <Play className="w-4 h-4 fill-slate-900" />
              <span>Start 3-Min Victory Mission (+XP)</span>
            </button>
          </div>

          {/* 5-Stop Japan Milestone Track */}
          <div className="rounded-xl bg-black/20 backdrop-blur-sm p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                Current Stop: {currentMilestone.kanji} {currentMilestone.name} ({levelPct}%)
              </span>
              <span className="opacity-90">
                <strong>{studiedCount}</strong>/{DATA_COUNTS.grammar[level]} studied •{' '}
                <strong>{masteredCount}</strong> mastered
                {nextMilestone ? ` • Next: ${nextMilestone.name} (${nextMilestone.pct}%)` : ' • 🗻 Summit Unlocked!'}
              </span>
            </div>

            <div className="w-full h-2 rounded-full bg-white/20 overflow-hidden">
              <div
                className="h-full bg-white transition-all duration-500"
                style={{ width: `${levelPct}%` }}
              />
            </div>

            <div className="grid grid-cols-5 gap-1 pt-0.5 text-center">
              {JAPAN_MILESTONES.map((m) => {
                const reached = levelPct >= m.pct
                return (
                  <div
                    key={m.name}
                    className={`text-3xs sm:text-2xs font-semibold truncate ${
                      reached ? 'text-white' : 'text-white/55'
                    }`}
                    title={`${m.name} (${m.pct}%) — ${m.subtitle}`}
                  >
                    <span className="block text-xs">{m.kanji}</span>
                    <span className="hidden sm:inline">{m.name}</span>
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Primary Workspace Mode Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="grid grid-cols-3 sm:inline-flex rounded-xl border border-border bg-surface p-1 gap-1 w-full sm:w-auto" role="tablist" aria-label="Grammar workspace">
          <button
            type="button"
            role="tab"
            data-compact-control
            aria-selected={activeTab === 'missions'}
            onClick={() => setActiveTab('missions')}
            className={`flex flex-col sm:inline-flex sm:flex-row items-center justify-center gap-1 sm:gap-1.5 px-2 py-2 sm:px-4 sm:py-2 rounded-lg text-2xs sm:text-sm font-bold text-center leading-tight transition-colors ${
              activeTab === 'missions'
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Compass className="w-4 h-4 shrink-0" />
            <span>Japan Missions</span>
          </button>
          <button
            type="button"
            role="tab"
            data-compact-control
            aria-selected={activeTab === 'drill'}
            onClick={() => {
              if (!drillConfig) {
                setDrillConfig({ title: `${level} Quick Victory Mission`, patterns })
              }
              setActiveTab('drill')
            }}
            className={`flex flex-col sm:inline-flex sm:flex-row items-center justify-center gap-1 sm:gap-1.5 px-2 py-2 sm:px-4 sm:py-2 rounded-lg text-2xs sm:text-sm font-bold text-center leading-tight transition-colors ${
              activeTab === 'drill'
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Award className="w-4 h-4 shrink-0" />
            <span>Victory Drill</span>
          </button>
          <button
            type="button"
            role="tab"
            data-compact-control
            aria-selected={activeTab === 'studio'}
            onClick={() => setActiveTab('studio')}
            className={`flex flex-col sm:inline-flex sm:flex-row items-center justify-center gap-1 sm:gap-1.5 px-2 py-2 sm:px-4 sm:py-2 rounded-lg text-2xs sm:text-sm font-bold text-center leading-tight transition-colors ${
              activeTab === 'studio'
                ? 'bg-primary text-primary-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>Particle Studio 助詞</span>
          </button>
        </div>

        <LevelSelector selected={level} onChange={handleLevelChange} counts={DATA_COUNTS.grammar} levels={unlocked} />
      </div>

      {/* Tab 1: Japan Missions + Search + Pattern Browser */}
      {activeTab === 'missions' && (
        <div className="space-y-5">
          {!selectedCategory && (
            <div className="flex items-center gap-3 px-4 py-2.5 rounded-xl border bg-surface border-border focus-within:border-primary transition-colors">
              <Search className="w-4 h-4 shrink-0 text-muted-foreground" />
              <input
                type="text"
                placeholder={t('common.search', 'Search pattern, meaning, or explanation…')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="flex-1 bg-transparent outline-none text-sm text-foreground placeholder:text-muted-foreground/70"
              />
              {search && (
                <button onClick={() => setSearch('')} className="text-xs text-muted-foreground hover:text-foreground">
                  {t('kana.clear', 'Clear')}
                </button>
              )}
            </div>
          )}

          {selectedCategory ? (
            <CategoryView
              category={currentCategoryDef}
              items={categorizedMap.get(selectedCategory) || []}
              onBack={() => setSelectedCategory(null)}
              renderCard={renderGrammarCard}
              searchFn={categorySearchFn}
              searchPlaceholder={t('common.search', 'Search in this category…')}
            />
          ) : search ? (
            <>
              <p className="text-sm text-muted-foreground">
                {filtered.length === 0 ? t('common.error', 'No patterns found') : `${filtered.length} ${t('common.pattern', 'patterns')}`}
              </p>

              <motion.div layout className="space-y-3">
                <AnimatePresence mode="popLayout">
                  {filtered.map((item) => renderGrammarCard(item))}
                </AnimatePresence>

                {filtered.length === 0 && (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center py-16 rounded-2xl border border-border text-muted-foreground">
                    <BookMarked className="w-10 h-10 mx-auto mb-3 opacity-30" />
                    <p className="font-medium">{t('common.error', 'No patterns found')}</p>
                    <p className="text-sm mt-1">{t('common.retry', 'Try adjusting your search query')}</p>
                  </motion.div>
                )}
              </motion.div>
            </>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {GRAMMAR_CATEGORIES.map((cat) => {
                const catItems = categorizedMap.get(cat.id) || []
                if (catItems.length === 0) return null
                const doneInCat = catItems.filter((item) => {
                  const st = grammarProgress[item.id]?.status
                  return st === 'studied' || st === 'mastered'
                }).length
                const catPct = Math.round((doneInCat / catItems.length) * 100)
                const travelSubtitle = MISSION_THEMES[cat.id] || 'Real-World Japanese Mission'

                return (
                  <div
                    key={cat.id}
                    className="rounded-2xl border border-border bg-surface p-5 flex flex-col justify-between gap-4 hover:border-primary/40 hover:shadow-md transition-all"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-2xl" aria-hidden="true">{cat.emoji}</span>
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-muted text-foreground">
                          {doneInCat}/{catItems.length} Done
                        </span>
                      </div>
                      <div>
                        <div className="text-2xs font-bold uppercase tracking-wider text-primary">
                          {travelSubtitle}
                        </div>
                        <h2 className="text-base font-bold text-foreground mt-0.5">{cat.label}</h2>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-muted overflow-hidden">
                        <div
                          className={`h-full bg-gradient-to-r ${cat.gradient} transition-all duration-300`}
                          style={{ width: `${catPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => launchMission(`${cat.label} — ${travelSubtitle}`, catItems)}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:opacity-95"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Practice</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedCategory(cat.id)}
                        className="px-3 py-2 rounded-xl border border-border bg-background text-xs font-semibold text-foreground hover:bg-muted"
                      >
                        Browse ({catItems.length})
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Interactive Victory Drill */}
      {activeTab === 'drill' && (
        <GrammarMissionDrill
          key={`${level}-${drillConfig?.title || 'default'}`}
          title={drillConfig?.title || `${level} Quick Victory Mission`}
          patterns={drillConfig?.patterns || patterns}
          allLevelPatterns={patterns}
          progressMap={grammarProgress}
          milestonePct={levelPct}
          onExit={() => setActiveTab('missions')}
          onCompletePatternIds={handleCompleteMissionPatterns}
        />
      )}

      {/* Tab 3: Particle Parallelism Studio */}
      {activeTab === 'studio' && <ParticleStudio />}

      {/* Pop-up Grammar Detail Learning Modal */}
      <GrammarDetailModal
        grammar={modalGrammar}
        isOpen={Boolean(modalGrammar)}
        onClose={() => setModalGrammar(null)}
        isStudied={
          modalGrammar &&
          (grammarProgress[modalGrammar.id]?.status === 'studied' ||
            grammarProgress[modalGrammar.id]?.status === 'mastered')
        }
        onToggleStudied={() => modalGrammar && handleToggleStudied(modalGrammar.id, 'studied')}
      />
    </div>
  )
}
