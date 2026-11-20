import { useState } from 'react'
import { api } from '../../api/client.ts'
import { notifyProgress } from '../../components/feedback.tsx'
import { Button, ErrorBox, Loading, Panel } from '../../components/ui.tsx'
import { AnswerChoices, QuestionMap } from '../../components/LearningUI.tsx'
import { IconCheck } from '../../components/icons.tsx'

type Question = { id: number; prompt: string; options: string[]; kind: string }
type Detail = { id: number; prompt: string; options: string[]; answer: string; given: string; correct: boolean }
type TestState =
  | { phase: 'setup' }
  | { phase: 'loading' }
  | { phase: 'answering'; attempt_id: string; level: string; questions: Question[]; answers: Record<string, string> }
  | { phase: 'submitting'; attempt_id: string; level: string; questions: Question[]; answers: Record<string, string> }
  | { phase: 'done'; correct: number; total: number; percent: number; details: Detail[] }

const COUNTS = [5, 10, 15, 20] as const

export function GrammarTestPage() {
  const [state, setState] = useState<TestState>({ phase: 'setup' })
  const [count, setCount] = useState<typeof COUNTS[number]>(10)
  const [qIdx, setQIdx] = useState(0)
  const [error, setError] = useState<string | null>(null)

  async function start() {
    setState({ phase: 'loading' }); setError(null)
    try {
      const res = await api.grammar.quickTest(count)
      setState({ phase: 'answering', attempt_id: res.attempt_id, level: res.level, questions: res.questions, answers: {} })
      setQIdx(0)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setState({ phase: 'setup' })
    }
  }

  async function submit() {
    if (state.phase !== 'answering') return
    setState({ phase: 'submitting', attempt_id: state.attempt_id, level: state.level, questions: state.questions, answers: state.answers })
    setError(null)
    try {
      const res = await api.grammar.quickTestSubmit(state.attempt_id, state.answers)
      setState({ phase: 'done', ...res })
      notifyProgress()
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      setState({ phase: 'answering', attempt_id: state.attempt_id, level: state.level, questions: state.questions, answers: state.answers })
    }
  }

  function answer(id: number, value: string) {
    if (state.phase !== 'answering') return
    setState({ ...state, answers: { ...state.answers, [String(id)]: value } })
  }

  if (state.phase === 'loading') return <Loading label="Darajangizga mos savollar tayyorlanmoqda…" />

  if (state.phase === 'done') {
    const pct = state.percent
    const color = pct >= 80 ? 'text-ok-400' : pct >= 60 ? 'text-amber-300' : 'text-danger-400'
    return (
      <div className="animate-rise mx-auto max-w-2xl space-y-5 pb-10">
        <div>
          <p className="eyebrow text-mist-600">Natija</p>
          <h1 className="mt-1 text-xl font-semibold text-mist-50">Grammar test yakunlandi</h1>
        </div>
        <Panel className="flex items-center justify-between gap-4 p-6">
          <div>
            <p className="text-4xl font-black tabular-nums">
              <span className={color}>{state.correct}</span>
              <span className="text-mist-500">/{state.total}</span>
            </p>
            <p className="mt-1 text-sm text-mist-400">{pct}% — {pct >= 80 ? 'Ajoyib natija!' : pct >= 60 ? 'Yaxshi, davom eting!' : 'Qoida takrorlanishi kerak.'}</p>
          </div>
          <div className="size-20 shrink-0">
            <svg viewBox="0 0 36 36" className="rotate-[-90deg]">
              <circle cx="18" cy="18" r="15.9" fill="none" stroke="rgba(255,255,255,.08)" strokeWidth="3" />
              <circle cx="18" cy="18" r="15.9" fill="none"
                stroke={pct >= 80 ? '#4ade80' : pct >= 60 ? '#fbbf24' : '#f87171'}
                strokeWidth="3" strokeDasharray={`${pct} ${100 - pct}`} strokeLinecap="round" />
            </svg>
          </div>
        </Panel>
        <div className="space-y-3">
          {state.details.map((d, i) => (
            <Panel key={d.id} className="space-y-2 p-4">
              <div className="flex items-start gap-3">
                <span className={`mt-0.5 size-5 shrink-0 rounded-full text-center text-xs font-bold leading-5 ${d.correct ? 'bg-ok-500/15 text-ok-400' : 'bg-danger-500/15 text-danger-400'}`}>
                  {d.correct ? '✓' : '✗'}
                </span>
                <p className="text-sm text-mist-200">{i + 1}. {d.prompt}</p>
              </div>
              {!d.correct && (
                <div className="ml-8 space-y-1 text-xs">
                  <p className="text-danger-400">Sizning javobingiz: <span className="font-medium">{d.given || '—'}</span></p>
                  <p className="text-ok-400">To'g'ri javob: <span className="font-medium">{Array.isArray(d.answer) ? d.answer[0] : d.answer}</span></p>
                </div>
              )}
            </Panel>
          ))}
        </div>
        <Button onClick={() => { setState({ phase: 'setup' }); setError(null) }}>Qayta boshlash</Button>
      </div>
    )
  }

  if (state.phase === 'answering' || state.phase === 'submitting') {
    const q = state.questions[qIdx]
    if (!q) return null
    const answered = Object.keys(state.answers).length
    const total = state.questions.length
    const busy = state.phase === 'submitting'
    return (
      <div className="animate-rise mx-auto max-w-2xl space-y-5 pb-10">
        <div className="flex items-center justify-between">
          <div>
            <p className="eyebrow text-mist-600">Grammar Test · {state.level}</p>
            <h1 className="mt-1 text-xl font-semibold text-mist-50">{qIdx + 1} / {total}</h1>
          </div>
          <span className="text-sm text-mist-500">{answered} ta javob berildi</span>
        </div>
        <div role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={answered}
          className="h-1.5 overflow-hidden rounded-full bg-mist-50/8">
          <div className="h-full bg-brand-400 transition-all" style={{ width: `${answered / total * 100}%` }} />
        </div>
        <Panel className="space-y-5 p-5 sm:p-7">
          <AnswerChoices
            id={`qt-${q.id}`}
            prompt={q.prompt}
            options={q.options}
            value={state.answers[String(q.id)] || ''}
            onChange={v => answer(q.id, v)}
            disabled={busy}
          />
          <div className="flex justify-between gap-3 border-t border-line/10 pt-4">
            <Button variant="ghost" disabled={busy || qIdx === 0} onClick={() => setQIdx(i => i - 1)}>← Oldingi</Button>
            {qIdx < total - 1
              ? <Button disabled={busy} onClick={() => setQIdx(i => i + 1)}>Keyingi →</Button>
              : <Button disabled={busy || answered < total} loading={busy} onClick={submit}>
                  <IconCheck className="size-4" />Natijani ko'rish
                </Button>
            }
          </div>
        </Panel>
        <Panel className="p-4">
          <p className="mb-3 text-xs text-mist-500">Savollar xaritasi</p>
          <QuestionMap
            count={total}
            current={qIdx}
            answered={i => Boolean(state.answers[String(state.questions[i]!.id)])}
            onSelect={i => { if (!busy) setQIdx(i) }}
          />
        </Panel>
        {error && <ErrorBox message={error} />}
      </div>
    )
  }

  // setup
  return (
    <div className="animate-rise mx-auto max-w-md space-y-6 pb-10">
      <div>
        <p className="eyebrow text-mist-600">Mashqlar</p>
        <h1 className="mt-1 text-xl font-semibold text-mist-50">Grammar Test</h1>
        <p className="mt-2 text-sm text-mist-400">AI darajangizga mos aralash grammatika savollarini tuzib beradi.</p>
      </div>
      <Panel className="space-y-5 p-5">
        <p className="text-sm font-medium text-mist-200">Nechta savol?</p>
        <div className="grid grid-cols-4 gap-2">
          {COUNTS.map(n => (
            <button key={n} type="button"
              onClick={() => setCount(n)}
              className={`rounded-xl border py-3 text-sm font-semibold transition ${count === n ? 'border-brand-400 bg-brand-500/15 text-brand-200' : 'border-line/15 text-mist-400 hover:border-line/30'}`}
            >{n}</button>
          ))}
        </div>
        <p className="text-xs text-mist-500">Taxminan {Math.ceil(count * 1.2)} daqiqa ketadi.</p>
      </Panel>
      {error && <ErrorBox message={error} />}
      <Button onClick={() => void start()}>Testni boshlash →</Button>
    </div>
  )
}
