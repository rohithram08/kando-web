// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'

const ROOT = path.resolve(__dirname, '../../..')
const SW_SRC = fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8').replace(/__SW_VERSION__/g, 'test1')
const KILL_SRC = fs.readFileSync(path.join(ROOT, 'public/sw-kill.js'), 'utf8')
const ORIGIN = 'https://kando.test'

// ---------- in-memory CacheStorage ----------
class FakeCache {
  store = new Map<string, Response>()
  private k(r: RequestInfo | URL | { url: string }) {
    const url = typeof r === 'string' ? r : (r as { url: string }).url ?? String(r)
    return new URL(url, ORIGIN).toString()
  }
  async match(r: RequestInfo | URL) { const v = this.store.get(this.k(r)); return v ? v.clone() : undefined }
  async put(r: RequestInfo | URL, res: Response) { this.store.set(this.k(r), res) }
  async delete(r: RequestInfo | URL) { return this.store.delete(this.k(r)) }
  async keys() { return [...this.store.keys()].map((url) => ({ url })) }
  async addAll(reqs: Array<RequestInfo | URL>) {
    for (const r of reqs) {
      const res = await (sandboxFetch as (r: unknown) => Promise<Response>)(r)
      if (!res.ok) throw new Error('addAll failed ' + (typeof r === 'string' ? r : (r as Request).url))
      await this.put(r, res)
    }
  }
}
class FakeCaches {
  map = new Map<string, FakeCache>()
  async open(n: string) { if (!this.map.has(n)) this.map.set(n, new FakeCache()); return this.map.get(n)! }
  async keys() { return [...this.map.keys()] }
  async delete(n: string) { return this.map.delete(n) }
}

let sandboxFetch: (r: unknown) => Promise<Response>
type Listener = (e: any) => void
let listeners: Record<string, Listener>
let caches: FakeCaches
let fetchMock: any
let selfObj: any

const HTML = (assets: string[] = ['/assets/index-aaa.js', '/assets/index-bbb.css']) =>
  `<!doctype html><html><head>${assets.map((a) => (a.endsWith('.css') ? `<link rel="stylesheet" href="${a}">` : `<script type="module" src="${a}"></script>`)).join('')}</head><body><div id="root"></div></body></html>`
