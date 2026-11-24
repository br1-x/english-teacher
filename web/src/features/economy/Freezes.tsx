import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import type { ActivitySummary } from '../../api/client.ts'
import { economyApi } from '../../api/economy.ts'
import { celebrate, toast } from '../../components/feedback.tsx'
import { reloadEconomy, setEconomy, useEconomy } from './store.ts'
import './economy.css'

/** Fields the streak summary gains with owned freezes (older servers omit them). */
type FreezeFields = { freezes_held?: number; freezes_max?: number; freeze_price_xp?: number; freeze_saved_days?: string[] }

export function SnowflakeIcon({ active = true, className = 'size-5' }: { active?: boolean; className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="11" fill={active ? '#ddf4ff' : 'rgb(127 127 127 / .15)'} stroke={active ? '#1cb0f6' : 'rgb(127 127 127 / .35)'} strokeWidth="1.5" />
    <g stroke={active ? '#1cb0f6' : 'rgb(127 127 127 / .45)'} strokeWidth="1.8" strokeLinecap="round">
      <path d="M12 5v14M5.9 8.5l12.2 7M5.9 15.5l12.2-7" />
      <path d="M10 6.5l2 1.5 2-1.5M10 17.5l2-1.5 2 1.5" fill="none" />
    </g>
  </svg>
}

/** Owned streak freezes on the Today card: count, buy with XP, and a cheer when one saved the streak. */
export function FreezeBar({ data }: { data: ActivitySummary }) {
  const extra = data as ActivitySummary & FreezeFields
  const economy = useEconomy()
  const [held, setHeld] = useState(extra.freezes_held ?? 0)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const max = extra.freezes_max ?? 2
  const price = extra.freeze_price_xp ?? 100
  const cheered = useRef(false)
  useEffect(() => { setHeld(extra.freezes_held ?? 0) }, [extra.freezes_held])
  useEffect(() => {
    const saved = extra.freeze_saved_days ?? []
    if (!saved.length || cheered.current) return
    cheered.current = true
    celebrate('streak')
    toast(saved.length === 1 ? 'Muzlatish seriyangizni saqlab qoldi!' : `${saved.length} ta muzlatish seriyangizni saqlab qoldi!`, 'success', '❄️')
  }, [extra.freeze_saved_days])

  async function buy() {
    setBusy(true); setError(null)
    try {
      const next = await economyApi.buyFreeze()
      setEconomy(next); setHeld(next.freezes.held)
      toast('Muzlatish olindi — seriyangiz himoyada', 'success', '❄️')
    } catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)); void reloadEconomy() }
    finally { setBusy(false) }
  }

  const canPay = (economy?.spendable_xp ?? 0) >= price
  return <div className="freeze-bar mt-3">
    <div className="flex flex-wrap items-center gap-2">
      <span className="flex items-center gap-1" aria-label={`${held} / ${max} muzlatish`}>
        {Array.from({ length: max }, (_, index) => <SnowflakeIcon key={index} active={index < held} />)}
      </span>
      <span className="text-xs font-bold text-mist-300">{held > 0 ? `${held} ta muzlatish tayyor` : 'Muzlatish yoʼq'}</span>
      {held < max && <button type="button" className="freeze-buy ml-auto" disabled={busy || !canPay} onClick={() => void buy()}
        title={canPay ? undefined : `${price} XP kerak`}>❄️ Olish · {price} XP</button>}
    </div>
    <p className="mt-1.5 text-[11px] text-mist-500">
      {data.freeze_available ? 'Bu hafta bitta oʼtkazib yuborilgan kun bepul kechiriladi. ' : 'Haftalik bepul muzlatish ishlatildi. '}
      Qolganini muzlatishlar saqlaydi — ular oʼzi ishlatiladi. <Link to="/shop" className="font-bold text-brand-300">Doʼkon</Link>
    </p>
    {error && <p role="alert" className="mt-1 text-[11px] font-bold text-danger-400">{error}</p>}
  </div>
}
