// src/pages/LandingPage.jsx
import React, { useState, useRef, useEffect } from 'react'
import { Link, useNavigate, Navigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  Sparkles, BookOpen, MessageCircle, RefreshCw, Languages,
  Award, ArrowRight, CheckCircle2, Volume2, VolumeX,
  ChevronRight, GraduationCap
} from 'lucide-react'
import { useAuthStore } from '../store/authStore'
import FirstLesson from '../components/landing/FirstLesson'
import { STORY_COUNT, WORD_COUNT } from '../data/contentCounts'
import ThemeToggle from '../components/ui/ThemeToggle'
import SakuraPetals2D from '../components/landing/SakuraPetals2D'
import AnimatedCharacterHero from '../components/landing/AnimatedCharacterHero'
import KandoSlimeLogo from '../components/mascot/KandoSlimeLogo'
import LearningJourneyPath from '../components/landing/LearningJourneyPath'
import JLPTLevelPicker from '../components/landing/JLPTLevelPicker'
import StatCounters from '../components/landing/StatCounters'
import {
  HEADLINE_CONTAINER,
  HEADLINE_ITEM,
  FADE_UP_SPRING,
} from '../constants/animations'
import { isSoundEnabled, toggleSound, playPop } from '../utils/soundEffects'
import SEO from '../components/common/SEO'
import '../components/landing/landingAnimations.css'


const FEATURES = [
  {
    icon: BookOpen,
    title: 'JLPT Graded Readers',
    titleJp: '多読・多聴',
    iconClass: 'bg-teal-500/10 text-teal-600 dark:text-teal-400 border-teal-500/20',
    desc: 'Read short stories from N5 to N1. Toggle furigana, look up words in context and test your understanding at the end of each story.',
    link: '#preview-reading',
    badge: `${STORY_COUNT} stories`,
  },
  {
    icon: MessageCircle,
    title: 'Conversation Practice',
    titleJp: '会話練習・道場',
    iconClass: 'bg-cyan-500/10 text-cyan-600 dark:text-cyan-400 border-cyan-500/20',
    desc: '49 real-world scenarios across dining, travel, shopping, and business keigo, plus an open Free Talk mode with real-time grammar feedback and natural voice pronunciation.',
    link: '#preview-conversation',
    badge: '49 Scenarios + Free Talk',
  },
  {
    icon: Sparkles,
    title: 'Kana Studio',
    titleJp: '仮名スタジオ',
    iconClass: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
    desc: 'Master Hiragana and Katakana from scratch with stroke order animations, audio pronunciation, mnemonic cards, and interactive rapid-fire quizzes.',
    link: '#preview-kana',
    badge: 'Beginner Ready',
  },
  {
    icon: RefreshCw,
    title: 'Spaced Repetition System',
    titleJp: 'SRS復習システム',
    iconClass: 'bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20',
    desc: 'Save vocabulary, kana and kanji to a personal deck. Each review helps schedule when you’ll see the card again.',
    link: '#preview-review',
    badge: 'SM-2 Algorithm',
  },
  {
    icon: Languages,
    title: 'Kanji & Grammar Guides',
    titleJp: '漢字・文法マスター',
    iconClass: 'bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20',
    desc: 'Deep dive into stroke order, radical breakdowns, onyomi/kunyomi readings, and grammatical sentence patterns organized systematically from N5 to N1.',
    link: '#curriculum',
    badge: 'N5 to N1 Comprehensive',
  },
  {
    icon: GraduationCap,
    title: 'Hana-sensei 3D Studio',
    titleJp: '花先生 3D教室',
    iconClass: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20',
    desc: 'An encouraging bilingual Japanese teacher who adapts explanations to your current JLPT level, celebrates study streaks, and guides you through complex grammar nuances.',
    link: '#preview-sensei',
    badge: 'Adaptive Coaching',
  },
]

