import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'

export type CelebrationKind = 'correct' | 'wrong' | 'achievement' | 'streak' | 'levelup' | 'complete'
export type ToastTone = 'success' | 'error' | 'info'

interface ToastDetail { message: string; tone: ToastTone; icon?: string }
interface ToastItem extends ToastDetail { id: number }

const TOAST_EVENT = 'selfeng-toast'
const CELEBRATE_EVENT = 'selfeng-celebrate'
const PRIORITY: Record<CelebrationKind, number> = { wrong: 0, correct: 1, complete: 2, streak: 3, achievement: 3, levelup: 4 }
const TONES: Record<ToastTone, string> = {
  success: 'border-ok-500/30 text-mist-50',
  error: 'border-danger-500/35 text-mist-50',
  info: 'border-line/20 text-mist-100',
}

export function toast(message: string, tone: ToastTone = 'success', icon?: string) {
  window.dispatchEvent(new CustomEvent<ToastDetail>(TOAST_EVENT, { detail: { message, tone, icon } }))
}

export function celebrate(kind: CelebrationKind) {
  window.dispatchEvent(new CustomEvent<CelebrationKind>(CELEBRATE_EVENT, { detail: kind }))
}

/** Lets milestone watchers refresh after the learner finishes something. */
export function notifyProgress() {
  window.dispatchEvent(new Event('selfeng-progress'))
}

const CelebrationOverlay = lazy(() =>
  import('./ui/celebration-overlay.tsx').then(module => ({ default: module.CelebrationOverlay })))

function prefersReducedMotion() {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return false }
}

/** One toast stack and at most one celebration at a time; neither blocks taps. */
export function FeedbackHost() {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const [celebration, setCelebration] = useState<{ kind: CelebrationKind; id: number } | null>(null)
  const active = useRef<CelebrationKind | null>(null)
  const sequence = useRef(0)

  const finish = useCallback(() => { active.current = null; setCelebration(null) }, [])

  useEffect(() => {
    const onToast = (event: Event) => {
      const id = ++sequence.current
      const detail = (event as CustomEvent<ToastDetail>).detail
      setToasts(list => [...list.slice(-2), { ...detail, id }])
      setTimeout(() => setToasts(list => list.filter(item => item.id !== id)), 3400)
    }
    const onCelebrate = (event: Event) => {
      const kind = (event as CustomEvent<CelebrationKind>).detail
      if (prefersReducedMotion()) return
      if (active.current && PRIORITY[active.current] >= PRIORITY[kind]) return
      active.current = kind
      setCelebration({ kind, id: ++sequence.current })
    }
    window.addEventListener(TOAST_EVENT, onToast)
    window.addEventListener(CELEBRATE_EVENT, onCelebrate)
    return () => {
      window.removeEventListener(TOAST_EVENT, onToast)
      window.removeEventListener(CELEBRATE_EVENT, onCelebrate)
    }
  }, [])

  // Lottie may never fire `complete` (hidden tab, failed load) — never leave an overlay behind.
  useEffect(() => {
    if (!celebration) return
    const timer = setTimeout(finish, 3200)
    return () => clearTimeout(timer)
  }, [celebration, finish])

  return <>
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-28 z-[70] flex flex-col items-center gap-2 px-4 lg:bottom-8">
      {toasts.map(item => (
        <div key={item.id} role="status"
          className={`animate-rise flex max-w-sm items-center gap-2.5 rounded-2xl border bg-ink-900/95 px-4 py-3 text-sm font-medium shadow-2xl backdrop-blur ${TONES[item.tone]}`}>
          {item.icon && <span aria-hidden="true" className="text-base leading-none">{item.icon}</span>}
          <span>{item.message}</span>
        </div>
      ))}
    </div>
    {celebration && <Suspense fallback={null}>
      <CelebrationOverlay key={celebration.id} type={celebration.kind} onDone={finish} />
    </Suspense>}
  </>
}
