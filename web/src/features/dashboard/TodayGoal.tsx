import { Link } from 'react-router-dom'
import type { ActivitySummary } from '../../api/client.ts'
import type { AsyncState } from '../../hooks/useAsync.ts'
import { IconArrowRight, IconFlame } from '../../components/icons.tsx'
import { Panel, Skeleton } from '../../components/ui.tsx'

const WEEKDAYS = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya']

function weekday(date: string) {
  const [y, m, d] = date.split('-').map(Number)
  return WEEKDAYS[(new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay() + 6) % 7]
}

function Ring({ value, goal }: { value: number; goal: number }) {
  const ratio = goal > 0 ? Math.min(1, value / goal) : 0
  const radius = 42
  const length = 2 * Math.PI * radius
  return (
    <div className="relative size-28 shrink-0">
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r={radius} fill="none" strokeWidth="9" className="stroke-mist-50/8" />
        <circle cx="50" cy="50" r={radius} fill="none" strokeWidth="9" strokeLinecap="round"
          className={`transition-[stroke-dashoffset] duration-700 motion-reduce:transition-none ${ratio >= 1 ? 'stroke-ok-400' : 'stroke-brand-400'}`}
          strokeDasharray={length} strokeDashoffset={length * (1 - ratio)} />
      </svg>
      <div className="absolute inset-0 grid place-content-center text-center">
        <span className="text-2xl font-bold tabular-nums text-mist-50">{value}</span>
        <span className="text-[10px] text-mist-500">/ {goal} daq</span>
      </div>
    </div>
  )
}

/** Daily minutes goal, streak and this week's active days — all from real activity. */
export function TodayGoal({ state, nextPath }: { state: AsyncState<ActivitySummary>; nextPath: string }) {
  if (state.kind === 'loading') return <Skeleton className="h-40 rounded-panel" />
  if (state.kind === 'error') return null
  const data = state.data
  const done = data.daily_goal_minutes > 0 && data.today_minutes >= data.daily_goal_minutes
  const left = Math.max(0, data.daily_goal_minutes - data.today_minutes)
  return (
    <Panel className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-6">
      <div className="flex items-center gap-5">
        <Ring value={data.today_minutes} goal={data.daily_goal_minutes} />
        <div className="min-w-0">
          <p className="eyebrow text-mist-500">Bugungi maqsad</p>
          <p className="mt-1 text-lg font-semibold leading-snug text-mist-50">
            {done ? 'Maqsad bajarildi! 🎉' : data.today_minutes === 0 ? 'Bugun hali boshlanmadi' : `Yana ~${left} daqiqa`}
          </p>
          <p className="mt-1 text-xs text-mist-500">Vaqt bajarilgan mashqlar asosida taxminan hisoblanadi.</p>
          {!done && <Link to={nextPath} className="mt-3 inline-flex items-center gap-2 text-xs font-semibold text-brand-300">Davom etish<IconArrowRight className="size-3.5" /></Link>}
        </div>
      </div>
      <div className="flex-1 border-t border-line/10 pt-4 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
        <div className="flex items-center gap-2">
          <IconFlame className={`size-5 ${data.streak_days ? 'text-orange-400' : 'text-mist-600'}`} />
          <p className="text-sm font-semibold text-mist-100">{data.streak_days} kunlik seriya</p>
          <span className="ml-auto text-[11px] text-mist-500">eng uzuni {data.best_streak}</span>
        </div>
        <ol className="mt-4 grid grid-cols-7 gap-1.5" aria-label="Shu hafta">
          {data.week.map((day, index) => (
            <li key={day.date} className="flex flex-col items-center gap-1.5">
              <span title={day.frozen ? 'Muzlatish bu kunni saqlab qoldi' : undefined}
                className={`grid size-8 place-items-center rounded-full text-xs ${day.active ? 'bg-orange-500/20 text-orange-300' : day.frozen ? 'bg-sky-500/20 text-sky-300' : 'bg-mist-50/5 text-mist-600'} ${index === data.week.length - 1 ? 'ring-2 ring-brand-400/50' : ''}`}>
                {day.active ? '🔥' : day.frozen ? '❄️' : '·'}
              </span>
              <span className="text-[10px] text-mist-500">{weekday(day.date)}</span>
            </li>
          ))}
        </ol>
        <p className="mt-3 text-[11px] text-mist-500">
          {data.freeze_available ? '❄️ Muzlatish tayyor: bu hafta bitta oʼtkazib yuborilgan kun seriyani buzmaydi.' : '❄️ Bu haftalik muzlatish ishlatildi — keyingi dushanba yangilanadi.'}
        </p>
      </div>
    </Panel>
  )
}
