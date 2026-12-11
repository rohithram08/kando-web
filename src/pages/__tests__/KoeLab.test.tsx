import React from 'react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import SpeechPage from '../SpeechPage'
import { useAuthStore } from '../../store/authStore'
import { useSettingsStore } from '../../store/settingsStore'

vi.mock('../../api/ai', () => ({
  getKoeConsent: vi.fn().mockResolvedValue({ consented: false, consentedAt: null }),
  setKoeConsent: vi.fn().mockResolvedValue({ consented: true, consentedAt: '2026-12-05T00:00:00Z' }),
  getKoeToughWords: vi.fn().mockResolvedValue({
    words: [
      {
        id: 'tw-1',
        wordKey: 'おばあさん',
        japanese: 'お祖母さん',
        reading: 'おばあさん',
        romaji: 'obaasan',
        meaning: 'grandmother',
        lastScore: 60,
        attempts: 2,
        mastered: false,
        updatedAt: '2026-12-05T00:00:00Z',
      },
    ],
    threshold: 75,
  }),
  removeKoeToughWord: vi.fn().mockResolvedValue({ removed: true }),
  checkPronunciation: vi.fn(),
}))

describe('Koe Lab (声ラボ) — Consent, Slow-Mo & My Tough Words', () => {
  beforeEach(() => {
    localStorage.clear()
    useAuthStore.setState({
      user: { id: 'u-koe', username: 'KoeLearner', studyLevel: 'N5', nativeLanguage: 'Tamil' } as never,
      profile: { id: 'u-koe', username: 'KoeLearner', currentLevel: 'N5', studyLevel: 'N5' } as never,
    })
    useSettingsStore.setState({ jlptLevel: 'N5' } as never)
  })

  it('shows translated missing Japanese voice notice when speechSynthesis has only non-Japanese voices', async () => {
    Object.defineProperty(window, 'speechSynthesis', {
      configurable: true,
      value: {
        getVoices: () => [{ lang: 'en-US', name: 'English US' }],
        cancel: vi.fn(),
        speak: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      },
    })

    render(
      <MemoryRouter>
        <SpeechPage />
      </MemoryRouter>
    )

    await waitFor(() => {
      expect(screen.getByText(/No Japanese voice is installed/i)).toBeTruthy()
    })
    expect(screen.getByRole('button', { name: /Slow-Mo.*0\.65x/i })).toBeTruthy()
  })

  it('shows My Tough Words tab with server-persisted tough words', async () => {
    render(
      <MemoryRouter>
        <SpeechPage />
      </MemoryRouter>
    )

    const toughTab = await screen.findByRole('tab', { name: /My Tough Words/i })
    fireEvent.click(toughTab)

    await waitFor(() => {
      expect(screen.getByText('お祖母さん')).toBeTruthy()
    })
  })
})
