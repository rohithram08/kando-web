import { useStudyDestination } from './studyDestination'
import React, { useEffect, useState } from 'react'
import { AccountLayout, PasswordField } from './AccountLayout'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuthStore }  from '../../store/authStore'
import { authApi }       from '../../api'
import { useI18n }         from '../../i18n'
import toast from 'react-hot-toast'
import SEO from '../common/SEO'

export default function LoginPage() {
  const [email,         setEmail]         = useState('')
  const [password,      setPassword]      = useState('')
  const [loading,       setLoading]       = useState(false)
  const [challenge,setChallenge] = useState(new URLSearchParams(useLocation().search).get('method') === 'authenticator')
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
  const { destination } = useStudyDestination()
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
    if (loading || googleLoading || lockoutSeconds > 0) return
    if (!validate()) return
    setLoading(true)
    setErrors({})
    try {
      const loggedInUser = await signIn({ email: email.trim(), password, factorCode:factorCode.trim() || undefined })
      if ((loggedInUser as any)?.gender) {
        try { localStorage.setItem('kando_user_gender', (loggedInUser as any).gender) } catch { /* storage may be blocked */ }
      }
      toast.success(t('auth.welcome_back', 'Welcome back! 🎌'))
      navigate(destination, { replace:true })
    } catch (err: any) {
      const msg = err?.message || 'Login failed'
      const code = err?.code || ''
      const isRateLimited =
        err?.status === 429 ||
        code === 'ACCOUNT_LOCKED' ||
        code === 'AUTH_RATE_LIMITED' ||
        code === 'RATE_LIMITED'
      if (code === 'MFA_REQUIRED') {
        setChallenge(true)
        setFactorCode('')
        if (factorCode) setErrors({ form: 'Check your code and try again.' })
      } else if (isRateLimited) {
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

  const busy = loading || googleLoading
  const title = forgotMode ? (forgotStep === 1 ? 'Reset your password' : 'Check your inbox') : 'Welcome back'
  const subtitle = forgotMode ? (forgotStep === 1 ? 'Enter the email you use for Kando.' : 'If an account exists, we sent a reset link to your email.') : 'Sign in to continue learning Japanese.'
  return <AccountLayout title={title} subtitle={subtitle}>
    <SEO title="Sign in to Kando Japanese" description="Continue your Japanese lessons and reviews." path="/login"/>
    {forgotMode ? <>
      {forgotStep === 1 && <form onSubmit={e=>{e.preventDefault(); if (!forgotLoading) void handleSendResetLink()}}>
        <div><label htmlFor="reset-email">Email</label>
          <input id="reset-email" type="email" required autoComplete="email" value={forgotEmail} onChange={e=>setForgotEmail(e.target.value)}/>
          {forgotErrors.forgotEmail && <p role="alert">{forgotErrors.forgotEmail}</p>}
        </div>
        <button className="k-primary" disabled={forgotLoading}>{forgotLoading?'Sending…':'Send reset link'}</button>
      </form>}
      <button type="button" className="k-link mt-3 w-full" disabled={forgotLoading} onClick={resetForgotState}>Back to sign in</button>
    </> : <>
      <form noValidate onSubmit={handleSubmit}>
        <div><label htmlFor="account-email">Email</label>
          <input id="account-email" autoComplete="username" placeholder="your@email.com" type="email" required value={email}
            aria-invalid={!!errors.email} onChange={e=>{setEmail(e.target.value);setErrors({});setFactorCode('')}}/>
          {errors.email && <p role="alert">{errors.email}</p>}
        </div>
        <PasswordField value={password} onChange={value=>{setPassword(value);setErrors({})}} error={errors.password}/>
        {challenge && <div><label htmlFor="account-code">Authenticator or recovery code</label>
          <input id="account-code" autoComplete="one-time-code" value={factorCode} maxLength={32} onChange={e=>setFactorCode(e.target.value)}/>
        </div>}
        <button type="button" className="k-link text-sm justify-self-end -mt-3" disabled={busy}
          onClick={()=>{setForgotEmail(email);setForgotMode(true)}}>Forgot password?</button>
        {errors.form && <p role="alert">{errors.form}</p>}
        {isLockedOut && <p role="alert" data-testid="login-lockout-banner">Too many attempts. Try again in {formatCountdown(lockoutSeconds)}.</p>}
        <button type="submit" className="k-primary" disabled={busy || isLockedOut}>{loading?'Signing in…':'Sign in'}</button>
      </form>
      <div className="k-divider text-muted-foreground">or</div>
      <button className="k-secondary" type="button" onClick={handleGoogleSignIn} disabled={busy || isLockedOut}>
        <span aria-hidden="true" className="text-lg font-bold">G</span>{googleLoading?'Connecting…':'Continue with Google'}
      </button>
    </>}
  </AccountLayout>
}
