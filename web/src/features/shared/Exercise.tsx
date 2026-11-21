import { useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Mascot, type MascotMood } from '../../components/mascot/Mascot.tsx'
import './play.css'
import './exercise.css'

/** Focused exercise frame: close button, thick progress bar, content and a sticky bottom action bar. */
export function ExerciseShell({ value, total, label, onClose, footer, children }: {
  value: number
  total: number
  label?: ReactNode
  onClose?: () => void
  footer?: ReactNode
  children: ReactNode
}) {
  const percent = total > 0 ? Math.min(100, Math.round(value / total * 100)) : 0
  return <div className="ex-shell animate-rise mx-auto max-w-2xl">
    <div className="ex-top">
      {onClose && <button type="button" className="ex-close" aria-label="Chiqish" onClick={onClose}>✕</button>}
      <div className="play-bar flex-1" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={value}>
        <i style={{ width: `${Math.max(percent, 3)}%` }} />
      </div>
      {label !== undefined && <span className="ex-count">{label}</span>}
    </div>
    <div className="ex-body">{children}</div>
    {/* Portaled: page transitions transform ancestors, which would un-fix a fixed bar. */}
    {footer && createPortal(<div className="ex-footer"><div className="mx-auto flex max-w-2xl items-center gap-3">{footer}</div></div>, document.body)}
  </div>
}

const KEYS = ['1', '2', '3', '4', '5', '6']

/** Large answer tiles. `result` marks the right answer green and a wrong pick red after checking. */
export function ChoiceTiles({ options, value, onChange, disabled = false, correct, name }: {
  options: string[]
  value: string
  onChange: (value: string) => void
  disabled?: boolean
  correct?: string
  name: string
}) {
  useEffect(() => {
    if (disabled) return
    const key = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return
      const index = KEYS.indexOf(event.key)
      if (index >= 0 && options[index] !== undefined) onChange(options[index]!)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [disabled, options, onChange])
  return <div className="ex-tiles" role="radiogroup" aria-label={name}>
    {options.map((option, index) => {
      const state = correct !== undefined
        ? option === correct ? 'right' : option === value ? 'wrong' : 'idle'
        : option === value ? 'selected' : 'idle'
      return <button key={option} type="button" role="radio" aria-checked={option === value} disabled={disabled}
        className="ex-tile" data-state={state} onClick={() => onChange(option)}>
        <span className="ex-key" aria-hidden="true">{KEYS[index]}</span>
        <span className="min-w-0 flex-1 text-left">{option}</span>
      </button>
    })}
  </div>
}

export interface ResultStat { label: string; value: ReactNode; emoji: string; color: string }

/** End-of-exercise screen: Selfi, a headline and animated stat cards. */
export function ResultScreen({ mood, title, subtitle, stats, children }: {
  mood: MascotMood
  title: ReactNode
  subtitle?: ReactNode
  stats: ResultStat[]
  children?: ReactNode
}) {
  return <div className="animate-rise mx-auto max-w-2xl space-y-6 pb-10 text-center">
    <div className="flex flex-col items-center gap-2 pt-4">
      <Mascot mood={mood} size={140} />
      <h1 className="ex-result-title" data-mood={mood}>{title}</h1>
      {subtitle && <p className="text-sm font-bold text-mist-400">{subtitle}</p>}
    </div>
    <div className={`grid gap-3 ${stats.length >= 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
      {stats.map((stat, index) => <div key={stat.label} className="play-stat play-pop bg-ink-900"
        style={{ ['--stat' as string]: stat.color, animationDelay: `${150 + index * 120}ms` } as CSSProperties}>
        <b>{stat.label}</b><strong><span aria-hidden="true">{stat.emoji}</span><CountUp value={stat.value} /></strong>
      </div>)}
    </div>
    {children}
  </div>
}

/** Counts numeric values up once; anything else renders as is. */
function CountUp({ value }: { value: ReactNode }) {
  const match = typeof value === 'string' || typeof value === 'number' ? String(value).match(/^(\d+)(.*)$/) : null
  const target = match ? Number(match[1]) : 0
  const [shown, setShown] = useState(() => (match && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : target))
  useEffect(() => {
    if (!match || shown === target) return
    const start = performance.now()
    let frame = 0
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / 700)
      setShown(Math.round(target * (1 - Math.pow(1 - t, 3))))
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
    // Animate once per value.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target])
  return <>{match ? `${shown}${match[2]}` : value}</>
}
