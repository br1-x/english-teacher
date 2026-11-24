import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'
import { celebrate } from '../../components/feedback.tsx'
import { MascotBubble } from '../../components/mascot/Mascot.tsx'
import { ErrorBox, Skeleton } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { useProgressRefresh } from '../gamification/widgets.tsx'
import { insightsApi, type DailyPlan } from '../progress/insights-api.ts'
import '../shared/play.css'

function headline(plan: DailyPlan) {
  if (plan.done === plan.total) return 'Bugungi reja bajarildi! 🎉'
  if (plan.done === 0) return 'Bugun 3 ta qadam — boshlaymizmi?'
  return `Yana ${plan.total - plan.done} ta vazifa qoldi`
}

/** Today's three study-plan tasks; each ticks itself once the learner does that activity. */
export function DailyPlanCard() {
  const plan = useAsync(() => insightsApi.dailyPlan(), [])
  useProgressRefresh(plan.reload)
  const data = plan.state.kind === 'ready' ? plan.state.data : null
  // Celebrate only the moment the last task flips to done, not every visit afterwards.
  const previous = useRef<number | null>(null)
  useEffect(() => {
    if (!data) return
    if (previous.current !== null && previous.current < data.total && data.done === data.total) celebrate('complete')
    previous.current = data.done
  }, [data])

  if (plan.state.kind === 'loading') return <Skeleton className="h-64 rounded-[1.5rem]" />
  if (plan.state.kind === 'error') return <ErrorBox message={plan.state.message} onRetry={plan.reload} />
  if (!data) return null
  const complete = data.done === data.total
  const next = data.tasks.find(task => !task.done)

  return <section className="play-card p-5" aria-label="Bugungi reja">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="eyebrow text-brand-300">{data.countdown ?? 'Bugungi reja'}</p>
      <span className="play-chip" data-tone="goal">{data.done}/{data.total}</span>
    </div>
    <MascotBubble mood={complete ? 'celebrate' : data.done ? 'cheer' : data.days_left !== null && data.days_left <= 7 ? 'timer' : 'point'} size={64} className="mt-3">
      <p className="font-black text-mist-50">{headline(data)}</p>
      <p className="mt-0.5 text-xs text-mist-400">{complete ? 'Ertaga yangi reja tayyor boʼladi.' : 'Vazifa bajarilganda oʼzi belgilanadi.'}</p>
    </MascotBubble>
    <div className="play-bar mt-4" data-tone="brand" role="progressbar" aria-label="Bugungi reja" aria-valuemin={0} aria-valuemax={data.total} aria-valuenow={data.done}>
      <i style={{ width: `${Math.max(4, data.done / Math.max(1, data.total) * 100)}%` }} />
    </div>
    <ol className="mt-4 space-y-2.5">
      {data.tasks.map(task => <li key={task.key}>
        <Link to={task.path} aria-label={`${task.title}${task.done ? ' — bajarildi' : ''}`}
          className={`flex items-center gap-3 rounded-2xl border-2 p-3 transition ${task.done ? 'border-brand-500/30 bg-brand-500/8' : task === next ? 'border-brand-400/50 hover:border-brand-400' : 'border-line/12 hover:border-line/25'}`}>
          <span aria-hidden="true" className={`grid size-9 shrink-0 place-items-center rounded-full text-base ${task.done ? 'bg-brand-500 text-white' : 'bg-mist-50/6'}`}>
            {task.done ? '✓' : task.emoji}
          </span>
          <span className="min-w-0 flex-1">
            <span className={`block text-sm font-black ${task.done ? 'text-mist-400 line-through decoration-2' : 'text-mist-50'}`}>{task.title}</span>
            <span className="mt-0.5 block truncate text-[11px] font-semibold text-mist-500">{task.reason}</span>
          </span>
          {!task.done && <span aria-hidden="true" className="text-sm font-black text-brand-300">→</span>}
        </Link>
      </li>)}
    </ol>
  </section>
}
