// src/components/dashboard/Dashboard.jsx
import React, { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  BarChart3,
  BookOpen,
  Brain,
  ChevronRight,
  GraduationCap,
  Layers,
  Languages,
  Moon,
  RefreshCw,
  Sparkles,
  Sun,
  Sunrise,
} from 'lucide-react'
import { useShallow } from 'zustand/react/shallow'
import { post } from '../../api/client'
import { dashboardPainted } from '../../api/navigationTiming'
import { getSection, TINTS } from '../../config/sections'
import { useReadingStories } from '../../data/reading/loader'
import { useStudyLevel } from '../../hooks/useStudyLevel'
import { t as resolveT, useI18n } from '../../i18n'
import { useAuthStore } from '../../store/authStore'
import { useProgressStore } from '../../store/progressStore'
import { useReadingStore } from '../../store/readingStore'
import { useSettingsStore } from '../../store/settingsStore'
import { lazyWithRetry } from '../../utils/lazyWithRetry'
import { getNextAction } from '../../utils/nextAction'
import { getUserLevelProgress } from '../../utils/progressCalculator'
import { summarizeReadingProgress } from '../../utils/storyProgress'
import WaveXPBadge from '../common/WaveXPBadge'
import KandoSlimeLogo from '../mascot/KandoSlimeLogo'
import JellyStreakBadge from '../streak/JellyStreakBadge'
import DailyGoal from './DailyGoal'
import StreakCard from './StreakCard'
import './dashboard-home.css'

const LevelProgressCard = lazyWithRetry(() => import('../levels/LevelProgressCard'))
const PracticeBoard = lazyWithRetry(() => import('./PracticeBoard'))
const ProgressChart = lazyWithRetry(() => import('./ProgressChart'))
const StudyProgressAnalytics = lazyWithRetry(() => import('./StudyProgressAnalytics'))
const LearningInsightsCard = lazyWithRetry(() => import('./LearningInsightsCard'))

const COMPANION_TIPS = [
  { ja: 'がんばって！', note: 'Short daily sessions build lasting memory.' },
  { ja: '一歩ずつ！', note: 'Read one short story aloud today.' },
  { ja: '復習タイム！', note: 'Timely SRS reviews lock new words in.' },
]

const CORE_LAUNCH_IDS = ['kana', 'reading', 'grammar', 'speech']

// Defer below-the-fold heavy analytics bundles until scrolled near.
function DeferredSection({ children, delay = 400 }) {
  const anchor = React.useRef(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setVisible(true)
      },
      { rootMargin: '200px' },
    )
    if (anchor.current) observer.observe(anchor.current)
    const timer = delay ? setTimeout(() => setVisible(true), delay) : undefined
    return () => {
      observer.disconnect()
      if (timer) clearTimeout(timer)
    }
  }, [delay])

  return visible ? (
    <React.Suspense fallback={<div className="card p-5 animate-pulse h-36" />}>
      {children}
    </React.Suspense>
  ) : (
    <div ref={anchor} aria-hidden="true" className="min-h-12" />
  )
}

function StatValue({ value, loading }) {
  if (loading && value === 0) {
    return <div className="h-7 w-10 rounded-lg animate-pulse bg-muted" />
  }
  return (
    <motion.span
      key={value}
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: 'spring', stiffness: 320, damping: 22 }}
      className="text-2xl font-bold text-foreground tabular-nums"
    >
      {value}
    </motion.span>
  )
}

