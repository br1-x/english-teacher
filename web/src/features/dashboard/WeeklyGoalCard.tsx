import { useEffect, useState } from 'react'
import { celebrate, notifyProgress, toast } from '../../components/feedback.tsx'
import { Mascot } from '../../components/mascot/Mascot.tsx'
import { ErrorBox, Skeleton } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { useProgressRefresh } from '../gamification/widgets.tsx'
import { insightsApi, type WeeklyGoal } from '../progress/insights-api.ts'
import '../shared/play.css'

const WEEKDAYS = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya']
const DAYS_COLOR = '#ff9600'
const XP_COLOR = '#1cb0f6'

/** Two concentric rings: active days outside, XP inside. */
function GoalRings({ days, xp, met }: { days: number; xp: number; met: boolean }) {
  const ring = (r: number, value: number, color: string) => {
    const length = 2 * Math.PI * r
    return <>
      <circle cx="60" cy="60" r={r} fill="none" stroke="currentColor" strokeOpacity=".1" strokeWidth="11" className="text-mist-50" />
      <circle cx="60" cy="60" r={r} fill="none" stroke={color} strokeWidth="11" strokeLinecap="round" strokeDasharray={length}
        strokeDashoffset={length * (1 - Math.min(1, Math.max(0.02, value)))} className="transition-[stroke-dashoffset] duration-700" />
    </>
  }
  return <div className="relative grid size-32 shrink-0 place-items-center">
    <svg viewBox="0 0 120 120" className="absolute inset-0 -rotate-90" aria-hidden="true">
      {ring(52, days, DAYS_COLOR)}
      {ring(37, xp, XP_COLOR)}
    </svg>
    {met ? <span className="text-3xl" aria-hidden="true">🏆</span> : <span className="text-xs font-black text-mist-400">{Math.round(Math.min(days, xp) * 100)}%</span>}
  </div>
}

function GoalPicker({ data, busy, onSave, onCancel }: {
  data: WeeklyGoal; busy: boolean; onSave: (days: number, xp: number) => void; onCancel?: () => void
}) {
  const [days, setDays] = useState(data.goal?.days_per_week ?? 5)
  const [xp, setXp] = useState(data.goal?.xp_per_week ?? 150)
  const option = (selected: boolean) => `min-w-12 rounded-xl border-2 px-3 py-2 text-sm font-black transition ${selected ? 'border-brand-400 bg-brand-500/15 text-brand-200' : 'border-line/15 text-mist-300 hover:border-line/30'}`
  return <div className="mt-4 space-y-4">
    <fieldset>
      <legend className="text-xs font-bold text-mist-400">Haftada necha kun shugʼullanasiz?</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {data.options.days_per_week.map(value => <button key={value} type="button" aria-pressed={days === value} className={option(days === value)} onClick={() => setDays(value)}>{value} kun</button>)}
      </div>
    </fieldset>
    <fieldset>
      <legend className="text-xs font-bold text-mist-400">Haftalik XP</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {data.options.xp_per_week.map(value => <button key={value} type="button" aria-pressed={xp === value} className={option(xp === value)} onClick={() => setXp(value)}>{value} XP</button>)}
      </div>
    </fieldset>
    <div className="flex flex-wrap gap-2">
      <button type="button" className="play-btn flex-1" disabled={busy} onClick={() => onSave(days, xp)}>{busy ? 'Saqlanmoqda…' : 'Maqsadni saqlash'}</button>
      {onCancel && <button type="button" className="play-btn" data-tone="ghost" disabled={busy} onClick={onCancel}>Bekor qilish</button>}
    </div>
  </div>
}

