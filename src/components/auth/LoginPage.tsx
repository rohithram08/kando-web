import React, { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Eye, EyeOff, Mail, Lock, AlertCircle, ArrowLeft, KeyRound, Clock } from 'lucide-react'
import { useAuthStore }  from '../../store/authStore'
import { authApi }       from '../../api'
import { useI18n }         from '../../i18n'
import toast from 'react-hot-toast'
import KandoSlimeLogo from '../mascot/KandoSlimeLogo'
import SEO from '../common/SEO'

export default function LoginPage() {
  const [email,         setEmail]         = useState('')
  const [password,      setPassword]      = useState('')
  const [showPassword,  setShowPassword]  = useState(false)
  const [loading,       setLoading]       = useState(false)
  const [adultConfirmed,setAdultConfirmed] = useState(false)
  const [factorCode,setFactorCode] = useState('')
  const [googleLoading, setGoogleLoading] = useState(false)
  const [errors,        setErrors]        = useState<Record<string, string | undefined>>({})
  const [lockoutSeconds, setLockoutSeconds] = useState(0)

  const isLockedOut = lockoutSeconds > 0
  useEffect(() => {
    if (!isLockedOut) return
    const timer = setInterval(() => {
      setLockoutSeconds((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => clearInterval(timer)
  }, [isLockedOut])

  const formatCountdown = (totalSeconds: number) => {
    const mins = Math.floor(totalSeconds / 60)
    const secs = totalSeconds % 60
    return `${mins}:${String(secs).padStart(2, '0')}`
  }

  const extractRetryAfterSeconds = (err: any) => {
    if (Number.isFinite(err?.retryAfterSeconds) && err.retryAfterSeconds > 0) {
      return Math.ceil(err.retryAfterSeconds)
    }
    const detailSecs = err?.details?.retryAfterSeconds
    if (typeof detailSecs === 'number' && Number.isFinite(detailSecs) && detailSecs > 0) {
      return Math.ceil(detailSecs)
    }
    const match = String(err?.message || '').match(/\b(\d+)\s+seconds?\b/i)
    if (match) {
      const parsed = Number.parseInt(match[1], 10)
      if (Number.isFinite(parsed) && parsed > 0) return parsed
    }
    return 60
  }

  // Forgot password states
  const [forgotMode, setForgotMode]         = useState(false)
  const [forgotStep, setForgotStep]         = useState(1)
  const [forgotEmail, setForgotEmail]       = useState('')
  const [forgotLoading, setForgotLoading]   = useState(false)
  const [forgotErrors, setForgotErrors]     = useState<Record<string, string | undefined>>({})

  const { signIn, signInWithGoogle } = useAuthStore()
  const { t }                        = useI18n()
  const navigate                     = useNavigate()

  // ── Validation ────────────────────────────────────────────
  const validate = () => {
    const e: Record<string, string> = {}
    if (!email)                            e.email    = t('auth.email_required', 'Email is required')
    else if (!/\S+@\S+\.\S+/.test(email)) e.email    = t('auth.email_invalid', 'Enter a valid email')
    if (!password)                         e.password = t('auth.password_required', 'Password is required')
    else if (password.length < 6)          e.password = t('auth.password_min_length', 'Minimum 6 characters')
    setErrors(e)
    return Object.keys(e).length === 0
  }

  // ── Email submit ──────────────────────────────────────────
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (lockoutSeconds > 0) return
    if (!validate()) return
    if (!adultConfirmed) return toast.error('Accounts are for ages 18 and over. Choose guest study if under 18.')
    setLoading(true)
    setErrors({})
    try {
      const loggedInUser = await signIn({ email: email.trim(), password, adultConfirmed, factorCode:factorCode.trim() || undefined })
      if ((loggedInUser as any)?.gender) {
        localStorage.setItem('kando_user_gender', (loggedInUser as any).gender)
      }
      toast.success(t('auth.welcome_back', 'Welcome back! 🎌'))
      navigate('/dashboard')
    } catch (err: any) {
      const msg = err?.message || 'Login failed'
      const code = err?.code || ''
      const isRateLimited =
        err?.status === 429 ||
        code === 'ACCOUNT_LOCKED' ||
        code === 'AUTH_RATE_LIMITED' ||
        code === 'RATE_LIMITED'
      if (isRateLimited) {
        setLockoutSeconds(extractRetryAfterSeconds(err))
      } else if (msg.toLowerCase().includes('invalid')) {
        setErrors({ form: t('auth.invalid_credentials', 'Invalid email or password. Use Forgot Password if you need to reset it.') })
      } else {
        toast.error(t('auth.login_failed', msg))
      }
    } finally {
      setLoading(false)
    }
  }

  // ── Google sign-in (real OAuth redirect handled by the backend) ──
  const handleGoogleSignIn = () => {
    if (!adultConfirmed) return toast.error('Confirm that you are at least 18 or choose guest study.')
    setGoogleLoading(true)
    try {
      signInWithGoogle()
    } catch (err: any) {
      toast.error(err?.message || t('auth.google_login_failed', 'Google sign-in failed'))
      setGoogleLoading(false)
    }
  }

  // ── Forgot Password: Send Reset Link ─────────────────────
  const handleSendResetLink = async () => {
    const e: Record<string, string> = {}
    if (!forgotEmail) e.forgotEmail = t('auth.email_required', 'Email is required')
    else if (!/\S+@\S+\.\S+/.test(forgotEmail)) e.forgotEmail = t('auth.email_invalid', 'Enter a valid email')
    setForgotErrors(e)
    if (Object.keys(e).length > 0) return

    setForgotLoading(true)
    try {
      await authApi.requestPasswordReset({ email: forgotEmail })
      // The server never reveals whether the account exists or hands back the link: it is emailed.
      toast.success(t('auth.reset_link_sent', 'If that email has an account, a reset link is on its way.'))
      setForgotStep(2)
    } catch (err: any) {
      setForgotErrors({ forgotEmail: err?.message || t('auth.reset_link_failed', 'Failed to send reset email') })
    } finally {
      setForgotLoading(false)
    }
  }

  // ── Reset forgot state ────────────────────────────────────
  const resetForgotState = () => {
    setForgotMode(false)
    setForgotStep(1)
    setForgotEmail('')
    setForgotErrors({})
    setForgotLoading(false)
  }

  // ── Field classes ─────────────────────────────────────────
  const fieldBase = `
    w-full px-4 py-3 rounded-xl border text-sm
    focus:outline-none focus:ring-2 focus:ring-primary/25 focus:border-primary/60
    transition-all duration-150
    bg-background border-input text-foreground placeholder:text-muted-foreground/70
  `
  const fieldError = 'border-destructive focus:ring-destructive/30'

  // ─────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen flex items-center justify-center p-4 transition-colors duration-200 bg-background">
      <SEO
        title="Sign In - Access Your Japanese Learning Journey"
        description="Sign in to your Kando Japanese account to continue your JLPT lessons, SRS reviews, streaks, and personalized study progress."
        path="/login"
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
            <KandoSlimeLogo size={64} animated />
          </motion.div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-foreground">
            Kando Japanese
          </h1>
          <p className="mt-1 text-sm font-jp text-muted-foreground">
            日本語を学ぼう
          </p>
        </div>

        {/* Card */}
        <div className="rounded-2xl shadow-card-lg p-7 sm:p-8 border border-border bg-surface transition-colors">

          <AnimatePresence mode="wait">
            {/* ════════════════════════════════════════════════ */}
            {/* ── FORGOT PASSWORD FLOW ─────────────────────── */}
            {/* ════════════════════════════════════════════════ */}
            {forgotMode ? (
              <motion.div
                key="forgot"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.2 }}
              >
                {/* Back button */}
                <button
                  onClick={resetForgotState}
                  className="flex items-center gap-1.5 text-sm mb-5 transition-colors text-muted-foreground hover:text-foreground"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Back to sign in
                </button>

                {/* ── Step 1: Enter email ── */}
                {forgotStep === 1 && (
                  <div className="space-y-4">
                    <div className="text-center mb-2">
                      <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary border border-primary/20 flex items-center justify-center mx-auto mb-3">
                        <KeyRound className="w-5 h-5" />
                      </div>
                      <h2 className="text-xl font-bold text-foreground">
                        Reset Password
                      </h2>
                      <p className="text-sm mt-1 text-muted-foreground">
                        Enter your email and we&apos;ll send you a reset link
                      </p>
                    </div>

                    <div>
                      <label className={`block text-sm font-medium mb-1 text-foreground/80`}>
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                        <input
                          type="email"
                          value={forgotEmail}
                          onChange={(e) => {
                            setForgotEmail(e.target.value)
                            setForgotErrors({})
                          }}
                          className={`${fieldBase} pl-10 ${forgotErrors.forgotEmail ? fieldError : ''}`}
                          placeholder="your@email.com"
                          autoComplete="email"
                          autoFocus
                        />
                      </div>
                      {forgotErrors.forgotEmail && (
                        <p className="mt-1 text-xs text-red-400 flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" /> {forgotErrors.forgotEmail}
                        </p>
                      )}
                    </div>

                    <motion.button
                      onClick={handleSendResetLink}
                      disabled={forgotLoading}
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.98 }}
                      className="w-full py-3 rounded-xl font-semibold text-white text-sm bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-red-500/20 transition-all flex items-center justify-center gap-2"
                    >
                      {forgotLoading ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                          Sending...
                        </>
                      ) : (
                        'Send Reset Link'
                      )}
                    </motion.button>
                  </div>
                )}

                {/* ── Step 2: Check your email message ── */}
                {forgotStep === 2 && (
                  <div className="space-y-4">
                    <div className="text-center mb-2">
                      <div className="text-4xl mb-2">📧</div>
                      <h2 className={`text-xl font-bold text-foreground`}>
                        Check Your Email
                      </h2>
                      <p className={`text-sm mt-1 text-muted-foreground`}>
                        We sent a password reset link to{' '}
                        <strong className="text-foreground">
                          {forgotEmail}
                        </strong>
                      </p>
                      <p className={`text-sm mt-3 text-muted-foreground`}>
                        Click the link in the email to reset your password.
                        Check your spam folder if you don&apos;t see it.
                      </p>
                    </div>

                    {/* Animated email icon */}
                    <motion.div
                      className="flex justify-center py-4"
                      animate={{ y: [0, -8, 0] }}
                      transition={{ duration: 2, repeat: Infinity, ease: 'easeInOut' }}
                    >
                      <div className={`w-16 h-16 rounded-2xl flex items-center justify-center bg-red-50 dark:bg-red-500/10`}>
                        <Mail className={`w-8 h-8 text-red-500 dark:text-red-400`} />
                      </div>
                    </motion.div>


                    <motion.button
                      onClick={resetForgotState}
                      whileHover={{ scale: 1.01 }}
                      whileTap={{ scale: 0.98 }}
                      className="w-full py-3 rounded-xl font-semibold text-white text-sm bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 shadow-lg shadow-red-500/20 transition-all"
                    >
                      Back to Sign In
                    </motion.button>

                    {/* Resend */}
                    <div className="text-center">
                      <button
                        onClick={() => {
                          setForgotStep(1)
                          setForgotErrors({})
                        }}
                        className={`text-xs transition-colors text-muted-foreground hover:text-foreground`}
                      >
                        Didn&apos;t receive the email?{' '}
                        <span className="text-red-400 font-medium">Resend</span>
                      </button>
                    </div>
                  </div>
                )}
              </motion.div>
            ) : (
              /* ════════════════════════════════════════════════ */
              /* ── NORMAL LOGIN FLOW ──────────────────────────  */
              /* ════════════════════════════════════════════════ */
              <motion.div
                key="login"
                initial={{ opacity: 0, x: -30 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 30 }}
                transition={{ duration: 0.25 }}
              >
                <h2 className={`text-2xl font-bold mb-6 text-foreground`}>
                  Welcome Back
                </h2>

                {/* Rate-limit / lockout countdown banner */}
                {lockoutSeconds > 0 && (
                  <div
                    role="alert"
                    data-testid="login-lockout-banner"
                    className="flex items-start gap-2.5 mb-4 px-4 py-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-sm"
                  >
                    <Clock className="w-4 h-4 flex-shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      {t(
                        'auth.lockout_countdown',
                        { time: formatCountdown(lockoutSeconds) },
                        `Too many failed sign-in attempts. Please wait ${formatCountdown(lockoutSeconds)} before trying again.`,
                      )}
                    </span>
                  </div>
                )}

                {/* Form-level error */}
                <AnimatePresence>
                  {errors.form && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      className="flex items-center gap-2 mb-4 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm"
                    >
                      <AlertCircle className="w-4 h-4 flex-shrink-0" />
                      {errors.form}
                    </motion.div>
                  )}
                </AnimatePresence>

                <form onSubmit={handleSubmit} className="space-y-4" noValidate>
                  {/* Email */}
                  <div>
                    <label className={`block text-sm font-medium mb-1 text-foreground/80`}>
                      Email
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value)
                          setErrors((prev) => ({ ...prev, email: undefined, form: undefined }))
                        }}
                        className={`${fieldBase} pl-10 ${errors.email ? fieldError : ''}`}
                        placeholder="your@email.com"
                        autoComplete="email"
                        required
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
                    <div className="flex items-center justify-between mb-1">
                      <label className={`text-sm font-medium text-foreground/80`}>
                        Password
                      </label>
                      <button
                        type="button"
                        onClick={() => {
                          setForgotMode(true)
                          setForgotEmail(email) // pre-fill with login email
                        }}
                        className="text-xs font-medium text-red-600 hover:text-red-500 dark:text-red-400 dark:hover:text-red-300 transition-colors"
                      >
                        Forgot password?
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value)
                          setErrors((prev) => ({ ...prev, password: undefined, form: undefined }))
                        }}
                        className={`${fieldBase} pl-10 pr-10 ${errors.password ? fieldError : ''}`}
                        placeholder="••••••••"
                        autoComplete="current-password"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {errors.password && (
                      <p className="mt-1 text-xs text-red-400 flex items-center gap-1">
                        <AlertCircle className="w-3 h-3" /> {errors.password}
                      </p>
                    )}
                  </div>

                  <Link className="block py-2 underline" to="/guest">Under 18? Study as a guest</Link>
                  <label className="flex gap-2 py-2"><input type="checkbox" checked={adultConfirmed} onChange={e=>setAdultConfirmed(e.target.checked)}/>I confirm I am 18 or older</label>
                  <details><summary className="cursor-pointer py-2">Authenticator or recovery code</summary>
                    <label>Code if enabled<input className="block w-full rounded-lg bg-muted p-3" autoComplete="one-time-code" value={factorCode} maxLength={32} onChange={e=>setFactorCode(e.target.value)}/></label>
                    <p className="text-sm">A recovery code turns off two-step sign-in and signs out other devices. Set it up again after recovery.</p>
                  </details>
                  {/* Submit */}
                  <motion.button
                    type="submit"
                    disabled={loading || googleLoading || lockoutSeconds > 0}
                    whileHover={{ scale: 1.01 }}
                    whileTap={{ scale: 0.98 }}
                    className="w-full py-3 rounded-xl font-semibold text-white text-sm bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-red-500/20 transition-all duration-200 flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Signing in...
                      </>
                    ) : (
                      'Sign In'
                    )}
                  </motion.button>
                </form>

                {/* Divider */}
                <div className="relative my-6">
                  <div className="absolute inset-0 flex items-center">
                    <div className={`w-full border-t border-border`} />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className={`px-3 font-medium bg-surface text-gray-600 dark:text-gray-400`}>
                      or continue with
                    </span>
                  </div>
                </div>

                {/* Google */}
                <motion.button
                  onClick={handleGoogleSignIn}
                  disabled={googleLoading || loading}
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.98 }}
                  className={`w-full py-3 rounded-xl font-semibold text-sm border-2 transition-all duration-200 flex items-center justify-center gap-2.5 disabled:opacity-50 disabled:cursor-not-allowed border-gray-200 bg-white text-gray-700 hover:bg-gray-50 hover:border-gray-300 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700 dark:hover:border-gray-600`}
                >
                  {googleLoading ? (
                    <>
                      <div className="w-4 h-4 border-2 border-gray-400/30 border-t-gray-400 rounded-full animate-spin" />
                      Connecting...
                    </>
                  ) : (
                    <>
                      <img
                        src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
                        alt="Google"
                        className="w-5 h-5"
                      />
                      Continue with Google
                    </>
                  )}
                </motion.button>

                {/* Footer */}
                <p className={`text-center text-sm mt-6 text-muted-foreground`}>
                  Don&apos;t have an account?{' '}
                  <Link to="/register" className="text-red-600 dark:text-red-400 font-semibold hover:text-red-500 dark:hover:text-red-300 transition-colors">
                    Sign up free
                  </Link>
                </p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

      </motion.div>
    </div>
  )
}