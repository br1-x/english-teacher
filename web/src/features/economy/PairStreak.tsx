import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { economyApi, type PairState } from '../../api/economy.ts'
import { celebrate, toast } from '../../components/feedback.tsx'
import { useProgressRefresh } from '../gamification/widgets.tsx'
import './economy.css'

const WEEKDAYS = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya']
function weekday(date: string) {
  const [y, m, d] = date.split('-').map(Number)
  return WEEKDAYS[(new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay() + 6) % 7]
}

/** A flame that grows with the shared streak (pure SVG). */
export function PairFlame({ days, lit }: { days: number; lit: boolean }) {
  const scale = 0.8 + Math.min(days, 30) / 30 * 0.6
  return <svg viewBox="0 0 64 72" className={`pair-flame ${lit ? 'is-lit' : ''}`} style={{ ['--flame' as string]: scale }} aria-hidden="true">
    <path d="M32 4c10 14 24 22 24 42 0 14-11 22-24 22S8 60 8 46c0-12 7-18 12-28 1 8 5 10 9 10-2-10-1-17 3-24z"
      fill={lit ? '#ff9600' : 'rgb(127 127 127 / .35)'} />
    <path d="M32 32c6 7 12 11 12 20 0 8-5 12-12 12s-12-4-12-12c0-9 7-13 12-20z" fill={lit ? '#ffc800' : 'rgb(127 127 127 / .25)'} />
    {lit && <path d="M32 48c3 3 5 5 5 8a5 5 0 0 1-10 0c0-3 2-5 5-8z" fill="#fff3b0" />}
  </svg>
}

/** Invite one friend by login; the flame grows only on days both of you studied. */
export function PairStreakCard() {
  const [state, setState] = useState<PairState | null>(null)
  const [login, setLogin] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const load = useCallback(() => { economyApi.pair().then(setState).catch(() => { /* hidden */ }) }, [])
  useEffect(() => { load() }, [load])
  useProgressRefresh(load)
  if (!state) return null

  async function run(action: () => Promise<PairState>, success?: string) {
    setBusy(true); setError(null)
    try {
      const next = await action()
      setState(next)
      if (success) toast(success, 'success', '🤝')
      return next
    } catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setBusy(false) }
  }

  async function invite(event: FormEvent) {
    event.preventDefault()
    if (!login.trim()) return
    const next = await run(() => economyApi.invite(login.trim()), 'Taklif yuborildi')
    if (next) setLogin('')
    if (next?.pair) celebrate('streak')
  }

  const pair = state.pair
  return <section className="pair-card play-card p-5 sm:p-6" aria-label="Juftlik seriyasi">
    <div className="flex items-center justify-between gap-2">
      <div className="min-w-0">
        <p className="text-lg font-black text-mist-50">Juftlik seriyasi</p>
        <p className="text-sm font-bold text-mist-500">{pair ? `${pair.partner_name} bilan birga` : 'Doʼstingiz bilan bitta olov'}</p>
      </div>
      <span className="text-3xl" aria-hidden="true">🤝</span>
    </div>

    {pair && <>
      <div className="mt-4 flex items-center gap-4">
        <div className="relative grid place-items-center">
          <PairFlame days={pair.streak_days} lit={pair.streak_days > 0} />
          <span className="pair-count">{pair.streak_days}</span>
        </div>
        <div className="min-w-0 flex-1 space-y-1.5 text-sm font-bold">
          <p className={pair.me_today ? 'text-ok-400' : 'text-mist-400'}>{pair.me_today ? '✅ Siz bugun shugʼullandingiz' : '⏱️ Siz hali shugʼullanmadingiz'}</p>
          <p className={pair.partner_today ? 'text-ok-400' : 'text-mist-400'}>{pair.partner_today ? `✅ ${pair.partner_name} ham shugʼullandi` : `⏱️ ${pair.partner_name} hali shugʼullanmadi`}</p>
          <p className="text-xs text-mist-500">{pair.me_today && pair.partner_today ? 'Bugun olov kattalashdi! 🔥' : 'Olov faqat ikkalangiz ham shugʼullangan kunlarda kattalashadi.'}</p>
        </div>
      </div>
      <ol className="mt-4 grid grid-cols-7 gap-1.5" aria-label="Shu hafta">
        {pair.week.map(day => <li key={day.date} className="flex flex-col items-center gap-1">
          <span className={`pair-day ${day.both ? 'is-both' : day.me || day.partner ? 'is-half' : ''}`}>{day.both ? '🔥' : day.me || day.partner ? '½' : '·'}</span>
          <span className="text-[10px] text-mist-500">{weekday(day.date)}</span>
        </li>)}
      </ol>
      <button type="button" className="mt-4 text-xs font-black uppercase tracking-wide text-mist-500 hover:text-danger-400" disabled={busy}
        onClick={() => { if (window.confirm(`${pair.partner_name} bilan juftlik seriyasini tugatasizmi?`)) void run(() => economyApi.leave(pair.id)) }}>
        Juftlikdan chiqish
      </button>
    </>}

    {!pair && state.incoming.length > 0 && <ul className="mt-4 space-y-2">
      {state.incoming.map(invite => <li key={invite.id} className="pair-invite">
        <span className="min-w-0 flex-1 text-sm font-bold text-mist-100"><b>{invite.name}</b> sizni juftlik seriyasiga taklif qildi</span>
        <button type="button" className="play-btn px-4 py-2 text-xs" disabled={busy}
          onClick={() => void run(() => economyApi.respond(invite.id, true), 'Juftlik seriyasi boshlandi!').then(next => { if (next?.pair) celebrate('streak') })}>Qabul</button>
        <button type="button" className="play-btn px-3 py-2 text-xs" data-tone="ghost" disabled={busy}
          onClick={() => void run(() => economyApi.respond(invite.id, false))}>Yoʼq</button>
      </li>)}
    </ul>}

    {!pair && state.outgoing && <div className="pair-invite mt-4">
      <span className="min-w-0 flex-1 text-sm font-bold text-mist-300"><b className="text-mist-100">{state.outgoing.name}</b> javobini kutyapmiz…</span>
      <button type="button" className="text-xs font-black uppercase text-mist-500 hover:text-danger-400" disabled={busy}
        onClick={() => void run(() => economyApi.leave(state.outgoing!.id))}>Bekor qilish</button>
    </div>}

    {!pair && !state.outgoing && <form className="mt-4 flex gap-2" onSubmit={event => void invite(event)}>
      <label className="sr-only" htmlFor="pair-login">Doʼstingiz logini</label>
      <input id="pair-login" value={login} onChange={event => setLogin(event.target.value)} maxLength={33} autoComplete="off" autoCapitalize="none" spellCheck={false}
        placeholder="Doʼstingiz logini" className="pair-input min-w-0 flex-1" />
      <button type="submit" className="play-btn px-4 text-xs" disabled={busy || login.trim().length < 3}>Taklif</button>
    </form>}
    {error && <p role="alert" className="mt-2 text-xs font-bold text-danger-400">{error}</p>}
  </section>
}
