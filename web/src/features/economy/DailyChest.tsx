import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { economyApi, type ChestState } from '../../api/economy.ts'
import { celebrate, toast } from '../../components/feedback.tsx'
import { playSound } from '../../native.ts'
import { useProgressRefresh } from '../gamification/widgets.tsx'
import { MySelfi } from './MySelfi.tsx'
import { reloadEconomy } from './store.ts'
import './economy.css'

export function CoinIcon({ className = 'size-6' }: { className?: string }) {
  return <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <circle cx="12" cy="12" r="10.5" fill="#ffc800" stroke="#e0a800" strokeWidth="2" />
    <circle cx="12" cy="12" r="7" fill="none" stroke="#fff3b0" strokeWidth="1.5" opacity=".8" />
    <path d="M12 6.5c-1.6 1.6-2.4 3.4-2.4 5.5S10.4 15.9 12 17.5c1.6-1.6 2.4-3.4 2.4-5.5S13.6 8.1 12 6.5z" fill="#58cc02" stroke="#2f9d3a" strokeWidth="1" />
  </svg>
}

export function Chest({ state, className = '' }: { state: 'locked' | 'ready' | 'opening' | 'open'; className?: string }) {
  return <svg viewBox="0 0 120 100" className={`chest chest--${state} ${className}`} aria-hidden="true" overflow="visible">
    {(state === 'ready' || state === 'opening' || state === 'open') && <g className="chest-rays" fill="#ffc800" opacity=".35">
      {Array.from({ length: 8 }, (_, i) => <path key={i} d="M60 46L54 -6h12z" transform={`rotate(${i * 45} 60 46)`} />)}
    </g>}
    <ellipse cx="60" cy="95" rx="44" ry="5" fill="#000" opacity=".15" />
    <g className="chest-base">
      <rect x="14" y="46" width="92" height="46" rx="8" fill="#c97a2b" stroke="#8a4f17" strokeWidth="3" />
      <path d="M14 60h92" stroke="#8a4f17" strokeWidth="2.5" opacity=".5" />
      <rect x="26" y="46" width="10" height="46" fill="#ffc800" stroke="#e0a800" strokeWidth="2" />
      <rect x="84" y="46" width="10" height="46" fill="#ffc800" stroke="#e0a800" strokeWidth="2" />
      {state === 'open' && <ellipse cx="60" cy="50" rx="40" ry="6" fill="#ffe680" />}
    </g>
    <g className="chest-lid">
      <path d="M14 48V36q0-16 16-16h60q16 0 16 16v12z" fill="#e08b35" stroke="#8a4f17" strokeWidth="3" strokeLinejoin="round" />
      <rect x="26" y="20" width="10" height="28" fill="#ffc800" stroke="#e0a800" strokeWidth="2" />
      <rect x="84" y="20" width="10" height="28" fill="#ffc800" stroke="#e0a800" strokeWidth="2" />
      <path d="M22 30q4-6 12-6" stroke="#fff" strokeWidth="3" strokeLinecap="round" fill="none" opacity=".4" />
    </g>
    <g className="chest-lock">
      <rect x="50" y="42" width="20" height="18" rx="4" fill={state === 'locked' ? '#9aa4a0' : '#ffc800'} stroke={state === 'locked' ? '#6b7570' : '#e0a800'} strokeWidth="2.5" />
      <circle cx="60" cy="50" r="3" fill={state === 'locked' ? '#4b5450' : '#8a4f17'} />
    </g>
  </svg>
}

function rewardText(reward: NonNullable<ChestState['reward']>) {
  if (reward.kind === 'xp') return { icon: '⚡', title: `+${reward.amount} XP`, hint: 'XP hisobingizga qoʼshildi' }
  if (reward.kind === 'freeze') return { icon: '❄️', title: 'Seriya muzlatishi', hint: 'Bir kun oʼtkazib yuborsangiz ham olov oʼchmaydi' }
  return { icon: null, title: 'Kiyim tangasi', hint: 'Doʼkonda Selfi uchun istalgan kiyimni oling' }
}

