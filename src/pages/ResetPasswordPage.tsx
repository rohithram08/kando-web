import React, { useState, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Lock, Eye, EyeOff, AlertCircle, CheckCircle2, Mail } from 'lucide-react'
import { authApi } from '../api'
import { useAuthStore } from '../store/authStore'
import toast from 'react-hot-toast'

const MIN_PASSWORD_LENGTH = 10

export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { user } = useAuthStore()

  // Capture token once into memory, never log or expose in URL history after initial read
  const [token, setToken] = useState(() => searchParams.get('token') || '')
  const [requestEmail, setRequestEmail] = useState(() => user?.email || '')

  useEffect(() => {
    if (user?.email && !requestEmail) {
      setRequestEmail(user.email)
    }
  }, [user?.email, requestEmail])
  const [requestSent, setRequestSent] = useState(false)
  const [requestLoading, setRequestLoading] = useState(false)

  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errors, setErrors] = useState<Record<string, string | undefined>>({})
  const [success, setSuccess] = useState(false)

  // Enforce no-referrer policy while reset screen is mounted
  useEffect(() => {
    if (typeof document === 'undefined') return undefined
    let meta = document.querySelector('meta[name="referrer"]')
    const created = !meta
    const prevContent = meta?.getAttribute('content') || null
    if (!meta) {
      meta = document.createElement('meta')
      meta.setAttribute('name', 'referrer')
      document.head.appendChild(meta)
    }
    meta.setAttribute('content', 'no-referrer')

    return () => {
      if (created && meta.parentNode) {
        meta.parentNode.removeChild(meta)
      } else if (meta && prevContent !== null) {
        meta.setAttribute('content', prevContent)
      }
    }
  }, [])

  // Strip ?token=... from address bar & history as soon as React state holds it
  useEffect(() => {
    const paramToken = searchParams.get('token')
    if (paramToken) {
      setToken((prev) => prev || paramToken)
      if (typeof window !== 'undefined' && window.history?.replaceState) {
        window.history.replaceState({}, document.title, '/reset-password')
      }
    }
  }, [searchParams])

  const handleRequestReset = async (ev: React.FormEvent) => {
    ev.preventDefault()
    const trimmed = requestEmail.trim()
    if (!trimmed || !/\S+@\S+\.\S+/.test(trimmed)) {
      setErrors({ email: 'Enter a valid email address' })
      return
    }
    setErrors({})
    setRequestLoading(true)
    try {
      await authApi.requestPasswordReset({ email: trimmed })
      setRequestSent(true)
      toast.success('If an account exists for that email, a reset link is on its way.')
    } catch (err: any) {
      setErrors({ email: err?.message || 'Unable to process reset request right now' })
    } finally {
      setRequestLoading(false)
    }
  }

  const handleReset = async () => {
    const e: Record<string, string> = {}
    if (!newPassword) e.newPassword = 'Password is required'
    else if (newPassword.length < MIN_PASSWORD_LENGTH) {
      e.newPassword = `Minimum ${MIN_PASSWORD_LENGTH} characters`
    }
    if (!confirmPassword) e.confirmPassword = 'Please confirm your password'
    else if (newPassword !== confirmPassword) e.confirmPassword = 'Passwords do not match'
    setErrors(e)
    if (Object.keys(e).length > 0) return

    setLoading(true)
    try {
      await authApi.resetPassword({ token, newPassword })
      setToken('')
      setNewPassword('')
      setConfirmPassword('')
      setSuccess(true)
      toast.success('Password updated successfully!')
      setTimeout(() => navigate('/login'), 1500)
    } catch (err: any) {
      setErrors({ newPassword: err?.message || 'Invalid or expired reset token' })
    } finally {
      setLoading(false)
    }
  }

  const fieldBase = `
    w-full px-4 py-3 rounded-xl border text-sm
    focus:outline-none focus:ring-2 focus:ring-red-400 focus:border-transparent
    transition-all duration-200
    bg-white border-gray-200 text-gray-900 placeholder-gray-400 dark:bg-gray-800 dark:border-gray-700 dark:text-white dark:placeholder-gray-500
  `

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-background">
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center"
        >
          <div className="text-6xl mb-4">✅</div>
          <h2 className="text-2xl font-bold mb-2 text-foreground">Password Updated!</h2>
          <p className="text-sm text-muted-foreground">Redirecting to sign in...</p>
        </motion.div>
      </div>
    )
  }

  if (!token) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 transition-colors bg-gradient-to-br from-red-50 via-white to-red-50 dark:bg-gradient-to-br dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-md">
          <div className="text-center mb-6">
            <div className="text-5xl mb-3">✉️</div>
            <h1 className="text-2xl font-bold text-foreground">Reset Your Password</h1>
            <p className="text-sm mt-1 text-muted-foreground">
              Enter your email address to receive a 30-minute single-use reset link.
            </p>
          </div>
          <form onSubmit={handleRequestReset} className="rounded-2xl shadow-xl p-8 bg-white dark:bg-gray-900 dark:border dark:border-gray-700/60 space-y-4">
            {requestSent ? (
              <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-sm text-emerald-700 dark:text-emerald-300">
                If an account exists for that email, a reset link has been queued for delivery. Please check your inbox and spam folder.
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-sm font-medium mb-1 text-foreground/80">Email Address</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                    <input
                      type="email"
                      value={requestEmail}
                      onChange={(ev) => setRequestEmail(ev.target.value)}
                      className={`${fieldBase} pl-10 ${errors.email ? 'border-red-400' : ''}`}
                      placeholder="you@example.com"
                    />
                  </div>
                  {errors.email && (
                    <p className="mt-1 text-xs text-red-400 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3" /> {errors.email}
                    </p>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={requestLoading}
                  className="w-full py-3 rounded-xl font-semibold text-white text-sm bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 disabled:opacity-50"
                >
                  {requestLoading ? 'Sending...' : 'Send Reset Link'}
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => navigate(user ? '/settings' : '/login')}
              className="w-full py-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
            >
              {user ? 'Back to Settings' : 'Back to Sign In'}
            </button>
          </form>
        </motion.div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-4 transition-colors bg-gradient-to-br from-red-50 via-white to-red-50 dark:bg-gradient-to-br dark:from-gray-950 dark:via-gray-900 dark:to-gray-950">
      <motion.div
        initial={{ opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <div className="text-center mb-8">
          <div className="text-5xl mb-3">🔒</div>
          <h1 className="text-2xl font-bold text-foreground">Set New Password</h1>
          <p className="text-sm mt-1 text-muted-foreground">
            Choose a strong password (at least {MIN_PASSWORD_LENGTH} characters)
          </p>
        </div>

        <div className="rounded-2xl shadow-xl p-8 bg-white dark:bg-gray-900 dark:border dark:border-gray-700/60">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1 text-foreground/80">New Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => {
                    setNewPassword(e.target.value)
                    setErrors((prev) => ({ ...prev, newPassword: undefined }))
                  }}
                  className={`${fieldBase} pl-10 pr-10 ${errors.newPassword ? 'border-red-400' : ''}`}
                  placeholder={`Min. ${MIN_PASSWORD_LENGTH} characters`}
                  autoComplete="new-password"
                  autoFocus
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
              {errors.newPassword && (
                <p className="mt-1 text-xs text-red-400 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> {errors.newPassword}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium mb-1 text-foreground/80">Confirm Password</label>
              <div className="relative">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value)
                    setErrors((prev) => ({ ...prev, confirmPassword: undefined }))
                  }}
                  className={`${fieldBase} pl-10 ${errors.confirmPassword ? 'border-red-400' : ''}`}
                  placeholder="Repeat password"
                  autoComplete="new-password"
                />
                {confirmPassword && newPassword === confirmPassword && (
                  <CheckCircle2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-green-500" />
                )}
              </div>
              {errors.confirmPassword && (
                <p className="mt-1 text-xs text-red-400 flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> {errors.confirmPassword}
                </p>
              )}
            </div>

            <motion.button
              type="button"
              onClick={handleReset}
              disabled={loading}
              whileHover={{ scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              className="w-full py-3 rounded-xl font-semibold text-white text-sm bg-gradient-to-r from-red-500 to-red-600 hover:from-red-600 hover:to-red-700 disabled:opacity-50 shadow-lg shadow-red-500/20 transition-all flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Updating...
                </>
              ) : (
                'Update Password'
              )}
            </motion.button>
          </div>
        </div>
      </motion.div>
    </div>
  )
}
