// Pulls study alerts sent by other learners into the notification bell.
// Deduplicated, visibility-gated, focus-throttled, and exponentially backed off on errors.
import { useEffect } from 'react'
import { useAuthStore } from '../store/authStore'
import { useNotificationStore } from '../store/notificationStore'
import { getAlertInbox, markAlertsRead } from '../api/users'
import { useI18n } from '../i18n'

const BASE_POLL_MS = 60 * 1000
const MAX_BACKOFF_MS = 5 * 60 * 1000
const MIN_FOCUS_GAP_MS = 30 * 1000

export function useAlertInbox() {
  const userId = useAuthStore((s) => s.user?.id)
  const upsert = useNotificationStore((s) => s.upsert)
  const { t } = useI18n()

  useEffect(() => {
    if (!userId) return undefined
    let alive = true
    let inFlight = false
    let lastPullAt = 0
    let backoffMs = BASE_POLL_MS
    let timerId = null

    const scheduleNext = (delayMs) => {
      if (!alive) return
      if (timerId) clearTimeout(timerId)
      timerId = setTimeout(() => {
        void pull(false)
      }, delayMs)
    }

    const pull = async (isFocusOrVisibility = false) => {
      if (!alive || document.visibilityState === 'hidden' || inFlight) return
      const now = Date.now()
      if (isFocusOrVisibility && now - lastPullAt < MIN_FOCUS_GAP_MS) {
        return
      }
      inFlight = true
      lastPullAt = now
      try {
        const { alerts } = await getAlertInbox()
        backoffMs = BASE_POLL_MS
        const fresh = alerts.filter((a) => !a.read)
        if (alive && fresh.length > 0) {
          fresh.forEach((a) => {
            upsert({
              id: `peer-alert-${a.id}`,
              type: 'peer_alert',
              category: 'friends',
              slimeMood: 'daily',
              icon: a.icon,
              time: a.createdAt,
              greeting: t('alerts.sent_note', { name: a.sender.name }, `${a.sender.name} sent you a note`),
              title: `${a.icon} ${a.sender.name}`,
              text: t(`alerts.type_${a.type}`, a.text),
              link: `/profile/${a.sender.id}`,
              primaryAction: {
                label: t('alerts.view_profile', 'View profile'),
                link: `/profile/${a.sender.id}`,
              },
            })
          })
          await markAlertsRead(fresh.map((a) => a.id))
        }
      } catch {
        backoffMs = Math.min(MAX_BACKOFF_MS, backoffMs * 2)
      } finally {
        inFlight = false
        scheduleNext(backoffMs)
      }
    }

    const onFocusOrVisible = () => {
      if (document.visibilityState !== 'hidden') {
        void pull(false === true ? false : true)
      }
    }

    void pull(false)
    document.addEventListener('visibilitychange', onFocusOrVisible)
    window.addEventListener('focus', onFocusOrVisible)
    return () => {
      alive = false
      if (timerId) clearTimeout(timerId)
      document.removeEventListener('visibilitychange', onFocusOrVisible)
      window.removeEventListener('focus', onFocusOrVisible)
    }
  }, [userId, upsert, t])
}
