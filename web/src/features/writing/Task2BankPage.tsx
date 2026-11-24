import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MascotBubble } from '../../components/mascot/Mascot.tsx'
import { ErrorBox, Skeleton } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { cn } from '../../lib/cn.ts'
import '../shared/play.css'
import { PlanCard } from './PlanCard.tsx'
import { writingExtrasApi, type Task2Question } from './writing-extras-api.ts'

export function Task2BankPage() {
  const bank = useAsync(() => writingExtrasApi.task2Bank(), [])
  const navigate = useNavigate()
  const [topic, setTopic] = useState<string | null>(null)
  const [type, setType] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [open, setOpen] = useState<string | null>(null)

  if (bank.state.kind === 'loading') return <div className="space-y-3"><Skeleton className="h-24 rounded-3xl" />{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-24 rounded-2xl" />)}</div>
  if (bank.state.kind === 'error') return <ErrorBox message={bank.state.message} onRetry={bank.reload} />
  const data = bank.state.data
  const topics = new Map(data.topics.map(item => [item.id, item]))
  const types = new Map(data.types.map(item => [item.id, item]))
  const needle = search.trim().toLowerCase()
  const shown = data.questions.filter((q: Task2Question) => (!topic || q.topic === topic) && (!type || q.type === type)
    && (!needle || q.question.toLowerCase().includes(needle)))
  const written = data.questions.filter(q => q.written).length

  return <div className="animate-rise mx-auto max-w-3xl space-y-5 pb-10">
    <MascotBubble mood="write" size={84}>
      <p className="text-lg font-black text-mist-50">Task 2 savollar banki</p>
      <p className="mt-1 text-sm font-semibold text-mist-400">{data.questions.length} ta savol, mavzu va esse turi boʼyicha. Har birida reja: tezis, gʼoyalar va paragraf tuzilmasi. Tanlang va yozishni boshlang!</p>
      {written > 0 && <p className="mt-1 text-xs font-black text-ok-400">✓ {written} tasiga yozgansiz</p>}
    </MascotBubble>

    <div className="space-y-2.5">
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Mavzu">
        <button type="button" className={cn('play-chip', topic === null && 'border-brand-400 text-brand-200')} onClick={() => setTopic(null)}>Hammasi</button>
        {data.topics.map(item => <button key={item.id} type="button" onClick={() => setTopic(topic === item.id ? null : item.id)}
          className={cn('play-chip', topic === item.id && 'border-brand-400 text-brand-200')}>{item.emoji} {item.title}</button>)}
      </div>
      <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1" role="group" aria-label="Esse turi">
        {data.types.map(item => <button key={item.id} type="button" onClick={() => setType(type === item.id ? null : item.id)}
          className={cn('rounded-xl border-2 px-3 py-1.5 text-xs font-black whitespace-nowrap transition', type === item.id ? 'border-brand-400 bg-brand-500/12 text-brand-200' : 'border-line/15 text-mist-400')}>{item.title}</button>)}
      </div>
      <input type="search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Savol ichidan qidirish…" aria-label="Savol qidirish"
        className="w-full rounded-2xl border-2 border-line/15 bg-transparent px-4 py-2.5 text-sm font-semibold text-mist-100 outline-none focus:border-brand-400" />
    </div>

    <ul className="space-y-2.5">
      {shown.map(q => {
        const expanded = open === q.id
        return <li key={q.id} className={cn('play-card overflow-hidden', expanded && 'border-brand-400/40')}>
          <button type="button" onClick={() => setOpen(expanded ? null : q.id)} aria-expanded={expanded} className="flex w-full items-start gap-3 p-4 text-left">
            <span className="play-icon !size-11 !text-xl" aria-hidden="true">{topics.get(q.topic)?.emoji}</span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-1.5">
                <span className="rounded-md bg-brand-500/15 px-1.5 py-px text-[10px] font-black text-brand-300">{types.get(q.type)?.short}</span>
                {q.written && <span className="rounded-md bg-ok-500/15 px-1.5 py-px text-[10px] font-black text-ok-400">✓ Yozilgan</span>}
              </span>
              <span className="mt-1 block text-sm font-semibold leading-relaxed text-mist-100">{q.question}</span>
            </span>
            <span aria-hidden="true" className="text-mist-600">{expanded ? '▴' : '▾'}</span>
          </button>
          {expanded && <div className="play-pop space-y-4 border-t border-line/10 p-4">
            <PlanCard plan={q.plan} />
            <button type="button" className="play-btn w-full" onClick={() => navigate(`/writing?bank=${encodeURIComponent(q.id)}`)}>Shu savolga yozish ✍️</button>
          </div>}
        </li>
      })}
    </ul>
    {shown.length === 0 && <p className="py-6 text-center text-sm font-bold text-mist-500">Hech narsa topilmadi.</p>}
  </div>
}
