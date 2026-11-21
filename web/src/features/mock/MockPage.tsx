import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api, type MockState } from '../../api/client.ts'
import { Button, EmptyState, ErrorBox, Panel, Skeleton } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { MockExam } from './MockExam.tsx'
import { MockReport } from './MockReport.tsx'

const PLAN = [
  { icon: '🎧', label: 'Listening', time: '30 daqiqa', hint: 'Haqiqiy Cambridge audiosi, 4 qism' },
  { icon: '📖', label: 'Reading', time: '60 daqiqa', hint: '3 ta matn, darajangizga yaqin' },
  { icon: '✍️', label: 'Writing Task 2', time: '40 daqiqa', hint: 'Essay, examiner mezonlari bilan baholanadi' },
]

function ReportView({ id }: { id: string }) {
  const navigate = useNavigate()
  const state = useAsync(() => api.mock.state(id), [id])
  if (state.state.kind === 'loading') return <Skeleton className="h-96 rounded-panel" />
  if (state.state.kind === 'error') return <ErrorBox message={state.state.message} onRetry={state.reload} />
  const data = state.state.data
  if (data.stage !== 'done' || !data.result) return <MockExam initial={data} onExit={() => navigate('/practise/mock')} />
  return <div className="mx-auto max-w-3xl space-y-4">
    <MockReport report={data.result} date={data.created_at} />
    <Button variant="outline" onClick={() => navigate('/practise/mock')} className="w-full">Barcha mock testlar</Button>
  </div>
}

export function MockPage() {
  const { attemptId } = useParams()
  const navigate = useNavigate()
  const history = useAsync(() => api.mock.history(), [])
  const [exam, setExam] = useState<MockState | null>(null)
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (attemptId) return <ReportView id={attemptId} />
  if (exam) return <MockExam initial={exam} onExit={() => { setExam(null); history.reload() }} />

  async function start() {
    setStarting(true); setError(null)
    try { setExam(await api.mock.start()) }
    catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setStarting(false) }
  }

  const data = history.state.kind === 'ready' ? history.state.data : null
  const finished = data?.attempts.filter(row => row.stage === 'done') ?? []
  const best = finished.reduce((max, row) => Math.max(max, row.overall_band ?? 0), 0)

  return <div className="animate-rise mx-auto max-w-3xl space-y-5">
    <div>
      <p className="eyebrow text-mist-600">Imtihon simulyatsiyasi</p>
      <h1 className="mt-1 text-2xl font-bold text-mist-50">Mock test</h1>
      <p className="mt-1 text-sm text-mist-500">Listening → Reading → Writing ketma-ket, haqiqiy vaqt bilan. Oxirida band hisoboti.</p>
    </div>

    <Panel className="space-y-5 p-6">
      <div className="grid gap-3 sm:grid-cols-3">
        {PLAN.map((step, i) => <div key={step.label} className="rounded-2xl bg-mist-50/5 p-4">
          <p className="text-2xl" aria-hidden="true">{step.icon}</p>
          <p className="mt-2 text-sm font-semibold text-mist-100">{i + 1}. {step.label}</p>
          <p className="text-xs font-semibold text-brand-300">{step.time}</p>
          <p className="mt-1 text-[11px] leading-relaxed text-mist-500">{step.hint}</p>
        </div>)}
      </div>
      <ul className="space-y-1.5 text-xs text-mist-400">
        <li>⏱️ Jami ≈ 2 soat 10 daqiqa. Vaqt serverda hisoblanadi — ilovani yopsangiz ham toʼxtamaydi.</li>
        <li>💾 Javoblar avtomatik saqlanadi; internet uzilsa, qaytganda davom etasiz.</li>
        <li>🎧 Quloqchin va tinch joy tavsiya etiladi. Vaqt tugasa, boʼlim avtomatik topshiriladi.</li>
      </ul>
      {error && <p role="alert" className="text-sm text-danger-400">{error}</p>}
      <Button onClick={() => void start()} loading={starting} className="w-full py-3.5 text-base">
        {data?.active_id ? 'Davom ettirish' : 'Mock testni boshlash'}
      </Button>
    </Panel>

    {history.state.kind === 'loading' && <Skeleton className="h-32 rounded-panel" />}
    {history.state.kind === 'error' && <ErrorBox message={history.state.message} onRetry={history.reload} />}
    {data && (finished.length ? <Panel className="space-y-3 p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold text-mist-100">Natijalar tarixi</p>
        <p className="text-xs text-mist-500">Eng yaxshi: <span className="font-bold text-brand-300">{best.toFixed(1)}</span></p>
      </div>
      <ul className="divide-y divide-line/8">
        {finished.map(row => <li key={row.id}>
          <button type="button" onClick={() => navigate(`/practise/mock/${row.id}`)}
            className="flex w-full items-center justify-between gap-3 py-3 text-left">
            <span className="min-w-0">
              <span className="block text-sm text-mist-200">{(row.completed_at ?? row.created_at ?? '').slice(0, 10)}</span>
              <span className="block text-[11px] text-mist-500">L {row.bands.listening?.toFixed(1) ?? '—'} · R {row.bands.reading?.toFixed(1) ?? '—'} · W {row.bands.writing?.toFixed(1) ?? '—'}</span>
            </span>
            <span className="text-xl font-black tabular-nums text-mist-50">{row.overall_band?.toFixed(1) ?? '—'}</span>
          </button>
        </li>)}
      </ul>
    </Panel> : <EmptyState icon={<span className="text-2xl">🎯</span>} title="Hali mock test topshirilmagan"
      hint="Birinchi mock test darajangizni aniq koʼrsatadi va qaysi koʼnikmaga koʼproq eʼtibor berishni aytadi." />)}
  </div>
}
