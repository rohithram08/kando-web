import React, { Suspense } from 'react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react'
import { ErrorBoundary } from 'react-error-boundary'

vi.mock('../register', async (orig) => ({ ...(await orig<typeof import('../register')>()), applyUpdateAndReload: vi.fn() }))

import { applyUpdateAndReload } from '../register'
import { lazyWithRetry } from '../../utils/lazyWithRetry'
import { RouteErrorFallback } from '../../components/common/RouteErrorBoundary'
import UpdatePrompt, { STALE_PROMPT_GRACE_MS } from '../../components/pwa/UpdatePrompt'
import { installChunkErrorListeners, isChunkLoadError, staleKind } from '../chunkErrors'
import { useUpdateStore } from '../updateStore'
import { useSettingsStore } from '../../store/settingsStore'
import enUi from '../../locales/en/ui.json'
import taUi from '../../locales/ta/ui.json'

const CHUNK_404 = () => new TypeError('Failed to fetch dynamically imported module: https://kando.test/assets/KanjiPage-3fa9c1.js')

function Harness({ importer }: { importer: () => Promise<{ default: React.ComponentType }> }) {
  const Lazy = React.useMemo(() => lazyWithRetry(importer, { retryDelayMs: 0 }), [importer])
  return (
    <>
      <ErrorBoundary FallbackComponent={RouteErrorFallback}>
        <Suspense fallback={<div>loading…</div>}><Lazy /></Suspense>
      </ErrorBoundary>
      <UpdatePrompt />
    </>
  )
}

beforeEach(() => {
  useUpdateStore.getState().reset()
  useSettingsStore.setState({ displayLanguage: 'en' } as never)
  vi.mocked(applyUpdateAndReload).mockClear()
  vi.spyOn(console, 'error').mockImplementation(() => {}) // React logs caught boundary errors
})
afterEach(() => { vi.restoreAllMocks(); useSettingsStore.setState({ displayLanguage: 'en' } as never) })

describe('isChunkLoadError', () => {
  it.each([
    'Failed to fetch dynamically imported module: https://x/assets/a.js',
    'error loading dynamically imported module: https://x/assets/a.js',
    'Importing a module script failed.',
    'Unable to preload CSS for /assets/a.css',
    'Loading chunk 12 failed.',
  ])('recognises %s', (m) => expect(isChunkLoadError(new Error(m))).toBe(true))

  it('ignores unrelated errors', () => {
    for (const e of [new Error('x is not a function'), new TypeError('Cannot read properties of undefined'), null, undefined, new Error('Network Error')]) {
      expect(isChunkLoadError(e)).toBe(false)
    }
  })
})

