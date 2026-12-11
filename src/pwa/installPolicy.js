/**
 * Install-banner policy. Goal: helpful, never naggy.
 *  - never when already installed / running standalone
 *  - never until the person has come back (MIN_VISITS visits, counted once per browser session)
 *  - at most once per browser session
 *  - after "Not now" (or declining the native prompt) stay quiet for DISMISS_SUPPRESS_DAYS
 *  - iOS Safari has no install event, so it gets a short "Add to Home Screen" hint under the same rules
 */
export const DISMISSED_AT_KEY = 'kando.pwa.install.dismissedAt'
export const VISITS_KEY = 'kando.pwa.install.visits'
export const INSTALLED_KEY = 'kando.pwa.install.installed'
export const SESSION_COUNTED_KEY = 'kando.pwa.install.sessionCounted'
export const SESSION_SHOWN_KEY = 'kando.pwa.install.shownThisSession'
export const MIN_VISITS = 3
export const DISMISS_SUPPRESS_DAYS = 90
const DAY_MS = 24 * 60 * 60 * 1000

const safe = (fn, fallback = null) => { try { return fn() } catch { return fallback } }
export const readLocal = (key, store) => safe(() => (store || window.localStorage).getItem(key))
export const writeLocal = (key, value, store) => safe(() => (store || window.localStorage).setItem(key, String(value)))

export function isStandalone(win = window) {
  return Boolean(
    (win.matchMedia && (win.matchMedia('(display-mode: standalone)').matches || win.matchMedia('(display-mode: window-controls-overlay)').matches)) ||
    win.navigator.standalone === true
  )
}

/** iPhone/iPad Safari (not Chrome/Firefox/Edge for iOS, which have a different Share flow). */
export function isIosSafari(nav = navigator) {
  const ua = nav.userAgent || ''
  const iOS = /iPad|iPhone|iPod/.test(ua) || (nav.platform === 'MacIntel' && nav.maxTouchPoints > 1)
  const otherBrowser = /CriOS|FxiOS|EdgiOS|OPiOS|GSA\//.test(ua)
  return iOS && !otherBrowser && /Safari/.test(ua)
}

/** Count this browser session once toward MIN_VISITS. Returns the running total. */
export function recordVisit(local = window.localStorage, session = window.sessionStorage) {
  if (readLocal(SESSION_COUNTED_KEY, session) === '1') return Number(readLocal(VISITS_KEY, local)) || 0
  const next = (Number(readLocal(VISITS_KEY, local)) || 0) + 1
  writeLocal(VISITS_KEY, next, local)
  writeLocal(SESSION_COUNTED_KEY, '1', session)
  return next
}

export function recordDismissal(now = Date.now(), local = window.localStorage) { writeLocal(DISMISSED_AT_KEY, now, local) }
export function recordInstalled(local = window.localStorage) { writeLocal(INSTALLED_KEY, '1', local) }
export function markShownThisSession(session = window.sessionStorage) { writeLocal(SESSION_SHOWN_KEY, '1', session) }

/** Pure decision: 'prompt' (native install), 'ios' (Add to Home Screen hint) or null (stay quiet). */
export function decideInstallUi({ standalone, installed, dismissedAt, now, visits, shownThisSession, hasDeferredPrompt, iosSafari }) {
  if (standalone || installed) return null
  if (shownThisSession) return null
  if (visits < MIN_VISITS) return null
  if (dismissedAt && now - Number(dismissedAt) < DISMISS_SUPPRESS_DAYS * DAY_MS) return null
  if (hasDeferredPrompt) return 'prompt'
  if (iosSafari) return 'ios'
  return null
}
