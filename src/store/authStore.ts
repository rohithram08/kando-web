import { startDashboard, clearDashboard } from '../api/dashboard';
import { beginLogin, markStartup, correlate } from '../api/navigationTiming';

import { initializeWithTimezone } from '../api/progress';
import type { ProgressResponse } from '../types/api';
import { create } from 'zustand';
import { authApi, usersApi } from '../api';
import type { User, JLPTLevel } from '../types/models';
import type { LoginRequest, RegisterRequest, UpdateProfileRequest } from '../types/api';
import { useProgressStore } from './progressStore';
import { useNotificationStore } from './notificationStore';
import { useSettingsStore } from './settingsStore';
import { normalizeLocale } from '../i18n/languageUtils';

declare global {
  interface Window {
    kandoStartup?: Promise<{ user: User; progress?: ProgressResponse | null; id: string | null } | null>;
  }
}

export interface AuthState {
  user: User | null;
  profile: User | null; // Profile is alias/synonym to User model
  loading: boolean;
  initialized: boolean;

  // Actions
  initialize: () => Promise<void>;
  signIn: (credentials: LoginRequest) => Promise<User>;
  signUp: (data: RegisterRequest) => Promise<User>;
  register: (email: string, password: string, username: string, nativeLanguage?: string, currentLevel?: JLPTLevel) => Promise<User>;
  signInWithGoogle: () => void;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  updateProfile: (updates: UpdateProfileRequest) => Promise<User | undefined>;
  refreshProfile: (force?: boolean) => Promise<void>;
}

const GUEST_PROFILE_KEY = 'nihongo_guest_profile';
export const SESSION_HINT_COOKIE = 'kando_session';

/**
 * Checks whether the non-sensitive `kando_session=1` hint cookie is present so
 * unauthenticated visitors on public pages skip an unnecessary `GET /api/auth/me` 401.
 */
export function hasSessionHintCookie(): boolean {
  if (typeof document === 'undefined' || !document.cookie) return false;
  return document.cookie.split(';').some((part) => {
    const eqIdx = part.indexOf('=');
    if (eqIdx === -1) return false;
    const name = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    return name === SESSION_HINT_COOKIE && val === '1';
  });
}

function clearSessionHintCookieClient(): void {
  clearDashboard();
  if (typeof document === 'undefined') return;
  document.cookie = `${SESSION_HINT_COOKIE}=; Max-Age=0; path=/; SameSite=Lax`;
}

function getGuestProfile(): User | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(GUEST_PROFILE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveGuestProfile(profile: User) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(GUEST_PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore quota errors
  }
}

function syncUserSettings(user: User | null) {
  if (!user) return;
  try {
    const patch: Record<string, any> = {};
    if (user.nativeLanguage) {
      const code = normalizeLocale(user.nativeLanguage);
      patch.nativeLanguage = code;
      patch.displayLanguage = code;
      patch.explanationLanguage = code;
    }
    if (user.studyLevel || user.currentLevel) {
      patch.jlptLevel = user.studyLevel || user.currentLevel;
    }
    if (Object.keys(patch).length > 0) {
      useSettingsStore.getState().updateSettings(patch);
    }
  } catch (err) {
    console.warn('Failed to sync user settings on login:', err);
  }
}

export async function syncBrowserTimezoneIfNeeded(
  user: (User & { timezoneUserSet?: boolean }) | null,
  setState: (partial: Partial<AuthState>) => void,
  sync = (timezone: string) => usersApi.updateProfile({ timezone, timezoneSource: 'auto' } as UpdateProfileRequest),
): Promise<void> {
  if (!user?.id || typeof window === 'undefined') return;
  const flagKey = `kando_tz_synced:${user.id}`;
  try {
    if (user.timezoneUserSet || (user.timezone && user.timezone !== 'UTC')) {
      window.localStorage.setItem(flagKey, '1');
      return;
    }
    if (window.localStorage.getItem(flagKey) === '1') return;

    const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (!detected || detected === 'UTC') return;

    // Validate detected IANA string locally before sending
    new Intl.DateTimeFormat('en-US', { timeZone: detected }).format(new Date(0));

    const updated = await sync(detected);
    if (updated) {
      window.localStorage.setItem(flagKey, '1');
      setState({ user: updated, profile: updated });
    }
  } catch {
    // Non-blocking: ignore browser/network errors during initial timezone sync
  }
}

