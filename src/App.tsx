// src/App.jsx
import React, { useEffect, Suspense } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { ErrorBoundary } from 'react-error-boundary'
import { useAuthStore } from './store/authStore'
import { useLocaleDataStore } from './i18n'
import AuthGuard from './components/auth/AuthGuard'
import Layout from './components/layout/Layout'
import { RouteErrorFallback, RouteLoadingFallback } from './components/common/RouteErrorBoundary'
import { lazyWithRetry } from './utils/lazyWithRetry'
import UpdatePrompt from './components/pwa/UpdatePrompt'
import InstallBanner from './components/pwa/InstallBanner'

// ── Direct / Eager learning pages (instant, zero-waterfall text-first reading) ──

// lazyWithRetry (src/utils/lazyWithRetry.js) retries a failed chunk once, then shows the translated "new version available" prompt

// ── Route-level code-split pages (loaded on demand with auto-retry) ─────────────
const Pictures = lazyWithRetry(() => import('./features/pictures/Pictures'))
const GuestStudy = lazyWithRetry(() => import('./pages/GuestStudy'))
const LoginPage         = lazyWithRetry(() => import('./components/auth/LoginPage'))
const RegisterPage      = lazyWithRetry(() => import('./components/auth/RegisterPage'))
const ResetPasswordPage = lazyWithRetry(() => import('./pages/ResetPasswordPage'))
const loadDashboard = () => import('./components/dashboard/Dashboard')
const Dashboard         = lazyWithRetry(loadDashboard)
if (typeof window !== 'undefined' && window.location.pathname === '/dashboard') {
  void loadDashboard().catch(() => undefined)
}
const GrammarPage       = lazyWithRetry(() => import('./pages/GrammarPage'))
const KanjiPage         = lazyWithRetry(() => import('./pages/KanjiPage'))
const KanjiStudy        = lazyWithRetry(() => import('./components/kanji/KanjiStudy'))
const SenseiPage        = lazyWithRetry(() => import('./pages/SenseiPage'))
const SRSReview         = lazyWithRetry(() => import('./components/srs/SRSReview'))
const VocabUnitsPage    = lazyWithRetry(() => import('./pages/VocabUnitsPage'))
const ProfilePage       = lazyWithRetry(() => import('./pages/ProfilePage'))
const UserProfilePage   = lazyWithRetry(() => import('./pages/UserProfilePage'))
const PeoplePage        = lazyWithRetry(() => import('./pages/PeoplePage'))
const SpeechPage        = lazyWithRetry(() => import('./pages/SpeechPage'))
const SettingsPage      = lazyWithRetry(() => import('./pages/SettingsPage'))
const AchievementsPage  = lazyWithRetry(() => import('./pages/AchievementsPage'))
const LeaguePage       = lazyWithRetry(() => import('./pages/LeaguePage'))
const KanaPage          = lazyWithRetry(() => import('./pages/KanaPage'))
const DictionaryPage    = lazyWithRetry(() => import('./pages/DictionaryPage.jsx'))
const loadListeningPage = () => import('./pages/ListeningPage')
const ListeningPage     = lazyWithRetry(loadListeningPage)

// On direct entry, fetch the route in parallel with locale and session initialization.
// AuthGuard still controls rendering and lazyWithRetry handles chunk failures.
if (typeof window !== 'undefined' && /^\/(listening|choukai)\/?$/.test(window.location.pathname)) {
  void loadListeningPage().catch(() => undefined)
}
const LandingPage       = lazyWithRetry(() => import('./pages/LandingPage'))
const ResearchPage      = lazyWithRetry(() => import('./pages/ResearchPage'))
const AboutPage         = lazyWithRetry(() => import('./pages/AboutPage'))
const PrivacyPage       = lazyWithRetry(() => import('./pages/PrivacyPage'))
const TermsPage         = lazyWithRetry(() => import('./pages/TermsPage'))
const ReadingPage       = lazyWithRetry(() => import('./pages/ReadingPage'))
const CreditsPage       = lazyWithRetry(() => import('./pages/CreditsPage'))
// Dev-only living styleguide: the condition is a build-time constant, so the
// page and its route are removed from production bundles entirely.
const StyleguidePage    = import.meta.env.DEV ? lazyWithRetry(() => import('./pages/StyleguidePage')) : null
const ContactPage       = lazyWithRetry(() => import('./pages/ContactPage'))
const ConversationPracticePage = lazyWithRetry(() => import('./pages/ConversationPracticePage'))
const MockExamPage             = lazyWithRetry(() => import('./pages/MockExamPage'))