/** Today's chest: opens with an animation once the daily goal or all quests are done. */
export function DailyChestCard() {
  const [state, setState] = useState<ChestState | null>(null)
  const [phase, setPhase] = useState<'idle' | 'opening' | 'revealed'>('idle')
  const [error, setError] = useState<string | null>(null)
  const load = useCallback(() => { economyApi.chest().then(setState).catch(() => { /* the card stays hidden */ }) }, [])
  useEffect(() => { load() }, [load])
  useProgressRefresh(load)
  if (!state) return null

  async function open() {
    setPhase('opening'); setError(null)
    playSound('combo')
    try {
      const [result] = await Promise.all([economyApi.openChest(), new Promise(resolve => setTimeout(resolve, 1100))])
      setState(result); setPhase('revealed')
      celebrate('achievement')
      if (result.reward) toast(`Sandiqdan: ${rewardText(result.reward).title}`, 'success', result.reward.kind === 'freeze' ? '❄️' : '🎁')
      void reloadEconomy()
      window.dispatchEvent(new Event('selfeng-xp'))
    } catch (caught) {
      setPhase('idle')
      setError(caught instanceof Error ? caught.message : String(caught))
    }
  }

  const chest = phase === 'opening' ? 'opening' : state.opened ? 'open' : state.ready ? 'ready' : 'locked'
  const reward = state.reward ? rewardText(state.reward) : null
  const minutesLeft = Math.max(0, state.goal_minutes - state.minutes)
  return <section className="chest-card play-card relative overflow-hidden p-5 sm:p-6" data-state={chest} aria-label="Kunlik sandiq">
    <div className="flex items-center gap-4">
      <button type="button" className="chest-button" disabled={chest !== 'ready'} onClick={() => void open()}
        aria-label={chest === 'ready' ? 'Sandiqni ochish' : 'Kunlik sandiq'}>
        <Chest state={chest} className="h-24 w-28" />
        {phase === 'revealed' && reward && <span className="chest-prize" aria-hidden="true">{reward.icon ?? <CoinIcon className="size-9" />}</span>}
      </button>
      <div className="min-w-0 flex-1">
        <p className="text-lg font-black text-mist-50">Kunlik sandiq</p>
        {state.opened && reward
          ? <>
            <p className="mt-1 flex items-center gap-1.5 text-base font-black text-amber-300">{reward.icon ?? <CoinIcon className="size-5" />} {reward.title}</p>
            <p className="text-xs font-semibold text-mist-500">{reward.hint}. Ertaga yangi sandiq!</p>
            {state.reward?.kind === 'coin' && <Link to="/shop" className="mt-2 inline-block text-xs font-black uppercase tracking-wide text-brand-300">Doʼkonga oʼtish</Link>}
          </>
          : state.ready
            ? <p className="mt-1 text-sm font-bold text-mist-300">Maqsad bajarildi! Sandiqni bosing va sovgʼani oling.</p>
            : <>
              <p className="mt-1 text-sm font-bold text-mist-400">Kunlik maqsad yoki barcha vazifalar bajarilganda ochiladi.</p>
              <div className="mt-2 flex flex-wrap gap-2 text-xs font-black text-mist-500">
                <span className="play-chip">🎯 {state.quests_done}/{state.quests_total} vazifa</span>
                {state.goal_minutes > 0 && <span className="play-chip">⏱️ yana {minutesLeft} daq</span>}
              </div>
            </>}
        {error && <p role="alert" className="mt-2 text-xs font-bold text-danger-400">{error}</p>}
      </div>
      {chest === 'ready' && <MySelfi mood="point" size={64} className="hidden shrink-0 sm:block" />}
    </div>
    {chest === 'ready' && <button type="button" className="play-btn mt-4 w-full" onClick={() => void open()}>Sandiqni ochish</button>}
  </section>
}