async function initializeLearner(user: User, set: (partial: Partial<AuthState>) => void, get: () => AuthState, initial?: ProgressResponse) {
  const ready = syncBrowserTimezoneIfNeeded(user, partial => {
    if (get().user?.id === user.id) set(partial);
  }, async timezone => {
    const summary = await initializeWithTimezone(timezone);
    if (!summary.timezone) throw new Error('Missing timezone in progress response');
    initial = summary;
    return { ...user, timezone: summary.timezone, timezoneUserSet: summary.timezoneUserSet };
  });
  if (typeof window !== 'undefined' && ['/', '/dashboard', '/progress', '/login', '/register'].includes(window.location.pathname)) startDashboard(ready);
  await ready;
  if (get().user?.id === user.id) {
    await useProgressStore.getState().initializeProgress(user.id, get().user ?? user, initial);
    markStartup('progressEnd');
  }
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  profile: null,
  loading: true,
  initialized: false,

  // ── Initialize Session on App Startup ───────────────────
  initialize: async () => {
    if (!hasSessionHintCookie()) {
      if (typeof window !== 'undefined') delete window.kandoStartup;
      const guestProfile = getGuestProfile();
      set({ user: null, profile: guestProfile, loading: false, initialized: true });
      return;
    }

    try {
      markStartup('authStart');
      const startup = window.kandoStartup;
      delete window.kandoStartup;
      const early = await startup;
      const user = early?.user?.id ? early.user : await authApi.getMe();
      const summary = early?.user?.id && early.progress && Number.isFinite(early.progress.totalXP)
        ? early.progress : undefined;
      if (early?.user?.id) correlate('/auth/bootstrap', early.id, Boolean(summary));
      markStartup('authEnd');
      set({ user, profile: user, loading: false, initialized: true });

      // Synchronize language and level settings on startup
      syncUserSettings(user);

      await initializeLearner(user, set, get, summary);
    } catch {
      // 401 Unauthorized or network error → unauthenticated state & clear stale hint
      clearSessionHintCookieClient();
      const guestProfile = getGuestProfile();
      set({ user: null, profile: guestProfile, loading: false, initialized: true });
    }
  },

  // ── Sign In ────────────────────────────────────────────
  signIn: async (credentials: LoginRequest) => {
    beginLogin();
    const login = await authApi.login(credentials);
    const user = login?.user ?? await authApi.getMe();
    markStartup('authEnd');
    set({ user, profile: user });

    // Instantly activate user's preferred language and study level
    syncUserSettings(user);

    await initializeLearner(user, set, get);
    return user;
  },

  // ── Sign Up ────────────────────────────────────────────
  signUp: async (data: RegisterRequest) => {
    await authApi.register(data);
    // Fetch authenticated user profile
    const user = await authApi.getMe();
    set({ user, profile: user });

    // Instantly activate user's preferred language and study level
    syncUserSettings(user);

    await initializeLearner(user, set, get);
    return user;
  },

  // ── Register (convenience alias) ───────────────────────
  register: async (email: string, password: string, username: string, nativeLanguage?: string, currentLevel?: JLPTLevel) => {
    return get().signUp({
      email,
      password,
      username,
      nativeLanguage,
      currentLevel,
    });
  },

  // ── Google Sign In ─────────────────────────────────────
  signInWithGoogle: () => {
    const url = authApi.getGoogleOAuthUrl();
    window.location.href = url;
  },

  // ── Logout ─────────────────────────────────────────────
  logout: async () => {
    try {
      await authApi.logout();
    } catch (err) {
      console.warn('Logout API error:', err);
    } finally {
      clearSessionHintCookieClient();
      try {
        localStorage.removeItem('nihongo_daily_xp');
        localStorage.removeItem('nihongo_last_streak_date');
        localStorage.removeItem('nihongo_streak_frozen_today');
      } catch {}
      set({ user: null, profile: null });
      useProgressStore.getState().reset();
      useNotificationStore.getState().clearAll();
    }
  },

  logoutAll: async () => {
    try {
      await authApi.logoutAll();
    } catch (err) {
      console.warn('Logout-all API error:', err);
    } finally {
      clearSessionHintCookieClient();
      try {
        localStorage.removeItem('nihongo_daily_xp');
        localStorage.removeItem('nihongo_last_streak_date');
        localStorage.removeItem('nihongo_streak_frozen_today');
      } catch {}
      set({ user: null, profile: null });
      useProgressStore.getState().reset();
      useNotificationStore.getState().clearAll();
    }
  },

  updateProfile: async (updates: UpdateProfileRequest) => {
    const currentUser = get().user;
    if (!currentUser) {
      // Guest mode: update local guest profile
      const existing: User = get().profile || {
        id: 'guest',
        email: 'guest@nihongomaster.local',
        username: 'Learner',
        nativeLanguage: 'english',
        currentLevel: 'N5',
        avatarUrl: null,
        avatarId: null,
        xpPoints: 0,
        streakDays: 0,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const updatedGuest: User = {
        ...existing,
        ...updates,
        updatedAt: new Date().toISOString(),
      };
      saveGuestProfile(updatedGuest);
      set({ profile: updatedGuest });
      return updatedGuest;
    }

    const updatedUser = await usersApi.updateProfile(updates);
    if (updates.timezone && typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(`kando_tz_synced:${currentUser.id}`, '1');
      } catch {}
    }
    set({ user: updatedUser, profile: updatedUser });

    // Sync progress if level changed
    if (updates.currentLevel !== undefined) {
      try {
        await useProgressStore.getState().initializeProgress(currentUser.id, updatedUser);
      } catch {
        // Non-blocking progress sync failure
      }
    }

    return updatedUser;
  },

  // ── Refresh Profile (deduped in-flight + 15s staleTime) ────────────────
  refreshProfile: (() => {
    let inFlight: Promise<void> | null = null;
    let lastFetchedAt = 0;
    const STALE_MS = 15_000;
    return async (force = false) => {
      if (inFlight) return inFlight;
      if (!force && Date.now() - lastFetchedAt < STALE_MS) return;
      inFlight = (async () => {
        try {
          const user = await usersApi.getProfile();
          lastFetchedAt = Date.now();
          set({ user, profile: user });
        } catch (err) {
          console.warn('Failed to refresh profile:', err);
        } finally {
          inFlight = null;
        }
      })();
      return inFlight;
    };
  })(),
}));
