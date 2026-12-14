// ============================================================
// store/progressStore.ts — UNIFIED XP & PROGRESS STORE
// ============================================================

import { create } from 'zustand';
import {
  getProgress,
  getKanjiProgress,
  getGrammarProgress,
  submitXPEvent,
  recordStreakActivity,
  recordStreakFreeze,
  recordKanjiProgress as apiRecordKanjiProgress,
  recordVocabularyProgress as apiRecordVocabularyProgress,
  recordGrammarProgress as apiRecordGrammarProgress,
} from '../api/progress';
import {
  getJLPTLevel,
  getUserLevel,
  XP_REWARDS,
  calculateLessonXP,
  calculateQuizXP,
  calculateSRSReviewXP,
  calculateStreakBonus,
} from '../utils/progressCalculator';
import type { JLPTLevel, XPEventType, SRSQuality, User, GrammarProgress, KanjiProgress } from '../types/models';
import { useCelebrationStore } from './celebrationStore';

export interface ProgressState {
  streak: number;
  totalXP: number;
  dailyXP: number;
  isActiveToday: boolean;
  userLevel: number;
  jlptLevel: JLPTLevel;
  lessonsCompleted: number;
  kanjiLearned: number;
  kanjiProgress: Record<string, KanjiProgress>;
  vocabLearned: number;
  kanaLearned: number;
  grammarLearned: number;
  grammarProgress: Record<string, GrammarProgress>;
  cardsReviewed: number;
  cardsMastered: number;
  srsReviewsDue: number;
  loading: boolean;
  initialized: boolean;
  syncStatus: 'idle' | 'saving' | 'saved' | 'error';

  initializeProgress: (userId?: string, profile?: Partial<User> | null) => Promise<void>;
  loadKanjiProgress: (userId?: string) => Promise<void>;
  recordKanjiProgress: (
    userId: string | undefined,
    kanjiId: string,
    recognitionLevel?: number,
    mastered?: boolean
  ) => Promise<{
    xpGained: number;
    newTotal?: number;
    isGuest?: boolean;
    progress?: KanjiProgress;
  }>;
  loadGrammarProgress: (userId?: string) => Promise<void>;
  recordGrammarProgress: (
    userId: string | undefined,
    grammarId: string,
    status?: 'not_started' | 'studied' | 'mastered',
    mastered?: boolean
  ) => Promise<{
    xpGained: number;
    newTotal?: number;
    isGuest?: boolean;
    progress?: GrammarProgress;
  }>;
  addXP: (
    amount: number,
    userId?: string,
    eventData?: {
      event?: XPEventType;
      lessonId?: string;
      quizId?: string;
      cardId?: string;
      score?: number;
      quality?: SRSQuality;
      isMastered?: boolean;
    }
  ) => Promise<{
    xpGained: number;
    newTotal: number;
    jlptLevel: JLPTLevel;
    userLevel: number;
    leveledUp: boolean;
  } | undefined>;
  awardLessonXP: (userId: string | undefined, scorePercent: number, lessonId?: string) => Promise<any>;
  awardQuizXP: (userId: string | undefined, scorePercent: number, quizId?: string) => Promise<any>;
  awardSRSReviewXP: (userId: string | undefined, quality: SRSQuality, isMastered?: boolean, cardId?: string) => Promise<any>;
  awardKanjiXP: (userId?: string, kanjiId?: string, recognitionLevel?: number, mastered?: boolean) => Promise<any>;
  awardVocabXP: (userId?: string, vocabularyId?: string, masteryLevel?: number, mastered?: boolean) => Promise<any>;
  awardKanaXP: (userId?: string, kanaId?: string, mastered?: boolean) => Promise<any>;
  awardGrammarXP: (userId?: string, grammarId?: string, status?: 'not_started' | 'studied' | 'mastered', mastered?: boolean) => Promise<any>;
  awardListeningXP: (userId: string | undefined, scenarioId: string, hasBonus?: boolean) => Promise<any>;
  awardReadingXP: (userId: string | undefined, storyId: string, scorePercent?: number) => Promise<any>;
  awardDailyGoalXP: (userId?: string) => Promise<any>;
  /**
   * Mirror a server-computed reward (Wave XP total, level, Jelly Streak) into the
   * store and fire the celebration. Never re-awards or recomputes XP locally.
   */
  applyServerReward: (r: { totalXP: number; userLevel?: number; streakDays?: number; xpGained?: number }) => void;
  streakFreezes: number;
  isStreakFrozen: boolean;
  frozenDates: string[];
  brokenStreakInfo: { count: number; missedDate: string } | null;
  equipStreakFreeze: (count?: number) => void;
  useStreakFreeze: () => boolean;
  freezeMissedDay: (userId?: string) => Promise<{ success: boolean; restoredStreak: number; message: string; date: string }>;
  repairStreakWithFreeze: (userId?: string) => Promise<{ success: boolean; restoredStreak: number; message: string; date?: string }>;
  claimTreasuryFreezeReward: (count: number) => void;
  checkAndMaintainStreak: () => { streak: number; preservedWithFreeze: boolean };
  updateStreak: (userId?: string) => Promise<number>;
  loadSRSDue: (userId?: string) => Promise<number>;
  incrementXP: (amount: number, userId?: string) => Promise<any>;
  incrementLessons: () => void;
  incrementKanji: () => void;
  incrementVocab: () => void;
  incrementKana: () => void;
  incrementGrammar: () => void;
  incrementCards: () => void;
  incrementMastered: () => void;
  resetDailyXP: () => void;
  reset: () => void;
}

