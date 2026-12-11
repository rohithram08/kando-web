import React, { useEffect } from 'react'
import { RefreshCw } from 'lucide-react'
import { useI18n } from '../../i18n'
import { staleKind } from '../../pwa/chunkErrors'
import { applyUpdateAndReload } from '../../pwa/register'
import { useUpdateStore } from '../../pwa/updateStore'

/**
 * Translated "new version available, reload" notice, used by the route error boundary when a lazy chunk fails
 * to load. Offline users get an offline message instead (a new version is not the problem for them).
 */
export default function StaleVersionNotice() {
  const { t } = useI18n()
  const setRouteNoticeVisible = useUpdateStore((s) => s.setRouteNoticeVisible)
  const kind = staleKind()

  useEffect(() => {
    setRouteNoticeVisible(true)
    return () => setRouteNoticeVisible(false)
  }, [setRouteNoticeVisible])

  const offline = kind === 'offline'
  return (
    <div role="alert" data-testid="stale-version-notice" data-kind={kind}
      className="min-h-[300px] flex flex-col items-center justify-center p-6 text-center max-w-md mx-auto">
      <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-4">
        <RefreshCw className="w-7 h-7" aria-hidden="true" />
      </div>
      <h2 className="text-xl font-bold text-foreground mb-2">{offline ? t('pwa.offline_title') : t('pwa.stale_title')}</h2>
      <p className="text-sm text-muted-foreground mb-6">{offline ? t('pwa.offline_body') : t('pwa.stale_body')}</p>
      <button type="button" onClick={() => applyUpdateAndReload()}
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-all shadow-sm active:scale-95">
        <RefreshCw className="w-4 h-4" aria-hidden="true" />
        {offline ? t('pwa.try_again') : t('pwa.reload')}
      </button>
    </div>
  )
}
