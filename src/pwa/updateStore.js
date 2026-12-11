import { create } from 'zustand'

/**
 * Update/stale-version state shared by the service-worker registration, the lazy-route loader and the
 * <UpdatePrompt/> UI. Nothing here persists: it is session state only.
 */
export const useUpdateStore = create((set) => ({
  /** A new service worker is installed and waiting for the user to accept it. */
  swWaiting: false,
  /** A dynamic import / preload failed (typically a 404 for an old hashed chunk after a deploy). */
  staleChunk: false,
  /** The user chose "Later" for the sw-waiting prompt this session. */
  updateDismissed: false,
  /** A route-level notice is already showing the stale-version message, so the global prompt stays hidden. */
  routeNoticeVisible: false,

  setSwWaiting: (swWaiting) => set({ swWaiting: Boolean(swWaiting) }),
  reportStaleChunk: () => set({ staleChunk: true }),
  dismissUpdate: () => set({ updateDismissed: true }),
  setRouteNoticeVisible: (routeNoticeVisible) => set({ routeNoticeVisible: Boolean(routeNoticeVisible) }),
  reset: () => set({ swWaiting: false, staleChunk: false, updateDismissed: false, routeNoticeVisible: false }),
}))
