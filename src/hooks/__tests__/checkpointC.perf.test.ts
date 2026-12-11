import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import React from 'react';
import { render, act, cleanup } from '@testing-library/react';
import { useAlertInbox } from '../useAlertInbox';
import { useAuthStore } from '../../store/authStore';
import * as usersApi from '../../api/users';

vi.mock('../../api/users', async (importOriginal) => {
  const actual = await importOriginal<typeof usersApi>();
  return {
    ...actual,
    getAlertInbox: vi.fn(),
    markAlertsRead: vi.fn(),
    getProfile: vi.fn(),
  };
});

function InboxHarness() {
  useAlertInbox();
  return null;
}

describe('Checkpoint C: Polling Dedupe, Focus Cooldown, Backoff & Profile Refetch Dedupe', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    useAuthStore.setState({ user: { id: 'u-perf-1', email: 'perf@example.com' } as any });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('throttles focus/visibility storms to 1 inbox request per 30s window and backs off on errors', async () => {
    vi.mocked(usersApi.getAlertInbox).mockResolvedValue({ alerts: [], unread: 0, nextCursor: null });

    render(React.createElement(InboxHarness));
    await act(async () => {
      await Promise.resolve();
    });
    expect(usersApi.getAlertInbox).toHaveBeenCalledTimes(1);

    // Simulate 5 rapid window focus + visibilitychange events within 5 seconds
    for (let i = 0; i < 5; i++) {
      act(() => {
        window.dispatchEvent(new Event('focus'));
        document.dispatchEvent(new Event('visibilitychange'));
      });
    }
    await act(async () => {
      await Promise.resolve();
    });
    // Still only 1 request (all 10 storm events throttled by MIN_FOCUS_GAP_MS)
    expect(usersApi.getAlertInbox).toHaveBeenCalledTimes(1);

    // On failure, backoff doubles from 60s -> 120s instead of hammering every 60s
    vi.mocked(usersApi.getAlertInbox).mockRejectedValueOnce(new Error('500'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(usersApi.getAlertInbox).toHaveBeenCalledTimes(2);

    // After another 60s (total 120s since start), backoff has NOT fired yet (waits 120s)
    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(usersApi.getAlertInbox).toHaveBeenCalledTimes(2);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(60_000);
    });
    expect(usersApi.getAlertInbox).toHaveBeenCalledTimes(3);
  });

  it('coalesces simultaneous refreshProfile calls and respects 15s staleTime', async () => {
    vi.mocked(usersApi.getProfile).mockResolvedValue({
      id: 'u-perf-1',
      email: 'perf@example.com',
      username: 'PerfUser',
    } as any);

    await act(async () => {
      await Promise.all([
        useAuthStore.getState().refreshProfile(true),
        useAuthStore.getState().refreshProfile(true),
        useAuthStore.getState().refreshProfile(true),
      ]);
    });
    expect(usersApi.getProfile).toHaveBeenCalledTimes(1);

    // Subsequent non-forced call within 15s uses cached profile (0 extra calls)
    await act(async () => {
      await useAuthStore.getState().refreshProfile();
    });
    expect(usersApi.getProfile).toHaveBeenCalledTimes(1);
  });
});
