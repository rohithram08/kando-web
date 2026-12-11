import React, { useEffect, useState } from 'react'
import { useI18n } from '../../i18n'
import { staleKind } from '../../pwa/chunkErrors'
import { applyUpdateAndReload } from '../../pwa/register'
import { useUpdateStore } from '../../pwa/updateStore'

// A failing lazy route reports to the store a moment before its error boundary mounts its own notice. Wait this long
// before showing the global prompt so the two never flash up together.
export const STALE_PROMPT_GRACE_MS = 400

const card = 'fixed inset-x-3 z-[60] max-w-md mx-auto rounded-2xl border border-border bg-background/95 backdrop-blur shadow-lg p-4'

/**
 * Global update UI. Two situations, never both at once:
 *  - stale chunk (a lazy import 404'd after a deploy): non-dismissible "new version available, reload" at the top
 *    (hidden when the route-level notice is already showing the same message);
 *  - waiting service worker: dismissible "update ready" at the bottom. Accepting it activates the new worker and
 *    reloads, so the page never runs new JS against an old worker's caches.
 */
export default function UpdatePrompt() {
  const { t } = useI18n()
  const swWaiting = useUpdateStore((s) => s.swWaiting)
  const staleChunk = useUpdateStore((s) => s.staleChunk)
  const dismissed = useUpdateStore((s) => s.updateDismissed)
  const routeNoticeVisible = useUpdateStore((s) => s.routeNoticeVisible)
  const dismissUpdate = useUpdateStore((s) => s.dismissUpdate)

  const [graceElapsed, setGraceElapsed] = useState(false)
  useEffect(() => {
    if (!staleChunk) { setGraceElapsed(false); return undefined }
    const timer = setTimeout(() => setGraceElapsed(true), STALE_PROMPT_GRACE_MS)
    return () => clearTimeout(timer)
  }, [staleChunk])

  if (staleChunk) {
    if (routeNoticeVisible || !graceElapsed) return null
    const offline = staleKind() === 'offline'
    return (
      <div role="alert" data-testid="stale-chunk-prompt" className={`${card} top-[calc(env(safe-area-inset-top)+0.75rem)]`}>
        <p className="text-sm font-bold text-foreground">{offline ? t('pwa.offline_title') : t('pwa.stale_title')}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{offline ? t('pwa.offline_body') : t('pwa.stale_body')}</p>
        <button type="button" onClick={() => applyUpdateAndReload()}
          className="mt-3 px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold active:scale-95">
          {offline ? t('pwa.try_again') : t('pwa.reload')}
        </button>
      </div>
    )
  }

  if (swWaiting && !dismissed) {
    return (
      <div role="status" data-testid="update-prompt" className={`${card} bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] sm:bottom-4`}>
        <p className="text-sm font-bold text-foreground">{t('pwa.update_title')}</p>
        <p className="text-xs text-muted-foreground mt-0.5">{t('pwa.update_body')}</p>
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={() => applyUpdateAndReload()}
            className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold active:scale-95">{t('pwa.reload')}</button>
          <button type="button" onClick={dismissUpdate}
            className="px-4 py-2 rounded-xl bg-muted text-foreground text-sm font-semibold border border-border active:scale-95">{t('pwa.later')}</button>
        </div>
      </div>
    )
  }
  return null
}
