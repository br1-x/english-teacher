import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ErrorBox, Skeleton } from '../../components/ui.tsx'
import { MascotBubble } from '../../components/mascot/Mascot.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { readingBankApi, type ReadingTestKind, type ReadingTestSummary } from './reading-bank-api.ts'
import '../shared/play.css'

const FILTERS: { value: ReadingTestKind; label: string; hint: string; emoji: string }[] = [
  { value: 'full', label: 'Toʼliq test', hint: '3 passage · 40 savol · 60 daqiqa', emoji: '🎯' },
  { value: 'passage', label: 'Passage 1', hint: '1 passage · 13 savol · 20 daqiqa', emoji: '📄' },
]

function scoreTone(best: NonNullable<ReadingTestSummary['best']>, total: number) {
  const ratio = total ? best.correct / total : 0
  return ratio >= 0.8 ? 'bg-[#58a700]' : ratio >= 0.55 ? 'bg-[#e5a800]' : 'bg-[#e0733e]'
}

export function ReadingTestsPage() {
  const list = useAsync(() => readingBankApi.list(), [])
  const [kind, setKind] = useState<ReadingTestKind>('full')
  const data = list.state.kind === 'ready' ? list.state.data : null
  const tests = data?.tests.filter(test => test.kind === kind) ?? []
  const done = data?.tests.filter(test => test.best).length ?? 0
  return <div className="animate-rise mx-auto max-w-3xl space-y-5 pb-10">
    <MascotBubble mood="read" size={92}>
      <p className="text-lg font-black text-mist-50">IELTS Reading testlari</p>
      <p className="mt-1 text-sm font-semibold text-mist-400">Haqiqiy imtihon formatidagi matnlar: vaqt bilan ishlang, oxirida har bir savolning izohli tahlili chiqadi.</p>
      {data?.source && <p className="mt-2 text-xs font-bold text-mist-500">📚 Manba: <a href={data.source.url} target="_blank" rel="noopener noreferrer" className="text-brand-300 hover:underline">{data.source.name}</a></p>}
    </MascotBubble>

    <div role="tablist" aria-label="Test turi" className="grid grid-cols-2 gap-2">
      {FILTERS.map(filter => {
        const active = filter.value === kind
        const count = data?.tests.filter(test => test.kind === filter.value).length
        return <button key={filter.value} type="button" role="tab" aria-selected={active} onClick={() => setKind(filter.value)}
          className={`rounded-2xl border-2 p-3 text-left transition ${active ? 'border-brand-400 bg-brand-500/12 shadow-[0_4px_0_var(--color-brand-700)]' : 'border-line/15 hover:border-brand-400/50'}`}>
          <span className="block text-2xl" aria-hidden="true">{filter.emoji}</span>
          <span className="mt-1 block text-sm font-black text-mist-50">{filter.label}{count != null && <span className="text-mist-500"> · {count}</span>}</span>
          <span className="block text-[11px] font-bold text-mist-500">{filter.hint}</span>
        </button>
      })}
    </div>

    {data && data.tests.length > 0 && <p className="text-xs font-bold text-mist-500">Ishlangan: {done} / {data.tests.length}</p>}
    {list.state.kind === 'loading' && <div className="space-y-2.5">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-20 rounded-2xl" />)}</div>}
    {list.state.kind === 'error' && <ErrorBox message={list.state.message} onRetry={list.reload} />}
    {data && data.tests.length === 0 && <p className="play-card p-6 text-center text-sm font-bold text-mist-400">Hozircha testlar yuklanmagan.</p>}

    <ul className="space-y-2.5">
      {tests.map(test => <li key={test.id}>
        <Link to={`/practise/reading-tests/${test.id}`} className="play-card flex items-center gap-3 p-3.5 transition hover:-translate-y-0.5">
          {test.best
            ? <span className={`grid size-12 shrink-0 place-items-center rounded-xl text-sm font-black tabular-nums text-white ${scoreTone(test.best, test.question_count)}`}>{test.best.correct}/{test.question_count}</span>
            : <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-mist-50/6 text-2xl" aria-hidden="true">{test.kind === 'full' ? '🎯' : '📄'}</span>}
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-black text-mist-100">{test.label}</span>
            <span className="line-clamp-2 text-xs font-semibold text-mist-400">{test.title}</span>
            <span className="text-[11px] font-bold text-mist-500">{test.question_count} savol · {test.minutes} daqiqa{test.best?.band != null ? ` · eng yaxshi band ${test.best.band.toFixed(1)}` : ''}</span>
          </span>
          <span aria-hidden="true" className="text-mist-600">→</span>
        </Link>
      </li>)}
    </ul>
    <Link to="/reading" className="block text-center text-xs font-bold text-mist-500">AI bilan darajangizga mos matn — Reading mashqi →</Link>
  </div>
}
