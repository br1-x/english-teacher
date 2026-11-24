/**
 * Smart local notifications in the Android app: streak at risk, daily chest ready and the
 * study-plan reminder. Each one is a single scheduled notification that is recomputed from
 * `/api/insights/nudges` whenever the app returns to the foreground or progress changes,
 * so it always reflects what the learner has (not) done today. The web build does nothing.
 */
import { isNative } from '../../native.ts'
import { insightsApi } from '../progress/insights-api.ts'
import { planReminders, type ReminderKind, type ReminderPrefs } from './reminder-plan.ts'

const PREFS_KEY = 'selfeng-smart-reminders'
const IDS: Record<ReminderKind, number> = { streak: 1101, chest: 1102, plan: 1103 }

export function reminderPrefs(): ReminderPrefs {
  try {
    const stored = JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Partial<ReminderPrefs>
    return { streak: stored.streak === true, chest: stored.chest === true, plan: stored.plan === true }
  } catch { return { streak: false, chest: false, plan: false } }
}

export function saveReminderPrefs(prefs: ReminderPrefs) {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)) } catch { /* scheduled for this run only */ }
}

async function notifications() {
  return (await import('@capacitor/local-notifications')).LocalNotifications
}

/** Asks for the Android 13+ notification permission; true when notifications may be shown. */
export async function ensurePermission(): Promise<boolean> {
  if (!isNative) return false
  const plugin = await notifications()
  const current = await plugin.checkPermissions()
  if (current.display === 'granted') return true
  return (await plugin.requestPermissions()).display === 'granted'
}

function hasAccount() {
  try { return Boolean(localStorage.getItem('_selfeng_acc')) } catch { return false }
}

let running: Promise<void> | null = null

/** Recomputes and replaces the three smart reminders. Safe to call often. */
export function rescheduleReminders(): Promise<void> {
  if (!isNative) return Promise.resolve()
  running ??= (async () => {
    try {
      const plugin = await notifications()
      await plugin.cancel({ notifications: Object.values(IDS).map(id => ({ id })) })
      const prefs = reminderPrefs()
      if (!Object.values(prefs).some(Boolean) || !hasAccount()) return
      if ((await plugin.checkPermissions()).display !== 'granted') return
      const planned = planReminders(await insightsApi.nudges(), prefs, new Date())
      if (!planned.length) return
      await plugin.schedule({
        notifications: planned.map(item => ({
          id: IDS[item.kind], title: item.title, body: item.body, smallIcon: 'ic_stat_selfeng',
          schedule: { at: item.at, allowWhileIdle: true }, extra: { route: item.route },
        })),
      })
    } catch { /* offline or plugin missing: the next resume tries again */ } finally {
      running = null
    }
  })()
  return running
}

/** Keeps the reminders current: after progress (debounced) and whenever the app is reopened. */
export function startSmartReminders() {
  if (!isNative) return
  let timer: ReturnType<typeof setTimeout> | undefined
  const soon = () => { clearTimeout(timer); timer = setTimeout(() => { void rescheduleReminders() }, 3000) }
  window.addEventListener('selfeng-progress', soon)
  window.addEventListener('selfeng-xp', soon)
  document.addEventListener('visibilitychange', () => { if (!document.hidden) soon() })
  soon()
}
