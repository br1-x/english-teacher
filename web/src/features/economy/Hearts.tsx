import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { economyApi, type HeartsState } from '../../api/economy.ts'
import { celebrate, toast } from '../../components/feedback.tsx'
import { MascotBubble } from '../../components/mascot/Mascot.tsx'
import { reloadEconomy, setHearts, useEconomy, useOutfit } from './store.ts'
import './economy.css'

export function HeartIcon({ filled = true, className = 'size-5' }: { filled?: boolean; className?: string }) {
  return <svg viewBox="0 0 24 22" className={className} aria-hidden="true">
    <path d="M12 21S1.5 14.4 1.5 7.2A5.4 5.4 0 0 1 12 4.6a5.4 5.4 0 0 1 10.5 2.6C22.5 14.4 12 21 12 21z"
      fill={filled ? '#ff4b4b' : 'rgb(127 127 127 / .28)'} stroke={filled ? '#d33e3e' : 'rgb(127 127 127 / .35)'} strokeWidth="1.5" />
    {filled && <path d="M6 7.5a2.6 2.6 0 0 1 2.6-2.4" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" fill="none" opacity=".75" />}
  </svg>
}

/** Compact counter for lesson top bars; it shakes for a moment when a heart is lost. */
export function HeartsChip({ hearts }: { hearts: number | null | undefined }) {
  const [hit, setHit] = useState(false)
  const [last, setLast] = useState(hearts)
  useEffect(() => {
    if (hearts != null && last != null && hearts < last) {
      setHit(true)
      const timer = setTimeout(() => setHit(false), 600)
      setLast(hearts)
      return () => clearTimeout(timer)
    }
    setLast(hearts)
  }, [hearts, last])
  return <span className={`hearts-chip ${hit ? 'is-hit' : ''}`} role="status" aria-label={`${hearts ?? '—'} ta yurak`}>
    <HeartIcon filled={(hearts ?? 1) > 0} className="size-5" />
    <b>{hearts ?? '—'}</b>
  </span>
}

/** Row of hearts for the shop and the out-of-hearts screen. */
export function HeartsRow({ hearts, max = 5 }: { hearts: number; max?: number }) {
  return <span className="flex items-center gap-1" aria-label={`${hearts} / ${max} yurak`}>
    {Array.from({ length: max }, (_, index) => <HeartIcon key={index} filled={index < hearts} className={`size-6 ${index < hearts ? 'heart-pop' : ''}`} />)}
  </span>
}

function clock(seconds: number) {
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  return h ? `${h} soat ${String(m).padStart(2, '0')} daq` : `${m}:${String(s).padStart(2, '0')}`
}

/** Seconds until the next heart, counted down locally from the server's value. */
export function useHeartCountdown(state: HeartsState | null | undefined) {
  const [left, setLeft] = useState<number | null>(state?.seconds_to_next ?? null)
  useEffect(() => {
    setLeft(state?.seconds_to_next ?? null)
    if (state?.seconds_to_next == null) return
    const start = Date.now()
    const timer = setInterval(() => {
      const next = Math.max(0, (state.seconds_to_next ?? 0) - Math.floor((Date.now() - start) / 1000))
      setLeft(next)
      if (next === 0) { clearInterval(timer); void reloadEconomy() }
    }, 1000)
    return () => clearInterval(timer)
  }, [state?.seconds_to_next, state?.hearts])
  return left
}

export interface ReviewItem { prompt: string; given: string; answer: string; explanation?: string }

/**
 * Shown when hearts run out in a grammar path lesson or level test. The learner can review the
 * mistakes, wait for a heart, refill with XP, or read the rules (the handbook never needs hearts).
 */
export function OutOfHearts({ mistakes = [], onRefilled, onLeave, leaveLabel = 'Grammar yoʼliga qaytish', extra }: {
  mistakes?: ReviewItem[]
  onRefilled: () => void
  onLeave: () => void
  leaveLabel?: string
  extra?: ReactNode
}) {
  const economy = useEconomy()
  const outfit = useOutfit()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Only trust the wallet after a fresh read: a stale copy could still show hearts.
  const [fresh, setFresh] = useState(false)
  useEffect(() => { void reloadEconomy().then(() => setFresh(true)) }, [])
  const hearts = economy?.hearts
  const left = useHeartCountdown(hearts)
  const cost = hearts?.refill_xp ?? 50
  const canPay = (economy?.spendable_xp ?? 0) >= cost
  useEffect(() => { if (fresh && hearts && hearts.hearts > 0) onRefilled() }, [fresh, hearts, onRefilled])

  async function refill() {
    setBusy(true); setError(null)
    try {
      const next = await economyApi.refillHearts()
      setHearts(next)
      celebrate('achievement')
      toast('Yuraklar toʼldi! Davom etamiz.', 'success')
      await reloadEconomy()
      onRefilled()
    } catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setBusy(false) }
  }

  return <div className="out-of-hearts animate-rise mx-auto max-w-md space-y-5 py-4 text-center">
    <MascotBubble mood="sad" size={120} align="center" outfit={outfit}>
      <p className="text-lg font-black text-mist-50">Yuraklar tugadi</p>
      <p className="mt-1 text-sm font-semibold text-mist-400">Xafa boʼlmang — xatolar ham oʼrganishning bir qismi. Ularni koʼrib chiqamiz, keyin yana davom etamiz.</p>
    </MascotBubble>
    <div className="play-card flex flex-col items-center gap-2 p-4">
      <HeartsRow hearts={hearts?.hearts ?? 0} max={hearts?.max ?? 5} />
      <p className="text-sm font-bold text-mist-300">
        {left != null ? <>Keyingi yurak: <span className="tabular-nums text-mist-50">{clock(left)}</span></> : 'Yuraklar yangilanmoqda…'}
      </p>
      <p className="text-xs font-semibold text-mist-500">Har {Math.round((hearts?.regen_minutes ?? 240) / 60)} soatda bitta yurak oʼzi tiklanadi.</p>
    </div>
    <button type="button" className="play-btn w-full" data-tone="danger" disabled={busy || !canPay} onClick={() => void refill()}>
      <HeartIcon className="size-5" /> Toʼldirish · {cost} XP
    </button>
    {!canPay && economy && <p className="text-xs font-bold text-mist-500">Hozir {economy.spendable_xp} XP bor. XP mashqlar, vazifalar va kunlik sandiqdan keladi.</p>}
    {error && <p role="alert" className="text-sm font-bold text-danger-400">{error}</p>}
    {mistakes.length > 0 && <details className="play-card p-4 text-left" open>
      <summary className="cursor-pointer text-sm font-black text-mist-100">Xatolarni koʼrib chiqish ({mistakes.length})</summary>
      <ul className="mt-3 space-y-3">
        {mistakes.map((item, index) => <li key={index} className="space-y-1 border-t border-line/10 pt-3 first:border-0 first:pt-0">
          <p className="text-sm font-bold text-mist-100">{item.prompt}</p>
          {item.given && <p className="text-sm font-bold text-danger-400">✕ {item.given}</p>}
          <p className="text-sm font-bold text-ok-400">✓ {item.answer}</p>
          {item.explanation && <p className="text-xs leading-relaxed text-mist-400">{item.explanation}</p>}
        </li>)}
      </ul>
    </details>}
    <div className="grid gap-3 sm:grid-cols-2">
      <Link to="/mistakes" className="play-btn" data-tone="ghost">Xatolar daftari</Link>
      <Link to="/grammar/handbook" className="play-btn" data-tone="ghost">Qoidalarni oʼqish</Link>
    </div>
    {extra}
    <button type="button" className="w-full text-sm font-black uppercase tracking-wide text-mist-500 hover:text-mist-300" onClick={onLeave}>{leaveLabel}</button>
  </div>
}

/** The learner's live hearts as a chip, for page headers. */
export function MyHearts() {
  const economy = useEconomy()
  return <HeartsChip hearts={economy?.hearts.hearts} />
}
