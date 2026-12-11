import React from 'react'
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react'
import InstallBanner from '../../components/pwa/InstallBanner'
import {
  DISMISSED_AT_KEY, DISMISS_SUPPRESS_DAYS, MIN_VISITS, VISITS_KEY, decideInstallUi, isIosSafari, recordVisit,
} from '../installPolicy'
import { useSettingsStore } from '../../store/settingsStore'
import enUi from '../../locales/en/ui.json'
import taUi from '../../locales/ta/ui.json'

const DAY = 86_400_000
const base = { standalone: false, installed: false, dismissedAt: null, now: 1_000_000_000_000, visits: MIN_VISITS, shownThisSession: false, hasDeferredPrompt: true, iosSafari: false }

describe('decideInstallUi (no-nagging policy)', () => {
  it('shows the native prompt when eligible', () => expect(decideInstallUi(base)).toBe('prompt'))
  it('shows the iOS hint on iOS Safari (no install event there)', () =>
    expect(decideInstallUi({ ...base, hasDeferredPrompt: false, iosSafari: true })).toBe('ios'))
  it('stays quiet when installed, standalone, already shown this session, or not enough visits', () => {
    expect(decideInstallUi({ ...base, standalone: true })).toBeNull()
    expect(decideInstallUi({ ...base, installed: true })).toBeNull()
    expect(decideInstallUi({ ...base, shownThisSession: true })).toBeNull()
    expect(decideInstallUi({ ...base, visits: MIN_VISITS - 1 })).toBeNull()
  })
  it('stays quiet for 90 days after a dismissal, then may ask again', () => {
    const at = base.now - (DISMISS_SUPPRESS_DAYS * DAY - 1000)
    expect(decideInstallUi({ ...base, dismissedAt: at })).toBeNull()
    expect(decideInstallUi({ ...base, dismissedAt: base.now - (DISMISS_SUPPRESS_DAYS * DAY + 1000) })).toBe('prompt')
  })
  it('shows nothing when neither a native prompt nor iOS Safari is available (e.g. Firefox desktop)', () =>
    expect(decideInstallUi({ ...base, hasDeferredPrompt: false })).toBeNull())
})

describe('isIosSafari', () => {
  const nav = (ua: string, extra = {}) => ({ userAgent: ua, platform: 'iPhone', maxTouchPoints: 5, ...extra }) as Navigator
  it('is true for iPhone Safari, false for Chrome/Firefox/Edge on iOS and for Android', () => {
    expect(isIosSafari(nav('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'))).toBe(true)
    expect(isIosSafari(nav('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0 Mobile/15E148 Safari/604.1'))).toBe(false)
    expect(isIosSafari(nav('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36', { platform: 'Linux armv8l', maxTouchPoints: 5 }))).toBe(false)
  })
})

describe('recordVisit', () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear() })
  it('counts a browser session once, however many times it is called', () => {
    expect(recordVisit()).toBe(1); expect(recordVisit()).toBe(1)
    sessionStorage.clear()
    expect(recordVisit()).toBe(2)
  })
})

