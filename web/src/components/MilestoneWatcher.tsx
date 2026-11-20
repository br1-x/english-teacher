import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { api, type ActivitySummary } from '../api/client.ts'
import { useAccount } from '../features/auth/AuthGate.tsx'
import { celebrate, toast } from './feedback.tsx'

const STREAK_MILESTONES = [3, 7, 14, 30, 50, 100, 200, 365]
const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2']
const MIN_INTERVAL_MS = 20_000

interface Seen { streak: number; level: string; badges: string[] }

/** Decide what to celebrate; the first visit only records a silent baseline. */
export function milestoneEvents(previous: Seen | null, now: ActivitySummary) {
  const unlocked = now.achievements.filter(badge => badge.unlocked)
  const next: Seen = { streak: now.streak_days, level: now.level, badges: unlocked.map(badge => badge.id) }
  if (!previous) return { next, levelUp: false, badges: [], streak: null }
  const levelUp = LEVELS.indexOf(now.level) > LEVELS.indexOf(previous.level) && LEVELS.indexOf(previous.level) >= 0
  const badges = unlocked.filter(badge => !previous.badges.includes(badge.id))
  const streak = STREAK_MILESTONES.filter(day => now.streak_days >= day && previous.streak < day).pop() ?? null
  return { next, levelUp, badges, streak }
}

/** Polls the activity summary after navigation or finished work and celebrates new milestones. */
export function MilestoneWatcher() {
  const account = useAccount()
  const location = useLocation()
  const last = useRef(0)
  const storageKey = `selfeng-milestones-${account.id}`

  useEffect(() => {
    let cancelled = false
    async function check(force = false) {
      if (!force && Date.now() - last.current < MIN_INTERVAL_MS) return
      last.current = Date.now()
      let summary: ActivitySummary
      try { summary = await api.achievements.summary() } catch { return }
      if (cancelled) return
      let previous: Seen | null = null
      try { previous = JSON.parse(localStorage.getItem(storageKey) || 'null') as Seen | null } catch { /* */ }
      const events = milestoneEvents(previous, summary)
      try { localStorage.setItem(storageKey, JSON.stringify(events.next)) } catch { /* */ }
      if (events.levelUp) { celebrate('levelup'); toast(`Yangi daraja: ${summary.level}!`, 'success', '🚀') }
      else if (events.badges.length) celebrate('achievement')
      else if (events.streak) celebrate('streak')
      events.badges.forEach(badge => toast(`Yangi yutuq: ${badge.title}`, 'success', badge.icon))
      if (events.streak) toast(`${events.streak} kunlik seriya! Davom eting`, 'success', '🔥')
    }
    void check()
    const onProgress = () => void check(true)
    window.addEventListener('selfeng-progress', onProgress)
    return () => { cancelled = true; window.removeEventListener('selfeng-progress', onProgress) }
  }, [location.pathname, storageKey])

  return null
}
