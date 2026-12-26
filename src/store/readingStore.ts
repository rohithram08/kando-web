// src/store/readingStore.ts
// ─────────────────────────────────────────────────────────────────────────────
// Zustand Store for Graded Reading State & Progress Synchronization
// ─────────────────────────────────────────────────────────────────────────────

import { calculateStoryRewards } from '../utils/progressCalculator';
import { create } from 'zustand';
import { getReadingProgress, getStoryProgress, saveReadingProgress } from '../api/reading';
import { useProgressStore } from './progressStore';
import type { UserReadingProgress, SaveReadingProgressPayload, SaveReadingProgressResponse } from '../types/reading';

const GUEST_STORAGE_KEY = 'nihongo_guest_reading_progress';

const storageKey = (owner?: string) => owner ? 'kando:reading:' + owner : GUEST_STORAGE_KEY

function loadGuestProgress(owner?: string): Record<string, UserReadingProgress> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(storageKey(owner));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveGuestProgress(data: Record<string, UserReadingProgress>, owner?: string) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(storageKey(owner), JSON.stringify(data));
  } catch {
    // Ignore localStorage write failures
  }
}

export interface ReadingState {
  owner?: string;
  progressMap: Record<string, UserReadingProgress>;
  loading: boolean;
  error: string | null;

  // Actions
  loadAllProgress: (isAuthenticated: boolean, userId?: string) => Promise<void>;
  fetchStoryProgress: (storyId: string, isAuthenticated: boolean) => Promise<UserReadingProgress | null>;
  saveProgress: (
    payload: SaveReadingProgressPayload,
    isAuthenticated: boolean
  ) => Promise<SaveReadingProgressResponse>;
}

