import React from 'react'
import { useI18n } from '../../i18n'

/**
 * Curated Koe Lab coaching tips.
 *
 * Tips are unreviewed until a native Japanese teacher signs them off (docs/koe-lab-tips-review.md).
 * `reviewed` comes from the server flag KOE_TIPS_REVIEWED and defaults to false everywhere, so unreviewed
 * tips always carry a translated "beta" label and are never presented as authoritative.
 */
export default function KoeTips({ tips, reviewed = false }) {
  const { t } = useI18n()
  if (!Array.isArray(tips) || tips.length === 0) return null
  const isReviewed = reviewed === true

  return (
    <div className="space-y-2 pt-1" data-testid="koe-tips" data-tips-reviewed={isReviewed ? 'true' : 'false'}>
      {!isReviewed && (
        <div className="flex items-start gap-2" data-testid="koe-tips-beta">
          <span className="shrink-0 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-amber-700 dark:text-amber-300">
            {t('koe.tips_beta_label', 'Beta')}
          </span>
          <p className="text-[11px] leading-snug text-foreground/70">
            {t(
              'koe.tips_beta_note',
              'These coaching tips are in beta and have not yet been reviewed by a native Japanese teacher. Use them as a starting point, not as authoritative advice.'
            )}
          </p>
        </div>
      )}
      {tips.map((tipItem, i) => (
        <div
          key={`${tipItem.errorType}-${i}`}
          className="rounded-2xl border border-indigo-500/20 bg-indigo-500/5 p-3 space-y-0.5"
        >
          <p className="text-xs font-extrabold text-indigo-700 dark:text-indigo-300">{tipItem.title}</p>
          <p className="text-xs text-foreground/85 leading-relaxed">{tipItem.tip}</p>
        </div>
      ))}
    </div>
  )
}
