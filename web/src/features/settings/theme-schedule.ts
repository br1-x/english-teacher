/** Pure theme-schedule rules: "night" mode is dark from 19:00 to 07:00 device time. */
import type { Theme } from '../../hooks/useTheme.ts'

export type ThemeMode = 'system' | 'light' | 'dark' | 'night'

export const NIGHT_START_HOUR = 19
export const NIGHT_END_HOUR = 7

export function isNight(now: Date) {
  const hour = now.getHours()
  return hour >= NIGHT_START_HOUR || hour < NIGHT_END_HOUR
}

export function resolveTheme(mode: ThemeMode, now: Date, prefersDark: boolean): Theme {
  if (mode === 'light' || mode === 'dark') return mode
  if (mode === 'night') return isNight(now) ? 'dark' : 'light'
  return prefersDark ? 'dark' : 'light'
}

/** Milliseconds until the next 07:00 or 19:00 switch. */
export function msUntilSwitch(now: Date) {
  const next = new Date(now)
  next.setSeconds(0, 0)
  next.setMinutes(0)
  const hour = now.getHours()
  if (hour < NIGHT_END_HOUR) next.setHours(NIGHT_END_HOUR)
  else if (hour < NIGHT_START_HOUR) next.setHours(NIGHT_START_HOUR)
  else { next.setDate(next.getDate() + 1); next.setHours(NIGHT_END_HOUR) }
  return Math.max(1000, next.getTime() - now.getTime())
}
