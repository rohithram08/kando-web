import React, { useCallback, useEffect, useRef, useState } from 'react'
import { X, Share } from 'lucide-react'
import { useI18n } from '../../i18n'
import {
  DISMISSED_AT_KEY, INSTALLED_KEY, SESSION_SHOWN_KEY, decideInstallUi, isIosSafari, isStandalone,
  markShownThisSession, readLocal, recordDismissal, recordInstalled, recordVisit,
} from '../../pwa/installPolicy'

/**
 * Localized, dismissible install suggestion that remembers dismissal (see src/pwa/installPolicy.js for the
 * "no nagging" rules). Android/desktop Chromium uses the native prompt; iOS Safari gets an "Add to Home Screen" hint.
 */
export default function InstallBanner() {
  const { t } = useI18n()
  const deferred = useRef(null)
  const [mode, setMode] = useState(null) // null | 'prompt' | 'ios'
  const [visits, setVisits] = useState(0)

  const evaluate = useCallback((n = visits) => {
    const next = decideInstallUi({
      standalone: isStandalone(),
      installed: readLocal(INSTALLED_KEY) === '1',
      dismissedAt: readLocal(DISMISSED_AT_KEY),
      now: Date.now(),
      visits: n,
      shownThisSession: readLocal(SESSION_SHOWN_KEY, window.sessionStorage) === '1',
      hasDeferredPrompt: Boolean(deferred.current),
      iosSafari: isIosSafari(),
    })
    if (next) markShownThisSession()
    setMode(next)
  }, [visits])

  useEffect(() => {
    const n = recordVisit()
    setVisits(n)
    const onBeforeInstall = (e) => { e.preventDefault(); deferred.current = e; evaluate(n) }
    const onInstalled = () => { recordInstalled(); deferred.current = null; setMode(null) }
    window.addEventListener('beforeinstallprompt', onBeforeInstall)
    window.addEventListener('appinstalled', onInstalled)
    evaluate(n) // covers iOS (no beforeinstallprompt)
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall)
      window.removeEventListener('appinstalled', onInstalled)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const dismiss = () => { recordDismissal(); setMode(null) }

  const install = async () => {
    const evt = deferred.current
    if (!evt) return dismiss()
    deferred.current = null
    try {
      await evt.prompt()
      const choice = await evt.userChoice
      if (choice && choice.outcome === 'accepted') { recordInstalled(); setMode(null) } else dismiss()
    } catch { dismiss() }
  }

  if (!mode) return null
  const ios = mode === 'ios'
  return (
    <div role="dialog" aria-live="polite" aria-label={ios ? t('pwa.ios_title') : t('pwa.install_title')} data-testid="install-banner" data-mode={mode}
      className="fixed inset-x-3 z-[55] max-w-md mx-auto rounded-2xl border border-border bg-background/95 backdrop-blur shadow-lg p-4 bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] sm:bottom-4">
      <button type="button" onClick={dismiss} aria-label={t('pwa.dismiss_aria')} data-testid="install-banner-close"
        className="absolute top-2 right-2 p-1.5 rounded-lg text-muted-foreground hover:bg-muted">
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
      <p className="text-sm font-bold text-foreground pr-8">{ios ? t('pwa.ios_title') : t('pwa.install_title')}</p>
      <p className="text-xs text-muted-foreground mt-0.5 pr-6">
        {ios ? <><Share className="inline w-3.5 h-3.5 mr-1 -mt-0.5" aria-hidden="true" />{t('pwa.ios_body')}</> : t('pwa.install_body')}
      </p>
      <div className="mt-3 flex gap-2">
        {ios ? (
          <button type="button" onClick={dismiss} className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold active:scale-95">{t('pwa.got_it')}</button>
        ) : (
          <>
            <button type="button" onClick={install} className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-sm font-semibold active:scale-95">{t('pwa.install')}</button>
            <button type="button" onClick={dismiss} className="px-4 py-2 rounded-xl bg-muted text-foreground text-sm font-semibold border border-border active:scale-95">{t('pwa.not_now')}</button>
          </>
        )}
      </div>
    </div>
  )
}