/** Weekly goal (active days + XP) with progress rings; meeting it earns bonus XP and a badge. */
export function WeeklyGoalCard() {
  const goal = useAsync(() => insightsApi.weeklyGoal(), [])
  useProgressRefresh(goal.reload)
  const [override, setOverride] = useState<WeeklyGoal | null>(null)
  const [editing, setEditing] = useState(false)
  const [busy, setBusy] = useState(false)
  const loaded = goal.state.kind === 'ready' ? goal.state.data : null
  const data = override ?? loaded

  useEffect(() => { setOverride(null) }, [loaded])
  useEffect(() => {
    if (!loaded?.won_now) return
    celebrate('achievement')
    toast(`Haftalik maqsad bajarildi! +${loaded.bonus_xp} XP`, 'success', '🏆')
    notifyProgress()
  }, [loaded])

  async function save(days: number, xp: number) {
    setBusy(true)
    try {
      setOverride(await insightsApi.setWeeklyGoal(days, xp))
      setEditing(false)
      toast('Haftalik maqsad saqlandi', 'success', '🎯')
    } catch (caught) {
      toast(caught instanceof Error ? caught.message : 'Saqlab boʼlmadi', 'error')
    } finally { setBusy(false) }
  }

  if (goal.state.kind === 'loading') return <Skeleton className="h-52 rounded-[1.5rem]" />
  if (goal.state.kind === 'error') return <ErrorBox message={goal.state.message} onRetry={goal.reload} />
  if (!data) return null

  if (!data.goal) return <section className="play-card p-5" aria-label="Haftalik maqsad">
    <div className="flex items-center gap-4">
      <Mascot mood="idea" size={64} className="shrink-0" />
      <div>
        <p className="text-lg font-black text-mist-50">Haftalik maqsad qoʼying</p>
        <p className="mt-0.5 text-xs text-mist-400">Bajarsangiz +{data.bonus_xp} XP va yangi yutuq.</p>
      </div>
    </div>
    <GoalPicker data={data} busy={busy} onSave={(d, x) => void save(d, x)} />
  </section>

  const target = data.goal
  return <section className="play-card p-5" aria-label="Haftalik maqsad">
    <div className="flex items-center justify-between gap-2">
      <p className="eyebrow text-brand-300">Haftalik maqsad</p>
      {!editing && <button type="button" className="text-xs font-bold text-mist-500 underline hover:text-mist-300" onClick={() => setEditing(true)}>Oʼzgartirish</button>}
    </div>
    {editing ? <GoalPicker data={data} busy={busy} onSave={(d, x) => void save(d, x)} onCancel={() => setEditing(false)} /> : <>
      <div className="mt-3 flex items-center gap-4">
        <GoalRings days={data.active_days / target.days_per_week} xp={data.xp / target.xp_per_week} met={data.met} />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-sm font-black text-mist-50">{data.met ? 'Bu hafta maqsad bajarildi!' : data.days_left === 0 ? 'Bugun haftaning oxirgi kuni' : `Haftaning tugashiga ${data.days_left} kun`}</p>
          <p className="flex items-center gap-2 text-xs font-bold text-mist-300"><span className="size-2.5 rounded-full" style={{ background: DAYS_COLOR }} aria-hidden="true" />
            Faol kunlar <span className="ml-auto tabular-nums text-mist-50">{data.active_days}/{target.days_per_week}</span></p>
          <p className="flex items-center gap-2 text-xs font-bold text-mist-300"><span className="size-2.5 rounded-full" style={{ background: XP_COLOR }} aria-hidden="true" />
            XP <span className="ml-auto tabular-nums text-mist-50">{data.xp}/{target.xp_per_week}</span></p>
          {data.week_streak > 1 && <p className="text-[11px] font-bold text-orange-300">🔥 {data.week_streak} hafta ketma-ket</p>}
        </div>
      </div>
      <div className="mt-4 grid grid-cols-7 gap-1.5" aria-label="Bu haftadagi faol kunlar">
        {data.days.map((day, index) => <div key={day.date} className="text-center">
          <span className={`mx-auto grid size-7 place-items-center rounded-full text-[11px] font-black ${day.active ? 'text-white' : 'bg-mist-50/6 text-mist-500'}`}
            style={day.active ? { background: DAYS_COLOR } : undefined} aria-label={`${WEEKDAYS[index]}: ${day.active ? 'faol' : 'faol emas'}`}>
            {day.active ? '✓' : ''}
          </span>
          <span className="mt-1 block text-[10px] font-bold text-mist-500">{WEEKDAYS[index]}</span>
        </div>)}
      </div>
      {!data.met && <p className="mt-3 text-[11px] font-semibold text-mist-500">Bajarsangiz +{data.bonus_xp} XP · jami {data.wins} marta bajarilgan</p>}
    </>}
  </section>
}
