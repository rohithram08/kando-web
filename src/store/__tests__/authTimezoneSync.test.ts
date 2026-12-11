import { describe, it, expect, vi, beforeEach } from 'vitest'
import { syncBrowserTimezoneIfNeeded } from '../authStore'
import * as usersApi from '../../api/users'

vi.mock('../../api/users', async (importOriginal) => {
  const actual = await importOriginal<typeof usersApi>()
  return {
    ...actual,
    updateProfile: vi.fn(),
  }
})

describe('First-load browser timezone sync', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    window.localStorage.clear()
  })

  it('syncs browser IANA timezone once when user timezone is default UTC and not user-chosen', async () => {
    const spy = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
      timeZone: 'Asia/Tokyo',
    } as any)

    vi.mocked(usersApi.updateProfile).mockResolvedValue({
      id: 'u-tz-1',
      email: 'tz@example.com',
      timezone: 'Asia/Tokyo',
    } as any)

    const setState = vi.fn()
    await syncBrowserTimezoneIfNeeded(
      { id: 'u-tz-1', email: 'tz@example.com', timezone: 'UTC', timezoneUserSet: false } as any,
      setState,
    )

    expect(usersApi.updateProfile).toHaveBeenCalledWith({ timezone: 'Asia/Tokyo', timezoneSource: 'auto' })
    expect(window.localStorage.getItem('kando_tz_synced:u-tz-1')).toBe('1')
    expect(setState).toHaveBeenCalled()

    spy.mockRestore()
  })

  it('never overwrites a deliberate UTC choice (timezoneUserSet=true) even in a new browser with empty localStorage', async () => {
    const spy = vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({
      timeZone: 'Asia/Tokyo',
    } as any)

    const setState = vi.fn()
    await syncBrowserTimezoneIfNeeded(
      { id: 'u-tz-utc', email: 'utc@example.com', timezone: 'UTC', timezoneUserSet: true } as any,
      setState,
    )
    expect(usersApi.updateProfile).not.toHaveBeenCalled()

    spy.mockRestore()
  })

  it('does not overwrite an existing non-UTC timezone', async () => {
    const setState = vi.fn()
    await syncBrowserTimezoneIfNeeded(
      { id: 'u-tz-2', email: 'tz2@example.com', timezone: 'America/New_York' } as any,
      setState,
    )
    expect(usersApi.updateProfile).not.toHaveBeenCalled()
    expect(window.localStorage.getItem('kando_tz_synced:u-tz-2')).toBe('1')
  })
})
