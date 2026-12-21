import { describe, expect, it } from 'vitest'
import { assetCache } from './navigationTiming'

describe('asset cache evidence', () => {
  const asset = (bytes: number, path = '/assets/main.js') => ({
    name: location.origin + path, transferSize: bytes, encodedBodySize: 500,
  }) as PerformanceResourceTiming

  it('separates browser cache reuse from network transfers', () => {
    expect(assetCache([asset(0), asset(0)])).toBe('cached')
    expect(assetCache([asset(500)])).toBe('fresh')
    expect(assetCache([asset(500), asset(0)])).toBe('mixed')
  })

  it('excludes API and unavailable resource sizes', () => {
    expect(assetCache([asset(400, '/api/auth/me'), { ...asset(0), encodedBodySize: 0 } as PerformanceResourceTiming])).toBe('unknown')
  })
})
