import assert from 'node:assert/strict'
import { test } from 'node:test'
import { planReminders } from '../src/features/notifications/reminder-plan.ts'
import { msUntilSwitch, resolveTheme } from '../src/features/settings/theme-schedule.ts'

const all = { streak: true, chest: true, plan: true }
const state = (over: Partial<Parameters<typeof planReminders>[0]> = {}) => ({
  streak_days: 5, active_today: false, chest: { ready: false, opened: false },
  plan: { done: 1, total: 3, countdown: 'Imtihoningizga 42 kun qoldi' }, ...over,
})
const local = (hour: number, minute = 0, day = 24) => new Date(2026, 10, day, hour, minute)

test('night mode is dark from 19:00 to 07:00 and switches at those hours', () => {
  assert.equal(resolveTheme('night', local(18, 59), false), 'light')
  assert.equal(resolveTheme('night', local(19), false), 'dark')
  assert.equal(resolveTheme('night', local(6, 30), false), 'dark')
  assert.equal(resolveTheme('system', local(12), true), 'dark')
  assert.equal(resolveTheme('light', local(23), true), 'light')
  assert.equal(msUntilSwitch(local(18, 30)), 30 * 60_000)
  assert.equal(msUntilSwitch(local(23)), 8 * 3600_000)
  assert.equal(msUntilSwitch(local(6)), 3600_000)
})

test('streak reminder fires tonight only while today is still empty', () => {
  const tonight = planReminders(state(), { ...all, chest: false, plan: false }, local(10))
  assert.deepEqual(tonight.map(r => [r.kind, r.at.getDate(), r.at.getHours()]), [['streak', 24, 20]])
  const studied = planReminders(state({ active_today: true }), { ...all, chest: false, plan: false }, local(10))
  assert.equal(studied[0]!.at.getDate(), 25)
  assert.deepEqual(planReminders(state({ streak_days: 0 }), { ...all, chest: false, plan: false }, local(10)), [])
})

test('chest reminder only for a ready, unopened chest and never late at night', () => {
  const prefs = { streak: false, chest: true, plan: false }
  assert.deepEqual(planReminders(state(), prefs, local(10)), [])
  const ready = planReminders(state({ chest: { ready: true, opened: false } }), prefs, local(10))
  assert.equal(ready[0]!.at.getHours(), 19)
  const evening = planReminders(state({ chest: { ready: true, opened: false } }), prefs, local(20))
  assert.equal(evening[0]!.at.getTime(), local(20, 20).getTime())
  assert.deepEqual(planReminders(state({ chest: { ready: true, opened: false } }), prefs, local(22)), [])
  assert.deepEqual(planReminders(state({ chest: { ready: true, opened: true } }), prefs, local(10)), [])
})

test('plan reminder: remaining tasks at 18:00, otherwise tomorrow morning', () => {
  const prefs = { streak: false, chest: false, plan: true }
  const day = planReminders(state(), prefs, local(9))[0]!
  assert.equal(day.at.getHours(), 18)
  assert.match(day.body, /2 ta vazifa/)
  assert.match(day.title, /42 kun qoldi/)
  const done = planReminders(state({ plan: { done: 3, total: 3, countdown: null } }), prefs, local(9))[0]!
  assert.deepEqual([done.at.getDate(), done.at.getHours(), done.at.getMinutes()], [25, 8, 30])
})
