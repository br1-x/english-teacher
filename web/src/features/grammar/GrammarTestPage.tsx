import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../../api/client.ts'
import { celebrate, notifyProgress } from '../../components/feedback.tsx'
import { ErrorBox, Loading } from '../../components/ui.tsx'
import { MascotBubble } from '../../components/mascot/Mascot.tsx'
import { ChoiceTiles, ExerciseShell, ResultScreen } from '../shared/Exercise.tsx'
import '../shared/play.css'

type Question = { id: number; prompt: string; options: string[]; kind: string }
type Detail = { id: number; prompt: string; options: string[]; answer: string; given: string; correct: boolean }
type TestState =
  | { phase: 'setup' }
  | { phase: 'loading' }
  | { phase: 'answering'; attempt_id: string; level: string; questions: Question[]; answers: Record<string, string> }
  | { phase: 'submitting'; attempt_id: string; level: string; questions: Question[]; answers: Record<string, string> }
  | { phase: 'done'; correct: number; total: number; percent: number; details: Detail[] }

const COUNTS = [5, 10, 15, 20] as const
const answerText = (answer: string | string[]) => Array.isArray(answer) ? answer[0] : answer

export function GrammarTestPage() {
  const navigate = useNavigate()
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
      celebrate(res.percent >= 80 ? 'complete' : res.percent >= 60 ? 'correct' : 'wrong')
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
    const wrong = state.details.filter(d => !d.correct)
    return (
      <ResultScreen mood={pct >= 90 ? 'proud' : pct >= 80 ? 'celebrate' : pct >= 60 ? 'happy' : 'oops'}
        title={pct >= 80 ? 'Ajoyib natija!' : pct >= 60 ? 'Yaxshi, davom eting!' : 'Qoidalarni takrorlaymiz'}
        subtitle="Grammar test yakunlandi"
        stats={[
          { label: 'Toʼgʼri', value: `${state.correct}/${state.total}`, emoji: '✅', color: '#398401' },
          { label: 'Aniqlik', value: `${pct}%`, emoji: '🎯', color: '#137cae' },
          { label: 'Xato', value: `${wrong.length}`, emoji: '🧠', color: '#aa6400' },
        ]}>
        {wrong.length > 0 && <section className="space-y-3 text-left">
          <h2 className="text-lg font-black text-mist-50">Xatolar ustida ishlaymiz</h2>
          {wrong.map(d => (
            <div key={d.id} className="play-card space-y-2 p-4">
              <p className="font-bold text-mist-100">{d.prompt}</p>
              <p className="text-sm font-bold text-danger-400">✕ {d.given || '—'}</p>
              <p className="text-sm font-bold text-ok-400">✓ {answerText(d.answer)}</p>
            </div>
          ))}
        </section>}
        <div className="grid gap-3 sm:grid-cols-2">
          <button type="button" className="play-btn" onClick={() => { setState({ phase: 'setup' }); setError(null) }}>Yangi test</button>
          <button type="button" className="play-btn" data-tone="ghost" onClick={() => navigate('/grammar')}>Grammar yoʼliga</button>
        </div>
      </ResultScreen>
    )
  }

  if (state.phase === 'answering' || state.phase === 'submitting') {
    const q = state.questions[qIdx]
    if (!q) return null
    const answered = Object.keys(state.answers).length
    const total = state.questions.length
    const busy = state.phase === 'submitting'
    const last = qIdx === total - 1
    const chosen = state.answers[String(q.id)] || ''
    return (
      <ExerciseShell value={answered} total={total} label={`${qIdx + 1}/${total}`} onClose={() => navigate('/practise')}
        footer={<>
          {qIdx > 0 && <button type="button" className="play-btn" data-tone="ghost" disabled={busy} onClick={() => setQIdx(i => i - 1)} aria-label="Oldingi savol">←</button>}
          {last
            ? <button type="button" className="play-btn" disabled={busy || answered < total} onClick={() => void submit()}>{busy ? 'Tekshirilmoqda…' : 'Natijani koʼrish'}</button>
            : <button type="button" className="play-btn" disabled={busy || !chosen} onClick={() => setQIdx(i => i + 1)}>Davom etish</button>}
        </>}>
        <p className="ex-eyebrow">Grammar test · {state.level}</p>
        <h1 className="ex-prompt">{q.prompt}</h1>
        <ChoiceTiles name={`Savol ${qIdx + 1}`} options={q.options} value={chosen} onChange={v => answer(q.id, v)} disabled={busy} />
        {last && answered < total && <p className="text-sm font-bold text-mist-500">Hali {total - answered} ta savolga javob berilmagan — orqaga qaytib toʼldiring.</p>}
        {error && <ErrorBox message={error} />}
      </ExerciseShell>
    )
  }

  return (
    <div className="animate-rise mx-auto max-w-md space-y-6 pb-10">
      <MascotBubble mood="thinking" size={96}>
        <p className="text-lg font-black text-mist-50">Grammar test</p>
        <p className="mt-1 text-sm font-semibold text-mist-400">Darajangizga mos aralash savollar. Nechta savol yechamiz?</p>
      </MascotBubble>
      <div className="grid grid-cols-4 gap-3" role="radiogroup" aria-label="Savollar soni">
        {COUNTS.map(n => (
          <button key={n} type="button" role="radio" aria-checked={count === n} onClick={() => setCount(n)}
            className="ex-tile justify-center !px-2 text-2xl" data-state={count === n ? 'selected' : 'idle'}>{n}</button>
        ))}
      </div>
      <p className="text-center text-sm font-bold text-mist-500">⏱️ Taxminan {Math.ceil(count * 1.2)} daqiqa</p>
      {error && <ErrorBox message={error} />}
      <button type="button" className="play-btn w-full" onClick={() => void start()}>Testni boshlash</button>
    </div>
  )
}
