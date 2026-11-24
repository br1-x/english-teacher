/** Pure rules for the smart reminders: which notification fires when, given today's state. */
import type { Nudges } from '../progress/insights-api.ts'

export type ReminderKind = 'streak' | 'chest' | 'plan'
export type ReminderPrefs = Record<ReminderKind, boolean>

const STREAK_TIME = [20, 30] as const
const CHEST_TIME = [19, 0] as const
const CHEST_LATEST = [21, 30] as const
const PLAN_TIME = [18, 0] as const
const MORNING_PLAN_TIME = [8, 30] as const

function at(now: Date, [hour, minute]: readonly [number, number], dayOffset = 0) {
  const date = new Date(now)
  date.setDate(date.getDate() + dayOffset)
  date.setHours(hour, minute, 0, 0)
  return date
}

/** Today at that time if it is still ahead, otherwise tomorrow. */
function nextAt(now: Date, time: readonly [number, number]) {
  const today = at(now, time)
  return today > now ? today : at(now, time, 1)
}

export interface PlannedReminder { kind: ReminderKind; at: Date; title: string; body: string; route: string }

/** Pure: which reminders to schedule for this state and time. */
export function planReminders(state: Nudges, prefs: ReminderPrefs, now: Date): PlannedReminder[] {
  const planned: PlannedReminder[] = []
  if (prefs.streak && state.streak_days > 0) {
    // Studied today: the risk is tomorrow evening; otherwise this evening.
    const when = state.active_today ? at(now, STREAK_TIME, 1) : nextAt(now, STREAK_TIME)
    planned.push({
      kind: 'streak', at: when, route: '/vocabulary?tab=review',
      title: `🔥 ${state.streak_days} kunlik seriyangiz xavf ostida!`,
      body: 'Bugun hali mashq qilmadingiz — 5 daqiqalik takrorlash seriyani saqlab qoladi.',
    })
  }
  if (prefs.chest && state.chest.ready && !state.chest.opened && now < at(now, CHEST_LATEST)) {
    const soon = new Date(now.getTime() + 20 * 60_000)
    const evening = at(now, CHEST_TIME)
    planned.push({
      kind: 'chest', at: evening > soon ? evening : soon, route: '/today',
      title: '🎁 Kunlik sandiq tayyor!', body: 'Bugungi maqsad bajarildi — sandiqni ochib sovgʼangizni oling.',
    })
  }
  if (prefs.plan && state.plan.total > 0) {
    const left = state.plan.total - state.plan.done
    if (left > 0 && now < at(now, PLAN_TIME)) {
      planned.push({
        kind: 'plan', at: at(now, PLAN_TIME), route: '/today',
        title: state.plan.countdown ? `📅 ${state.plan.countdown}` : '📝 Bugungi reja',
        body: `Rejada yana ${left} ta vazifa qoldi. Bittasini hozir bajaraylikmi?`,
      })
    } else {
      planned.push({
        kind: 'plan', at: at(now, MORNING_PLAN_TIME, 1), route: '/today',
        title: '📝 Bugungi rejangiz tayyor', body: 'Zaif boʼlimingizga mos 3 ta qisqa vazifa sizni kutyapti.',
      })
    }
  }
  return planned
}