export const useReadingStore = create<ReadingState>((set, get) => ({
  progressMap: {},
  loading: false,
  error: null,

  loadAllProgress: async (isAuthenticated: boolean, userId?: string) => {
    const owner = isAuthenticated ? userId : undefined
    if (get().owner !== owner) set({ owner, progressMap: {} })
    if (!isAuthenticated) {
      // Guest mode: load strictly from localStorage
      const guestData = loadGuestProgress();
      set({ progressMap: guestData, loading: false, error: null });
      return;
    }

    set({ loading: true, error: null });
    try {
      const records = await getReadingProgress();
      if (get().owner !== owner) return;
      const map: Record<string, UserReadingProgress> = {};
      for (const rec of records) {
        map[rec.storyId] = rec;
      }
      set({ progressMap: map, loading: false });
    } catch (err: any) {
      if (get().owner !== owner) return;
      // A shared browser's guest shelf never belongs to the signed-in account.
      const fallback = owner ? loadGuestProgress(owner) : {};
      let errorMsg = 'Failed to sync reading progress from server';
      if (err?.status === 401) {
        errorMsg = 'Session expired: Loaded local reading progress';
      } else if (err?.code === 'NETWORK_ERROR' || err?.status === 0) {
        errorMsg = 'Network offline: Loaded local reading progress';
      } else if (err?.status >= 500) {
        errorMsg = 'Server error: Loaded local reading progress';
      } else if (err?.message) {
        errorMsg = err.message;
      }
      set({
        progressMap: fallback,
        loading: false,
        error: errorMsg,
      });
    }
  },

  fetchStoryProgress: async (storyId: string, isAuthenticated: boolean) => {
    if (!isAuthenticated) {
      const guestData = loadGuestProgress();
      const prog = guestData[storyId] || {
        storyId,
        status: 'not_started',
        lastSentenceIndex: 0,
        quizScore: null,
        completedAt: null,
      };
      set((state) => ({
        progressMap: { ...state.progressMap, [storyId]: prog },
      }));
      return prog;
    }

    try {
      const prog = await getStoryProgress(storyId);
      if (prog) {
        set((state) => ({
          progressMap: { ...state.progressMap, [storyId]: prog },
        }));
      }
      return prog;
    } catch (err: any) {
      console.warn(`Failed to fetch story progress for ${storyId}:`, err);
      return get().progressMap[storyId] || null;
    }
  },

  saveProgress: async (payload: SaveReadingProgressPayload, isAuthenticated: boolean) => {
    const { storyId, lastSentenceIndex, status = 'in_progress', quizScore } = payload;
    const nowIso = new Date().toISOString();

    if (!isAuthenticated) {
      // Guest local persistence
      const guestData = loadGuestProgress();
      const existing = guestData[storyId];
      const isCompleting = status === 'completed';

      const updated: UserReadingProgress = {
        storyId,
        status,
        lastSentenceIndex,
        quizScore: quizScore !== undefined ? quizScore : (existing?.quizScore ?? 0),
        completedAt: isCompleting ? (existing?.completedAt || nowIso) : (existing?.completedAt || null),
        updatedAt: nowIso,
      };

      guestData[storyId] = updated;
      saveGuestProgress(guestData);

      set((state) => ({
        progressMap: { ...state.progressMap, [storyId]: updated },
      }));

      // In guest mode, award local Wave XP so learner gets immediate feedback
      const firstCompletion = isCompleting && !existing?.completedAt;
      const { storyXp, quizXp, total } = calculateStoryRewards(quizScore ?? existing?.quizScore ?? 0);
      const guestXp = firstCompletion ? total : 0;
      if (guestXp > 0) await useProgressStore.getState().addXP(guestXp);
      return {
        progress: updated, xpAwarded: guestXp, synced: false,
        rewards: {
          storyXp: firstCompletion ? storyXp : 0, quizXp: firstCompletion ? quizXp : 0,
          totalXp: guestXp, firstCompletion, alreadyCompleted: Boolean(existing?.completedAt),
        },
      };
    }

    const owner = get().owner;
    // Authenticated persistence through backend
    try {
      const res = await saveReadingProgress(payload);
      if (get().owner !== owner) return {...res, synced:true};
      if (owner) {
        const pending = loadGuestProgress(owner)
        if (pending[storyId]) {
          delete pending[storyId]
          saveGuestProgress(pending, owner)
        }
      }
      set((state) => ({
        progressMap: { ...state.progressMap, [storyId]: res.progress },
        error: null,
      }));

      // The server is the single source of truth for Wave XP, level and Jelly
      // Streak. Mirror its numbers instead of re-computing (or re-awarding) here.
      if (res.totalXP !== undefined) {
        useProgressStore.getState().applyServerReward({
          totalXP: res.totalXP,
          userLevel: res.userLevel,
          streakDays: res.streak?.days,
          xpGained: res.xpAwarded,
        });
      }

      return { ...res, synced: true };
    } catch (err: any) {
      console.error('Failed to save reading progress to backend:', err);

      // Determine clear error description
      let userFacingError = 'Cloud sync failed: Progress saved locally';
      if (err?.status === 401) {
        userFacingError = 'Authentication expired: Progress saved locally. Please sign in again.';
      } else if (err?.code === 'NETWORK_ERROR' || err?.status === 0) {
        userFacingError = 'Network offline. Reconnect and save again to sync your progress.';
      } else if (err?.status >= 500) {
        userFacingError = 'Server error: Progress saved locally, but cloud sync failed.';
      }

      // Save an interrupted session only for this account.
      const guestData = owner ? loadGuestProgress(owner) : {};
      const existing = guestData[storyId];
      const fallback: UserReadingProgress = {
        storyId,
        status,
        lastSentenceIndex,
        quizScore: quizScore !== undefined ? quizScore : (existing?.quizScore ?? 0),
        completedAt: status === 'completed' ? (existing?.completedAt || nowIso) : (existing?.completedAt || null),
        updatedAt: nowIso,
      };

      // Safely preserve progress locally
      if (get().owner !== owner) return {progress:fallback, xpAwarded:0, synced:false}
      guestData[storyId] = fallback;
      if (owner) saveGuestProgress(guestData, owner);

      set((state) => ({
        progressMap: { ...state.progressMap, [storyId]: fallback },
        error: userFacingError,
      }));
      return { progress: fallback, xpAwarded: 0, synced: false };
    }
  },
}));
