// One sample per document. Only relative timings, categories and server-issued
// random request IDs cross the wire. Never transmit URLs or learner data.
function optedIn() {
  try { return JSON.parse(localStorage.getItem('nihongo_settings') || '{}').state?.dashboardDiagnostics === true }
  catch { return false }
}

const marks: Record<string, number> = {}
const ids: Record<string, string> = {}
let reported = false
let loginStart: number | undefined
let observer: PerformanceObserver | undefined
let longTaskMs = 0
let timezoneSync = false
let combined = false

function observeTasks() {
  if (!optedIn() || !import.meta.env.PROD || reported || typeof PerformanceObserver === 'undefined') return
  observer?.disconnect()
  longTaskMs = 0
  try {
    observer = new PerformanceObserver(list => {
      for (const e of list.getEntries()) if (e.startTime >= (loginStart ?? 0)) longTaskMs += e.duration
    })
    observer.observe({ type: 'longtask', buffered: true })
    const current = observer
    setTimeout(() => current.disconnect(), 60000)
  } catch { /* Unsupported on some browsers. */ }
}

export function beginLogin() {
  loginStart = Math.round(performance.now())
  for (const key of Object.keys(ids)) delete ids[key]
  for (const key of Object.keys(marks)) delete marks[key]
  timezoneSync = combined = false
  marks.authStart = loginStart
  observeTasks()
}

export function markStartup(key: 'bootstrap' | 'authStart' | 'authEnd' | 'progressEnd') {
  if (key === 'authStart') observeTasks()
  const early = key === 'authStart' && performance.getEntriesByName?.('session-start')[0]
  marks[key] ??= Math.round(early ? early.startTime : performance.now())
}

export function progressStarted(url?: string) {
  if (url !== '/progress' && url !== '/progress/initialize') return
  if (url === '/progress/initialize') timezoneSync = true
  marks.progressStart = Math.round(performance.now())
}

export function correlate(url: string, id: unknown, includesProgress = false) {
  if (reported || typeof id !== 'string' || !/^[a-f0-9-]{36}$/.test(id)) return
  if (url === '/auth/bootstrap' || url === '/auth/me' || url === '/auth/login') {
    ids.authId ??= id
    const early = url === '/auth/bootstrap' && performance.getEntriesByName?.('session-response')[0]
    marks.authNetworkEnd ??= Math.round(early ? early.startTime : performance.now())
    if (includesProgress) {
      combined = true
      ids.progressId = id
      marks.progressStart = marks.authStart
      marks.progressNetworkEnd = marks.authNetworkEnd
    }
  }
  if (url === '/progress' || url === '/progress/initialize') {
    combined = false
    ids.progressId = id
    marks.progressNetworkEnd = Math.round(performance.now())
  }
}

export function assetCache(entries: PerformanceResourceTiming[]) {
  const assets = entries.filter(e => e.name.startsWith(location.origin + '/assets/') && e.encodedBodySize > 0)
  if (!assets.length) return 'unknown'
  const cached = assets.filter(e => e.transferSize === 0).length
  return cached === 0 ? 'fresh' : cached === assets.length ? 'cached' : 'mixed'
}

export function dashboardPainted(send: (path: string, data: unknown) => Promise<unknown>) {
  if (!optedIn() || reported || !import.meta.env.PROD || !performance.getEntriesByType) return
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
  if (!nav || (loginStart === undefined && !['/', '/progress', '/dashboard'].includes(new URL(nav.name).pathname))) return
  if (marks.authStart === undefined || !ids.authId) return
  reported = true
  observer?.disconnect()
  const ms = (n: number) => Math.max(0, Math.round(n))
  const visible = ms(performance.now() - (loginStart ?? 0))
  if (visible < 1500 && Math.random() >= 0.15) return
  const relative = Object.fromEntries(Object.entries(marks).map(([k, v]) => [k, ms(v - (loginStart ?? 0))]))
  const resources = performance.getEntriesByType('resource') as PerformanceResourceTiming[]
  const session = resources.find(e => e.name === location.origin + '/api/auth/bootstrap')
  const dashboard = resources.find(e => e.name.startsWith(location.origin + '/assets/Dashboard-'))
  const payload = {
    dispatchWait: ms(nav.fetchStart - nav.startTime),
    ...(session && loginStart === undefined ? { networkResponseEnd: ms(session.responseEnd) } : {}),
    ...(dashboard ? { dashboardAssetEnd: ms(dashboard.responseEnd) } : {}),
    ...ids, ...relative, visible, flow: loginStart === undefined ? 'restore' : 'login',
    timezoneSync, combined, longTaskMs: ms(longTaskMs),
    navigation: nav.type, cache: assetCache(performance.getEntriesByType('resource') as PerformanceResourceTiming[]),
    worker: nav.workerStart > 0, requestStart: ms(nav.requestStart), htmlBytes: nav.transferSize,
    responseWait: ms(nav.responseStart - nav.requestStart),
    dns: ms(nav.domainLookupEnd - nav.domainLookupStart),
    tcp: ms((nav.secureConnectionStart || nav.connectEnd) - nav.connectStart),
    tls: nav.secureConnectionStart ? ms(nav.connectEnd - nav.secureConnectionStart) : 0,
    ttfb: ms(nav.responseStart), html: ms(nav.responseEnd - nav.responseStart),
    dom: ms(nav.domInteractive),
  }
  void send('/performance/dashboard', payload).catch(() => {})
}