export default function LandingPage() {
  const { user } = useAuthStore()
  const navigate = useNavigate()

  const [selectedLevel, setSelectedLevel] = useState('N5')
  const [isPlayingAudio, setIsPlayingAudio] = useState(false)
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled())
  const [audioNotice, setAudioNotice] = useState(false)
  const activeSpeech = useRef(null)

  useEffect(() => () => {
    if (activeSpeech.current) {
      activeSpeech.current = null
      window.speechSynthesis?.cancel()
    }
  }, [])

  // Instant redirect if user is already logged in (never flash landing hero)
  if (user) {
    return <Navigate to="/dashboard" replace />
  }

  const handleToggleSound = () => {
    const next = toggleSound()
    setSoundOn(next)
    if (next) playPop()
  }

  const speakJapanese = (text) => {
    if (!window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') {
      setAudioNotice(true)
      return
    }
    window.speechSynthesis.cancel()
    const utterance = new SpeechSynthesisUtterance(text)
    activeSpeech.current = utterance
    utterance.lang = 'ja-JP'
    utterance.rate = 0.85
    setAudioNotice(false)
    setIsPlayingAudio(true)
    const finish = (failed) => {
      if (activeSpeech.current !== utterance) return
      activeSpeech.current = null
      setIsPlayingAudio(false)
      setAudioNotice(failed)
    }
    utterance.onend = () => finish(false)
    utterance.onerror = () => finish(true)
    try { window.speechSynthesis.speak(utterance) } catch { finish(true) }
  }

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col selection:bg-red-500/20 selection:text-red-500 relative">
      <SEO
        title="Kando Japanese (感動) | Japanese practice for JLPT N5–N1"
        description="Comprehensive Japanese language learning platform from JLPT N5 to N1. Master Japanese with Hana-sensei, 250 graded stories, spaced repetition SRS, kana practice and kanji writing."
        path="/"
      />
      
      {/* ── Public Top Navigation Bar ────────────────────────────── */}
      <header className="sticky top-0 z-50 backdrop-blur-md bg-background/85 border-b border-border transition-colors">
        <div className="max-w-[1440px] 2xl:max-w-[1536px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 h-16 flex items-center justify-between gap-1">
          <Link to="/" className="flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-xl shrink-0">
            <KandoSlimeLogo size={32} animated showBlossom className="transition-transform group-hover:scale-105" />
            <div className="flex flex-col">
              <span className="font-bold text-sm sm:text-lg tracking-tight text-foreground whitespace-nowrap">
                Kando Japanese
              </span>
              <span className="text-3xs text-muted-foreground -mt-1 font-medium font-jp tracking-wider whitespace-nowrap">
                感動 — 日本語学習
              </span>
            </div>
          </Link>

          <nav className="hidden lg:flex items-center gap-6 text-sm font-medium text-muted-foreground">
            <a href="#curriculum" className="hover:text-foreground transition-colors">JLPT Levels</a>
            <a href="#features" className="hover:text-foreground transition-colors">Features</a>
            <a href="#preview-reading" className="hover:text-foreground transition-colors">Graded Reader</a>
            <a href="#preview-kana" className="hover:text-foreground transition-colors">Kana Studio</a>
            <a href="#preview-conversation" className="hover:text-foreground transition-colors">Conversation</a>
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            {/* UI Sound FX Toggle (Muted by default) */}
            <button
              type="button"
              onClick={handleToggleSound}
              className="hidden sm:inline-flex p-2 rounded-xl text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              title={soundOn ? 'UI sound effects: ON (click to mute)' : 'UI sound effects: OFF (click to enable)'}
              aria-label={soundOn ? 'Mute UI sound effects' : 'Enable UI sound effects'}
            >
              {soundOn ? (
                <Volume2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              ) : (
                <VolumeX className="w-4 h-4 opacity-50" />
              )}
            </button>

            <ThemeToggle variant="cycle" />

            {user ? (
              <button
                type="button"
                onClick={() => { playPop(); navigate('/dashboard') }}
                className="btn-3d-primary py-2 px-3.5 sm:px-4 text-xs sm:text-sm font-bold rounded-xl flex items-center gap-1.5 shadow-sm"
              >
                <span>Go to Dashboard</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => { playPop(); navigate('/login') }}
                  className="hidden sm:inline-flex px-3.5 py-2 text-xs sm:text-sm font-medium text-muted-foreground hover:text-foreground hover:bg-muted rounded-xl transition-colors"
                >
                  Sign In
                </button>

                {/* Mobile Always-Visible Compact CTA */}
                <button
                  type="button"
                  onClick={() => { playPop(); navigate('/register') }}
                  className="sm:hidden btn-3d-primary py-1.5 px-3 text-xs font-bold rounded-xl flex items-center gap-1"
                >
                  <span>Get Started</span>
                  <ArrowRight className="w-3 h-3" />
                </button>

                {/* Desktop/Tablet Primary CTA */}
                <button
                  type="button"
                  onClick={() => { playPop(); navigate('/register') }}
                  className="hidden sm:inline-flex btn-3d-primary py-2 px-4 text-xs sm:text-sm font-semibold rounded-xl items-center gap-1.5"
                >
                  <span>Get Started Free</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* ── Main Content Area ────────────────────────────────────── */}
      <main className="flex-1">
        
        {/* ── Hero Section ─────── */}
        <section className="relative overflow-hidden pt-8 pb-12 md:pt-12 md:pb-16">
          
          {/* 2D Sakura Petals Drifting Across the Hero */}
          <SakuraPetals2D />

          <div className="max-w-[1440px] 2xl:max-w-[1536px] mx-auto px-4 sm:px-8 lg:px-12 xl:px-16 relative z-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
              
              {/* Left Column: High-contrast Typography & Clear CTAs */}
              <div className="lg:col-span-7 flex flex-col items-start text-left">
                
                <motion.div
                  initial="hidden"
                  animate="visible"
                  variants={HEADLINE_CONTAINER}
                  className="w-full"
                >
                  {/* Structured Eyebrow Tag */}
                  <motion.div
                    variants={HEADLINE_ITEM}
                    className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-muted border border-border text-muted-foreground text-xs font-semibold mb-5"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-primary" aria-hidden="true" />
                    <span>Japanese practice · JLPT N5–N1</span>
                  </motion.div>

                  {/* Primary Headline */}
                  <h1 className="mb-6">
                    <motion.span
                      variants={HEADLINE_ITEM}
                      className="block text-4xl sm:text-5xl xl:text-6xl font-extrabold tracking-tight leading-[1.1] text-foreground"
                    >
                      Learn Japanese.{' '}
                      <span className="block text-primary">
                        Live the Language.
                      </span>
                    </motion.span>
                  </h1>

                  {/* Concise Pedagogical Overview */}
                  <motion.p
                    variants={FADE_UP_SPRING}
                    className="text-base sm:text-lg text-muted-foreground leading-relaxed mb-6 max-w-xl"
                  >
                    Start with kana, read short stories and practice everyday conversations.
                    Build your own review deck from {WORD_COUNT.toLocaleString('en-US')} words across five levels.
                  </motion.p>
                </motion.div>

                {/* Primary CTA Buttons */}
                <div className="flex items-center gap-3 mb-6 w-full sm:w-auto">
                  {user ? (
                    <button
                      type="button"
                      onClick={() => { playPop(); navigate('/dashboard') }}
                      className="btn-3d-primary py-3 px-6 rounded-xl font-semibold text-sm sm:text-base flex items-center justify-center gap-2 w-full sm:w-auto"
                    >
                      <span>Continue to Your Dashboard</span>
                      <ArrowRight className="w-4 h-4 ml-1" />
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => { playPop(); navigate('/register') }}
                        aria-label="Start Learning Free - Get Started Free"
                        className="btn-3d-primary py-3 px-3 sm:px-7 rounded-xl font-semibold text-sm sm:text-base flex items-center justify-center gap-2 flex-1 sm:flex-none whitespace-nowrap"
                      >
                        <span>Get Started Free</span>
                        <ArrowRight className="w-4 h-4 ml-1" />
                      </button>
                      <button
                        type="button"
                        onClick={() => { playPop(); navigate('/login') }}
                        className="btn-3d-secondary py-3 px-3 sm:px-6 rounded-xl font-semibold text-sm sm:text-base flex items-center justify-center gap-2 flex-1 sm:flex-none whitespace-nowrap"
                      >
                        <span>Sign In</span>
                      </button>
                    </>
                  )}
                </div>

                <FirstLesson onSpeak={speakJapanese} />
                <div className="flex flex-wrap items-center gap-4 text-sm mt-5">
                  <a href="#preview-reading" className="inline-flex items-center gap-1.5 text-primary font-semibold hover:underline">
                    <BookOpen className="w-4 h-4" /> Preview a story
                  </a>
                  <a href="#preview-kana" className="inline-flex items-center gap-1.5 text-primary font-semibold hover:underline">
                    <Sparkles className="w-4 h-4" /> Try Kana Studio
                  </a>
                </div>
                {audioNotice && <p role="status" className="text-sm mt-2 text-muted-foreground">Japanese audio is unavailable on this device. You can still use the readings.</p>}
              </div>

              {/* Right Column: Prominent 2D Animated Hana-sensei Character Stage */}
              <div className="lg:col-span-5 flex flex-col items-center justify-center">
                <AnimatedCharacterHero
                  onSpeak={speakJapanese}
                  isSpeaking={isPlayingAudio}
                />
              </div>

            </div>
          </div>
        </section>

        {/* ── JLPT Curriculum & Interactive Showcase ──────────────── */}
        <JLPTLevelPicker
          selectedLevel={selectedLevel}
          onSelectLevel={setSelectedLevel}
          speakJapanese={speakJapanese}
          isPlayingAudio={isPlayingAudio}
        />

        {/* ── Complete Connected Learning Journey Roadmap ─────────── */}
        <LearningJourneyPath />

        {/* ── Authentic Curriculum Benchmarks ─────────────────────── */}
        <StatCounters />

        {/* ── Feature Highlights Grid ──────────────────────────────── */}
        <section id="features" className="py-16 md:py-24">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-2xl mx-auto mb-14">
              <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-primary mb-2.5">
                <span>Modern Japanese Learning Stack</span>
              </div>
              <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground">
                Tools to Help You Build Japanese Fluency
              </h2>
              <p className="text-muted-foreground text-sm sm:text-base mt-3 leading-relaxed">
                Built from the ground up combining linguistic science, spaced repetition, and modern web performance.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {FEATURES.map((feat, idx) => {
                const Icon = feat.icon
                return (
                  <div
                    key={idx}
                    className="card p-6 rounded-2xl border border-border hover:border-foreground/20 hover:shadow-card-md transition-all flex flex-col justify-between group"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-4">
                        <div className={`w-10 h-10 rounded-xl border ${feat.iconClass} flex items-center justify-center`}>
                          <Icon className="w-5 h-5" />
                        </div>
                        <span className="text-2xs font-medium px-2.5 py-0.5 rounded-full bg-surface-muted text-muted-foreground border border-border">
                          {feat.badge}
                        </span>
                      </div>

                      <div className="flex items-baseline gap-2 mb-2">
                        <h3 className="font-bold text-base text-foreground group-hover:text-primary transition-colors">
                          {feat.title}
                        </h3>
                        <span className="text-xs text-muted-foreground font-jp">
                          {feat.titleJp}
                        </span>
                      </div>

                      <p className="text-sm text-muted-foreground leading-relaxed mb-5">
                        {feat.desc}
                      </p>
                    </div>

                    <a
                      href={feat.link}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                    >
                      <span>View preview</span>
                      <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                    </a>
                  </div>
                )
              })}
            </div>
          </div>
        </section>

        {/* ── Ready to Start Learning CTA Banner ───────────────────── */}
        <section className="py-16 bg-surface-muted/40 border-t border-border">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <div className="card p-8 sm:p-12 rounded-2xl border border-border shadow-card-md relative overflow-hidden bg-surface">
              <div className="relative z-10 max-w-xl mx-auto">
                <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center mx-auto mb-5">
                  <Award className="w-6 h-6" />
                </div>

                <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground mb-3">
                  Start Your Japanese Journey Today
                </h2>
                
                <p className="text-muted-foreground text-sm sm:text-base mb-8 leading-relaxed">
                  Create your free account to track study streaks, save vocabulary to your SRS review deck,
                  and practice conversation with live contextual guidance.
                </p>

                <div className="flex flex-wrap items-center justify-center gap-3">
                  {user ? (
                    <button
                      type="button"
                      onClick={() => { playPop(); navigate('/dashboard') }}
                      className="btn-3d-primary py-3 px-3 sm:px-7 rounded-xl font-semibold text-sm sm:text-base flex items-center gap-2"
                    >
                      <span>Go to Dashboard</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => { playPop(); navigate('/register') }}
                        className="btn-3d-primary py-3 px-3 sm:px-7 rounded-xl font-semibold text-sm sm:text-base flex items-center gap-2"
                      >
                        <span>Get Started Free</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => { playPop(); navigate('/login') }}
                        className="btn-3d-secondary py-3 px-3 sm:px-6 rounded-xl font-semibold text-sm sm:text-base"
                      >
                        Sign In
                      </button>
                    </>
                  )}
                </div>

                <div className="mt-8 flex flex-wrap items-center justify-center gap-6 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    <span>Free to start</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    <span>Guest reading available</span>
                  </span>
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    <span>No credit card required</span>
                  </span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* ── Public Footer ────────────────────────────────────────── */}
      <footer className="border-t border-border bg-surface/80 py-12 text-sm text-muted-foreground">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-8">
            <div>
              <h4 className="font-bold text-foreground mb-3 text-xs uppercase tracking-wider">Learning</h4>
              <ul className="space-y-2 text-xs">
                <li><a href="#preview-reading" className="hover:text-foreground transition-colors">Graded Reader</a></li>
                <li><a href="#preview-kana" className="hover:text-foreground transition-colors">Kana Studio</a></li>
                <li><a href="#preview-conversation" className="hover:text-foreground transition-colors">Conversation Practice</a></li>
                <li><a href="#curriculum" className="hover:text-foreground transition-colors">Kanji Library</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold text-foreground mb-3 text-xs uppercase tracking-wider">Practice</h4>
              <ul className="space-y-2 text-xs">
                <li><a href="#preview-review" className="hover:text-foreground transition-colors">SRS Flashcards</a></li>
                <li><a href="#preview-reading" className="hover:text-foreground transition-colors">Reading practice</a></li>
                <li><a href="#curriculum" className="hover:text-foreground transition-colors">Grammar Guide</a></li>
                <li><a href="#preview-sensei" className="hover:text-foreground transition-colors">Hana-sensei 3D</a></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold text-foreground mb-3 text-xs uppercase tracking-wider">JLPT Levels</h4>
              <ul className="space-y-2 text-xs">
                <li><span className="text-muted-foreground">N5 · Beginner Foundations</span></li>
                <li><span className="text-muted-foreground">N4 · Elementary</span></li>
                <li><span className="text-muted-foreground">N3 · Intermediate</span></li>
                <li><span className="text-muted-foreground">N2 · Advanced Fluency</span></li>
                <li><span className="text-muted-foreground">N1 · Full Mastery</span></li>
              </ul>
            </div>
            <div>
              <h4 className="font-bold text-foreground mb-3 text-xs uppercase tracking-wider">Account</h4>
              <ul className="space-y-2 text-xs">
                <li><Link to="/register" className="hover:text-foreground transition-colors">Sign Up</Link></li>
                <li><Link to="/login" className="hover:text-foreground transition-colors">Log In</Link></li>
                <li><Link to="/reset-password" className="hover:text-foreground transition-colors">Reset Password</Link></li>
                <li><Link to="/settings" className="hover:text-foreground transition-colors">Preferences</Link></li>
              </ul>
            </div>
          </div>

          <div className="pt-8 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-2">
              <span className="font-bold text-foreground">Kando Japanese</span>
              <span>•</span>
              <span>© {new Date().getFullYear()} All rights reserved.</span>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-4 text-muted-foreground">
              <Link to="/about" className="hover:text-foreground transition-colors">About</Link>
              <Link to="/privacy" className="hover:text-foreground transition-colors">Privacy Policy</Link>
              <Link to="/terms" className="hover:text-foreground transition-colors">Terms</Link>
              <Link to="/credits" className="hover:text-foreground transition-colors">Credits</Link>
              <Link to="/contact" className="hover:text-foreground transition-colors">Contact</Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
