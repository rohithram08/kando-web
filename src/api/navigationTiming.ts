// One navigation per document. Only relative timings and server-issued random IDs.
const marks: Record<string, number> = {}
const ids: Record<string, string> = {}
let reported = false
let loginStart: number | undefined

export function beginLogin() {
  loginStart = Math.round(performance.now())
  for (const key of Object.keys(ids)) delete ids[key]
  marks.authStart = loginStart
  delete marks.authEnd
  delete marks.progressEnd
}

export function markStartup(key: 'bootstrap' | 'authStart' | 'authEnd' | 'progressEnd') {
  const early = key === 'authStart' && performance.getEntriesByName?.('session-start')[0]
  marks[key] ??= Math.round(early ? early.startTime : performance.now())
}

export function correlate(url: string, id: unknown) {
  if (typeof id !== 'string' || !/^[a-f0-9-]{36}$/.test(id)) return
  if (url === '/auth/me' || url === '/auth/login') ids.authId ??= id
  if (url === '/progress' || url === '/progress/initialize') ids.progressId ??= id
}

export function dashboardPainted() {
  if (reported || !import.meta.env.PROD || !performance.getEntriesByType) return
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming
  if (!nav || (loginStart === undefined && !['/', '/progress', '/dashboard'].includes(new URL(nav.name).pathname))) return
  // An anonymous landing followed by an interactive login includes user think time.
  if (marks.authStart === undefined || !ids.authId) return
  reported = true
  const visible = Math.round(performance.now()) - (loginStart ?? 0)
  if (visible < 2500 && Math.random() >= 0.05) return
  const ms = (n: number) => Math.max(0, Math.round(n))
  const payload = {
    ...ids, visible, flow: loginStart === undefined ? 'restore' : 'login',
    ...(loginStart === undefined ? marks : {
      authStart: 0, authEnd: marks.authEnd - loginStart, progressEnd: marks.progressEnd - loginStart,
    }),
    dns: ms(nav.domainLookupEnd - nav.domainLookupStart),
    tcp: ms((nav.secureConnectionStart || nav.connectEnd) - nav.connectStart),
    tls: nav.secureConnectionStart ? ms(nav.connectEnd - nav.secureConnectionStart) : 0,
    ttfb: ms(nav.responseStart), html: ms(nav.responseEnd - nav.responseStart),
    dom: ms(nav.domInteractive),
  }
  void import('./client').then(({ post }) => post('/performance/dashboard', payload)).catch(() => {})
}
