/**
 * Reader font size and the theme schedule, kept per device in localStorage.
 *
 * `ev-theme` keeps its old values ('light' | 'dark'); 'night' (dark from 19:00 to 07:00) and
 * 'system' are new. public/theme-boot.js reads the same key before React starts, so the first
 * paint already has the right theme.
 */
import { applyTheme } from '../../hooks/useTheme.ts'
import { msUntilSwitch, resolveTheme, type ThemeMode } from './theme-schedule.ts'
import './reader.css'

const THEME_KEY = 'ev-theme'
const SCALE_KEY = 'selfeng-reader-scale'
const CHANGE_EVENT = 'selfeng-reader-settings'
export const READER_SCALES = [0.9, 1, 1.15, 1.3, 1.5] as const

function read(key: string): string | null {
  try { return localStorage.getItem(key) } catch { return null }
}

function write(key: string, value: string) {
  try { localStorage.setItem(key, value) } catch { /* applies for this visit only */ }
}

export function themeMode(): ThemeMode {
  const stored = read(THEME_KEY)
  return stored === 'light' || stored === 'dark' || stored === 'night' ? stored : 'system'
}

const media = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null

function applyCurrentTheme() {
  const theme = resolveTheme(themeMode(), new Date(), media?.matches ?? false)
  if (document.documentElement.dataset.theme !== theme) applyTheme(theme)
}

let switchTimer: ReturnType<typeof setTimeout> | undefined

function scheduleSwitch() {
  clearTimeout(switchTimer)
  if (themeMode() === 'night') switchTimer = setTimeout(() => { applyCurrentTheme(); scheduleSwitch() }, msUntilSwitch(new Date()))
}

export function setThemeMode(mode: ThemeMode) {
  write(THEME_KEY, mode)
  applyCurrentTheme()
  scheduleSwitch()
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

export function readerScale(): number {
  const value = Number(read(SCALE_KEY))
  return (READER_SCALES as readonly number[]).includes(value) ? value : 1
}

export function setReaderScale(scale: number) {
  write(SCALE_KEY, String(scale))
  document.documentElement.style.setProperty('--reader-scale', String(scale))
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

export function onReaderSettingsChange(fn: () => void) {
  window.addEventListener(CHANGE_EVENT, fn)
  window.addEventListener('selfeng-theme-change', fn)
  return () => {
    window.removeEventListener(CHANGE_EVENT, fn)
    window.removeEventListener('selfeng-theme-change', fn)
  }
}

/** Applies the saved font size and keeps the scheduled theme right (timer, app resume, OS change). */
export function bootReaderSettings() {
  document.documentElement.style.setProperty('--reader-scale', String(readerScale()))
  applyCurrentTheme()
  scheduleSwitch()
  // Timers sleep with a backgrounded app, so check again whenever it comes back.
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { applyCurrentTheme(); scheduleSwitch() } })
  media?.addEventListener?.('change', applyCurrentTheme)
}
