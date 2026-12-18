import { lazy, Suspense, useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useHaptics } from '../hooks/useHaptics.ts'
import { playSound } from '../native.ts'
import { IconCheck, IconClose } from './icons.tsx'
import { Mascot } from './mascot/Mascot.tsx'
import { Button } from './ui.tsx'

export type CelebrationKind = 'correct' | 'wrong' | 'achievement' | 'streak' | 'levelup' | 'complete'
export type ToastTone = 'success' | 'error' | 'info'

interface ToastDetail { message: string; tone: ToastTone; icon?: string }
interface ToastItem extends ToastDetail { id: number }

const TOAST_EVENT = 'selfeng-toast'
const CELEBRATE_EVENT = 'selfeng-celebrate'
const PRIORITY: Record<CelebrationKind, number> = { wrong: 0, correct: 1, complete: 2, streak: 3, achievement: 3, levelup: 4 }
const TONES: Record<ToastTone, string> = {
  success: 'border-ok-500/60 text-mist-50 shadow-[0_4px_0_#46a30255]',
  error: 'border-danger-500/60 text-mist-50 shadow-[0_4px_0_#ea2b2b55]',
  info: 'border-[var(--surface-border)] text-mist-100 shadow-[0_4px_0_var(--surface-edge)]',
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
          className={`animate-pop flex max-w-sm items-center gap-2.5 rounded-2xl border-2 bg-ink-900 px-4 py-3 text-sm font-bold ${TONES[item.tone]}`}>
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

const PRAISE = ['Barakalla!', 'Zoʼr!', 'Ajoyib!', 'Toʼppa-toʼgʼri!', 'Aʼlo!']

/**
 * Duolingo-style answer sheet that slides up from the bottom after checking an answer.
 * Plays the matching sound and haptic once; Enter or the button continues.
 */
export function AnswerFeedback({
  status,
  title,
  detail,
  onContinue,
  continueLabel = 'Davom etish',
}: {
  status: 'correct' | 'wrong'
  /** Defaults to a short praise or «Toʼgʼri javob:». */
  title?: ReactNode
  /** Correct answer, explanation or tip. */
  detail?: ReactNode
  onContinue: () => void
  continueLabel?: string
}) {
  const haptics = useHaptics()
  const button = useRef<HTMLButtonElement>(null)
  const [praise] = useState(() => PRAISE[Math.floor(Math.random() * PRAISE.length)]!)
  const correct = status === 'correct'

  useEffect(() => {
    if (correct) haptics.correct(); else haptics.wrong()
    playSound(correct ? 'correct' : 'wrong')
    button.current?.focus({ preventScroll: true })
    // Once per sheet: re-running on haptics identity changes would replay the sound.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status])

  // Portaled: a transformed page wrapper would otherwise pin this "fixed" sheet to the page, not the screen.
  return createPortal(
    <div role="alertdialog" aria-live="assertive" aria-label={correct ? 'Toʼgʼri javob' : 'Notoʼgʼri javob'}
      className={`answer-sheet fixed inset-x-0 bottom-0 z-[64] border-t-2 ${correct
        ? 'border-[#58cc02]/50 [background:color-mix(in_srgb,#58cc02_16%,var(--color-ink-900))]'
        : 'border-[#ff4b4b]/50 [background:color-mix(in_srgb,#ff4b4b_14%,var(--color-ink-900))]'}`}
      style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 1rem)' }}>
      <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 pt-4 sm:flex-row sm:items-center sm:px-6">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className={`animate-pop grid size-12 shrink-0 place-items-center rounded-full text-white ${correct ? 'bg-[#58cc02]' : 'bg-[#ff4b4b]'}`}>
            {correct ? <IconCheck className="size-7" /> : <IconClose className="size-7" />}
          </span>
          <div className="min-w-0">
            <p className={`text-xl font-black ${correct ? 'text-ok-400' : 'text-danger-400'}`}>
              {title ?? (correct ? praise : 'Toʼgʼri javob:')}
            </p>
            {detail !== undefined && <div className={`mt-0.5 text-sm font-semibold leading-relaxed ${correct ? 'text-ok-400' : 'text-danger-400'}`}>{detail}</div>}
          </div>
          <Mascot mood={correct ? 'clap' : 'oops'} size={60} animate="none" motion={correct ? 'celebrate' : 'head-shake'} className="ml-auto hidden shrink-0 sm:block" />
        </div>
        <Button ref={button} variant={correct ? 'success' : 'danger'} onClick={onContinue}
          className="w-full py-3 text-base sm:w-auto sm:min-w-44">
          {continueLabel}
        </Button>
      </div>
    </div>,
    document.body,
  )
}