function SectionTile({ section, index, stats, displayLanguage }) {
  const navigate = useNavigate()
  const tint = TINTS[section.tint] || TINTS.blue
  const Icon = section.icon
  const statValue = section.statKey ? stats[section.statKey] : undefined
  const isUrgent = Boolean(section.urgent && statValue > 0)
  const label = resolveT('nav.' + section.id, displayLanguage, section.label)

  return (
    <motion.button
      type="button"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: Math.min(0.16, 0.03 * index) }}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.985 }}
      onClick={() => navigate(section.path)}
      className={`card h-full text-left p-4 flex flex-col justify-between gap-3 transition-all group ${tint.hoverBorder} hover:shadow-card-md cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary`}
    >
      <div className="space-y-2.5 w-full">
        <div className="flex items-center justify-between w-full">
          <div className={`icon-badge w-9 h-9 ${tint.iconBg} transition-transform duration-200 group-hover:scale-105`}>
            <Icon className={`w-4 h-4 ${tint.iconText}`} />
          </div>
          <ChevronRight className="w-4 h-4 text-muted-foreground/40 group-hover:text-foreground group-hover:translate-x-0.5 transition-all" />
        </div>
        <div className="min-w-0 w-full">
          <p className="text-sm font-semibold text-foreground truncate">{label}</p>
          <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{section.description}</p>
        </div>
      </div>
      <span
        className={`inline-flex items-center gap-1 self-start text-2xs font-semibold px-2.5 py-0.5 rounded-full tabular-nums ${
          isUrgent
            ? 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20'
            : `${tint.iconBg} ${tint.iconText}`
        }`}
      >
        {statValue !== undefined
          ? `${statValue} ${section.statLabel}`
          : resolveT('common.practice', displayLanguage, 'Practice')}
      </span>
    </motion.button>
  )
}

function scrollToSection(id) {
  if (typeof document === 'undefined') return
  const el = document.getElementById(id)
  if (!el) return
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  el.focus({ preventScroll: true })
  el.scrollIntoView?.({ behavior: reduced ? 'instant' : 'smooth', block: 'start' })
}

function moveAnalyticsFocus(event) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  const tabs = Array.from(event.currentTarget.querySelectorAll('[role="tab"]'))
  const index = tabs.indexOf(event.target)
  if (index < 0) return
  const direction = getComputedStyle(event.currentTarget).direction === 'rtl' ? -1 : 1
  const next = {
    ArrowRight: index + direction,
    ArrowLeft: index - direction,
    Home: 0,
    End: tabs.length - 1,
  }[event.key]
  if (typeof next !== 'number') return
  event.preventDefault()
  const tab = tabs[(next + tabs.length) % tabs.length]
  tab.focus()
  tab.click()
}