function LazyRoute({ Component, message = 'Loading section...' }: { Component: React.ComponentType; message?: string }) {
  return (
    <ErrorBoundary FallbackComponent={RouteErrorFallback}>
      <Suspense fallback={<RouteLoadingFallback message={message} />}>
        <Component />
      </Suspense>
    </ErrorBoundary>
  )
}

function RootLandingRoute() {
  const { user, loading, initialized } = useAuthStore()
  if (user) {
    return <Navigate to="/dashboard" replace />
  }
  if (loading && !initialized) {
    return <RouteLoadingFallback message="Loading Kando Japanese..." />
  }
  return <LazyRoute Component={LandingPage} message="Loading Kando Japanese..." />
}

export default function App() {
  // Re-render the tree when lazily loaded locale strings arrive (non-hook t() callers rely on this).
  useLocaleDataStore((s) => s.version)

  useEffect(() => {
    const win = window as Window & { __dismissLoader?: () => void }
    if (typeof win.__dismissLoader === 'function') {
      win.__dismissLoader()
    }
  }, [])

  return (
    <>
    <Routes>
      {/* ── Public auth, trust & landing routes ── */}
      <Route path="/"               element={<RootLandingRoute />} />
      <Route path="/research"       element={<LazyRoute Component={ResearchPage} message="Loading research paper..." />} />
      <Route path="/whitepaper"     element={<Navigate to="/research" replace />} />
      <Route path="/about"          element={<LazyRoute Component={AboutPage} message="Loading about page..." />} />
      <Route path="/pictures" element={<LazyRoute Component={Pictures} message="Opening picture practice…" />} />
      <Route path="/privacy"        element={<LazyRoute Component={PrivacyPage} message="Loading privacy policy..." />} />
      <Route path="/terms"          element={<LazyRoute Component={TermsPage} message="Loading terms of service..." />} />
      {import.meta.env.DEV && StyleguidePage && (
        <Route path="/styleguide" element={<LazyRoute Component={StyleguidePage} message="Loading styleguide..." />} />
      )}
      <Route path="/credits"        element={<LazyRoute Component={CreditsPage} message="Loading credits..." />} />
      <Route path="/contact"        element={<LazyRoute Component={ContactPage} message="Loading contact page..." />} />
      <Route path="/reset-password" element={<LazyRoute Component={ResetPasswordPage} message="Loading password reset..." />} />
      <Route path="/signup" element={<Navigate to="/register" replace />} />
      <Route path="/sign-up" element={<Navigate to="/register" replace />} />
      <Route path="/signin" element={<Navigate to="/login" replace />} />
      <Route path="/sign-in" element={<Navigate to="/login" replace />} />
      <Route element={<AuthGuard requireAuth={false} />}>
        <Route path="/guest" element={<LazyRoute Component={GuestStudy} message="Loading guest practice..." />} />
        <Route path="/login"          element={<LazyRoute Component={LoginPage} message="Loading sign-in..." />} />
        <Route path="/register"       element={<LazyRoute Component={RegisterPage} message="Loading registration..." />} />
      </Route>

      {/* ── Protected App Shell (requires Authentication) ── */}
      <Route element={<AuthGuard />}>
        <Route element={<Layout />}>
          <Route path="/dashboard"           element={<LazyRoute Component={Dashboard} message="Loading dashboard..." />} />
          <Route path="/reading"             element={<LazyRoute Component={ReadingPage} message="Loading Graded Reader..." />} />
          <Route path="/reading/:storyId"    element={<LazyRoute Component={ReadingPage} message="Loading Graded Reader..." />} />
          <Route path="/kana"                element={<LazyRoute Component={KanaPage} message="Loading Kana studio..." />} />
          <Route path="/grammar"             element={<LazyRoute Component={GrammarPage} message="Loading grammar..." />} />
          <Route path="/kanji"               element={<LazyRoute Component={KanjiPage} message="Loading kanji..." />} />
          <Route path="/kanji/:kanjiId"      element={<LazyRoute Component={KanjiStudy} message="Loading kanji details..." />} />
          <Route path="/dictionary"          element={<LazyRoute Component={DictionaryPage} message="Loading Japanese dictionary..." />} />
          <Route path="/listening"           element={<LazyRoute Component={ListeningPage} message="Loading Listening Dojo..." />} />
          <Route path="/mock-exam"           element={<LazyRoute Component={MockExamPage} message="Loading Mock Exam..." />} />
          <Route path="/choukai"             element={<Navigate to="/listening" replace />} />

          {/* Keep old lesson and quiz bookmarks working in the graded reader. */}
          <Route path="/lessons/*" element={<Navigate to="/reading" replace />} />
          <Route path="/quiz/*" element={<Navigate to="/reading" replace />} />

          {/* ── Legacy Drama redirect to Graded Reader ── */}
          <Route path="/drama/*"             element={<Navigate to="/reading" replace />} />
          <Route path="/drama"               element={<Navigate to="/reading" replace />} />

          {/* ── Chat & 3D Sensei ── */}
          <Route path="/sensei"              element={<LazyRoute Component={SenseiPage} message="Loading Sensei 3D Studio..." />} />
          <Route path="/conversation"        element={<LazyRoute Component={ConversationPracticePage} message="Loading conversation practice..." />} />
          <Route path="/chat"                element={<Navigate to="/conversation" replace />} />
          <Route path="/chat-dojo"           element={<Navigate to="/conversation" replace />} />
          <Route path="/chatbot"             element={<Navigate to="/conversation" replace />} />

          {/* ── SRS review ── */}
          <Route path="/review"              element={<LazyRoute Component={SRSReview} message="Loading SRS review..." />} />

          {/* ── Vocabulary (Unified Studio: Units + Interactive Mnemonics) ── */}
          <Route path="/vocabulary"          element={<LazyRoute Component={VocabUnitsPage} message="Loading vocabulary studio..." />} />
          <Route path="/vocabulary/:unitId"  element={<LazyRoute Component={VocabUnitsPage} message="Loading vocabulary unit..." />} />
          <Route path="/vocab-units"         element={<LazyRoute Component={VocabUnitsPage} message="Loading vocabulary units..." />} />
          <Route path="/vocab-units/:unitId" element={<LazyRoute Component={VocabUnitsPage} message="Loading vocabulary unit..." />} />
          <Route path="/flashcards"          element={<Navigate to="/vocabulary?tab=mnemonics&mode=picture-word" replace />} />

          {/* ── Profile ── */}
          <Route path="/profile"             element={<LazyRoute Component={ProfilePage} message="Loading profile..." />} />
          <Route path="/profile/:userId"     element={<LazyRoute Component={UserProfilePage} message="Loading user profile..." />} />
          <Route path="/people"              element={<LazyRoute Component={PeoplePage} message="Loading learners..." />} />

          {/* ── Other ── */}
          <Route path="/progress"            element={<Navigate to="/dashboard" replace />} />
          <Route path="/koe-lab"             element={<LazyRoute Component={SpeechPage} message="Loading Koe Lab..." />} />
          <Route path="/speech"              element={<Navigate to="/koe-lab" replace />} />
          <Route path="/settings"            element={<LazyRoute Component={SettingsPage} message="Loading settings..." />} />
          <Route path="/league"              element={<LazyRoute Component={LeaguePage} message="Loading leagues..." />} />
          <Route path="/achievements"        element={<LazyRoute Component={AchievementsPage} message="Loading achievements..." />} />
        </Route>
      </Route>

      {/* ── 404 fallback ── */}
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
    </Routes>
    <UpdatePrompt />
    <InstallBanner />
    </>
  )
}