describe('<InstallBanner/>', () => {
  let deferredEvent: Event & { prompt: ReturnType<typeof vi.fn>; userChoice: Promise<{ outcome: string }> }
  const mockStandalone = (on: boolean) => { window.matchMedia = ((q: string) => ({ matches: on && q.includes('standalone'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })) as never }
  const fireInstallable = (outcome = 'accepted') => {
    deferredEvent = Object.assign(new Event('beforeinstallprompt', { cancelable: true }), { prompt: vi.fn(async () => {}), userChoice: Promise.resolve({ outcome }) })
    act(() => { window.dispatchEvent(deferredEvent) })
  }

  beforeEach(() => {
    localStorage.clear(); sessionStorage.clear(); mockStandalone(false)
    localStorage.setItem(VISITS_KEY, String(MIN_VISITS - 1)) // this mount becomes the Nth visit
    useSettingsStore.setState({ displayLanguage: 'en' } as never)
  })
  afterEach(() => { vi.restoreAllMocks(); useSettingsStore.setState({ displayLanguage: 'en' } as never) })

  it('appears (localized) once the person has come back often enough and the browser says it is installable', () => {
    render(<InstallBanner />)
    expect(screen.queryByTestId('install-banner')).not.toBeInTheDocument()
    fireInstallable()
    expect(screen.getByTestId('install-banner')).toHaveAttribute('data-mode', 'prompt')
    expect(screen.getByText(enUi.pwa.install_title)).toBeInTheDocument()
  })

  it('is translated', () => {
    useSettingsStore.setState({ displayLanguage: 'ta' } as never)
    render(<InstallBanner />); fireInstallable()
    expect(screen.getByText(taUi.pwa.install_title)).toBeInTheDocument()
    expect(screen.queryByText(enUi.pwa.install_title)).not.toBeInTheDocument()
  })

  it('does not appear on a first or second visit', () => {
    localStorage.setItem(VISITS_KEY, '0')
    render(<InstallBanner />); fireInstallable()
    expect(screen.queryByTestId('install-banner')).not.toBeInTheDocument()
  })

  it('is dismissible, remembers the dismissal, and does not return on the next page load', () => {
    const { unmount } = render(<InstallBanner />); fireInstallable()
    fireEvent.click(screen.getByTestId('install-banner-close'))
    expect(screen.queryByTestId('install-banner')).not.toBeInTheDocument()
    expect(localStorage.getItem(DISMISSED_AT_KEY)).toBeTruthy()
    unmount()
    sessionStorage.clear() // simulate a brand-new session (more visits accrue)
    localStorage.setItem(VISITS_KEY, '10')
    render(<InstallBanner />); fireInstallable()
    expect(screen.queryByTestId('install-banner')).not.toBeInTheDocument()
  })

  it('"Not now" is a dismissal too', () => {
    render(<InstallBanner />); fireInstallable()
    fireEvent.click(screen.getByRole('button', { name: enUi.pwa.not_now }))
    expect(screen.queryByTestId('install-banner')).not.toBeInTheDocument()
    expect(localStorage.getItem(DISMISSED_AT_KEY)).toBeTruthy()
  })

  it('shows at most once per session even if the browser fires the event again', () => {
    render(<InstallBanner />); fireInstallable()
    fireEvent.click(screen.getByTestId('install-banner-close'))
    localStorage.removeItem(DISMISSED_AT_KEY) // even without the stored dismissal, the session guard holds
    fireInstallable()
    expect(screen.queryByTestId('install-banner')).not.toBeInTheDocument()
  })

  it('Install triggers the native prompt; accepting hides the banner for good', async () => {
    render(<InstallBanner />); fireInstallable('accepted')
    fireEvent.click(screen.getByRole('button', { name: enUi.pwa.install }))
    await waitFor(() => expect(screen.queryByTestId('install-banner')).not.toBeInTheDocument())
    expect(deferredEvent.prompt).toHaveBeenCalledTimes(1)
    expect(localStorage.getItem('kando.pwa.install.installed')).toBe('1')
  })

  it('declining the native prompt counts as a dismissal (no re-nag)', async () => {
    render(<InstallBanner />); fireInstallable('dismissed')
    fireEvent.click(screen.getByRole('button', { name: enUi.pwa.install }))
    await waitFor(() => expect(screen.queryByTestId('install-banner')).not.toBeInTheDocument())
    expect(localStorage.getItem(DISMISSED_AT_KEY)).toBeTruthy()
  })

  it('never shows in an installed (standalone) window', () => {
    mockStandalone(true)
    render(<InstallBanner />); fireInstallable()
    expect(screen.queryByTestId('install-banner')).not.toBeInTheDocument()
  })

  it('iOS Safari: shows the localized Add to Home Screen hint without any install event', () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1')
    render(<InstallBanner />)
    const banner = screen.getByTestId('install-banner')
    expect(banner).toHaveAttribute('data-mode', 'ios')
    expect(screen.getByText(enUi.pwa.ios_title)).toBeInTheDocument()
    expect(screen.getByText(enUi.pwa.ios_body, { exact: false })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: enUi.pwa.got_it }))
    expect(screen.queryByTestId('install-banner')).not.toBeInTheDocument()
    expect(localStorage.getItem(DISMISSED_AT_KEY)).toBeTruthy()
  })
})