export default function Dashboard() {
  const { profile, user } = useAuthStore(
    useShallow(({ profile, user }) => ({ profile, user })),
  )
  const navigate = useNavigate()
  const { t } = useI18n()
  const displayLanguage = useSettingsStore((s) => s.displayLanguage)

  const {
    totalXP,
    streak,
    jlptLevel,
    kanjiLearned,
    vocabLearned,
    kanaLearned,
    srsReviewsDue,
    initialized,
    summaryFailed,
    initializeProgress,
    loading,
    isStreakFrozen,
    checkAndMaintainStreak,
  } = useProgressStore(
    useShallow((s) => ({
      totalXP: s.totalXP,
      streak: s.streak,
      jlptLevel: s.jlptLevel,
      kanjiLearned: s.kanjiLearned,
      vocabLearned: s.vocabLearned,
      kanaLearned: s.kanaLearned,
      srsReviewsDue: s.srsReviewsDue,
      initialized: s.initialized,
      summaryFailed: s.summaryFailed,
      initializeProgress: s.initializeProgress,
      loading: s.loading,
      isStreakFrozen: s.isStreakFrozen,
      checkAndMaintainStreak: s.checkAndMaintainStreak,
    })),
  )

  const [practice, setPractice] = useState(false)
  const practiceTrigger = React.useRef(null)
  const restorePracticeFocus = React.useRef(false)
  useEffect(() => {
    if (!practice && restorePracticeFocus.current) {
      restorePracticeFocus.current = false
      practiceTrigger.current?.focus({ preventScroll: true })
    }
  }, [practice])
  const [tipIndex, setTipIndex] = useState(0)
  const [analyticsTab, setAnalyticsTab] = useState('chart')

  const rawProgressMap = useReadingStore((s) => s.progressMap)
  const progressMap = useMemo(() => rawProgressMap || {}, [rawProgressMap])
  const loadAllReadingProgress = useReadingStore((s) => s.loadAllProgress)
  const { unlocked: unlockedLevelList } = useStudyLevel()
  const { stories: availableStories } = useReadingStories(unlockedLevelList)
  const storySummary = useMemo(
    () => summarizeReadingProgress(progressMap, availableStories),
    [progressMap, availableStories],
  )
  const completedStories = storySummary.completedCount

  const currentLevel =
    profile?.studyLevel || jlptLevel || profile?.currentLevel || profile?.current_level || 'N5'
  const currentStreak = streak ?? profile?.streakDays ?? profile?.streak_days ?? 0
  const currentXP = totalXP ?? profile?.xpPoints ?? profile?.xp_points ?? 0
  const displayName =
    profile?.displayName || profile?.display_name || profile?.username || 'Learner'
  const levelProgress = getUserLevelProgress(currentXP)

  useEffect(() => {
    loadAllReadingProgress?.(!!user?.id)
  }, [user?.id, loadAllReadingProgress])

  useEffect(() => {
    if (!user) checkAndMaintainStreak?.()
  }, [user, checkAndMaintainStreak])

  useEffect(() => {
    if (!user || !initialized || summaryFailed || typeof requestAnimationFrame !== 'function') return
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => dashboardPainted(post))
    })
    return () => cancelAnimationFrame(frame)
  }, [user, initialized, summaryFailed])

  if (user && (!initialized || summaryFailed)) {
    if (summaryFailed && !loading) {
      return (
        <div role="alert" className="card p-6 max-w-lg mx-auto my-8 space-y-3">
          <p className="text-sm font-medium text-foreground">
            {t('common.error', 'Could not load your progress.')}
          </p>
          <button
            type="button"
            onClick={() => initializeProgress(user.id, profile)}
            className="btn-3d-primary px-4 py-2 rounded-xl text-sm font-semibold"
          >
            {t('common.retry', 'Try again')}
          </button>
        </div>
      )
    }
    return (
      <div role="status" className="card p-6 max-w-lg mx-auto my-8 animate-pulse text-sm text-muted-foreground">
        {t('common.loading', 'Loading progress…')}
      </div>
    )
  }

  const getTimeGreeting = () => {
    const hour = new Date().getHours()
    if (hour < 12) {
      return {
        text: 'おはようございます',
        sub: t('dashboard.greeting_morning', displayLanguage, 'Good Morning'),
        Icon: Sunrise,
      }
    }
    if (hour < 18) {
      return {
        text: 'こんにちは',
        sub: t('dashboard.greeting_afternoon', displayLanguage, 'Good Afternoon'),
        Icon: Sun,
      }
    }
    return {
      text: 'こんばんは',
      sub: t('dashboard.greeting_evening', displayLanguage, 'Good Evening'),
      Icon: Moon,
    }
  }

  const greeting = getTimeGreeting()
  const GreetingIcon = greeting.Icon
  const nextAction = getNextAction({
    srsDue: srsReviewsDue,
    completedStories,
    kanjiLearned,
    vocabLearned,
    kanaLearned,
    xp: currentXP,
  })
  const stats = {
    lessonsCompleted: completedStories,
    kanjiLearned,
    vocabLearned,
    srsReviewsDue,
    kanaLearned,
  }

  const statDefs = [
    {
      label: t('dashboard.lessons_done', displayLanguage, 'Stories Completed'),
      key: 'lessonsCompleted',
      icon: BookOpen,
      tint: 'blue',
      path: '/reading',
    },
    {
      label: t('dashboard.kanji_learned', displayLanguage, 'Kanji Learned'),
      key: 'kanjiLearned',
      icon: Languages,
      tint: 'cyan',
      path: '/kanji',
    },
    {
      label: t('dashboard.vocab_learned', displayLanguage, 'Vocabulary'),
      key: 'vocabLearned',
      icon: Layers,
      tint: 'emerald',
      path: '/vocabulary',
    },
    {
      label: t('dashboard.reviews_waiting', displayLanguage, 'Reviews Due'),
      key: 'srsReviewsDue',
      icon: RefreshCw,
      tint: 'orange',
      path: '/review',
      highlightWhenPositive: true,
    },
  ]

  const coreLaunchSections = CORE_LAUNCH_IDS.map((id) => getSection(id)).filter(Boolean)
  const activeTip = COMPANION_TIPS[tipIndex]

  return (
    <div className="kd-home max-w-6xl mx-auto space-y-5 pb-8">
      {/* ── Focused Study Studio Hero ── */}
      <motion.section
        initial={false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="relative overflow-hidden rounded-2xl p-5 sm:p-6 text-white bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 border border-indigo-500/20 shadow-card-lg"
      >
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute -top-24 -right-20 w-72 h-72 rounded-full bg-indigo-500/15 blur-3xl" />
          <div className="absolute -bottom-24 left-1/3 w-64 h-64 rounded-full bg-cyan-500/10 blur-3xl" />
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          {/* Left: Greeting & Next Action */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-xs font-medium text-indigo-200/90 mb-1">
              <GreetingIcon className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span className="font-jp tracking-wide text-white/95" lang="ja">
                {greeting.text}
              </span>
              <span className="text-white/30" aria-hidden="true">
                /
              </span>
              <span>{greeting.sub}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white truncate">
              {displayName}!
            </h1>

            <div className="flex items-center gap-2 mt-3 flex-wrap">
              <button
                type="button"
                onClick={() => scrollToSection('level-progress-section')}
                className="bg-white/15 hover:bg-white/25 backdrop-blur-md px-3 py-1 rounded-full text-xs font-semibold flex items-center gap-1.5 border border-white/15 text-white tabular-nums transition-colors cursor-pointer"
              >
                <GraduationCap className="w-3.5 h-3.5 text-amber-300" />
                <span>
                  {currentLevel} · Lv.{levelProgress.level}
                </span>
              </button>

              <JellyStreakBadge
                streak={currentStreak}
                isFrozen={isStreakFrozen}
                size="sm"
                variant="glass"
              />

              <WaveXPBadge xp={currentXP} size="sm" variant="glass" />
            </div>

            <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-3">
              <motion.button
                type="button"
                data-testid="next-action"
                whileHover={{ scale: 1.015 }}
                whileTap={{ scale: 0.985 }}
                onClick={() => navigate(nextAction.path)}
                className="w-full sm:w-auto sm:min-w-[300px] bg-white text-slate-900 hover:bg-slate-100 rounded-2xl py-2.5 px-3.5 sm:py-3 sm:px-4 flex items-center justify-between gap-2.5 sm:gap-4 shadow-lg shadow-black/20 transition-colors cursor-pointer text-left focus:outline-none focus-visible:ring-4 focus-visible:ring-cyan-300/60"
              >
                <span className="min-w-0">
                  <span className="block text-2xs font-bold uppercase tracking-wider text-primary">
                    {t('dashboard.next_up', displayLanguage, 'Next up')} · ~{nextAction.minutes}{' '}
                    {t('dashboard.minutes_short', displayLanguage, 'min')}
                  </span>
                  <span className="block text-sm sm:text-base font-bold truncate">
                    {nextAction.titleParams
                      ? t(nextAction.titleKey, displayLanguage, nextAction.titleParams, nextAction.title)
                      : t(nextAction.titleKey, displayLanguage, nextAction.title)}
                  </span>
                  <span className="block text-xs text-slate-600 line-clamp-2 sm:truncate">
                    {t(nextAction.hintKey, displayLanguage, nextAction.hint)}
                  </span>
                </span>
                <span className="shrink-0 rounded-xl bg-primary text-white px-3 sm:px-3.5 py-2 text-xs sm:text-sm font-bold flex items-center gap-1.5">
                  {t('dashboard.start', displayLanguage, 'Start')}
                  <ArrowRight className="w-4 h-4" />
                </span>
              </motion.button>

              <button
                type="button"
                ref={practiceTrigger}
                aria-haspopup="dialog"
                onClick={() => setPractice(true)}
                className="px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white border border-white/15 text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer shrink-0"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>Practice board · {currentLevel}</span>
              </button>
            </div>
          </div>

          {/* Right: Clean Companion & Level Progress */}
          <div className="flex flex-col gap-3 p-4 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 shrink-0 lg:w-[272px]">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setTipIndex((i) => (i + 1) % COMPANION_TIPS.length)}
                className="shrink-0 rounded-xl p-1 hover:bg-white/10 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300"
                aria-label="Cycle Kando companion study tip"
                title="Tap Kando for a study tip"
              >
                <motion.div
                  key={tipIndex}
                  animate={{ y: [0, -3, 0] }}
                  transition={{ duration: 0.4, ease: 'easeOut' }}
                >
                  <KandoSlimeLogo size={52} animated />
                </motion.div>
              </button>

              <div className="min-w-0 flex-1" aria-live="polite" aria-atomic="true">
                <p className="font-jp text-sm font-bold text-amber-200 truncate" lang="ja">
                  {activeTip.ja}
                </p>
                <p className="text-xs text-indigo-100/90 leading-snug mt-0.5">
                  {activeTip.note}
                </p>
              </div>
            </div>

            <div className="space-y-1.5 pt-2.5 border-t border-white/15">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-white/95">
                  {t('dashboard.level_label', displayLanguage, { level: levelProgress.level }, `Level ${levelProgress.level}`)}
                </span>
                <span className="font-mono font-bold text-cyan-300 tabular-nums">
                  {levelProgress.percent}%
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-white/15 overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${Math.max(4, levelProgress.percent)}%` }}
                  transition={{ duration: 0.65, ease: 'easeOut' }}
                  className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-sky-300"
                />
              </div>
              <p className="text-2xs text-indigo-200/90 tabular-nums">
                {t(
                  'dashboard.wave_xp_to_next',
                  displayLanguage,
                  { xp: levelProgress.xpToNext, next: levelProgress.level + 1 },
                  `${levelProgress.xpToNext} Wave XP to Level ${levelProgress.level + 1}`,
                )}
              </p>
            </div>
          </div>
        </div>
      </motion.section>

      {practice && (
        <React.Suspense fallback={<div className="card p-4 text-sm text-muted-foreground">Opening practice…</div>}>
          <PracticeBoard level={currentLevel} close={() => {
            restorePracticeFocus.current = true
            setPractice(false)
          }} />
        </React.Suspense>
      )}

      {/* ── Interactive KPI Row ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {statDefs.map((stat, i) => {
          const tint = TINTS[stat.tint]
          const value = stats[stat.key]
          const urgent = Boolean(stat.highlightWhenPositive && value > 0)
          return (
            <motion.button
              key={stat.key}
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.03 * i }}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.985 }}
              onClick={() => navigate(stat.path)}
              className={`card p-4 text-left transition-all cursor-pointer group hover:shadow-card-md focus:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                urgent ? 'border-orange-500/40 bg-orange-500/5' : tint.hoverBorder
              }`}
            >
              <div className="flex flex-col gap-2.5 w-full">
                <div className="flex items-center justify-between w-full">
                  <div className={`icon-badge w-8 h-8 ${tint.iconBg}`}>
                    <stat.icon className={`w-4 h-4 ${tint.iconText}`} />
                  </div>
                  <ChevronRight className="w-4 h-4 text-muted-foreground/40 group-hover:text-foreground group-hover:translate-x-0.5 transition-all" />
                </div>
                <div>
                  <StatValue value={value} loading={loading} />
                  <div className="text-xs font-medium mt-0.5 text-muted-foreground">
                    {stat.label}
                  </div>
                </div>
              </div>
            </motion.button>
          )
        })}
      </div>

      {/* ── Balanced Matrix: Streak & Study Level (Left) + Daily Goals (Right) ── */}
      <section
        id="habit-hub"
        aria-label={t('dashboard.daily_goals_title', displayLanguage, 'Daily Goals')}
        className="kd-home-scroll-anchor grid lg:grid-cols-12 gap-4 items-start"
      >
        <div className="lg:col-span-6 space-y-4">
          <StreakCard streak={currentStreak} />
          <div id="level-progress-section" tabIndex={-1} className="kd-home-scroll-anchor">
            <React.Suspense fallback={<div className="card p-5 animate-pulse h-36" />}>
              <LevelProgressCard />
            </React.Suspense>
          </div>
        </div>

        <div className="lg:col-span-6">
          <DailyGoal />
        </div>
      </section>

      {/* ── Equal-Height Reading & Quiz Snapshot ── */}
      <section
        className="grid lg:grid-cols-2 gap-4 items-stretch"
        data-testid="story-progress-section"
      >
        <div className="card p-5 h-full flex flex-col justify-between gap-4">
          <div>
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-bold text-sm text-foreground">
                {t('dashboard.story_progress_title', displayLanguage, 'Story Progress')}
              </h3>
              <span className="text-xs text-muted-foreground tabular-nums" data-testid="stories-of-total">
                {t(
                  'dashboard.stories_of_total',
                  displayLanguage,
                  { done: storySummary.completedCount, total: storySummary.totalStories },
                  `${storySummary.completedCount} of ${storySummary.totalStories} stories completed`,
                )}
              </span>
            </div>
            <div className="h-2 rounded-full bg-muted overflow-hidden mb-3">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-sky-500 transition-all duration-500"
                style={{
                  width: `${storySummary.totalStories ? Math.round((storySummary.completedCount / storySummary.totalStories) * 100) : 0}%`,
                }}
              />
            </div>

            {storySummary.current ? (
              <button
                type="button"
                onClick={() => navigate(`/reading/${storySummary.current.story.id}`)}
                className="w-full text-left p-3 rounded-xl bg-muted/50 border border-border hover:border-primary/40 transition-colors cursor-pointer"
                data-testid="current-story"
              >
                <p className="text-2xs font-semibold text-muted-foreground mb-0.5">
                  {t('dashboard.currently_reading', displayLanguage, 'Currently reading')}
                </p>
                <p className="text-sm font-semibold text-foreground truncate">
                  {storySummary.current.story.englishTitle || storySummary.current.story.title}
                </p>
                <p className="text-2xs text-muted-foreground mt-0.5">
                  {storySummary.current.story.level} ·{' '}
                  {t(
                    'dashboard.sentence_progress',
                    displayLanguage,
                    {
                      current: storySummary.current.sentenceNumber,
                      total: storySummary.current.totalSentences,
                    },
                    `Sentence ${storySummary.current.sentenceNumber} of ${storySummary.current.totalSentences}`,
                  )}
                </p>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('/reading')}
                className="w-full text-left p-3 rounded-xl bg-muted/50 border border-border hover:border-primary/40 transition-colors text-xs font-semibold text-foreground cursor-pointer flex items-center justify-between"
              >
                <span>{t('dashboard.start_story', displayLanguage, 'Pick your first story')}</span>
                <ChevronRight className="w-4 h-4 text-muted-foreground" />
              </button>
            )}
          </div>

          {storySummary.recent.length > 0 && (
            <div className="pt-3 border-t border-border/60">
              <p className="text-2xs font-semibold text-muted-foreground mb-1.5">
                {t('dashboard.recently_completed', displayLanguage, 'Recently completed')}
              </p>
              <ul className="space-y-1">
                {storySummary.recent.slice(0, 2).map(({ story, score }) => (
                  <li key={story.id} className="flex items-center justify-between text-xs text-foreground">
                    <span className="truncate pr-2">{story.englishTitle || story.title}</span>
                    {score !== null && (
                      <span className="font-semibold text-muted-foreground tabular-nums">{score}%</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="card p-5 h-full flex flex-col justify-between gap-4" data-testid="quiz-performance">
          <div>
            <h3 className="font-bold text-sm text-foreground mb-3">
              {t('dashboard.quiz_performance', displayLanguage, 'Quiz Performance')}
            </h3>
            {storySummary.quizzesCompleted > 0 ? (
              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="p-3 rounded-xl bg-muted/50 border border-border">
                  <div className="text-xl font-bold text-foreground tabular-nums">
                    {storySummary.quizzesCompleted}
                  </div>
                  <div className="text-3xs text-muted-foreground mt-0.5">
                    {t('dashboard.quizzes_completed', displayLanguage, 'Quizzes completed')}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-muted/50 border border-border">
                  <div className="text-xl font-bold text-foreground tabular-nums">
                    {storySummary.avgScore ?? 0}%
                  </div>
                  <div className="text-3xs text-muted-foreground mt-0.5">
                    {t('dashboard.avg_score', displayLanguage, 'Average score')}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-muted/50 border border-border">
                  <div className="text-xl font-bold text-foreground tabular-nums">
                    {storySummary.bestScore ?? 0}%
                  </div>
                  <div className="text-3xs text-muted-foreground mt-0.5">
                    {t('dashboard.best_score', displayLanguage, 'Best score')}
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                {t('dashboard.no_quizzes', displayLanguage, 'Finish a story and its quiz to see your scores here.')}
              </p>
            )}
          </div>

          <div className="pt-3 border-t border-border/60" data-testid="dashboard-level-progress">
            <div className="flex items-center justify-between text-2xs text-muted-foreground mb-1.5">
              <span className="font-semibold">
                {t('dashboard.level_label', displayLanguage, { level: levelProgress.level }, `Level ${levelProgress.level}`)}
              </span>
              <span className="tabular-nums">
                {t(
                  'dashboard.wave_xp_to_next',
                  displayLanguage,
                  { xp: levelProgress.xpToNext, next: levelProgress.level + 1 },
                  `${levelProgress.xpToNext} Wave XP to Level ${levelProgress.level + 1}`,
                )}
              </span>
            </div>
            <div className="h-2 rounded-full bg-cyan-950/20 dark:bg-cyan-900/40 border border-cyan-500/20 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 to-sky-500 transition-all duration-500"
                style={{ width: `${levelProgress.percent}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* ── Analytics Workbench (1 Focused View at a Time) ── */}
      <DeferredSection delay={450}>
        <section id="analytics-studio" className="kd-home-scroll-anchor space-y-3" aria-label="Study Analytics">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-foreground">
              {t('nav.progress', displayLanguage, 'Progress & Stats')}
            </h2>
            <div className="grid grid-cols-3 sm:inline-flex items-stretch sm:items-center gap-1 rounded-xl bg-muted p-1 w-full sm:w-auto" role="tablist" aria-label="Analytics views" onKeyDown={moveAnalyticsFocus}>
              {[
                { id: 'chart', label: '14-Day Activity', Icon: BarChart3 },
                { id: 'insights', label: 'Learning Insights', Icon: Brain },
                { id: 'skills', label: 'Skills & JLPT', Icon: Activity },
              ].map(({ id, label, Icon }) => {
                const selected = analyticsTab === id
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    data-compact-control
                    id={'analytics-tab-' + id}
                    aria-controls="analytics-view"
                    tabIndex={selected ? 0 : -1}
                    aria-selected={selected}
                    onClick={() => setAnalyticsTab(id)}
                    className={`flex flex-col sm:inline-flex sm:flex-row items-center justify-center gap-1 sm:gap-1.5 rounded-lg px-2 py-2 sm:px-3 sm:py-1.5 text-2xs sm:text-xs font-semibold text-center leading-tight transition-colors cursor-pointer ${
                      selected
                        ? 'bg-surface text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{label}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div role="tabpanel" id="analytics-view" aria-labelledby={'analytics-tab-' + analyticsTab} tabIndex={0}>
            <React.Suspense fallback={<div className="card p-5 animate-pulse h-36" aria-busy="true" />}>
              {analyticsTab === 'chart' && <ProgressChart level={currentLevel} />}
              {analyticsTab === 'insights' && <LearningInsightsCard />}
              {analyticsTab === 'skills' && <StudyProgressAnalytics />}
            </React.Suspense>
          </div>
        </section>
      </DeferredSection>

      {/* ── Core Study Launchpad (Quick Access Row) ── */}
      <section className="space-y-3" aria-label="Core Study Tools">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-sm text-foreground">
            {t('nav.learn', displayLanguage, 'Learn')}
          </h2>
          <span className="text-xs text-muted-foreground">
            {t('dashboard.core_materials', displayLanguage, 'Core study material')}
          </span>
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 items-stretch">
          {coreLaunchSections.map((section, i) => (
            <SectionTile
              key={section.id}
              section={section}
              index={i}
              stats={stats}
              displayLanguage={displayLanguage}
            />
          ))}
        </div>
      </section>
    </div>
  )
}
