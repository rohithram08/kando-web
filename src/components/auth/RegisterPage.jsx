import React, { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { User, Mail, Lock, Eye, EyeOff, AlertCircle, CheckCircle2 } from 'lucide-react'
import { useAuthStore }  from '../../store/authStore'
import toast from 'react-hot-toast'
import KandoSlimeLogo from '../mascot/KandoSlimeLogo'
import SEO from '../common/SEO'

// ── Supported Native Languages (Duolingo-grade Course Architecture) ────────
const LANGUAGES = [
  { code: 'en',    label: 'English',    nativeLabel: 'English',          flag: '🇺🇸' },
  { code: 'es',    label: 'Spanish',    nativeLabel: 'Español',          flag: '🇪🇸' },
  { code: 'fr',    label: 'French',     nativeLabel: 'Français',         flag: '🇫🇷' },
  { code: 'de',    label: 'German',     nativeLabel: 'Deutsch',          flag: '🇩🇪' },
  { code: 'ta',    label: 'Tamil',      nativeLabel: 'தமிழ்',            flag: '🇮🇳' },
  { code: 'hi',    label: 'Hindi',      nativeLabel: 'हिंदी',            flag: '🇮🇳' },
  { code: 'pt',    label: 'Portuguese', nativeLabel: 'Português',        flag: '🇧🇷' },
  { code: 'ko',    label: 'Korean',     nativeLabel: '한국어',           flag: '🇰🇷' },
  { code: 'zh-CN', label: 'Chinese',    nativeLabel: '简体中文',         flag: '🇨🇳' },
  { code: 'id',    label: 'Indonesian', nativeLabel: 'Bahasa Indonesia', flag: '🇮🇩' },
  { code: 'vi',    label: 'Vietnamese', nativeLabel: 'Tiếng Việt',       flag: '🇻🇳' },
  { code: 'ru',    label: 'Russian',    nativeLabel: 'Русский',          flag: '🇷🇺' },
  { code: 'ar',    label: 'Arabic',     nativeLabel: 'العربية',          flag: '🇸🇦' },
]

const LEVELS = [
  { code: 'N5', label: 'N5 — Absolute Beginner', sub: 'Hiragana, basic greetings', emoji: '🌱', color: 'from-green-400 to-emerald-500'  },
  { code: 'N4', label: 'N4 — Elementary',         sub: 'Basic conversations',        emoji: '🌿', color: 'from-teal-400 to-cyan-500'      },
  { code: 'N3', label: 'N3 — Intermediate',        sub: '~650 kanji, daily topics',   emoji: '🌳', color: 'from-blue-400 to-indigo-500'    },
  { code: 'N2', label: 'N2 — Upper Intermediate',  sub: '~1000 kanji, complex texts', emoji: '🎋', color: 'from-purple-400 to-violet-500'  },
  { code: 'N1', label: 'N1 — Advanced',            sub: 'Near-native fluency',        emoji: '🎍', color: 'from-orange-400 to-red-500'     },
]

const STEP_LABELS = ['Account', 'Language', 'Level']

// ── Password strength ─────────────────────────────────────────
function getPasswordStrength(pw) {
  let score = 0
  if (pw.length >= 6)                        score++
  if (pw.length >= 10)                       score++
  if (/[A-Z]/.test(pw))                      score++
  if (/[0-9]/.test(pw))                      score++
  if (/[^A-Za-z0-9]/.test(pw))              score++
  if (score <= 1) return { label: 'Weak',   color: 'bg-red-500',    width: '20%'  }
  if (score <= 2) return { label: 'Fair',   color: 'bg-orange-400', width: '45%'  }
  if (score <= 3) return { label: 'Good',   color: 'bg-yellow-400', width: '65%'  }
  if (score <= 4) return { label: 'Strong', color: 'bg-green-400',  width: '85%'  }
  return                  { label: 'Very Strong', color: 'bg-emerald-500', width: '100%' }
}

// ─────────────────────────────────────────────────────────────
export default function RegisterPage() {
  const [step,    setStep]    = useState(1)
  const [loading, setLoading] = useState(false)
  const [errors,  setErrors]  = useState({})
  const [showPassword, setShowPassword] = useState(false)

  const [formData, setFormData] = useState({
    learnerType: 'private', adultConfirmed: false,
    username:       '',
    email:          '',
    password:       '',
    gender:         'male',
    nativeLanguage: 'en',
    currentLevel:   'N5',
  })

  const { signUp }        = useAuthStore()
  const navigate          = useNavigate()

  const update = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    setErrors((prev) => ({ ...prev, [field]: undefined }))
  }

  // ── Step 1 validation ────────────────────────────────────
  const validateStep1 = () => {
    if (!formData.adultConfirmed) { toast.error('Accounts are for adults. Under 18? Choose guest study.'); return false }
    const e = {}
    if (!formData.username.trim())          e.username = 'Username is required'
    else if (formData.username.length < 3)  e.username = 'Minimum 3 characters'
    if (!formData.email)                    e.email    = 'Email is required'
    else if (!/\S+@\S+\.\S+/.test(formData.email)) e.email = 'Enter a valid email'
    if (!formData.password)                 e.password = 'Password is required'
    else if (formData.password.length < 10) e.password = 'Minimum 10 characters'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const goNext = () => {
    if (step === 1 && !validateStep1()) return
    setStep((s) => s + 1)
  }

  // ── Final submit ──────────────────────────────────────────
  const handleSubmit = async () => {
    setLoading(true)
    try {
      if (formData.gender) {
        localStorage.setItem('kando_user_gender', formData.gender)
      }
      await signUp(formData)
      toast.success('Welcome to Kando Japanese! 🎌')
      navigate('/dashboard')
    } catch (err) {
      toast.error(err?.message || 'Registration failed')
    } finally {
      setLoading(false)
    }
  }

  // ── Shared classes ────────────────────────────────────────
  const fieldBase = `
    w-full px-4 py-3 rounded-xl border text-sm
    focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary/60
    transition-all duration-150
    bg-background border-input text-foreground placeholder:text-muted-foreground/70
  `

  const pwStrength = formData.password ? getPasswordStrength(formData.password) : null

  // ─────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen flex items-center justify-center p-4 transition-colors duration-200 bg-background">
      <SEO
        title="Create Free Account - Start Learning Japanese"
        description="Join Kando Japanese for free. Master JLPT N5 through N1 with 250+ interactive lessons, Hana-sensei, spaced repetition SRS, and graded readers."
        path="/register"
      />
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: 'easeOut' }}
        className="w-full max-w-md"
      >
        {/* Logo */}
        <div className="text-center mb-7">
          <motion.div
            animate={{
              scale: [1, 1.05, 0.98, 1],
              y: [0, -5, 1, 0],
            }}
            transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
            className="mb-3 inline-block"
          >
            <KandoSlimeLogo size={64} animated showBlossom />
          </motion.div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Kando Japanese
          </h1>
          <p className="text-sm mt-1 font-jp text-muted-foreground">
            日本語を学ぼう
          </p>
        </div>

        {/* Card */}
        <div className="rounded-2xl shadow-card-lg p-7 sm:p-8 border border-border bg-surface transition-colors">

          {/* ── Step indicator ── */}
          <div className="flex items-center justify-center gap-2 mb-7">
            {STEP_LABELS.map((label, i) => {
              const s       = i + 1
              const done    = step > s
              const active  = step === s
              return (
                <React.Fragment key={s}>
                  <div className="flex flex-col items-center gap-1">
                    <motion.div
                      animate={{ scale: active ? 1.1 : 1 }}
                      className={`
                        w-8 h-8 rounded-full flex items-center justify-center
                        text-xs font-bold transition-colors
                        ${done ? 'bg-green-500 text-white' : active ? 'bg-red-500 text-white' : 'bg-muted text-muted-foreground'}
                      `}
                    >
                      {done ? <CheckCircle2 className="w-4 h-4" /> : s}
                    </motion.div>
                    <span className={`text-3xs font-medium ${
                      active
                        ? 'text-red-600 dark:text-red-400'
                        : 'text-muted-foreground'
                    }`}>
                      {label}
                    </span>
                  </div>
                  {i < 2 && (
                    <div className={`
                      flex-1 h-px mb-4 transition-colors
                      ${step > s
                        ? 'bg-green-500'
                        : 'bg-muted'
                      }
                    `} />
                  )}
                </React.Fragment>
              )
            })}
          </div>

          {/* ── STEP 1: Account ── */}
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, x: 30 }}
                animate={{ opacity: 1, x: 0  }}
                exit={{    opacity: 0, x: -30 }}
                transition={{ duration: 0.25 }}
                className="space-y-4"
              >
                <h2 className={`text-xl font-bold text-foreground`}>
                  Create your account
                </h2>

                <label className="block text-sm">Adult account preference
                  <select className="block w-full p-3 bg-surface rounded-xl" value={formData.learnerType} onChange={e => update('learnerType', e.target.value)}>
                    <option value="private">Private adult account — no AI chat or social features (recommended)</option>
                    <option value="adult">Full adult account (18+) — enable AI tutor, Koe Lab AI & social</option>
                  </select>
                </label>
                <p className="text-sm">Use a nickname. Accounts are for ages 18 and over. <Link to="/guest" className="underline">Under 18? Study as a guest</Link>. <Link to="/privacy" className="underline">Privacy information</Link></p>
                <label className="flex gap-2 py-3"><input type="checkbox" checked={formData.adultConfirmed} onChange={e=>update('adultConfirmed', e.target.checked)}/>I confirm I am 18 or older</label>
                {/* Username */}
                <div>
                  <label className={`block text-sm font-medium mb-1 text-foreground/80`}>
                    Username
                  </label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                    <input
                      type="text"
                      value={formData.username}
                      onChange={(e) => update('username', e.target.value)}
                      className={`${fieldBase} pl-10 ${errors.username ? 'border-red-400' : ''}`}
                      placeholder="kando_learner"
                      autoComplete="username"
                    />
                  </div>
                  {errors.username && (
                    <p className="mt-1 text-xs text-red-400 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {errors.username}
                    </p>
                  )}
                </div>

                {/* Email */}
                <div>
                  <label className={`block text-sm font-medium mb-1 text-foreground/80`}>
                    Email
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                    <input
                      type="email"
                      value={formData.email}
                      onChange={(e) => update('email', e.target.value)}
                      className={`${fieldBase} pl-10 ${errors.email ? 'border-red-400' : ''}`}
                      placeholder="your@email.com"
                      autoComplete="email"
                    />
                  </div>
                  {errors.email && (
                    <p className="mt-1 text-xs text-red-400 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {errors.email}
                    </p>
                  )}
                </div>

                {/* Password */}
                <div>
                  <label className={`block text-sm font-medium mb-1 text-foreground/80`}>
                    Password
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={formData.password}
                      onChange={(e) => update('password', e.target.value)}
                      className={`${fieldBase} pl-10 pr-10 ${errors.password ? 'border-red-400' : ''}`}
                      placeholder="Min. 10 characters"
                      autoComplete="new-password"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 transition-colors"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>

                  {/* Password strength bar */}
                  {pwStrength && (
                    <div className="mt-2">
                      <div className={`h-1.5 rounded-full overflow-hidden bg-muted`}>
                        <motion.div
                          className={`h-full rounded-full ${pwStrength.color}`}
                          animate={{ width: pwStrength.width }}
                          transition={{ duration: 0.3 }}
                        />
                      </div>
                      <p className={`text-xs mt-1 font-medium ${
                        pwStrength.label === 'Weak'   ? 'text-red-400'    :
                        pwStrength.label === 'Fair'   ? 'text-orange-400' :
                        pwStrength.label === 'Good'   ? 'text-yellow-400' :
                        'text-green-400'
                      }`}>
                        {pwStrength.label}
                      </p>
                    </div>
                  )}

                  {errors.password && (
                    <p className="mt-1 text-xs text-red-400 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {errors.password}
                    </p>
                  )}
                </div>

                {/* Gender / Companion Mascot Selection */}
                <div>
                  <label className="block text-sm font-medium mb-1.5 text-foreground/80">
                    Gender &amp; Slime Companion
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => update('gender', 'male')}
                      className={`p-3 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                        formData.gender === 'male'
                          ? 'border-blue-500 bg-blue-50/70 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 ring-2 ring-blue-500/30'
                          : 'border-border/70 hover:bg-muted/50 text-foreground'
                      }`}
                    >
                      <span className="text-xl">🧢</span>
                      <div>
                        <p className="text-xs font-bold">Male</p>
                        <p className="text-2xs text-muted-foreground">Mr. Slime (Blue)</p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => update('gender', 'female')}
                      className={`p-3 rounded-xl border text-left transition-all flex items-center gap-2.5 ${
                        formData.gender === 'female'
                          ? 'border-pink-500 bg-pink-50/70 dark:bg-pink-950/40 text-pink-700 dark:text-pink-300 ring-2 ring-pink-500/30'
                          : 'border-border/70 hover:bg-muted/50 text-foreground'
                      }`}
                    >
                      <span className="text-xl">🌸</span>
                      <div>
                        <p className="text-xs font-bold">Female</p>
                        <p className="text-2xs text-muted-foreground">Mrs. Slime (Pink)</p>
                      </div>
                    </button>
                  </div>
                </div>

                <motion.button
                  onClick={goNext}
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.98 }}
                  className="w-full py-3 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-xl font-semibold text-sm hover:from-red-600 hover:to-red-700 transition-all shadow-lg shadow-red-500/20"
                >
                  Continue →
                </motion.button>
              </motion.div>
            )}

            {/* ── STEP 2: Language ── */}
            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, x: 30 }}
                animate={{ opacity: 1, x: 0  }}
                exit={{    opacity: 0, x: -30 }}
                transition={{ duration: 0.25 }}
              >
                <h2 className={`text-xl font-bold mb-1 text-foreground`}>
                  What&apos;s your native language?
                </h2>
                <p className={`text-sm mb-4 text-muted-foreground`}>
                  We&apos;ll show explanations in your language
                </p>

                <div className="grid grid-cols-2 gap-2 mb-5 max-h-64 overflow-y-auto pr-1 no-scrollbar">
                  {LANGUAGES.map((lang) => {
                    const isSelected = formData.nativeLanguage === lang.code
                    return (
                      <motion.button
                        key={lang.code}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => update('nativeLanguage', lang.code)}
                        className={`
                          p-3 rounded-xl border-2 text-left transition-all duration-150
                          flex items-center gap-2
                          ${isSelected
                            ? 'border-red-500 bg-red-500/10'
                            : 'border-gray-200 hover:border-gray-300 bg-white dark:border-gray-700 dark:hover:border-gray-600 dark:bg-gray-800/50'
                          }
                        `}
                      >
                        <span className="text-xl">{lang.flag}</span>
                        <div className="flex flex-col min-w-0">
                          <span className={`text-sm font-bold truncate ${
                            isSelected
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-foreground'
                          }`}>
                            {lang.nativeLabel}
                          </span>
                          <span className="text-3xs text-muted-foreground truncate">
                            {lang.label}
                          </span>
                        </div>
                        {isSelected && (
                          <CheckCircle2 className="w-4 h-4 text-red-500 ml-auto flex-shrink-0" />
                        )}
                      </motion.button>
                    )
                  })}
                </div>
                <p className="text-2xs text-muted-foreground -mt-3 mb-5">
                  Course: <strong>Japanese (日本語)</strong>. Explanations, particle grammar, and translations adapt directly to your native language.
                </p>

                <div className="flex gap-2">
                  <button
                    onClick={() => setStep(1)}
                    className={`
                      flex-1 py-3 rounded-xl font-semibold text-sm border-2 transition-colors
                      border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800
                    `}
                  >
                    ← Back
                  </button>
                  <motion.button
                    onClick={goNext}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.98 }}
                    className="flex-1 py-3 bg-gradient-to-r from-red-500 to-red-600 text-white rounded-xl font-semibold text-sm hover:from-red-600 hover:to-red-700 transition-all"
                  >
                    Next →
                  </motion.button>
                </div>
              </motion.div>
            )}

            {/* ── STEP 3: Level ── */}
            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, x: 30 }}
                animate={{ opacity: 1, x: 0  }}
                exit={{    opacity: 0, x: -30 }}
                transition={{ duration: 0.25 }}
              >
                <h2 className={`text-xl font-bold mb-1 text-foreground`}>
                  What&apos;s your Japanese level?
                </h2>
                <p className={`text-sm mb-4 text-muted-foreground`}>
                  Don&apos;t worry — you can change this anytime
                </p>

                <div className="space-y-2 mb-5">
                  {LEVELS.map((lvl) => {
                    const isSelected = formData.currentLevel === lvl.code
                    return (
                      <motion.button
                        key={lvl.code}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => update('currentLevel', lvl.code)}
                        className={`
                          w-full p-3.5 rounded-xl border-2 text-left
                          flex items-center gap-3 transition-all duration-150
                          ${isSelected
                            ? 'border-red-500 bg-red-500/10'
                            : 'border-gray-200 hover:border-gray-300 dark:border-gray-700 dark:hover:border-gray-600 dark:bg-gray-800/50'
                          }
                        `}
                      >
                        {/* Gradient level badge */}
                        <div className={`
                          w-10 h-10 rounded-xl bg-gradient-to-br ${lvl.color}
                          flex items-center justify-center text-white font-bold text-xs
                          flex-shrink-0 shadow-sm
                        `}>
                          {lvl.code}
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className={`font-semibold text-sm ${
                            isSelected
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-foreground'
                          }`}>
                            {lvl.label}
                          </p>
                          <p className={`text-xs mt-0.5 text-muted-foreground`}>
                            {lvl.sub}
                          </p>
                        </div>

                        {isSelected && (
                          <CheckCircle2 className="w-5 h-5 text-red-500 flex-shrink-0" />
                        )}
                      </motion.button>
                    )
                  })}
                </div>

                <div className="flex gap-2">
                  <button
                    onClick={() => setStep(2)}
                    className={`
                      flex-1 py-3 rounded-xl font-semibold text-sm border-2 transition-colors
                      border-gray-200 text-gray-600 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800
                    `}
                  >
                    ← Back
                  </button>
                  <motion.button
                    onClick={handleSubmit}
                    disabled={loading}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.98 }}
                    className="
                      flex-1 py-3 rounded-xl font-semibold text-sm text-white
                      bg-gradient-to-r from-red-500 to-red-600
                      hover:from-red-600 hover:to-red-700
                      disabled:opacity-50 disabled:cursor-not-allowed
                      transition-all flex items-center justify-center gap-2
                    "
                  >
                    {loading ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Creating...
                      </>
                    ) : (
                      '🎌 Start Learning!'
                    )}
                  </motion.button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Footer */}
          <p className={`text-center text-sm mt-5 text-muted-foreground`}>
            Already have an account?{' '}
            <Link
              to="/login"
              className="text-red-600 dark:text-red-400 font-semibold hover:text-red-500 dark:hover:text-red-300 transition-colors"
            >
              Sign in
            </Link>
          </p>
        </div>
      </motion.div>
    </div>
  )
}