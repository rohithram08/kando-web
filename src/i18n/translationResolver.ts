import { CurriculumTranslationEntry, CurriculumTranslations, UiTranslations } from './types'
import { SUPPORTED_LOCALES, normalizeLocale, DEFAULT_LOCALE, applyLocaleDirection, isSupportedLocale } from './languageUtils'
import { useSettingsStore } from '../store/settingsStore'

import { create } from 'zustand'
// English is the universal fallback, so it ships in the main bundle (~40 KB).
import enUi from '../locales/en/ui.json'

// Every other locale, and ALL curriculum data (1.3 MB for English alone), is
// loaded on demand. Before this, `eager: true` put 2.4 MB of JSON for all 12
// languages into the entry chunk that every visitor had to download and parse.
const uiLoaders = import.meta.glob(['../locales/*/ui.json', '!../locales/en/ui.json']) as Record<
  string,
  () => Promise<{ default: UiTranslations }>
>
const curriculumLoaders = import.meta.glob('../locales/*/curriculum.json') as Record<
  string,
  () => Promise<{ default: CurriculumTranslations }>
>

const folderOf = (path: string): string | undefined => path.match(/locales\/([^/]+)\//)?.[1]
const indexLoaders = <T>(loaders: Record<string, () => Promise<T>>) => {
  const out = new Map<string, { code: string; load: () => Promise<T> }>()
  for (const [path, load] of Object.entries(loaders)) {
    const code = folderOf(path)
    if (code) out.set(code.toLowerCase(), { code, load })
  }
  return out
}
const UI_LOADERS = indexLoaders(uiLoaders)
const CURRICULUM_LOADERS = indexLoaders(curriculumLoaders)
// These dictionaries have vocabulary meanings only. Keep them out of the
// startup bundle and never construct a request path from raw user input.
for (const language of SUPPORTED_LOCALES) {
  if (language.curriculumStatus !== 'machine') continue
  const code = language.code
  CURRICULUM_LOADERS.set(code.toLowerCase(), {
    code,
    async load() {
      const response = await fetch('/data/meanings/v1/' + code + '.json')
      if (!response.ok) throw new Error('Translation unavailable')
      const values: Record<string,string> = await response.json()
      const entries: CurriculumTranslations = {}
      for (const [id, meaning] of Object.entries(values)) {
        if (/^n[1-5][v_]\d+$/.test(id) && typeof meaning === 'string' && meaning.trim()) {
          entries[id] = { meaning, machine: true }
        }
      }
      return { default: entries }
    },
  })
}

export const UI_DATA: Record<string, UiTranslations> = { en: enUi as UiTranslations }
const CURRICULUM_DATA: Record<string, CurriculumTranslations> = {}

/**
 * Bumps whenever lazily loaded locale data arrives. Components that call
 * useI18n() (and App itself) subscribe, so they re-render with the real strings.
 */
export const useLocaleDataStore = create<{ version: number }>(() => ({ version: 0 }))
const bumpLocaleData = () => useLocaleDataStore.setState((st) => ({ version: st.version + 1 }))

const pendingLoads = new Map<string, Promise<void>>()

function loadOnce(key: string, run: () => Promise<void>): Promise<void> {
  const existing = pendingLoads.get(key)
  if (existing) return existing
  const p = run().catch(() => {
    // Offline or a stale chunk: allow a retry later. t() falls back to English meanwhile.
    pendingLoads.delete(key)
  })
  pendingLoads.set(key, p)
  return p
}

/** Load the UI strings for a locale (no-op for English or an unknown/loaded locale). */
export function loadUiLocale(localeRaw?: string | null): Promise<void> {
  const clean = (localeRaw || '').trim().replace(/_/g, '-').toLowerCase()
  const entry = UI_LOADERS.get(clean)
  if (!entry || UI_DATA[entry.code]) return Promise.resolve()
  return loadOnce(`ui:${entry.code}`, async () => {
    const mod = await entry.load()
    registerUiLocale(entry.code, mod.default)
    bumpLocaleData()
  })
}

/** Load curriculum translations (meanings, explanations) for a locale. */
export function loadCurriculumLocale(localeRaw?: string | null): Promise<void> {
  const clean = (localeRaw || '').trim().replace(/_/g, '-').toLowerCase()
  const entry = CURRICULUM_LOADERS.get(clean)
  if (!entry || CURRICULUM_DATA[entry.code]) return Promise.resolve()
  return loadOnce(`curriculum:${entry.code}`, async () => {
    const mod = await entry.load()
    registerCurriculumLocale(entry.code, mod.default)
    bumpLocaleData()
  })
}

/** Everything, for tests and tooling that need all locales resident. */
export async function loadAllLocaleData(): Promise<void> {
  await Promise.all([
    ...[...UI_LOADERS.values()].map((e) => loadUiLocale(e.code)),
    ...[...indexLoaders(curriculumLoaders).values()].map((e) => loadCurriculumLocale(e.code)),
  ])
}

/**
 * True only when real UI translation data exists (bundled, lazily loadable, or
 * registered) for the locale. SUPPORTED_LOCALES is a catalogue of *intended* languages; this is the
 * source of truth for which of them actually translate the interface today.
 */
export function hasUiTranslations(locale?: string | null): boolean {
  if (!locale) return false
  const raw = locale.trim().replace(/_/g, '-')
  return Boolean(UI_DATA[raw] || UI_DATA[raw.toLowerCase()] || UI_LOADERS.has(raw.toLowerCase()))
}

const MAX_MISSING_KEYS = 500
const missingKeysTracker = new Set<string>()

/**
 * Returns a list of all detected missing translation keys in format "locale:key".
 */
export function getMissingKeys(): string[] {
  return Array.from(missingKeysTracker)
}

/**
 * Reset the missing translation keys tracker.
 */
export function clearMissingKeys(): void {
  missingKeysTracker.clear()
}

/**
 * Register additional UI translations dynamically.
 */
export function registerUiLocale(locale: string, translations: UiTranslations): void {
  UI_DATA[locale] = translations
  UI_DATA[locale.toLowerCase()] = translations
}

/**
 * Register additional Curriculum translations dynamically.
 */
export function registerCurriculumLocale(locale: string, translations: CurriculumTranslations): void {
  CURRICULUM_DATA[locale] = translations
  CURRICULUM_DATA[locale.toLowerCase()] = translations
}

/**
 * Safely retrieve the currently active displayLanguage from the settings store.
 */
function getActiveDisplayLocale(): string {
  try {
    const store = (useSettingsStore as any)?.getState?.()
    return store?.displayLanguage || store?.nativeLanguage || DEFAULT_LOCALE
  } catch {
    return DEFAULT_LOCALE
  }
}

/** Load the active display language's strings. Awaited once at boot so the first paint is localised. */
export function preloadActiveLocale(): Promise<void> {
  return loadUiLocale(getActiveDisplayLocale())
}

// Keep strings loaded when the language changes from anywhere (picker, server profile sync).
try {
  ;(useSettingsStore as any)?.subscribe?.((state: any, prev: any) => {
    if (state?.displayLanguage !== prev?.displayLanguage || state?.nativeLanguage !== prev?.nativeLanguage) {
      void loadUiLocale(state?.displayLanguage || state?.nativeLanguage)
    }
  })
} catch {
  // settings store unavailable (very early init): preloadActiveLocale() covers boot
}

/**
 * Resolve a UI translation string with dot notation (e.g. 'nav.vocabulary')
 * and dynamic parameter interpolation (e.g. { count: 5 }).
 *
 * Supports flexible polymorphic call signatures:
 *   - t('nav.lessons')
 *   - t('nav.lessons', 'ko')
 *   - t('nav.lessons', 'Default Label')
 *   - t('nav.lessons', 'ko', 'Default Label')
 *   - t('common.streak', { count: 5 })
 *   - t('common.streak', { count: 5 }, '5 Day Streak')
 *   - t('common.streak', 'ko', { count: 5 })
 *   - t('common.streak', 'ko', { count: 5 }, '5 Day Streak')
 *
 * Fallbacks: target locale -> 'en' -> fallbackArg -> key string.
 */
export function t(
  key: string,
  arg1?: any,
  arg2?: any,
  arg3?: string
): string {
  if (!key) return ''

  let targetLocale: string
  let params: Record<string, string | number> | undefined
  let fallback: string | undefined

  if (arg1 && typeof arg1 === 'object') {
    // t(key, params, fallback)
    targetLocale = getActiveDisplayLocale()
    params = arg1
    fallback = typeof arg2 === 'string' ? arg2 : undefined
  } else if (typeof arg1 === 'string') {
    if (isSupportedLocale(arg1) || UI_DATA[arg1] || UI_DATA[arg1.toLowerCase()]) {
      // t(key, locale, paramsOrFallback, fallback)
      targetLocale = arg1
      if (arg2 && typeof arg2 === 'object') {
        params = arg2
        fallback = typeof arg3 === 'string' ? arg3 : undefined
      } else if (typeof arg2 === 'string') {
        fallback = arg2
      } else {
        fallback = arg3
      }
    } else {
      // arg1 is not a recognized locale -> treat as fallback string!
      // t(key, fallback, params)
      targetLocale = getActiveDisplayLocale()
      fallback = arg1
      if (arg2 && typeof arg2 === 'object') {
        params = arg2
      }
    }
  } else {
    // arg1 is undefined/null
    targetLocale = getActiveDisplayLocale()
    if (arg2 && typeof arg2 === 'object') {
      params = arg2
      fallback = typeof arg3 === 'string' ? arg3 : undefined
    } else if (typeof arg2 === 'string') {
      fallback = arg2
    } else {
      fallback = arg3
    }
  }

  const rawKey = targetLocale ? targetLocale.trim().replace(/_/g, '-') : ''
  const locale = UI_DATA[rawKey]
    ? rawKey
    : UI_DATA[rawKey.toLowerCase()]
    ? rawKey.toLowerCase()
    : normalizeLocale(targetLocale)

  const parts = key.split('.')

  // 1. Try target locale
  let val: any = UI_DATA[locale]
  for (const part of parts) {
    if (val && typeof val === 'object' && part in val) {
      val = val[part]
    } else {
      val = undefined
      break
    }
  }

  let template: string | undefined

  if (typeof val === 'string' && val.trim() !== '') {
    template = val
  } else if (locale !== DEFAULT_LOCALE) {
    // Record missing key in target locale (bounded to MAX_MISSING_KEYS)
    if (missingKeysTracker.size < MAX_MISSING_KEYS) {
      missingKeysTracker.add(`${locale}:${key}`)
    }

    // 2. Fall back to English if target was non-English
    let fallbackVal: any = UI_DATA[DEFAULT_LOCALE]
    for (const part of parts) {
      if (fallbackVal && typeof fallbackVal === 'object' && part in fallbackVal) {
        fallbackVal = fallbackVal[part]
      } else {
        fallbackVal = undefined
        break
      }
    }
    if (typeof fallbackVal === 'string' && fallbackVal.trim() !== '') {
      template = fallbackVal
    }
  }

  if (!template) {
    // 3. Fallback argument or key
    template = fallback !== undefined ? fallback : key
  }

  // 4. Perform parameter interpolation: replace {paramName}
  if (params && typeof params === 'object') {
    let interpolated = template
    Object.entries(params).forEach(([paramKey, paramVal]) => {
      const valStr = paramVal !== undefined && paramVal !== null ? String(paramVal) : ''
      interpolated = interpolated.replace(new RegExp(`\\{${paramKey}\\}`, 'g'), valStr)
    })
    return interpolated
  }

  return template
}

/**
 * Get curriculum translation entry for an ID.
 * Merges target locale translation over English translation so any missing
 * fields gracefully fall back to English.
 */
export function getCurriculumTranslation(id: string, localeRaw?: string | null): CurriculumTranslationEntry | undefined {
  // First use triggers the (lazy) download; subscribers re-render when it lands.
  // Until then callers fall back to the item's own legacy meaning fields.
  if (!CURRICULUM_DATA.en) void loadCurriculumLocale('en')
  const wanted = normalizeLocale(localeRaw)
  if (wanted !== 'en' && !CURRICULUM_DATA[wanted]) void loadCurriculumLocale(wanted)
  const rawKey = localeRaw ? localeRaw.trim() : ''
  const locale = CURRICULUM_DATA[rawKey] || CURRICULUM_DATA[rawKey.toLowerCase()]
    ? (CURRICULUM_DATA[rawKey] ? rawKey : rawKey.toLowerCase())
    : normalizeLocale(localeRaw)
  const enEntry = CURRICULUM_DATA.en?.[id]
  const targetEntry = CURRICULUM_DATA[locale]?.[id]

  if (!enEntry && !targetEntry) {
    return undefined
  }

  if (locale === 'en' || !targetEntry) {
    return enEntry
  }

  return {
    ...(enEntry || {}),
    ...Object.fromEntries(
      Object.entries(targetEntry).filter(([_, v]) => v !== undefined && v !== '' && (Array.isArray(v) ? v.length > 0 : true))
    ),
  }
}

/**
 * Resolves the display meaning for any curriculum item (vocab, kanji, grammar)
 * with robust fallbacks:
 * 1. Target locale meaning
 * 2. English locale meaning
 * 3. Legacy meaning field on the object
 * 4. Japanese headword (kanji / word / char / pattern)
 */
export function getCurriculumMeaning(item: any, localeRaw?: string | null): string {
  if (!item) return ''
  const locale = normalizeLocale(localeRaw)

  if (item.id) {
    const entry = getCurriculumTranslation(item.id, locale)
    if (entry?.meaning && entry.meaning.trim() !== '') {
      return entry.meaning
    }
  }

  // Fallback to direct properties on legacy object
  if (locale === 'ta' && item.meaning_ta) return item.meaning_ta
  if (locale === 'hi' && item.meaning_hi) return item.meaning_hi
  if (item.meaning && typeof item.meaning === 'string') return item.meaning
  if (item.meaning_en && typeof item.meaning_en === 'string') return item.meaning_en
  if (item.en && typeof item.en === 'string') return item.en

  // Final fallback to Japanese headword
  return item.word || item.kanji || item.char || item.pattern || ''
}

/**
 * Resolves explanation for a grammar or lesson item.
 */
export function getCurriculumExplanation(item: any, localeRaw?: string | null): string {
  if (!item) return ''
  const locale = normalizeLocale(localeRaw)

  if (item.id) {
    const entry = getCurriculumTranslation(item.id, locale)
    if (entry?.explanation && entry.explanation.trim() !== '') {
      return entry.explanation
    }
  }

  if (locale === 'ta' && item.explanation_ta) return item.explanation_ta
  if (locale === 'hi' && item.explanation_hi) return item.explanation_hi
  if (item.explanation && typeof item.explanation === 'string') return item.explanation
  if (item.explanation_en && typeof item.explanation_en === 'string') return item.explanation_en

  return ''
}

/**
 * Synchronize document direction with locale
 */
export function syncDocumentDirection(localeRaw?: string | null): void {
  applyLocaleDirection(localeRaw)
}
