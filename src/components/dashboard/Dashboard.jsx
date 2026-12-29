import './dashboard-home.css'
import { post } from '../../api/client'
import { useShallow } from 'zustand/react/shallow'
import { dashboardPainted } from '../../api/navigationTiming'
// src/components/dashboard/Dashboard.jsx
import React, { useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import { Sunrise, Sun, Moon, ArrowRight } from 'lucide-react'
import { useAuthStore } from '../../store/authStore'
import { useProgressStore } from '../../store/progressStore'
import { useReadingStore } from '../../store/readingStore'
import { useSettingsStore } from '../../store/settingsStore'
import { useI18n } from '../../i18n'
import { getUserLevelProgress } from '../../utils/progressCalculator'
import { getNextAction } from '../../utils/nextAction'
import { summarizeReadingProgress } from '../../utils/storyProgress'
import { useReadingStories } from '../../data/reading/loader'
import StreakCard from './StreakCard'
import { lazyWithRetry } from '../../utils/lazyWithRetry'
import DailyGoal from './DailyGoal'
import { useStudyLevel } from '../../hooks/useStudyLevel'

const LevelProgressCard = lazyWithRetry(() => import('../levels/LevelProgressCard'))
const PracticeBoard = lazyWithRetry(() => import('./PracticeBoard'))

export default function Dashboard() {
  const { profile, user } = useAuthStore(useShallow(({ profile, user }) => ({
    profile, user,
  })))
  const navigate = useNavigate()
  const { t } = useI18n()
  const dailyXP = useProgressStore(s=>s.dailyXP) ?? 0
  const xpGoal = useSettingsStore(s=>s.dailyGoal) || 50
  const displayLanguage = useSettingsStore((s) => s.displayLanguage)
  const {
    totalXP,
    streak,
    kanjiLearned,
    vocabLearned,
    kanaLearned,
    srsReviewsDue,
    initialized, summaryFailed, initializeProgress, loading,
    checkAndMaintainStreak,
  } = useProgressStore(useShallow(({ totalXP, streak, jlptLevel, kanjiLearned, vocabLearned, kanaLearned, srsReviewsDue, initialized, summaryFailed, initializeProgress, loading, isStreakFrozen, checkAndMaintainStreak }) => ({
    totalXP, streak, jlptLevel, kanjiLearned, vocabLearned, kanaLearned, srsReviewsDue, initialized, summaryFailed, initializeProgress, loading, isStreakFrozen, checkAndMaintainStreak,
  })))

  const dialog = React.useRef(null)
  const [tool,open] = React.useState(null)
  useEffect(() => { if (tool) dialog.current?.showModal?.() }, [tool])
  const [practice, setPractice] = React.useState(false)
  const rawProgressMap = useReadingStore((s) => s.progressMap)
  const progressMap = useMemo(() => rawProgressMap || {}, [rawProgressMap])
  const loadAllReadingProgress = useReadingStore((s) => s.loadAllProgress)
  const { unlocked: unlockedLevelList } = useStudyLevel()
  // Story totals only cover levels the user has unlocked, loaded on demand from static JSON.
  const { stories: availableStories } = useReadingStories(unlockedLevelList)
  const storySummary = useMemo(() => summarizeReadingProgress(progressMap, availableStories), [progressMap, availableStories])
  const completedStories = storySummary.completedCount

  const currentLevel = unlockedLevelList.at(-1) || 'N5'
  const currentStreak = streak ?? profile?.streakDays ?? profile?.streak_days ?? 0
  const currentXP = totalXP ?? profile?.xpPoints ?? profile?.xp_points ?? 0
  const displayName = profile?.displayName || profile?.display_name || profile?.username || 'Learner'
  const levelProgress = getUserLevelProgress(currentXP)

  // Reading progress must be loaded here too, otherwise the dashboard is wrong
  // after a refresh/login until the learner happens to open the Graded Reader.
  useEffect(() => {
    loadAllReadingProgress?.(!!user?.id,user?.id)
  }, [user?.id, loadAllReadingProgress])

  useEffect(() => {
    if (!user) checkAndMaintainStreak?.()
  }, [user, checkAndMaintainStreak])

  useEffect(() => {
    if (!user || !initialized || summaryFailed || typeof requestAnimationFrame !== 'function') return
    let frame = requestAnimationFrame(() => { frame = requestAnimationFrame(() => dashboardPainted(post)) })
    return () => cancelAnimationFrame(frame)
  }, [user, initialized, summaryFailed])

  if (user && (!initialized || summaryFailed)) {
    if (summaryFailed && !loading) {
      return (
        <div role="alert" className="p-6">
          <p>{t('common.error', 'Could not load your progress.')}</p>
          <button type="button" onClick={() => initializeProgress(user.id, profile)}>
            {t('common.retry', 'Try again')}
          </button>
        </div>
      )
    }
    return <div role="status" className="p-6 animate-pulse">{t('common.loading', 'Loading progress…')}</div>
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
  const nextAction = getNextAction({
    srsDue: srsReviewsDue,
    completedStories,
    kanjiLearned,
    vocabLearned,
    kanaLearned,
    xp: currentXP,
  })
  const actions = [['Kana Studio','/kana'],['Vocabulary','/vocabulary'],['Kanji','/kanji'],['Grammar','/grammar'],['Graded Reader','/reading'],['Review','/review']]
  return <div className="kd-home">
    <div className="kd-hero">
      <div className="min-w-0">
        <p>{currentLevel} · {currentXP} Wave XP · Today <span>{dailyXP}/{xpGoal} Wave XP</span></p>
        <h1 className="truncate">{greeting.text || 'Welcome back'}, {displayName}!</h1>
        <button onClick={()=>navigate(nextAction.path)}>{nextAction.title} <ArrowRight size={17}/></button>
      </div>
      <button className="kd-days" onClick={()=>open('Streak and daily goal')}>
        <b>{currentStreak}</b> Jelly Streak
      </button>
    </div>
    <div className="kd-metrics">
      <div data-testid="dashboard-level-progress"><b>Level {levelProgress.level}</b>{levelProgress.xpToNext} Wave XP to Level {levelProgress.level+1}</div>
      <div data-testid="stories-of-total"><b>{completedStories} of {storySummary.totalStories}</b>{' '}stories completed</div>
      <div data-testid="quiz-performance"><b>{storySummary.avgScore??0}%</b>Quizzes completed · {storySummary.quizzesCompleted}</div>
    </div>
    <div className="kd-links">
      {actions.map(([name,to])=><button key={to} onClick={()=>navigate(to)}>{name}</button>)}
    </div>
    <div className="kd-tools">
      <button onClick={()=>open('Study Level & Promotion')}>Study Level &amp; Promotion</button>
      <button onClick={()=>setPractice(true)}>Practice board · {currentLevel}</button>
    </div>
    {practice && <React.Suspense fallback={<p>Opening practice…</p>}>
      <PracticeBoard level={currentLevel} close={() => setPractice(false)} />
    </React.Suspense>}
    {tool && <dialog className="kd-details bg-background text-foreground" ref={dialog} onClose={()=>open(null)} aria-label={tool}>
      <button className="float-right p-3" onClick={()=>dialog.current.close()}>Close</button>
      <div className="clear-both"><React.Suspense fallback={<p>Loading…</p>}>
      {tool==='Study Level & Promotion'?<LevelProgressCard/>:<><StreakCard streak={currentStreak}/><DailyGoal/></>}
      </React.Suspense></div>
    </dialog>}
  </div>
}
