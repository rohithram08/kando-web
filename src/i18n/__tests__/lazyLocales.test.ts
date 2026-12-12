// The app ships only English UI strings in the entry chunk; every other locale and
// all curriculum data load on demand. The global test setup preloads everything, so
// these tests reset modules to exercise the real lazy path from a cold start.
import { describe, it, expect, vi, beforeEach } from 'vitest'
import taUi from '../../locales/ta/ui.json'
import enCurriculum from '../../locales/en/curriculum.json'

type Resolver = typeof import('../translationResolver')
let r: Resolver

beforeEach(async () => {
  vi.resetModules()
  r = await import('../translationResolver')
})

describe('lazy locale loading (cold start)', () => {
  it('starts with English only', () => {
    expect(r.UI_DATA.en).toBeDefined()
    expect(r.UI_DATA.ta).toBeUndefined()
  })

  it('falls back to English until a locale loads, then translates', async () => {
    const english = r.t('nav.dashboard', 'en')
    expect(r.t('nav.dashboard', 'ta')).toBe(english) // not loaded yet: English fallback

    await r.loadUiLocale('ta')
    expect(r.UI_DATA.ta).toBeDefined()
    expect(r.t('nav.dashboard', 'ta')).toBe((taUi as any).nav.dashboard)
  })

  it('accepts any locale casing and is idempotent', async () => {
    await Promise.all([r.loadUiLocale('zh-cn'), r.loadUiLocale('zh_CN'), r.loadUiLocale('ZH-CN')])
    expect(r.UI_DATA['zh-CN']).toBeDefined()
    const before = r.useLocaleDataStore.getState().version
    await r.loadUiLocale('zh-CN') // already loaded: no extra bump
    expect(r.useLocaleDataStore.getState().version).toBe(before)
  })

  it('bumps the data version so subscribed components re-render', async () => {
    const before = r.useLocaleDataStore.getState().version
    await r.loadUiLocale('hi')
    expect(r.useLocaleDataStore.getState().version).toBeGreaterThan(before)
  })

  it('ignores unknown locales without throwing', async () => {
    await expect(r.loadUiLocale('xx')).resolves.toBeUndefined()
    await expect(r.loadUiLocale(undefined)).resolves.toBeUndefined()
    await expect(r.loadCurriculumLocale('xx')).resolves.toBeUndefined()
  })

  it('hasUiTranslations is true for lazily loadable locales that are not loaded yet', () => {
    expect(r.UI_DATA.ko).toBeUndefined()
    expect(r.hasUiTranslations('ko')).toBe(true)
    expect(r.hasUiTranslations('xx')).toBe(false)
  })

  it('curriculum loads on first use and the lookup then succeeds', async () => {
    const id = Object.keys(enCurriculum as Record<string, unknown>)[0]
    expect(r.getCurriculumTranslation(id, 'en')).toBeUndefined() // first call triggers the load
    await r.loadCurriculumLocale('en')
    expect(r.getCurriculumTranslation(id, 'en')).toBeDefined()
  })

  it('curriculum meaning falls back to the legacy field before the data arrives', () => {
    expect(r.getCurriculumMeaning({ id: 'definitely-not-loaded-yet', meaning: 'water' }, 'en')).toBe('water')
  })

  it('loadAllLocaleData makes every locale resident', async () => {
    await r.loadAllLocaleData()
    for (const code of ['ta', 'hi', 'de', 'zh-CN']) expect(r.UI_DATA[code]).toBeDefined()
  })
})
