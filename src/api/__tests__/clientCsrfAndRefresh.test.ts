import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { aiService } from '../../services/aiService'
import { apiInstance } from '../client'

describe('API Client — CSRF Token & 401 Single-Flight Refresh', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    document.cookie = 'kando_csrf=; Max-Age=0; path=/'
  })

  afterEach(() => {
    document.cookie = 'kando_csrf=; Max-Age=0; path=/'
  })

  it('attaches X-CSRF-Token header from kando_csrf cookie on mutating requests', async () => {
    document.cookie = 'kando_csrf=signed.csrf.nonce'

    const adapterSpy = vi.fn().mockResolvedValue({
      status: 200,
      statusText: 'OK',
      data: { ok: true },
      headers: {},
      config: {},
    })
    const prevAdapter = apiInstance.defaults.adapter
    apiInstance.defaults.adapter = adapterSpy
    try {
      await apiInstance.post('/users/profile', { username: 'Sakura' })
      expect(adapterSpy).toHaveBeenCalledTimes(1)
      const sentConfig = adapterSpy.mock.calls[0][0]
      expect(sentConfig.headers['X-CSRF-Token']).toBe('signed.csrf.nonce')
    } finally {
      apiInstance.defaults.adapter = prevAdapter
    }
  })

  it('uses credentialed CSRF requests for both conversation endpoints and returns the server attempt', async () => {
    document.cookie = 'kando_csrf=signed.csrf.nonce'
    const previous = apiInstance.defaults.adapter
    const adapter = vi.fn().mockResolvedValue({
      status: 200, statusText: 'OK', headers: {}, config: {},
      data: { data: { message: 'Hello' }, attemptId: 'turn-1' },
    })
    apiInstance.defaults.adapter = adapter
    try {
      const onTurn = vi.fn()
      await aiService.startChat('practice', 'greetings')
      await aiService.chat([], 'Hello', 'practice', 'greetings', onTurn)
      expect(adapter.mock.calls.map(([config]) => config.url)).toEqual(['/ai/chat/start', '/ai/chat'])
      for (const [config] of adapter.mock.calls) {
        expect(config.headers['X-CSRF-Token']).toBe('signed.csrf.nonce')
        expect(config.withCredentials).toBe(true)
      }
      expect(onTurn).toHaveBeenCalledWith('turn-1')
    } finally {
      apiInstance.defaults.adapter = previous
    }
  })

  it('deduplicates concurrent 401 responses into a single POST /auth/refresh and retries original request', async () => {
    document.cookie = 'kando_csrf=signed.csrf.nonce'
    let refreshCalls = 0
    let dataCalls = 0

    const adapterSpy = vi.fn(async (config: any) => {
      if (config.url === '/auth/refresh') {
        refreshCalls += 1
        return { status: 200, statusText: 'OK', data: { message: 'refreshed' }, headers: {}, config }
      }
      dataCalls += 1
      if (dataCalls <= 2) {
        const err: any = new Error('Unauthorized')
        err.isAxiosError = true
        err.config = config
        err.response = { status: 401, data: { error: { code: 'INVALID_TOKEN', message: 'Expired' } }, headers: {}, config }
        throw err
      }
      return { status: 200, statusText: 'OK', data: { id: 'u1' }, headers: {}, config }
    })

    const prevAdapter = apiInstance.defaults.adapter
    apiInstance.defaults.adapter = adapterSpy
    try {
      const [r1, r2] = await Promise.all([apiInstance.get('/auth/me'), apiInstance.get('/users/profile')])
      expect(r1.status).toBe(200)
      expect(r2.status).toBe(200)
      expect(refreshCalls).toBe(1)
    } finally {
      apiInstance.defaults.adapter = prevAdapter
    }
  })
})
