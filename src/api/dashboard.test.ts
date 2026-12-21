import { afterEach, describe, expect, it, vi } from 'vitest'
import { get } from './client'
import { startDashboard, clearDashboard, section } from './dashboard'

vi.mock('./client', () => ({ get: vi.fn() }))
afterEach(() => { clearDashboard(); vi.resetAllMocks() })

describe('dashboard sections', () => {
  it('waits for timezone, coalesces concurrent consumers, then reads fresh data', async () => {
    let release!: () => void
    const fallback = vi.fn(async () => ({ progress: [] }))
    vi.mocked(get).mockResolvedValue({ reading: { progress: [] } })
    startDashboard(new Promise(resolve => { release = resolve }))
    const reads = [section('reading', fallback), section('reading', fallback)]
    await Promise.resolve()
    expect(get).not.toHaveBeenCalled()
    release()
    await Promise.all(reads)
    expect(get).toHaveBeenCalledTimes(1)
    expect(fallback).not.toHaveBeenCalled()
    await section('reading', fallback)
    expect(fallback).toHaveBeenCalledOnce()
  })

  it('falls back for missing sections or older API versions', async () => {
    const fallback = vi.fn(async () => ({ progress: [] }))
    vi.mocked(get).mockResolvedValueOnce({}).mockRejectedValueOnce(new Error('404'))
    for (let i = 0; i < 2; i++) {
      startDashboard(Promise.resolve())
      await section('reading', fallback)
    }
    expect(fallback).toHaveBeenCalledTimes(2)
  })

  it('drops in-flight data at logout', async () => {
    startDashboard(Promise.resolve())
    const read = section('reading', async () => ({ progress: [] }))
    clearDashboard()
    await expect(read).rejects.toThrow('session changed')
  })
})
