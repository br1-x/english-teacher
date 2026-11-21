import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { api, type XpSummary } from '../../api/client.ts'
import { celebrate, toast } from '../../components/feedback.tsx'
import { IconArrowRight } from '../../components/icons.tsx'
import '../shared/play.css'
import { Panel, Skeleton } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'

/** Refetch when the learner finishes something anywhere in the app. */
export function useProgressRefresh(reload: () => void) {
  const latest = useRef(reload)
  latest.current = reload
  useEffect(() => {
    const handler = () => latest.current()
    window.addEventListener('selfeng-progress', handler)
    window.addEventListener('selfeng-xp', handler)
    return () => {
      window.removeEventListener('selfeng-progress', handler)
      window.removeEventListener('selfeng-xp', handler)
    }
  }, [])
}

export function XpBar({ data, className = '' }: { data: XpSummary | null; className?: string }) {
  if (!data) return <Skeleton className={`h-10 ${className}`} />
  const percent = Math.round((data.xp_in_level / data.xp_for_next) * 100)
  return (
    <div className={className}>
      <div className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-amber-300 to-orange-500 text-sm font-black text-amber-950 shadow-md shadow-orange-500/20"
          aria-label={`${data.level}-daraja`}>{data.level}</span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline justify-between gap-2 text-xs">
            <span className="font-semibold text-mist-100">{data.level}-daraja</span>
            <span className="tabular-nums text-mist-500">{data.xp_in_level} / {data.xp_for_next} XP</span>
          </div>
          <div role="progressbar" aria-valuemin={0} aria-valuemax={data.xp_for_next} aria-valuenow={data.xp_in_level}
            aria-label="Keyingi darajagacha" className="mt-1.5 h-2 overflow-hidden rounded-full bg-mist-50/8">
            <div className="h-full rounded-full bg-gradient-to-r from-amber-300 to-orange-500 transition-[width] duration-700 motion-reduce:transition-none"
              style={{ width: `${percent}%` }} />
          </div>
        </div>
      </div>
      <p className="mt-2 text-[11px] text-mist-500">Bugun +{data.today_xp} XP · bu hafta {data.weekly_xp} XP · jami {data.total_xp} XP</p>
    </div>
  )
}

export function QuestsCard() {
  const quests = useAsync(() => api.xp.quests(), [])
  useProgressRefresh(quests.reload)
  const state = quests.state
  useEffect(() => {
    if (state.kind !== 'ready') return
    const done = state.data.quests.filter(quest => quest.just_completed)
    if (!done.length) return
    celebrate('complete')
    done.forEach(quest => toast(`Vazifa bajarildi: +${quest.reward_xp} XP`, 'success', quest.icon))
    window.dispatchEvent(new Event('selfeng-xp'))
  }, [state])

  if (state.kind === 'loading') return <Skeleton className="h-52 rounded-panel" />
  if (state.kind === 'error') return null
  const completed = state.data.quests.filter(quest => quest.completed).length
  return (
    <section className="play-card p-5 sm:p-6" aria-label="Kunlik vazifalar">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-lg font-black text-mist-50">Kunlik vazifalar</p>
          <p className="text-sm font-bold text-mist-500">{state.data.all_completed ? 'Hammasi bajarildi! 🎉' : `${completed} / ${state.data.quests.length} bajarildi`}</p>
        </div>
        <span aria-hidden="true" className="text-4xl">{state.data.all_completed ? '🏆' : '🎁'}</span>
      </div>
      <ul className="mt-4 space-y-3">
        {state.data.quests.map(quest => {
          const percent = Math.round((quest.progress / quest.target) * 100)
          return (
            <li key={quest.id}>
              <Link to={quest.path} className="play-card flex items-center gap-3 p-3" style={{ ['--tile' as string]: quest.completed ? '#58cc02' : '#ffc800' }}>
                <span aria-hidden="true" className="play-icon">{quest.completed ? '✅' : quest.icon}</span>
                <span className="min-w-0 flex-1">
                  <span className={`block text-sm font-extrabold ${quest.completed ? 'text-mist-500 line-through decoration-mist-600' : 'text-mist-100'}`}>{quest.title}</span>
                  <span className="mt-2 flex items-center gap-2">
                    <span className="play-bar flex-1" data-tone={quest.completed ? undefined : 'gold'}><i style={{ width: `${percent}%` }} /></span>
                    <span className="text-xs font-black tabular-nums text-mist-500">{quest.progress}/{quest.target}</span>
                  </span>
                </span>
                <span className="shrink-0 rounded-xl px-2 py-1 text-xs font-black text-amber-400">+{quest.reward_xp}</span>
              </Link>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

export function LeagueCard() {
  const league = useAsync(() => api.xp.league(), [])
  useProgressRefresh(league.reload)
  if (league.state.kind === 'loading') return <Skeleton className="h-36 rounded-panel" />
  if (league.state.kind === 'error') return null
  const { me, days_left, participants } = league.state.data
  return (
    <Link to="/league" className="block">
      <Panel className="p-5 transition hover:bg-mist-50/3">
        <div className="flex items-center justify-between gap-2">
          <p className="eyebrow text-mist-500">Haftalik liga</p>
          <span className="text-[11px] text-mist-500">{days_left === 0 ? 'Bugun yakunlanadi' : `${days_left} kun qoldi`}</span>
        </div>
        <div className="mt-4 flex items-center gap-4">
          <span className="text-4xl" aria-hidden="true">{me.rank === 1 ? '🥇' : me.rank === 2 ? '🥈' : me.rank === 3 ? '🥉' : '🏅'}</span>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-mist-400">Sizning oʼrningiz</p>
            <p className="text-2xl font-bold tabular-nums text-mist-50">{me.rank}<span className="text-sm font-medium text-mist-500"> / {participants}</span></p>
          </div>
          <div className="text-right">
            <p className="text-lg font-bold tabular-nums text-amber-300">{me.weekly_xp}</p>
            <p className="text-[11px] text-mist-500">XP bu hafta</p>
          </div>
        </div>
        <p className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-brand-300">Reytingni ochish<IconArrowRight className="size-3.5" /></p>
      </Panel>
    </Link>
  )
}
