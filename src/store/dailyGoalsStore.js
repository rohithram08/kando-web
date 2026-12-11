import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { dismissTodayGoals, getTodayGoals, updateGoalTargets } from '../api/goals'

export const GOAL_THRESHOLDS = {
  lesson: 1,
  review: 10,
  kanji: 5,
  chat: 1,
}

const todayKey = () => new Date().toISOString().split('T')[0]

const freshDay = (prevTargets = GOAL_THRESHOLDS) => ({
  date: todayKey(),
  lesson: 0,
  review: 0,
  kanji: 0,
  chat: 0,
  targets: { ...GOAL_THRESHOLDS, ...prevTargets },
  dismissed: false,
  serverSynced: false,
})

export const useDailyGoalsStore = create(
  persist(
    (set, get) => ({
      ...freshDay(),

      /** Call at the top of any read/write path to roll over a new day. */
      _ensureToday: () => {
        if (get().date !== todayKey()) {
          set(freshDay(get().targets))
        }
      },

      syncFromServer: async () => {
        try {
          const data = await getTodayGoals()
          set({
            date: data.dayKey,
            lesson: data.progress.lesson,
            review: data.progress.review,
            kanji: data.progress.kanji,
            chat: data.progress.chat,
            targets: data.targets,
            dismissed: Boolean(data.dismissed),
            serverSynced: true,
          })
          return data
        } catch {
          return null
        }
      },

      updateTargets: async (partialTargets, isAuthenticated = false) => {
        const nextTargets = { ...(get().targets || GOAL_THRESHOLDS), ...partialTargets }
        set({ targets: nextTargets })
        if (isAuthenticated) {
          const data = await updateGoalTargets(partialTargets)
          set({
            date: data.dayKey,
            targets: data.targets,
            dismissed: Boolean(data.dismissed),
            serverSynced: true,
          })
          return data
        }
        return null
      },

      dismissToday: async (isAuthenticated = false) => {
        set({ dismissed: true })
        if (isAuthenticated) {
          const data = await dismissTodayGoals()
          set({
            date: data.dayKey,
            dismissed: Boolean(data.dismissed),
            serverSynced: true,
          })
          return data
        }
        return null
      },

      addLesson: (n = 1) => {
        get()._ensureToday()
        set((s) => ({ lesson: s.lesson + n }))
      },
      addReview: (n = 1) => {
        get()._ensureToday()
        set((s) => ({ review: s.review + n }))
      },
      addKanji: (n = 1) => {
        get()._ensureToday()
        set((s) => ({ kanji: s.kanji + n }))
      },
      addChat: (n = 1) => {
        get()._ensureToday()
        set((s) => ({ chat: s.chat + n }))
      },

      /** ['lesson', 'review', ...] — ids that have hit their threshold today */
      getCompletedIds: () => {
        get()._ensureToday()
        const s = get()
        const targets = s.targets || GOAL_THRESHOLDS
        return Object.keys(GOAL_THRESHOLDS).filter((id) => s[id] >= (targets[id] ?? GOAL_THRESHOLDS[id]))
      },

      resetToday: () => set(freshDay(get().targets)),
    }),
    {
      name: 'nihongo-daily-goals',
      version: 2,
    },
  ),
)
