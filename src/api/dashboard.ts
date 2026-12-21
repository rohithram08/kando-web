import { get } from './client'
import type { DailyGoalsResponse } from './goals'
import type { LeagueView } from '../types/models'
import type { UserReadingProgress } from '../types/reading'
import type { getAlertInbox } from './users'

interface Sections {
  goals: DailyGoalsResponse
  league: LeagueView
  reading: { progress: UserReadingProgress[] }
  inbox: Awaited<ReturnType<typeof getAlertInbox>>
}

let current: {
  ready: Promise<void>
  result?: Promise<Partial<Sections>>
  used: Set<keyof Sections>
  expires: number
} | undefined

export function clearDashboard() {
  current = undefined
}

// Install before React effects run. Goals must use the timezone saved by initialize.
export function startDashboard(ready: Promise<void>) {
  clearDashboard()
  const batch = { ready, used: new Set<keyof Sections>(), expires: Date.now() + 30000 }
  current = batch
  setTimeout(() => { if (current === batch) clearDashboard() }, 30000)
}

export async function section<K extends keyof Sections>(key: K, fallback: () => Promise<Sections[K]>): Promise<Sections[K]> {
  const batch = current
  if (!batch || Date.now() >= batch.expires || batch.used.has(key)) return fallback()
  // Only fetch when a dashboard consumer actually mounts.
  batch.result ??= batch.ready.then(async (): Promise<Partial<Sections>> => {
    if (current !== batch) return {}
    return get<Partial<Sections>>('/progress/dashboard', { timeout: 5000 })
  }).catch(() => ({}))
  const data = await batch.result
  if (current !== batch) throw new Error('Dashboard session changed')
  batch.expires = Math.min(batch.expires, Date.now() + 5000)
  batch.used.add(key)
  return data[key] ?? fallback()
}
