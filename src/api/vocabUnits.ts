import { get, post } from './client'

export type JlptLevel = 'N5' | 'N4' | 'N3' | 'N2' | 'N1'

export interface VocabUnitWord {
  id: string
  word: string
  reading: string
  romaji?: string
  pos: string
  level: string
  levelAccuracy?: string
  meaning: string
  translations?: Record<string, { meaning: string; beta?: boolean }>
  example?: {
    jp: string
    reading?: string
    en?: string
  }
  source: string
  license: string
  sourceId: string
  retrievedAt: string
}

export interface VocabUnit {
  id: string
  order: number
  level: string
  levelAccuracy: string
  title: string
  goal: string
  estMinutes: number
  wordCount: number
  words: VocabUnitWord[]
}

export interface VocabUnitsBundle {
  version: string
  level: string
  levelAccuracy: string
  generatedAt: string
  license: string
  unitCount: number
  totalWords: number
  units: VocabUnit[]
}

export interface VocabUnitProgressRow {
  unitId: string
  status: 'not_started' | 'in_progress' | 'completed'
  bestScore: number
  stars: number
  wordsMastered: number
  attempts: number
  lastReviewedAt?: string
}

export interface CompleteVocabUnitResponse {
  unit: VocabUnitProgressRow
  attemptScore: number
  attemptStars: number
  awardedXp: number
  duplicateXp?: boolean
  totalXP?: number
  userLevel?: number
  streakDays?: number
}

export async function fetchUnitsByLevel(level: JlptLevel = 'N5'): Promise<VocabUnitsBundle> {
  const safe = ['N5', 'N4', 'N3', 'N2', 'N1'].includes(level) ? level.toLowerCase() : 'n5'
  const res = await fetch(`/data/vocab/v1/${safe}_units.json`)
  if (!res.ok) {
    throw new Error(`Failed to load ${level} vocab units (${res.status})`)
  }
  const bundle = await res.json() as VocabUnitsBundle
  const { contextFor } = await import('../content/practice')
  for (const unit of bundle.units) for (const word of unit.words) {
    if (!word.example) continue
    const entry=contextFor(word,safe.toUpperCase())
    if (entry) word.example={jp:entry.jp,reading:entry.reading,en:entry.en}
    else delete word.example
  }
  return bundle
}

export async function fetchN5Units(): Promise<VocabUnitsBundle> {
  return fetchUnitsByLevel('N5')
}

export async function fetchUnitProgress(): Promise<VocabUnitProgressRow[]> {
  const res = await get<{ progress: VocabUnitProgressRow[] }>('/vocab-units/progress')
  if (!Array.isArray(res?.progress)) throw new Error('Missing unit progress')
  return res.progress
}

export async function completeVocabUnit(
  unitId: string,
  payload: { answers: { wordId: string; choice: string }[] },
): Promise<CompleteVocabUnitResponse> {
  return post<CompleteVocabUnitResponse>(
    `/vocab-units/${encodeURIComponent(unitId)}/complete`,
    payload,
  )
}
