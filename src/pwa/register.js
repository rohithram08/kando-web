import { useUpdateStore } from './updateStore'

/**
 * Service worker is OFF unless the build sets VITE_PWA_ENABLED=true (staging first; see docs/pwa-and-store-wrapper.md).
 * When it is off, any worker/caches left from an earlier build or a rollback are removed on load.
 */
export const PWA_ENABLED = import.meta.env.VITE_PWA_ENABLED === 'true'

const UPDATE_CHECK_INTERVAL_MS = 60 * 60 * 1000

let registration = null
let reloadRequested = false

export function __resetForTests() { registration = null; reloadRequested = false }

export async function registerServiceWorker(nav = navigator, win = window) {
  if (!nav || !('serviceWorker' in nav)) return null
  const store = useUpdateStore.getState()
  const reg = await nav.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' })
  registration = reg

  // A waiting worker only counts as an "update" when a worker already controls this page. On a first install
  // there is nothing to update (and the worker does not claim the page).
  const markWaiting = () => { if (reg.waiting && nav.serviceWorker.controller) store.setSwWaiting(true) }
  markWaiting()
  reg.addEventListener('updatefound', () => {
    const incoming = reg.installing
    if (!incoming) return
    incoming.addEventListener('statechange', () => { if (incoming.state === 'installed') markWaiting() })
  })

  // Reload exactly once, and only after the user accepted the update (never on a surprise controller change).
  nav.serviceWorker.addEventListener('controllerchange', () => {
    if (reloadRequested) win.location.reload()
  })

  let lastCheck = Date.now()
  win.document.addEventListener('visibilitychange', () => {
    if (win.document.visibilityState === 'visible' && Date.now() - lastCheck > UPDATE_CHECK_INTERVAL_MS) {
      lastCheck = Date.now()
      reg.update().catch(() => {})
    }
  })
  return reg
}

/** The user accepted the update (or is recovering from a stale chunk): activate the waiting worker, then reload. */
export function applyUpdateAndReload(win = window) {
  reloadRequested = true
  const waiting = registration && registration.waiting
  if (waiting) {
    waiting.postMessage({ type: 'SKIP_WAITING' })
    win.setTimeout(() => win.location.reload(), 3000) // safety net if controllerchange never fires
  } else {
    win.location.reload()
  }
}

export async function unregisterAllWorkers(nav = navigator, cacheApi = typeof caches !== 'undefined' ? caches : undefined) {
  let removed = 0
  if (nav && 'serviceWorker' in nav && nav.serviceWorker.getRegistrations) {
    const regs = await nav.serviceWorker.getRegistrations()
    for (const r of regs) { if (await r.unregister()) removed++ }
  }
  if (cacheApi) {
    const keys = await cacheApi.keys()
    await Promise.all(keys.filter((k) => k.startsWith('kando-')).map((k) => cacheApi.delete(k)))
  }
  return removed
}

export function initPwa(win = typeof window !== 'undefined' ? window : undefined) {
  if (!win) return
  if (PWA_ENABLED && import.meta.env.PROD) {
    win.addEventListener('load', () => { registerServiceWorker().catch(() => {}) })
  } else {
    unregisterAllWorkers().catch(() => {})
  }
}
