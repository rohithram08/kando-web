import { describe, it, expect, vi, beforeEach } from 'vitest'
import { registerServiceWorker, applyUpdateAndReload, unregisterAllWorkers, __resetForTests } from '../register'
import { useUpdateStore } from '../updateStore'

type Listener = (...a: unknown[]) => void
function fakeEnv({ controller = true, waiting = false }: { controller?: boolean; waiting?: boolean } = {}) {
  const regListeners: Record<string, Listener> = {}
  const swListeners: Record<string, Listener> = {}
  const waitingWorker = { postMessage: vi.fn() }
  const reg: any = {
    waiting: waiting ? waitingWorker : null, installing: null, update: vi.fn(async () => {}),
    addEventListener: (t: string, f: Listener) => { regListeners[t] = f },
  }
  const nav: any = {
    serviceWorker: {
      controller: controller ? {} : null,
      register: vi.fn(async () => reg),
      addEventListener: (t: string, f: Listener) => { swListeners[t] = f },
      getRegistrations: vi.fn(async () => [{ unregister: vi.fn(async () => true) }, { unregister: vi.fn(async () => true) }]),
    },
  }
  const docListeners: Record<string, Listener> = {}
  const win: any = {
    location: { reload: vi.fn() }, setTimeout: vi.fn(),
    document: { visibilityState: 'visible', addEventListener: (t: string, f: Listener) => { docListeners[t] = f } },
  }
  return { reg, nav, win, regListeners, swListeners, docListeners, waitingWorker }
}

beforeEach(() => { useUpdateStore.getState().reset(); __resetForTests() })

describe('registerServiceWorker / update flow (G2)', () => {
  it('registers /sw.js at scope / and bypasses the HTTP cache for the script', async () => {
    const e = fakeEnv()
    await registerServiceWorker(e.nav, e.win)
    expect(e.nav.serviceWorker.register).toHaveBeenCalledWith('/sw.js', { scope: '/', updateViaCache: 'none' })
  })

  it('does NOT flag an update on first install (waiting worker but no controller yet)', async () => {
    const e = fakeEnv({ controller: false, waiting: true })
    await registerServiceWorker(e.nav, e.win)
    expect(useUpdateStore.getState().swWaiting).toBe(false)
  })

  it('flags an update when a worker is already waiting under a controlled page', async () => {
    const e = fakeEnv({ controller: true, waiting: true })
    await registerServiceWorker(e.nav, e.win)
    expect(useUpdateStore.getState().swWaiting).toBe(true)
  })

  it('flags an update when a new worker finishes installing during the session', async () => {
    const e = fakeEnv()
    await registerServiceWorker(e.nav, e.win)
    const stateListeners: Record<string, Listener> = {}
    const incoming: any = { state: 'installing', addEventListener: (t: string, f: Listener) => { stateListeners[t] = f } }
    e.reg.installing = incoming
    e.regListeners.updatefound()
    incoming.state = 'installed'; e.reg.waiting = e.waitingWorker
    stateListeners.statechange()
    expect(useUpdateStore.getState().swWaiting).toBe(true)
  })

  it('never reloads on a controller change the user did not ask for', async () => {
    const e = fakeEnv()
    await registerServiceWorker(e.nav, e.win)
    e.swListeners.controllerchange()
    expect(e.win.location.reload).not.toHaveBeenCalled()
  })

  it('accepting the update posts SKIP_WAITING to the waiting worker and reloads once it takes control', async () => {
    const e = fakeEnv({ waiting: true })
    await registerServiceWorker(e.nav, e.win)
    applyUpdateAndReload(e.win)
    expect(e.waitingWorker.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
    expect(e.win.location.reload).not.toHaveBeenCalled() // waits for the new worker to control the page
    e.swListeners.controllerchange()
    expect(e.win.location.reload).toHaveBeenCalledTimes(1)
    expect(e.win.setTimeout).toHaveBeenCalled() // safety-net reload if controllerchange never arrives
  })

  it('with no waiting worker (e.g. stale chunk) Reload is a plain reload', async () => {
    const e = fakeEnv()
    await registerServiceWorker(e.nav, e.win)
    applyUpdateAndReload(e.win)
    expect(e.win.location.reload).toHaveBeenCalledTimes(1)
  })

  it('checks for a new worker when the tab becomes visible again, at most hourly', async () => {
    const e = fakeEnv()
    const now = vi.spyOn(Date, 'now').mockReturnValue(1_000_000)
    await registerServiceWorker(e.nav, e.win)
    e.docListeners.visibilitychange()
    expect(e.reg.update).not.toHaveBeenCalled()
    now.mockReturnValue(1_000_000 + 61 * 60 * 1000)
    e.docListeners.visibilitychange()
    expect(e.reg.update).toHaveBeenCalledTimes(1)
    now.mockRestore()
  })

  it('returns null where service workers are unsupported', async () => {
    expect(await registerServiceWorker({} as Navigator, {} as Window & typeof globalThis)).toBeNull()
  })
})

describe('unregisterAllWorkers (used when the PWA flag is off, i.e. rollback)', () => {
  it('unregisters every worker and deletes only kando- caches', async () => {
    const e = fakeEnv()
    const del = vi.fn(async (_k: string) => true)
    const removed = await unregisterAllWorkers(e.nav, { keys: async () => ['kando-shell-1', 'kando-assets-1', 'other'], delete: del } as unknown as CacheStorage)
    expect(removed).toBe(2)
    expect(del.mock.calls.map((c) => c[0]).sort()).toEqual(['kando-assets-1', 'kando-shell-1'])
  })
})
