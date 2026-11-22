import { useEffect, useSyncExternalStore } from 'react'

/**
 * Lesson mode: while a lesson is open the shell hides the bottom tabs and the sidebar,
 * so the screen belongs to the lesson (like Duolingo). Counted, so nested users are safe.
 */
let active = 0
const listeners = new Set<() => void>()

function change(delta: number) {
  active = Math.max(0, active + delta)
  listeners.forEach(listener => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function useLessonMode(): boolean {
  return useSyncExternalStore(subscribe, () => active > 0, () => false)
}

/** Turns lesson mode on for as long as `on` is true and the caller is mounted. */
export function useLessonFocus(on: boolean) {
  useEffect(() => {
    if (!on) return
    change(1)
    return () => change(-1)
  }, [on])
}