const htmlRes = (body = HTML(), headers: Record<string, string> = {}) =>
  new Response(body, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', ...headers } })

function load(src = SW_SRC) {
  listeners = {}
  caches = new FakeCaches()
  fetchMock = vi.fn()
  sandboxFetch = (r) => fetchMock(r)
  selfObj = {
    location: { origin: ORIGIN },
    addEventListener: (t: string, fn: Listener) => { listeners[t] = fn },
    skipWaiting: vi.fn(),
    registration: { unregister: vi.fn(async () => true) },
    clients: { matchAll: vi.fn(async () => []) },
  }
  const sandbox: any = {
    self: selfObj, caches, fetch: (r: unknown) => fetchMock(r), Response,
    Request: class extends Request { constructor(u: string, i?: RequestInit) { super(new URL(u, ORIGIN).toString(), i) } },
    Headers, URL,
    setTimeout: (...a: [() => void, number]) => globalThis.setTimeout(...a),
    clearTimeout: (t: any) => globalThis.clearTimeout(t), Promise, console,
  }
  vm.runInNewContext(src, sandbox)
  return selfObj
}

function fire(type: string, props: Record<string, unknown> = {}) {
  const waits: Promise<unknown>[] = []
  let responded: Promise<Response> | undefined
  const event = { ...props, waitUntil: (p: Promise<unknown>) => { waits.push(p) }, respondWith: (p: Promise<Response>) => { responded = Promise.resolve(p) } }
  listeners[type]?.(event)
  return { event, waits, get responded() { return responded } }
}
const req = (p: string, init: { method?: string; mode?: string; headers?: Record<string, string>; origin?: string } = {}) => ({
  url: (init.origin ?? ORIGIN) + p, method: init.method ?? 'GET', mode: init.mode ?? 'cors', headers: new Headers(init.headers ?? {}),
})
const settle = async (r: ReturnType<typeof fire>) => { await Promise.all(r.waits) }

beforeEach(() => { load() })
afterEach(() => { vi.useRealTimers() })

describe('request classification (what the worker will and will not touch)', () => {
  const kind = (r: ReturnType<typeof req>) => selfObj.kandoSwPolicy.classifyRequest(r, ORIGIN)

  it('handles SPA navigations, hashed assets and the precached shell files only', () => {
    expect(kind(req('/', { mode: 'navigate' }))).toBe('navigation')
    expect(kind(req('/kanji/12', { mode: 'navigate' }))).toBe('navigation')
    expect(kind(req('/assets/index-abc.js'))).toBe('asset')
    expect(kind(req('/assets/font-abc.woff2'))).toBe('asset')
    expect(kind(req('/offline.html'))).toBe('precached')
    expect(kind(req('/icons/icon-192.png'))).toBe('precached')
  })

  it('NEVER touches /api/*, /storage/*, story JSON (/data/*), even as navigations', () => {
    for (const p of ['/api/auth/me', '/api/ai/koe-lab/consent', '/storage/avatars/a.png', '/data/reading/v1/story-1.json', '/data/anything.json']) {
      expect(kind(req(p))).toBeNull()
      expect(kind(req(p, { mode: 'navigate' }))).toBeNull()
    }
  })

  it('never touches non-GET, cross-origin, Authorization or Range requests, or the worker scripts', () => {
    for (const m of ['POST', 'PUT', 'DELETE', 'PATCH', 'HEAD']) expect(kind(req('/assets/a.js', { method: m }))).toBeNull()
    expect(kind(req('/assets/a.js', { origin: 'https://evil.test' }))).toBeNull()
    expect(kind(req('/assets/a.js', { headers: { Authorization: 'Bearer x' } }))).toBeNull()
    expect(kind(req('/assets/a.mp3', { headers: { Range: 'bytes=0-1' } }))).toBeNull()
    expect(kind(req('/sw.js'))).toBeNull()
    expect(kind(req('/sw-kill.js'))).toBeNull()
  })

  it('does not treat static html files or non-asset paths as the app shell', () => {
    expect(kind(req('/google6f67dc6143af23a1.html', { mode: 'navigate' }))).toBeNull()
    expect(kind(req('/docs/readme.html', { mode: 'navigate' }))).toBeNull()
    expect(kind(req('/ads.txt', { mode: 'navigate' }))).toBeNull()
    expect(kind(req('/some/random.json'))).toBeNull()
  })

  it('a fetch event for an API URL is left to the browser (no respondWith, no fetch)', () => {
    const r = fire('fetch', { request: req('/api/auth/me') })
    expect(r.responded).toBeUndefined()
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('isCacheableResponse', () => {
  const ok = (extra: Record<string, unknown> = {}, headers: Record<string, string> = {}) =>
    ({ status: 200, type: 'basic', redirected: false, headers: new Headers(headers), ...extra })
  const can = (r: unknown) => selfObj.kandoSwPolicy.isCacheableResponse(r)

  it('accepts a plain 200 basic response', () => expect(can(ok())).toBe(true))
  it('rejects Set-Cookie, Authorization and WWW-Authenticate responses', () => {
    expect(can(ok({}, { 'set-cookie': 'a=b' }))).toBe(false)
    expect(can(ok({}, { authorization: 'x' }))).toBe(false)
    expect(can(ok({}, { 'www-authenticate': 'Basic' }))).toBe(false)
  })
  it('rejects no-store, private, Vary:* responses', () => {
    expect(can(ok({}, { 'cache-control': 'no-store' }))).toBe(false)
    expect(can(ok({}, { 'cache-control': 'private, max-age=0' }))).toBe(false)
    expect(can(ok({}, { vary: '*' }))).toBe(false)
  })
  it('rejects redirects, errors, opaque and cors responses', () => {
    expect(can(ok({ redirected: true }))).toBe(false)
    for (const s of [201, 204, 206, 301, 304, 401, 403, 404, 500]) expect(can(ok({ status: s }))).toBe(false)
    expect(can(ok({ type: 'opaque' }))).toBe(false)
    expect(can(ok({ type: 'cors' }))).toBe(false)
  })
})

describe('lifecycle: versioned caches, minimal precache, no skipWaiting / clients.claim', () => {
  it('precaches exactly the minimal shell into a versioned cache, and does NOT skipWaiting', async () => {
    fetchMock.mockImplementation(async (r: { url: string }) => (r.url.endsWith('.html') ? htmlRes() : new Response('x', { status: 200 })))
    const r = fire('install')
    await settle(r)
    expect(selfObj.skipWaiting).not.toHaveBeenCalled()
    expect([...caches.map.keys()]).toEqual(['kando-shell-test1'])
    const cached = (await caches.map.get('kando-shell-test1')!.keys()).map((k: { url: string }) => new URL(k.url).pathname).sort()
    expect(cached).toEqual(['/icons/icon-192.png', '/index.html', '/manifest.json', '/offline.html'])
    // the main bundle / chunks / story JSON are NOT precached
    expect(cached.some((p: string) => p.startsWith('/assets/') || p.startsWith('/data/'))).toBe(false)
  })

  it('fails installation (so no half-installed worker) when a precache file is missing', async () => {
    fetchMock.mockImplementation(async (r: { url: string }) => (r.url.endsWith('offline.html') ? new Response('nope', { status: 404 }) : new Response('x')))
    const r = fire('install')
    await expect(Promise.all(r.waits)).rejects.toThrow()
  })

  it('activate deletes old kando caches, keeps current ones and foreign caches, and never claims clients', async () => {
    for (const n of ['kando-shell-old', 'kando-assets-old', 'kando-shell-test1', 'kando-assets-test1', 'someone-elses']) await caches.open(n)
    const r = fire('activate')
    await settle(r)
    expect([...caches.map.keys()].sort()).toEqual(['kando-assets-test1', 'kando-shell-test1', 'someone-elses'])
    expect(selfObj.clients.matchAll).not.toHaveBeenCalled()
    const code = SW_SRC.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
    expect(code).not.toMatch(/clients\s*\.\s*claim\s*\(/)
    // skipWaiting is only reachable from the message handler, never from install
    expect(code.match(/skipWaiting\s*\(/g)).toHaveLength(1)
  })

  it('only skips waiting on an explicit SKIP_WAITING message', () => {
    fire('message', { data: { type: 'NOPE' } })
    fire('message', { data: null })
    expect(selfObj.skipWaiting).not.toHaveBeenCalled()
    fire('message', { data: { type: 'SKIP_WAITING' } })
    expect(selfObj.skipWaiting).toHaveBeenCalledTimes(1)
  })

  it('cache names carry the build version', () => {
    expect(selfObj.kandoSwPolicy.SHELL_CACHE).toBe('kando-shell-test1')
    expect(selfObj.kandoSwPolicy.ASSET_CACHE).toBe('kando-assets-test1')
    expect(fs.readFileSync(path.join(ROOT, 'public/sw.js'), 'utf8')).toContain("'__SW_VERSION__'")
  })
})

describe('navigation: network-first, cached shell only as an offline fallback', () => {
  const nav = (p = '/kanji') => ({ request: req(p, { mode: 'navigate' }) })

  it('returns the NETWORK response when online even if a (stale) shell is cached', async () => {
    const shells = await caches.open('kando-shell-test1')
    await shells.put('/index.html', htmlRes('<div id="root">STALE</div>'))
    fetchMock.mockResolvedValue(htmlRes('<div id="root">FRESH</div>'))
    const r = fire('fetch', nav())
    expect(await (await r.responded)!.text()).toContain('FRESH')
    await settle(r)
    expect(await (await shells.match('/index.html'))!.text()).toContain('FRESH') // refreshed for next time
  })

  it('stores a single shell entry (not one per route)', async () => {
    fetchMock.mockImplementation(async () => htmlRes())
    for (const p of ['/a', '/b', '/c/d']) { const r = fire('fetch', nav(p)); await r.responded; await settle(r) }
    const shells = caches.map.get('kando-shell-test1')!
    expect((await shells.keys()).map((k: { url: string }) => new URL(k.url).pathname)).toEqual(['/index.html'])
  })

  it.each([
    ['Set-Cookie', { 'set-cookie': 'sid=1' }],
    ['Cache-Control: no-store', { 'cache-control': 'no-store' }],
    ['Cache-Control: private', { 'cache-control': 'private' }],
    ['Authorization', { authorization: 'x' }],
  ])('does not store a response with %s (still returns it to the page)', async (_n, headers) => {
    // positive control: the identical response WITHOUT the header is stored, so "not stored" below is meaningful
    fetchMock.mockResolvedValueOnce(htmlRes())
    const control = fire('fetch', nav()); await control.responded; await settle(control)
    expect(await (await caches.open('kando-shell-test1')).keys()).toHaveLength(1)
    caches.map.delete('kando-shell-test1')

    fetchMock.mockResolvedValueOnce(htmlRes(HTML(), headers as Record<string, string>))
    const r = fire('fetch', nav())
    expect((await r.responded)!.status).toBe(200)
    await settle(r)
    expect(caches.map.get('kando-shell-test1')).toBeUndefined()
  })

  it('does not store HTML that is not the SPA shell (no #root)', async () => {
    fetchMock.mockResolvedValue(htmlRes('<html><body>Some other page</body></html>'))
    const r = fire('fetch', nav())
    await r.responded; await settle(r)
    expect(caches.map.get('kando-shell-test1')).toBeUndefined()
  })

  it('does not store or mask error responses (5xx passes straight through)', async () => {
    fetchMock.mockResolvedValue(new Response('bad gateway', { status: 502, headers: { 'content-type': 'text/html' } }))
    const r = fire('fetch', nav())
    expect((await r.responded)!.status).toBe(502)
    await settle(r)
    expect(caches.map.get('kando-shell-test1')).toBeUndefined()
  })

  async function seedOffline({ withAssets }: { withAssets: boolean }) {
    const shells = await caches.open('kando-shell-test1')
    await shells.put('/index.html', htmlRes())
    await shells.put('/offline.html', new Response('OFFLINE PAGE', { headers: { 'content-type': 'text/html' } }))
    if (withAssets) {
      const assets = await caches.open('kando-assets-test1')
      await assets.put('/assets/index-aaa.js', new Response('js'))
      await assets.put('/assets/index-bbb.css', new Response('css'))
    }
  }

  it('offline: serves the cached shell when every asset it references is cached', async () => {
    await seedOffline({ withAssets: true })
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    const r = fire('fetch', nav())
    expect(await (await r.responded)!.text()).toContain('id="root"')
  })

  it('offline: serves /offline.html (not a broken shell) when the shell assets are not cached', async () => {
    await seedOffline({ withAssets: false })
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    const r = fire('fetch', nav())
    expect(await (await r.responded)!.text()).toBe('OFFLINE PAGE')
  })

  it('offline with nothing cached: plain 503, never a hang', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))
    const r = fire('fetch', nav())
    expect((await r.responded)!.status).toBe(503)
  })

  it('falls back after the network timeout (lie-fi) instead of waiting forever', async () => {
    vi.useFakeTimers()
    await seedOffline({ withAssets: false })
    fetchMock.mockReturnValue(new Promise(() => {}))
    const r = fire('fetch', nav())
    await vi.advanceTimersByTimeAsync(selfObj.kandoSwPolicy.NAV_TIMEOUT_MS + 10)
    expect(await (await r.responded)!.text()).toBe('OFFLINE PAGE')
  })
})

describe('runtime asset cache: hashed assets only, bounded, never cache failures', () => {
  const asset = (p: string) => ({ request: req(p) })

  it('fetches once then serves from cache (cache-first for content-hashed files)', async () => {
    fetchMock.mockImplementation(async () => new Response('js', { status: 200, headers: { 'content-type': 'text/javascript' } }))
    let r = fire('fetch', asset('/assets/a-1.js')); await r.responded; await settle(r)
    r = fire('fetch', asset('/assets/a-1.js')); expect(await (await r.responded)!.text()).toBe('js')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('does NOT cache a 404 chunk (the page must see the 404 to show the update prompt)', async () => {
    fetchMock.mockResolvedValue(new Response('nf', { status: 404 }))
    const r = fire('fetch', asset('/assets/gone-9.js'))
    expect((await r.responded)!.status).toBe(404)
    await settle(r)
    expect(await (await caches.open('kando-assets-test1')).keys()).toHaveLength(0)
  })

  it('does NOT cache an HTML body served for an asset URL, or a Set-Cookie response', async () => {
    // positive control first
    fetchMock.mockResolvedValueOnce(new Response('js', { status: 200, headers: { 'content-type': 'text/javascript' } }))
    let r = fire('fetch', asset('/assets/ok-1.js')); await r.responded; await settle(r)
    expect(await (await caches.open('kando-assets-test1')).keys()).toHaveLength(1)
    caches.map.delete('kando-assets-test1')
    fetchMock.mockResolvedValueOnce(htmlRes())
    r = fire('fetch', asset('/assets/x-1.js')); await r.responded; await settle(r)
    fetchMock.mockResolvedValueOnce(new Response('js', { status: 200, headers: { 'set-cookie': 'a=b', 'content-type': 'text/javascript' } }))
    r = fire('fetch', asset('/assets/y-1.js')); await r.responded; await settle(r)
    expect(await (await caches.open('kando-assets-test1')).keys()).toHaveLength(0)
  })

  it('is bounded: never holds more than MAX_ASSET_ENTRIES, evicting the oldest', async () => {
    fetchMock.mockImplementation(async () => new Response('js', { status: 200, headers: { 'content-type': 'text/javascript' } }))
    const max = selfObj.kandoSwPolicy.MAX_ASSET_ENTRIES
    for (let i = 0; i < max + 5; i++) { const r = fire('fetch', asset(`/assets/c-${i}.js`)); await r.responded; await settle(r) }
    const keys = (await (await caches.open('kando-assets-test1')).keys()).map((k: { url: string }) => new URL(k.url).pathname)
    expect(keys).toHaveLength(max)
    expect(keys).not.toContain('/assets/c-0.js')
    expect(keys).toContain(`/assets/c-${max + 4}.js`)
  })
})

describe('emergency kill-switch worker (public/sw-kill.js)', () => {
  beforeEach(() => { load(KILL_SRC) })

  it('installs immediately, wipes every cache, unregisters itself and reloads open tabs', async () => {
    for (const n of ['kando-shell-1', 'kando-assets-1', 'anything-else']) await caches.open(n)
    const navigate = vi.fn()
    selfObj.clients.matchAll = vi.fn(async () => [{ url: ORIGIN + '/kanji', navigate }])
    fire('install')
    expect(selfObj.skipWaiting).toHaveBeenCalledTimes(1)
    const a = fire('activate'); await settle(a)
    expect([...caches.map.keys()]).toEqual([])
    expect(selfObj.registration.unregister).toHaveBeenCalledTimes(1)
    expect(navigate).toHaveBeenCalledWith(ORIGIN + '/kanji')
  })

  it('never answers a fetch (everything goes to the network)', () => {
    expect(listeners.fetch).toBeUndefined()
  })

  it('still unregisters if cache deletion throws', async () => {
    caches.keys = async () => { throw new Error('boom') }
    const a = fire('activate'); await settle(a)
    expect(selfObj.registration.unregister).toHaveBeenCalled()
  })
})
