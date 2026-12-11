import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import React from 'react'
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import ResetPasswordPage from '../ResetPasswordPage'
import * as authApi from '../../api/auth'

vi.mock('../../api/auth', async (importOriginal) => {
  const actual = await importOriginal<typeof authApi>()
  return {
    ...actual,
    resetPassword: vi.fn().mockResolvedValue({ message: 'Password updated successfully.' }),
    requestPasswordReset: vi.fn().mockResolvedValue({ message: 'If an account exists...' }),
  }
})

describe('ResetPasswordPage — Security Hardening', () => {
  const originalMeta = document.querySelector('meta[name="referrer"]')

  beforeEach(() => {
    vi.clearAllMocks()
    window.history.replaceState({}, '', '/reset-password?token=super_secret_token_value_123456')
  })

  afterEach(() => {
    cleanup()
  })

  it('sets Referrer-Policy no-referrer, strips token from URL bar, and enforces >=10 char password without leaking token to console', async () => {
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {})
    const errSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      render(
        <MemoryRouter initialEntries={['/reset-password?token=super_secret_token_value_123456']}>
          <Routes>
            <Route path="/reset-password" element={<ResetPasswordPage />} />
          </Routes>
        </MemoryRouter>,
      )

      const referrerMeta = document.querySelector('meta[name="referrer"]')
      expect(referrerMeta?.getAttribute('content')).toBe('no-referrer')

      await waitFor(() => {
        expect(window.location.search).toBe('')
      })

      const newPw = screen.getByPlaceholderText(/Min\. 10 characters/i)
      const confirmPw = screen.getByPlaceholderText(/Repeat password/i)

      fireEvent.change(newPw, { target: { value: 'short9chr' } })
      fireEvent.change(confirmPw, { target: { value: 'short9chr' } })
      fireEvent.click(screen.getByRole('button', { name: /Update Password/i }))

      expect(screen.getByText(/Minimum 10 characters/i)).toBeTruthy()
      expect(authApi.resetPassword).not.toHaveBeenCalled()

      fireEvent.change(newPw, { target: { value: 'StrongNewPassword!2026' } })
      fireEvent.change(confirmPw, { target: { value: 'StrongNewPassword!2026' } })
      fireEvent.click(screen.getByRole('button', { name: /Update Password/i }))

      await waitFor(() => {
        expect(authApi.resetPassword).toHaveBeenCalledWith({
          token: 'super_secret_token_value_123456',
          newPassword: 'StrongNewPassword!2026',
        })
      })

      const logged = [...logSpy.mock.calls, ...errSpy.mock.calls].flat().join(' ')
      expect(logged).not.toContain('super_secret_token_value_123456')
    } finally {
      logSpy.mockRestore()
      errSpy.mockRestore()
      if (!originalMeta) {
        document.querySelector('meta[name="referrer"]')?.remove()
      }
    }
  })

  it('renders request reset link form cleanly when opened without a token param', async () => {
    window.history.replaceState({}, '', '/reset-password')
    render(
      <MemoryRouter initialEntries={['/reset-password']}>
        <Routes>
          <Route path="/reset-password" element={<ResetPasswordPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(screen.getByText(/Reset Your Password/i)).toBeTruthy()
    const emailInput = screen.getByPlaceholderText(/you@example\.com/i)
    fireEvent.change(emailInput, { target: { value: 'learner@kandojapanese.cyou' } })
    fireEvent.click(screen.getByRole('button', { name: /Send Reset Link/i }))

    await waitFor(() => {
      expect(authApi.requestPasswordReset).toHaveBeenCalledWith({ email: 'learner@kandojapanese.cyou' })
    })
  })
})
