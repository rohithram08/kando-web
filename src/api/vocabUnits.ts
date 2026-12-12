import { get, post } from './client'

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

export async function fetchN5Units(): Promise<VocabUnitsBundle> {
  const res = await fetch('/data/vocab/v1/n5_units.json')
  if (!res.ok) {
    throw new Error(`Failed to load N5 vocab units (${res.status})`)
  }
  return res.json() as Promise<VocabUnitsBundle>
}

export async function fetchUnitProgress(): Promise<VocabUnitProgressRow[]> {
  try {
    const res = await get<{ progress: VocabUnitProgressRow[] }>('/vocab-units/progress')
    return Array.isArray(res?.progress) ? res.progress : []
  } catch {
    return []
  }
}

export async function completeVocabUnit(
  unitId: string,
  payload: { correctCount: number; totalCount: number; wordsMastered?: number },
): Promise<{ unit: VocabUnitProgressRow; attemptScore: number; attemptStars: number }> {
  return post<{
    unit: VocabUnitProgressRow
    attemptScore: number
    attemptStars: number
  }>(`/vocab-units/${encodeURIComponent(unitId)}/complete`, payload)
}