function getDayDiff(dateStr1: string, dateStr2: string): number {
  try {
    const d1 = new Date(dateStr1 + 'T00:00:00');
    const d2 = new Date(dateStr2 + 'T00:00:00');
    const diffTime = d1.getTime() - d2.getTime();
    return Math.round(diffTime / (1000 * 60 * 60 * 24));
  } catch {
    return 0;
  }
}

export function getLocalDayString(): string {
  try {
    return new Intl.DateTimeFormat('en-CA').format(new Date());
  } catch {
    return new Date().toISOString().split('T')[0];
  }
}

export const useProgressStore = create<ProgressState>((set, get) => ({
  // ── State ───────────────────────────────────────────────
  streak: 0,
  streakFreezes: (() => {
    try {
      const stored = localStorage.getItem('nihongo_streak_freezes');
      return stored !== null ? Math.max(0, parseInt(stored, 10)) : 2;
    } catch {
      return 2;
    }
  })(),
  isStreakFrozen: (() => {
    try {
      return localStorage.getItem('nihongo_streak_frozen_today') === 'true';
    } catch {
      return false;
    }
  })(),
  frozenDates: (() => {
    try {
      const stored = localStorage.getItem('nihongo_frozen_dates');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  })(),
  brokenStreakInfo: (() => {
    try {
      const stored = localStorage.getItem('nihongo_broken_streak');
      return stored ? JSON.parse(stored) : null;
    } catch {
      return null;
    }
  })(),
  totalXP: 0,
  dailyXP: 0,
  isActiveToday: false,
  userLevel: 1,
  jlptLevel: 'N5',
  lessonsCompleted: 0,
  kanjiLearned: 0,
  kanjiProgress: {},
  vocabLearned: 0,
  kanaLearned: 0,
  grammarLearned: 0,
  grammarProgress: {},
  cardsReviewed: 0,
  cardsMastered: 0,
  srsReviewsDue: 0,
  loading: false,
  initialized: false,
  syncStatus: 'idle',

  // ── Initialize from Backend API ─────────────────────────
  initializeProgress: async (userId, profile) => {
    if (!userId) return;
    set({ loading: true });

    try {
      const data = await getProgress();

      // Server-authoritative check: did user study today?
      const isActiveToday = Boolean(data.isActiveToday);
      let dailyXP = 0;
      const today = getLocalDayString();
      const userKey = userId ? `nihongo_daily_xp_${userId}` : 'nihongo_daily_xp';

      if (isActiveToday) {
        try {
          const cached = JSON.parse(localStorage.getItem(userKey) || localStorage.getItem('nihongo_daily_xp') || '{}');
          if (cached.date === today) {
            dailyXP = cached.xp || 0;
          }
        } catch (e) {
          console.debug('progressStore sync check caught:', e);
        }
      } else {
        // Server says user has NO activity recorded today
        dailyXP = 0;
        try {
          localStorage.removeItem(userKey);
          localStorage.removeItem('nihongo_daily_xp');
        } catch {}
      }

      // Fetch grammar & kanji progress
      const grammarProgressMap: Record<string, GrammarProgress> = {};
      try {
        const gRes = await getGrammarProgress();
        if (gRes?.grammar) {
          gRes.grammar.forEach((g) => {
            grammarProgressMap[g.grammarId] = g;
          });
        }
      } catch (e) {
        console.debug('progressStore grammar load caught:', e);
      }

      const kanjiProgressMap: Record<string, KanjiProgress> = {};
      try {
        const kRes = await getKanjiProgress();
        if (kRes?.kanji) {
          kRes.kanji.forEach((k) => {
            kanjiProgressMap[k.kanjiId] = k;
          });
        }
      } catch (e) {
        console.debug('progressStore kanji load caught:', e);
      }

      set({
        totalXP: data.totalXP,
        streak: data.streakDays,
        jlptLevel: data.jlptLevel,
        userLevel: data.userLevel,
        isActiveToday,
        dailyXP,
        lessonsCompleted: data.lessonsCompleted,
        kanjiLearned: Math.max(
          data.kanjiLearned || 0,
          Object.values(kanjiProgressMap).filter((k) => (k.recognitionLevel || 0) > 0 || k.mastered).length
        ),
        kanjiProgress: kanjiProgressMap,
        vocabLearned: data.vocabLearned,
        grammarLearned: (data as any).grammarLearned ?? Object.values(grammarProgressMap).filter((g) => g.status !== 'not_started').length,
        grammarProgress: grammarProgressMap,
        cardsMastered: data.cardsMastered,
        srsReviewsDue: data.srsReviewsDue,
        loading: false,
        initialized: true,
      });
    } catch (err) {
      console.error('Failed to initialize progress from API:', err);

      const profileXP = profile?.xpPoints || 0;
      const profileStreak = profile?.streakDays || 0;

      set({
        totalXP: profileXP,
        streak: profileStreak,
        isActiveToday: false,
        dailyXP: 0,
        jlptLevel: (profile?.currentLevel || getJLPTLevel(profileXP).level) as JLPTLevel,
        userLevel: getUserLevel(profileXP),
        grammarLearned: 0,
        grammarProgress: {},
        loading: false,
        initialized: true,
      });
    }
  },

  // ── Core XP Adding Function ─────────────────────────────
  addXP: async (amount, userId, eventData) => {
    if (amount <= 0 && !eventData?.event) return;

    const previousState = {
      totalXP: get().totalXP,
      dailyXP: get().dailyXP,
      jlptLevel: get().jlptLevel,
      userLevel: get().userLevel,
      streak: get().streak,
    };

    let previousDailyCache: string | null = null;
    try {
      previousDailyCache = localStorage.getItem('nihongo_daily_xp');
    } catch {}

    const newTotal = previousState.totalXP + amount;
    const newDaily = previousState.dailyXP + amount;

    const jlptInfo = getJLPTLevel(newTotal);
    const newUserLevel = getUserLevel(newTotal);
    const oldJlpt = get().jlptLevel;

    set({
      totalXP: newTotal,
      dailyXP: newDaily,
      isActiveToday: true,
      jlptLevel: jlptInfo.level as JLPTLevel,
      userLevel: newUserLevel,
      syncStatus: userId ? 'saving' : 'idle',
    });

    // Trigger 2D animated celebrations
    try {
      const celebrationStore = useCelebrationStore.getState();
      if (newUserLevel > previousState.userLevel) {
        celebrationStore.triggerLevelUp(previousState.userLevel, newUserLevel);
      } else if (amount > 0) {
        celebrationStore.triggerXPGain(amount, newTotal, eventData?.event);
      }
    } catch (e) {
      console.debug('celebrationStore trigger error:', e);
    }

    // Cache daily XP
    try {
      const today = getLocalDayString();
      localStorage.setItem('nihongo_daily_xp', JSON.stringify({ date: today, xp: newDaily }));
    } catch (e) {
      console.debug('progressStore mutation handler caught:', e);
    }

    // Persist via Backend API
    if (userId) {
      try {
        if (eventData?.event) {
          const res = await submitXPEvent({
            event: eventData.event,
            lessonId: eventData.lessonId,
            quizId: (eventData as any).quizId,
            cardId: (eventData as any).cardId,
            score: eventData.score,
            quality: eventData.quality,
            isMastered: eventData.isMastered,
          });
          if (res?.totalXP !== undefined) {
            const actualXpGained = res.xpGained ?? amount;
            const correctedDaily = previousState.dailyXP + actualXpGained;
            try {
              const today = getLocalDayString();
              localStorage.setItem('nihongo_daily_xp', JSON.stringify({ date: today, xp: correctedDaily }));
            } catch {}
            set({
              totalXP: res.totalXP,
              dailyXP: correctedDaily,
              isActiveToday: true,
              userLevel: res.newLevel,
              streak: res.streakDays ?? get().streak,
              jlptLevel: getJLPTLevel(res.totalXP).level as JLPTLevel,
              syncStatus: 'saved',
            });
            return {
              xpGained: actualXpGained,
              newTotal: res.totalXP,
              jlptLevel: getJLPTLevel(res.totalXP).level as JLPTLevel,
              userLevel: res.newLevel,
              leveledUp: getJLPTLevel(res.totalXP).level !== oldJlpt,
            };
          }
        }
        set({ syncStatus: 'saved' });
      } catch (err) {
        console.error('Failed to submit XP to backend, rolling back optimistic state:', err);
        set({
          totalXP: previousState.totalXP,
          dailyXP: previousState.dailyXP,
          jlptLevel: previousState.jlptLevel,
          userLevel: previousState.userLevel,
          streak: previousState.streak,
          syncStatus: 'error',
        });
        try {
          if (previousDailyCache !== null) {
            localStorage.setItem('nihongo_daily_xp', previousDailyCache);
          } else {
            localStorage.removeItem('nihongo_daily_xp');
          }
        } catch {}
        throw err;
      }
    }

    return {
      xpGained: amount,
      newTotal,
      jlptLevel: jlptInfo.level as JLPTLevel,
      userLevel: newUserLevel,
      leveledUp: jlptInfo.level !== oldJlpt,
    };
  },

  // ── Activity-Specific XP Helpers ────────────────────────
  awardLessonXP: async (userId, scorePercent, lessonId?: string) => {
    const xp = calculateLessonXP(scorePercent);
    return get().addXP(xp, userId, { event: 'lesson_completed', score: scorePercent, lessonId } as any);
  },

  awardQuizXP: async (userId, scorePercent, quizId?: string) => {
    const xp = calculateQuizXP(scorePercent);
    if (!userId) {
      return {
        xpGained: xp,
        newTotal: get().totalXP + xp,
        jlptLevel: get().jlptLevel,
        userLevel: get().userLevel,
        leveledUp: false,
      };
    }
    return get().addXP(xp, userId, { event: 'quiz_completed', score: scorePercent, quizId } as any);
  },

  awardSRSReviewXP: async (userId, quality, isMastered = false, cardId?: string) => {
    const xp = calculateSRSReviewXP(quality, isMastered);
    if (xp > 0 || cardId) {
      return get().addXP(xp, userId, { event: 'srs_review', quality, isMastered, cardId } as any);
    }
  },

  awardKanjiXP: async (userId, kanjiId, recognitionLevel = 1, mastered = false) => {
    get().incrementKanji();
    if (kanjiId) {
      try {
        const res = await apiRecordKanjiProgress({
          kanjiId,
          recognitionLevel,
          mastered,
        });
        if (res?.xpResult) {
          const { totalXP, newLevel, streakDays } = res.xpResult;
          const xpGained = res.xpResult.xpGained || 0;
          const nextDaily = get().dailyXP + xpGained;
          try {
            const today = getLocalDayString();
            localStorage.setItem('nihongo_daily_xp', JSON.stringify({ date: today, xp: nextDaily }));
          } catch {}
          set({
            totalXP,
            dailyXP: nextDaily,
            isActiveToday: true,
            userLevel: newLevel,
            streak: streakDays ?? get().streak,
            jlptLevel: getJLPTLevel(totalXP).level as JLPTLevel,
          });
          return {
            xpGained,
            newTotal: totalXP,
            jlptLevel: getJLPTLevel(totalXP).level as JLPTLevel,
            userLevel: newLevel,
          };
        }
      } catch (err) {
        console.error('Failed to record kanji progress to API:', err);
      }
    }
    return get().addXP(XP_REWARDS.KANJI_LEARNED, userId, { event: 'kanji_learned', cardId: kanjiId } as any);
  },

  awardVocabXP: async (userId, vocabularyId, masteryLevel = 1, mastered = false) => {
    get().incrementVocab();
    if (vocabularyId) {
      try {
        const res = await apiRecordVocabularyProgress({
          vocabularyId,
          masteryLevel,
          mastered,
        });
        if (res?.xpResult) {
          const { totalXP, newLevel, streakDays } = res.xpResult;
          const xpGained = res.xpResult.xpGained || 0;
          const nextDaily = get().dailyXP + xpGained;
          try {
            const today = getLocalDayString();
            localStorage.setItem('nihongo_daily_xp', JSON.stringify({ date: today, xp: nextDaily }));
          } catch {}
          set({
            totalXP,
            dailyXP: nextDaily,
            isActiveToday: true,
            userLevel: newLevel,
            streak: streakDays ?? get().streak,
            jlptLevel: getJLPTLevel(totalXP).level as JLPTLevel,
          });
          return {
            xpGained,
            newTotal: totalXP,
            jlptLevel: getJLPTLevel(totalXP).level as JLPTLevel,
            userLevel: newLevel,
          };
        }
      } catch (err) {
        console.error('Failed to record vocab progress to API:', err);
      }
    }
    return get().addXP(XP_REWARDS.VOCAB_LEARNED, userId, { event: 'vocab_learned', cardId: vocabularyId } as any);
  },

  awardKanaXP: async (userId, kanaId, mastered = false) => {
    get().incrementKana();
    return get().addXP(XP_REWARDS.KANA_LEARNED, userId, { event: 'kana_learned', cardId: kanaId, isMastered: mastered } as any);
  },

  awardGrammarXP: async (userId, grammarId, status = 'studied', mastered) => {
    get().incrementGrammar();
    if (grammarId) {
      return get().recordGrammarProgress(userId, grammarId, status, mastered);
    }
    return get().addXP(XP_REWARDS.GRAMMAR_LEARNED, userId, { event: 'grammar_studied' });
  },

  awardListeningXP: async (userId, scenarioId, hasBonus = false) => {
    const xp = hasBonus ? 25 : 15;
    if (!userId) {
      const nextDaily = get().dailyXP + xp;
      const nextTotal = get().totalXP + xp;
      set({
        totalXP: nextTotal,
        dailyXP: nextDaily,
        isActiveToday: true,
      });
      return {
        xpGained: xp,
        newTotal: nextTotal,
        jlptLevel: get().jlptLevel,
        userLevel: get().userLevel,
        leveledUp: false,
      };
    }
    return get().addXP(xp, userId, { event: 'listening_completed' as any, lessonId: scenarioId });
  },

  awardReadingXP: async (userId, storyId, scorePercent = 100) => {
    const baseStoryXp = 20;
    const quizXp = Math.round((scorePercent / 100) * 15);
    const xp = baseStoryXp + quizXp;
    if (!userId) {
      const nextDaily = get().dailyXP + xp;
      const nextTotal = get().totalXP + xp;
      set({
        totalXP: nextTotal,
        dailyXP: nextDaily,
        isActiveToday: true,
      });
      return {
        xpGained: xp,
        newTotal: nextTotal,
        jlptLevel: get().jlptLevel,
        userLevel: get().userLevel,
        leveledUp: false,
      };
    }
    return get().addXP(xp, userId, { event: 'reading_completed' as any, lessonId: storyId, score: scorePercent });
  },

  loadKanjiProgress: async (userId) => {
    if (!userId) {
      try {
        const local = JSON.parse(localStorage.getItem('nihongo_guest_kanji_progress') || '{}');
        set({
          kanjiProgress: local,
          kanjiLearned: Object.values(local).filter((k: any) => (k.recognitionLevel || 0) > 0 || k.mastered).length,
        });
      } catch {}
      return;
    }
    try {
      const res = await getKanjiProgress();
      if (res?.kanji) {
        const map: Record<string, KanjiProgress> = {};
        res.kanji.forEach((k) => {
          map[k.kanjiId] = k;
        });
        set({
          kanjiProgress: map,
          kanjiLearned: Object.values(map).filter((k) => (k.recognitionLevel || 0) > 0 || k.mastered).length,
        });
      }
    } catch (err) {
      console.error('Failed to load kanji progress:', err);
    }
  },

  recordKanjiProgress: async (userId, kanjiId, recognitionLevel = 1, mastered = false) => {
    const safeLevel = Math.max(0, Math.min(10, Math.round(recognitionLevel)));
    const isMasteredVal = Boolean(mastered || safeLevel >= 5);

    if (!userId) {
      const prev = get().kanjiProgress[kanjiId];
      const isNew = !prev || ((prev.recognitionLevel || 0) === 0 && !prev.mastered);
      const updated: KanjiProgress = {
        userId: 'guest',
        kanjiId,
        recognitionLevel: safeLevel,
        mastered: isMasteredVal,
        reviewCount: (prev?.reviewCount || 0) + 1,
        lastReviewedAt: new Date().toISOString(),
        createdAt: prev?.createdAt || new Date().toISOString(),
      };
      const newMap = { ...get().kanjiProgress, [kanjiId]: updated };
      const newCount = Object.values(newMap).filter((k) => (k.recognitionLevel || 0) > 0 || k.mastered).length;
      set({ kanjiProgress: newMap, kanjiLearned: newCount });
      try {
        localStorage.setItem('nihongo_guest_kanji_progress', JSON.stringify(newMap));
      } catch {}

      return {
        xpGained: isNew ? XP_REWARDS.KANJI_LEARNED : 0,
        isGuest: true,
        progress: updated,
      };
    }

    const previousMap = get().kanjiProgress;
    const prev = previousMap[kanjiId];
    const isNew = !prev || ((prev.recognitionLevel || 0) === 0 && !prev.mastered);

    const optimisticItem: KanjiProgress = {
      userId,
      kanjiId,
      recognitionLevel: safeLevel,
      mastered: isMasteredVal,
      reviewCount: (prev?.reviewCount || 0) + 1,
      lastReviewedAt: new Date().toISOString(),
      createdAt: prev?.createdAt || new Date().toISOString(),
    };
    const optimisticMap = { ...previousMap, [kanjiId]: optimisticItem };
    const optimisticCount = Object.values(optimisticMap).filter(
      (k) => (k.recognitionLevel || 0) > 0 || k.mastered
    ).length;

    set({
      kanjiProgress: optimisticMap,
      kanjiLearned: optimisticCount,
      syncStatus: 'saving',
    });

    try {
      const res = await apiRecordKanjiProgress({
        kanjiId,
        recognitionLevel: safeLevel,
        mastered: isMasteredVal,
      });

      if (res?.progress) {
        const finalMap = { ...get().kanjiProgress, [kanjiId]: res.progress };
        set({
          kanjiProgress: finalMap,
          kanjiLearned: Object.values(finalMap).filter(
            (k) => (k.recognitionLevel || 0) > 0 || k.mastered
          ).length,
          syncStatus: 'saved',
        });
      }

      if (res?.xpResult) {
        const { totalXP, newLevel, streakDays, xpGained } = res.xpResult;
        const currentTotal = get().totalXP;
        const updatedTotal = totalXP ?? currentTotal + (xpGained || 0);
        const gain = xpGained || 0;
        const nextDaily = get().dailyXP + gain;
        try {
          const today = getLocalDayString();
          localStorage.setItem('nihongo_daily_xp', JSON.stringify({ date: today, xp: nextDaily }));
        } catch {}
        set({
          totalXP: updatedTotal,
          dailyXP: nextDaily,
          isActiveToday: true,
          userLevel: newLevel ?? get().userLevel,
          streak: streakDays ?? get().streak,
          jlptLevel: getJLPTLevel(updatedTotal).level as JLPTLevel,
        });
        return {
          xpGained: res.xpResult.xpGained,
          newTotal: updatedTotal,
          progress: res.progress,
        };
      }

      return {
        xpGained: isNew ? XP_REWARDS.KANJI_LEARNED : 0,
        progress: res?.progress || optimisticItem,
      };
    } catch (err) {
      console.error('Failed to record kanji progress to API:', err);
      set({
        kanjiProgress: previousMap,
        kanjiLearned: Object.values(previousMap).filter(
          (k) => (k.recognitionLevel || 0) > 0 || k.mastered
        ).length,
        syncStatus: 'error',
      });
      throw err;
    }
  },

  loadGrammarProgress: async (userId) => {
    if (!userId) {
      try {
        const local = JSON.parse(localStorage.getItem('nihongo_guest_grammar_progress') || '{}');
        set({ grammarProgress: local, grammarLearned: Object.values(local).filter((g: any) => g.status !== 'not_started').length });
      } catch {}
      return;
    }
    try {
      const res = await getGrammarProgress();
      if (res?.grammar) {
        const map: Record<string, GrammarProgress> = {};
        res.grammar.forEach((g) => {
          map[g.grammarId] = g;
        });
        set({
          grammarProgress: map,
          grammarLearned: res.grammar.filter((g) => g.status !== 'not_started').length,
        });
      }
    } catch (err) {
      console.error('Failed to load grammar progress:', err);
    }
  },

  recordGrammarProgress: async (userId, grammarId, status = 'studied', mastered) => {
    const isMasteredVal = mastered !== undefined ? mastered : status === 'mastered';
    const effectiveStatus = isMasteredVal ? 'mastered' : status;

    // Guest mode
    if (!userId) {
      const prev = get().grammarProgress[grammarId];
      const isNew = !prev || prev.status === 'not_started';
      const updated: GrammarProgress = {
        userId: 'guest',
        grammarId,
        status: effectiveStatus,
        mastered: isMasteredVal,
        studyCount: (prev?.studyCount || 0) + 1,
        lastStudiedAt: new Date().toISOString(),
        createdAt: prev?.createdAt || new Date().toISOString(),
      };
      const newMap = { ...get().grammarProgress, [grammarId]: updated };
      const newCount = Object.values(newMap).filter((g) => g.status !== 'not_started').length;
      set({ grammarProgress: newMap, grammarLearned: newCount });
      try {
        localStorage.setItem('nihongo_guest_grammar_progress', JSON.stringify(newMap));
      } catch {}

      return {
        xpGained: isNew ? XP_REWARDS.GRAMMAR_LEARNED : 0,
        isGuest: true,
        progress: updated,
      };
    }

    // Authenticated mode: optimistic update with rollback
    const previousMap = get().grammarProgress;
    const prev = previousMap[grammarId];
    const isNew = !prev || prev.status === 'not_started';

    const optimisticItem: GrammarProgress = {
      userId,
      grammarId,
      status: effectiveStatus,
      mastered: isMasteredVal,
      studyCount: (prev?.studyCount || 0) + 1,
      lastStudiedAt: new Date().toISOString(),
      createdAt: prev?.createdAt || new Date().toISOString(),
    };
    const optimisticMap = { ...previousMap, [grammarId]: optimisticItem };
    const optimisticCount = Object.values(optimisticMap).filter((g) => g.status !== 'not_started').length;

    set({
      grammarProgress: optimisticMap,
      grammarLearned: optimisticCount,
      syncStatus: 'saving',
    });

    try {
      const res = await apiRecordGrammarProgress({
        grammarId,
        status: effectiveStatus,
        mastered: isMasteredVal,
      });

      if (res?.progress) {
        const finalMap = { ...get().grammarProgress, [grammarId]: res.progress };
        set({
          grammarProgress: finalMap,
          grammarLearned: Object.values(finalMap).filter((g) => g.status !== 'not_started').length,
          syncStatus: 'saved',
        });
      }

      if (res?.xpResult) {
        const { totalXP, newLevel, streakDays, xpGained } = res.xpResult;
        const currentTotal = get().totalXP;
        const updatedTotal = totalXP ?? (currentTotal + (xpGained || 0));
        const gain = xpGained || 0;
        const nextDaily = get().dailyXP + gain;
        try {
          const today = getLocalDayString();
          localStorage.setItem('nihongo_daily_xp', JSON.stringify({ date: today, xp: nextDaily }));
        } catch {}
        set({
          totalXP: updatedTotal,
          dailyXP: nextDaily,
          isActiveToday: true,
          userLevel: newLevel ?? get().userLevel,
          streak: streakDays ?? get().streak,
          jlptLevel: getJLPTLevel(updatedTotal).level as JLPTLevel,
        });
        return {
          xpGained: res.xpResult.xpGained,
          newTotal: updatedTotal,
          progress: res.progress,
        };
      }

      return {
        xpGained: isNew ? XP_REWARDS.GRAMMAR_LEARNED : 0,
        progress: res.progress,
      };
    } catch (err) {
      console.error('Failed to record grammar progress to API:', err);
      // Rollback
      set({
        grammarProgress: previousMap,
        grammarLearned: Object.values(previousMap).filter((g) => g.status !== 'not_started').length,
        syncStatus: 'error',
      });
      throw err;
    }
  },

  applyServerReward: ({ totalXP, userLevel, streakDays, xpGained = 0 }) => {
    const prev = get();
    const newLevel = userLevel ?? getUserLevel(totalXP);
    const gain = Math.max(0, xpGained);
    const nextDaily = prev.dailyXP + gain;

    const hasActivity = gain > 0 || nextDaily > 0;
    set({
      totalXP,
      dailyXP: nextDaily,
      isActiveToday: hasActivity ? true : prev.isActiveToday,
      userLevel: newLevel,
      jlptLevel: getJLPTLevel(totalXP).level as JLPTLevel,
      streak: streakDays ?? prev.streak,
      syncStatus: 'saved',
    });

    try {
      localStorage.setItem('nihongo_daily_xp', JSON.stringify({ date: getLocalDayString(), xp: nextDaily }));
    } catch {}

    try {
      const celebration = useCelebrationStore.getState();
      if (newLevel > prev.userLevel) {
        celebration.triggerLevelUp(prev.userLevel, newLevel);
      } else if (gain > 0) {
        celebration.triggerXPGain(gain, totalXP, 'lesson_completed' as any);
      }
    } catch (e) {
      console.debug('celebrationStore trigger error:', e);
    }
  },

  awardDailyGoalXP: async (userId) => {
    return get().addXP(XP_REWARDS.DAILY_GOAL_COMPLETE, userId, { event: 'daily_goal_complete' });
  },

  // ── Streak Management ───────────────────────────────────
  equipStreakFreeze: (count = 1) => {
    const updated = Math.max(0, get().streakFreezes + count);
    try {
      localStorage.setItem('nihongo_streak_freezes', String(updated));
    } catch {}
    set({ streakFreezes: updated });
  },

  useStreakFreeze: () => {
    const current = get().streakFreezes;
    if (current <= 0) return false;
    const updated = current - 1;
    try {
      localStorage.setItem('nihongo_streak_freezes', String(updated));
      localStorage.setItem('nihongo_streak_frozen_today', 'true');
    } catch {}
    set({ streakFreezes: updated, isStreakFrozen: true });
    return true;
  },

  checkAndMaintainStreak: () => {
    const today = getLocalDayString();
    let lastDate: string | null = null;
    try {
      lastDate = localStorage.getItem('nihongo_last_streak_date');
    } catch {}

    if (!lastDate) {
      return { streak: get().streak, preservedWithFreeze: false };
    }

    const diffDays = getDayDiff(today, lastDate);
    if (diffDays <= 1) {
      return { streak: get().streak, preservedWithFreeze: false };
    }

    if (diffDays === 2) {
      if (get().streakFreezes > 0) {
        const remaining = get().streakFreezes - 1;
        const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
        const updatedFrozen = Array.from(new Set([...(get().frozenDates || []), yesterday]));
        try {
          localStorage.setItem('nihongo_streak_freezes', String(remaining));
          localStorage.setItem('nihongo_last_streak_date', yesterday);
          localStorage.setItem('nihongo_streak_frozen_today', 'true');
          localStorage.setItem('nihongo_frozen_dates', JSON.stringify(updatedFrozen));
        } catch {}
        set({ streakFreezes: remaining, isStreakFrozen: true, frozenDates: updatedFrozen });

        try {
          useCelebrationStore.getState().triggerStreakFreezeSaved(get().streak, yesterday, remaining);
        } catch (e) {
          console.debug('streak freeze celebration error:', e);
        }

        return { streak: get().streak, preservedWithFreeze: true };
      }
    }

    const previousStreak = get().streak;
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    let brokenInfo = get().brokenStreakInfo;
    if (previousStreak > 0) {
      brokenInfo = { count: previousStreak, missedDate: yesterday };
      try {
        localStorage.setItem('nihongo_broken_streak', JSON.stringify(brokenInfo));
      } catch {}
    }

    try {
      localStorage.removeItem('nihongo_last_streak_date');
      localStorage.setItem('nihongo_streak_frozen_today', 'false');
    } catch {}
    set({ streak: 0, isStreakFrozen: false, brokenStreakInfo: brokenInfo });
    return { streak: 0, preservedWithFreeze: false };
  },

  freezeMissedDay: async (userId?: string) => {
    const { streakFreezes, brokenStreakInfo, streak, frozenDates } = get();
    if (streakFreezes < 1) {
      return { success: false, restoredStreak: streak, message: 'No Jelly Freezes available!', date: '' };
    }

    // Preserve the streak count: do not increment or arbitrarily change it!
    const preservedCount = brokenStreakInfo ? brokenStreakInfo.count : streak;
    const yesterday = new Date(Date.now() - 86400000).toISOString().split('T')[0];
    const missedDate = brokenStreakInfo?.missedDate || yesterday;

    const remainingFreezes = streakFreezes - 1;
    const updatedFrozenDates = Array.from(new Set([...(frozenDates || []), missedDate]));

    try {
      localStorage.setItem('nihongo_streak_freezes', String(remainingFreezes));
      localStorage.setItem('nihongo_last_streak_date', missedDate);
      localStorage.setItem('nihongo_streak_frozen_today', 'true');
      localStorage.setItem('nihongo_frozen_dates', JSON.stringify(updatedFrozenDates));
      localStorage.removeItem('nihongo_broken_streak');
    } catch {}

    set({
      streak: preservedCount,
      streakFreezes: remainingFreezes,
      isStreakFrozen: true,
      frozenDates: updatedFrozenDates,
      brokenStreakInfo: null,
    });

    if (userId) {
      try {
        await recordStreakFreeze(missedDate);
      } catch (err) {
        console.debug('Failed to sync restored streak with API freeze:', err);
        try {
          await recordStreakActivity();
        } catch {}
      }
    }

    return {
      success: true,
      restoredStreak: preservedCount,
      date: missedDate,
      message: `Missed day ${missedDate} is now frozen with 1 Jelly Freeze! Complete a quiz or story today to continue your streak! ❄️`,
    };
  },

  repairStreakWithFreeze: async (userId?: string) => {
    return get().freezeMissedDay(userId);
  },

  claimTreasuryFreezeReward: (count: number) => {
    const updated = Math.max(0, get().streakFreezes + count);
    try {
      localStorage.setItem('nihongo_streak_freezes', String(updated));
      localStorage.setItem('nihongo_treasury_last_claimed', new Date().toISOString());
    } catch {}
    set({ streakFreezes: updated });
  },

  updateStreak: async (userId) => {
    const today = getLocalDayString();
    let alreadyRecordedToday = false;
    try {
      const lastDate = localStorage.getItem('nihongo_last_streak_date');
      if (lastDate === today) {
        alreadyRecordedToday = true;
      }
    } catch {}

    const wasFrozen = get().isStreakFrozen;

    if (userId) {
      try {
        const res = await recordStreakActivity();
        if (res?.streakDays) {
          const oldStreak = get().streak;
          const newStreak = res.streakDays;

          set({ streak: newStreak, isActiveToday: true, isStreakFrozen: false });
          try {
            localStorage.setItem('nihongo_last_streak_date', today);
            localStorage.setItem('nihongo_streak_frozen_today', 'false');
          } catch {}

          if (!alreadyRecordedToday && newStreak > oldStreak) {
            try {
              if (wasFrozen) {
                useCelebrationStore.getState().triggerStreakThaw(oldStreak, newStreak);
              } else {
                useCelebrationStore.getState().triggerStreakClaim(oldStreak, newStreak);
              }
            } catch (e) {
              console.debug('streak celebration trigger error:', e);
            }
          }

          return res.streakDays;
        }
      } catch (err) {
        console.error('Failed to update streak:', err);
      }
    }

    if (alreadyRecordedToday) {
      return get().streak;
    }

    const { streak } = get();
    const newStreak = streak + 1;
    const { bonus } = calculateStreakBonus(newStreak);

    try {
      localStorage.setItem('nihongo_last_streak_date', today);
      localStorage.setItem('nihongo_streak_frozen_today', 'false');
    } catch {}

    set({ streak: newStreak, isActiveToday: true, isStreakFrozen: false });

    try {
      if (wasFrozen) {
        useCelebrationStore.getState().triggerStreakThaw(streak, newStreak);
      } else {
        useCelebrationStore.getState().triggerStreakClaim(streak, newStreak);
      }
    } catch (e) {
      console.debug('streak celebration trigger error:', e);
    }

    if (bonus > 0) {
      await get().addXP(bonus, userId);
    }

    return newStreak;
  },

  // ── SRS due count ───────────────────────────────────────
  loadSRSDue: async (userId) => {
    if (!userId) return 0;
    try {
      const data = await getProgress();
      const due = data.srsReviewsDue || 0;
      set({ srsReviewsDue: due });
      return due;
    } catch (err) {
      console.warn('Could not load SRS due count:', err);
      return get().srsReviewsDue;
    }
  },

  // ── Counter Increments ──────────────────────────────────
  incrementXP: (amount: number, userId?: string) => get().addXP(amount, userId),
  incrementLessons: () => set((s) => ({ lessonsCompleted: s.lessonsCompleted + 1 })),
  incrementKanji: () => set((s) => ({ kanjiLearned: s.kanjiLearned + 1 })),
  incrementVocab: () => set((s) => ({ vocabLearned: s.vocabLearned + 1 })),
  incrementKana: () => set((s) => ({ kanaLearned: s.kanaLearned + 1 })),
  incrementGrammar: () => set((s) => ({ grammarLearned: s.grammarLearned + 1 })),
  incrementCards: () => set((s) => ({ cardsReviewed: s.cardsReviewed + 1 })),
  incrementMastered: () => set((s) => ({ cardsMastered: s.cardsMastered + 1 })),

  // ── Daily XP Reset ──────────────────────────────────────
  resetDailyXP: () => {
    try {
      const today = getLocalDayString();
      const cached = JSON.parse(localStorage.getItem('nihongo_daily_xp') || '{}');
      if (cached.date !== today) {
        set({ dailyXP: 0 });
        localStorage.setItem('nihongo_daily_xp', JSON.stringify({ date: today, xp: 0 }));
      }
    } catch {
      set({ dailyXP: 0 });
    }
  },

  // ── Full Reset ──────────────────────────────────────────
  reset: () =>
    set({
      streak: 0,
      totalXP: 0,
      dailyXP: 0,
      isActiveToday: false,
      userLevel: 1,
      jlptLevel: 'N5',
      lessonsCompleted: 0,
      kanjiLearned: 0,
      kanjiProgress: {},
      vocabLearned: 0,
      kanaLearned: 0,
      grammarLearned: 0,
      grammarProgress: {},
      cardsReviewed: 0,
      cardsMastered: 0,
      srsReviewsDue: 0,
      brokenStreakInfo: null,
      frozenDates: [],
      loading: false,
      initialized: false,
    }),
}));
