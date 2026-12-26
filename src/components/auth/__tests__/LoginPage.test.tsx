import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import LoginPage from '../LoginPage'
import { useAuthStore } from '../../../store/authStore'

const signIn = vi.fn().mockResolvedValue(undefined)
const signInWithGoogle = vi.fn()

const renderPage = () => render(<MemoryRouter><LoginPage /></MemoryRouter>)

beforeEach(() => {
  signIn.mockClear()
  signInWithGoogle.mockClear()
  useAuthStore.setState({ signIn, signInWithGoogle } as any)
})
afterEach(() => {
  vi.unstubAllEnvs()
  cleanup()
})

describe('LoginPage — no credentials, no bypass', () => {
  it('never shows an account email or password on the page', () => {
    renderPage()
    expect(document.body.textContent).not.toMatch(/Active Account/i)
    expect(document.body.textContent).not.toMatch(/Password:\s*\S+/)
    expect(document.body.textContent).not.toMatch(/@gmail\.com/i)
  })

  it('has no demo login or instant QA bypass buttons — normal production-grade login only', () => {
    vi.stubEnv('VITE_DEV_DEMO_EMAIL', 'dev@example.com')
    vi.stubEnv('VITE_DEV_DEMO_PASSWORD', 'local-only-secret')
    renderPage()
    expect(screen.queryByText(/demo sign-in/i)).toBeNull()
    expect(screen.queryByText(/Instant Demo/i)).toBeNull()
    expect(screen.getByRole('button', { name: /^Sign In$/i })).toBeDefined()
  })

  it('"Continue with Google" starts the real Google OAuth flow — it must never sign anyone in directly', () => {
    renderPage()
    expect(screen.queryByRole('checkbox')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /Continue with Google/i }))
    expect(signInWithGoogle).toHaveBeenCalledTimes(1)
    expect(signIn).not.toHaveBeenCalled()
  })

  it('normal sign-in sends exactly what the user typed', async () => {
    renderPage()
    fireEvent.change(screen.getByPlaceholderText(/your@email\.com/i), { target: { value: 'me@example.com' } })
    const password = document.querySelector('input[type="password"]') as HTMLInputElement
    fireEvent.change(password, { target: { value: 'hunter2hunter2' } })
    expect(screen.queryByRole('checkbox')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: /^Sign In$/i }))
    await waitFor(() => expect(signIn).toHaveBeenCalledWith(expect.objectContaining({ email: 'me@example.com', password: 'hunter2hunter2' })))
  })

  it('asks for a second factor only when the server challenges the password', async () => {
    signIn.mockRejectedValueOnce({status:401,code:'MFA_REQUIRED'})
    renderPage()
    expect(screen.queryByLabelText(/authenticator/i)).toBeNull()
    fireEvent.change(screen.getByLabelText('Email'), {target:{value:'a@example.com'}})
    fireEvent.change(screen.getByLabelText('Password'), {target:{value:'hunter2hunter2'}})
    fireEvent.click(screen.getByRole('button',{name:/^sign in$/i}))
    fireEvent.change(await screen.findByLabelText(/authenticator/i),{target:{value:'001234'}})
    fireEvent.click(screen.getByRole('button',{name:/^sign in$/i}))
    await waitFor(()=>expect(signIn).toHaveBeenLastCalledWith({email:'a@example.com',password:'hunter2hunter2',factorCode:'001234'}))
  })

  it('shows a live countdown banner and disables Sign In on 429 rate-limit / lockout', async () => {
    vi.useFakeTimers()
    try {
      signIn.mockRejectedValueOnce({
        status: 429,
        code: 'ACCOUNT_LOCKED',
        message: 'Too many failed login attempts. Please retry in 3 seconds or reset your password.',
        retryAfterSeconds: 3,
      })

      renderPage()
      fireEvent.change(screen.getByPlaceholderText(/your@email\.com/i), { target: { value: 'me@example.com' } })
      const password = document.querySelector('input[type="password"]') as HTMLInputElement
      fireEvent.change(password, { target: { value: 'hunter2hunter2' } })
      expect(screen.queryByRole('checkbox')).toBeNull()
      fireEvent.click(screen.getByRole('button', { name: /^Sign In$/i }))

      await vi.waitFor(() => {
        expect(screen.getByTestId('login-lockout-banner').textContent).toContain('0:03')
      })

      const submitBtn = screen.getByRole('button', { name: /^Sign In$/i }) as HTMLButtonElement
      expect(submitBtn.disabled).toBe(true)

      await vi.advanceTimersByTimeAsync(1000)
      expect(screen.getByTestId('login-lockout-banner').textContent).toContain('0:02')

      await vi.advanceTimersByTimeAsync(2000)
      expect(screen.queryByTestId('login-lockout-banner')).toBeNull()
      expect(submitBtn.disabled).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })
})