describe('G2: stale chunk after a deploy shows a translated reload prompt, not a blank page', () => {
  it('a lazy route whose chunk 404s renders the "new version available, reload" notice', async () => {
    render(<Harness importer={() => Promise.reject(CHUNK_404())} />)
    const notice = await screen.findByTestId('stale-version-notice')
    expect(notice).toHaveAttribute('data-kind', 'stale')
    expect(screen.getByText(enUi.pwa.stale_title)).toBeInTheDocument()
    expect(screen.getByText(enUi.pwa.stale_body)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: enUi.pwa.reload })).toBeInTheDocument()
    expect(document.body.textContent?.trim()).not.toBe('') // not blank
    expect(screen.queryByText('Unable to Load Page')).not.toBeInTheDocument() // not the generic English error
  })

  it('shows only ONE prompt: the global prompt stays hidden while the route notice is visible', async () => {
    render(<Harness importer={() => Promise.reject(CHUNK_404())} />)
    await screen.findByTestId('stale-version-notice')
    expect(useUpdateStore.getState().staleChunk).toBe(true)
    // never two prompts, not even briefly: check immediately AND after the grace period has passed
    expect(screen.queryByTestId('stale-chunk-prompt')).not.toBeInTheDocument()
    await act(async () => { await new Promise((r) => setTimeout(r, STALE_PROMPT_GRACE_MS + 150)) })
    expect(screen.queryByTestId('stale-chunk-prompt')).not.toBeInTheDocument()
    expect(screen.getAllByText(enUi.pwa.stale_title)).toHaveLength(1)
  })

  it('the prompt is translated (Tamil), not English', async () => {
    useSettingsStore.setState({ displayLanguage: 'ta' } as never)
    render(<Harness importer={() => Promise.reject(CHUNK_404())} />)
    await screen.findByTestId('stale-version-notice')
    expect(taUi.pwa.stale_title).not.toBe(enUi.pwa.stale_title)
    expect(screen.getByText(taUi.pwa.stale_title)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: taUi.pwa.reload })).toBeInTheDocument()
    expect(screen.queryByText(enUi.pwa.stale_title)).not.toBeInTheDocument()
  })

  it('clicking Reload activates the update path (waiting worker, then reload) instead of doing nothing', async () => {
    render(<Harness importer={() => Promise.reject(CHUNK_404())} />)
    fireEvent.click(await screen.findByRole('button', { name: enUi.pwa.reload }))
    expect(applyUpdateAndReload).toHaveBeenCalledTimes(1)
  })

  it('offline users get the offline message, not "new version available"', async () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    expect(staleKind()).toBe('offline')
    render(<Harness importer={() => Promise.reject(CHUNK_404())} />)
    const notice = await screen.findByTestId('stale-version-notice')
    expect(notice).toHaveAttribute('data-kind', 'offline')
    expect(screen.getByText(enUi.pwa.offline_title)).toBeInTheDocument()
    expect(screen.queryByText(enUi.pwa.stale_title)).not.toBeInTheDocument()
  })

  it('retries once: a transient failure that succeeds on retry renders the page with no prompt', async () => {
    const importer = vi.fn()
      .mockRejectedValueOnce(CHUNK_404())
      .mockResolvedValueOnce({ default: () => <div>kanji page</div> })
    render(<Harness importer={importer} />)
    expect(await screen.findByText('kanji page')).toBeInTheDocument()
    expect(importer).toHaveBeenCalledTimes(2)
    expect(useUpdateStore.getState().staleChunk).toBe(false)
  })

  it('a non-chunk render error keeps the existing generic fallback and does not claim a new version', async () => {
    const Boom = () => { throw new Error('x is not a function') }
    render(<Harness importer={() => Promise.resolve({ default: Boom })} />)
    expect(await screen.findByText('Unable to Load Page')).toBeInTheDocument()
    expect(screen.queryByTestId('stale-version-notice')).not.toBeInTheDocument()
    expect(useUpdateStore.getState().staleChunk).toBe(false)
  })
})

describe('global safety net for chunk failures outside <LazyRoute>', () => {
  let off: () => void
  beforeEach(() => { off = installChunkErrorListeners(window) })
  afterEach(() => off())

  it('vite:preloadError shows the global translated prompt', async () => {
    render(<UpdatePrompt />)
    expect(screen.queryByTestId('stale-chunk-prompt')).not.toBeInTheDocument()
    act(() => { window.dispatchEvent(new Event('vite:preloadError')) })
    expect(await screen.findByTestId('stale-chunk-prompt')).toBeInTheDocument()
    expect(screen.getByText(enUi.pwa.stale_title)).toBeInTheDocument()
  })

  it('an unhandled chunk-load rejection shows it; an unrelated rejection does not', async () => {
    render(<UpdatePrompt />)
    act(() => { window.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: new Error('Network Error') })) })
    expect(screen.queryByTestId('stale-chunk-prompt')).not.toBeInTheDocument()
    act(() => { window.dispatchEvent(Object.assign(new Event('unhandledrejection'), { reason: CHUNK_404() })) })
    await waitFor(() => expect(screen.getByTestId('stale-chunk-prompt')).toBeInTheDocument())
  })
})

describe('waiting-worker update prompt', () => {
  it('appears when a worker is waiting, can be dismissed for the session, and Reload applies it', () => {
    render(<UpdatePrompt />)
    expect(screen.queryByTestId('update-prompt')).not.toBeInTheDocument()
    act(() => useUpdateStore.getState().setSwWaiting(true))
    expect(screen.getByTestId('update-prompt')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: enUi.pwa.reload }))
    expect(applyUpdateAndReload).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole('button', { name: enUi.pwa.later }))
    expect(screen.queryByTestId('update-prompt')).not.toBeInTheDocument()
  })
})
