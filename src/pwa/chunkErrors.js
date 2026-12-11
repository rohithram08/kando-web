import { useUpdateStore } from './updateStore'

const CHUNK_ERROR_PATTERNS = [
  /failed to fetch dynamically imported module/i, // Chromium / Vite
  /error loading dynamically imported module/i, // Firefox
  /importing a module script failed/i, // Safari
  /unable to preload css/i, // Vite CSS preload
  /loading (css )?chunk [\w-]+ failed/i, // webpack-style
  /chunkloaderror/i,
]

/** True when `err` looks like a failed lazy-chunk / module load (usually a stale hashed file after a deploy). */
export function isChunkLoadError(err) {
  if (!err) return false
  const text = `${err.name || ''} ${err.message || (typeof err === 'string' ? err : '')}`
  return CHUNK_ERROR_PATTERNS.some((re) => re.test(text))
}

/** Which message to show: offline users are not helped by "new version available". */
export function staleKind(nav = typeof navigator !== 'undefined' ? navigator : undefined) {
  return nav && nav.onLine === false ? 'offline' : 'stale'
}

let installed = false

/** Global safety net for chunk failures that happen outside <LazyRoute> (Vite preload errors, bare import()). */
export function installChunkErrorListeners(win = typeof window !== 'undefined' ? window : undefined) {
  if (!win || installed) return () => {}
  installed = true
  const report = () => useUpdateStore.getState().reportStaleChunk()
  const onPreload = () => report() // Vite fires this before the failing import() rejects; we do not preventDefault
  const onRejection = (e) => { if (isChunkLoadError(e && e.reason)) report() }
  win.addEventListener('vite:preloadError', onPreload)
  win.addEventListener('unhandledrejection', onRejection)
  return () => {
    win.removeEventListener('vite:preloadError', onPreload)
    win.removeEventListener('unhandledrejection', onRejection)
    installed = false
  }
}
