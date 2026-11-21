import { useCallback, useEffect, useRef, useState } from 'react'
import { api, type MockState } from '../../api/client.ts'
import type { QuizQuestion } from '../../api/stream.ts'
import { celebrate, notifyProgress, toast } from '../../components/feedback.tsx'
import { Button, Panel } from '../../components/ui.tsx'
import { AudioPlayer } from '../listening/AudioPlayer.tsx'
import { QuestionView } from '../quiz/QuestionView.tsx'
import { MockReport } from './MockReport.tsx'
import { answeredCount, clockOffset, formatClock, gapContext, secondsLeft, wordCount } from './clock.ts'

type Stage = 'listening' | 'reading' | 'writing'
const STAGE_LABELS: Record<Stage, string> = { listening: 'Listening', reading: 'Reading', writing: 'Writing Task 2' }
const STEPS: Stage[] = ['listening', 'reading', 'writing']
const AUTOSAVE_MS = 10_000

function Stepper({ stage }: { stage: MockState['stage'] }) {
  const index = stage === 'grading' || stage === 'done' ? 3 : STEPS.indexOf(stage)
  return <ol className="flex gap-2" aria-label="Mock test bosqichlari">
    {STEPS.map((step, i) => <li key={step} className={`flex-1 rounded-full px-3 py-1.5 text-center text-[11px] font-semibold ${
      i < index ? 'bg-ok-500/15 text-ok-400' : i === index ? 'bg-brand-500/20 text-brand-200' : 'bg-mist-50/5 text-mist-600'}`}>
      {i < index ? '✓ ' : ''}{STAGE_LABELS[step]}
    </li>)}
  </ol>
}

function Questions({ questions, answers, onChange, disabled }: {
  questions: QuizQuestion[]; answers: Record<string, unknown>; onChange: (id: string, value: unknown) => void; disabled: boolean
}) {
  return <ol className="space-y-5">
    {questions.map(question => <li key={question.id} className="space-y-2">
      <p className="text-sm text-mist-200"><span className="mr-2 inline-grid min-w-7 place-items-center rounded-md bg-mist-50/8 px-1.5 text-xs font-bold text-mist-400">{question.id}</span>
        {gapContext(question.prompt)}</p>
      <QuestionView question={question} value={answers[String(question.id)]} disabled={disabled}
        onChange={value => onChange(String(question.id), value)} />
    </li>)}
  </ol>
}

export function MockExam({ initial, onExit }: { initial: MockState; onExit: () => void }) {
  const [state, setState] = useState(initial)
  const [answers, setAnswers] = useState<Record<string, unknown>>(initial.draft ?? {})
  const [offset, setOffset] = useState(() => clockOffset(initial.server_now))
  const [left, setLeft] = useState(() => secondsLeft(initial.deadline, clockOffset(initial.server_now)))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [confirm, setConfirm] = useState(false)
  const [tab, setTab] = useState(0)
  const dirty = useRef(false)
  const submitting = useRef(false)
  const latest = useRef(answers)
  latest.current = answers
  const currentStage = useRef(initial.stage)
  const autoSubmitted = useRef<string | null>(null)

  const apply = useCallback((next: MockState) => {
    setOffset(clockOffset(next.server_now))
    if (currentStage.current !== next.stage) {
      currentStage.current = next.stage
      setAnswers(next.draft ?? {}); setTab(0); setConfirm(false)
      window.scrollTo({ top: 0 })
    }
    setState(next)
  }, [])

  const stage = state.stage === 'listening' || state.stage === 'reading' || state.stage === 'writing' ? state.stage : null

  const submit = useCallback(async () => {
    if (!stage || submitting.current) return
    submitting.current = true; setBusy(true); setError(null)
    try {
      const next = await api.mock.submit(state.id, stage, latest.current)
      dirty.current = false
      apply(next)
      if (next.stage !== stage) toast(`${STAGE_LABELS[stage]} yakunlandi`, 'success', '✅')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally { submitting.current = false; setBusy(false) }
  }, [apply, stage, state.id])

  // Countdown; at 0:00 the stage is submitted automatically.
  useEffect(() => {
    if (!stage) return
    const timer = setInterval(() => {
      const remaining = secondsLeft(state.deadline, offset)
      setLeft(remaining)
      // Once per stage; if it fails (offline) the server auto-submits the saved draft.
      if (remaining === 0 && autoSubmitted.current !== stage) { autoSubmitted.current = stage; void submit() }
    }, 500)
    return () => clearInterval(timer)
  }, [offset, stage, state.deadline, submit])

  // Autosave the draft so a reload or a lost connection keeps the answers.
  useEffect(() => {
    if (!stage) return
    const save = () => {
      if (!dirty.current) return
      dirty.current = false
      api.mock.draft(state.id, stage, latest.current).catch(() => { dirty.current = true })
    }
    const timer = setInterval(save, AUTOSAVE_MS)
    const hidden = () => { if (document.visibilityState === 'hidden') save() }
    document.addEventListener('visibilitychange', hidden)
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', hidden); save() }
  }, [stage, state.id])

  // After coming back online or to the app, re-sync the server clock and stage.
  useEffect(() => {
    const resync = () => { api.mock.state(state.id).then(apply).catch(() => { /* next tick retries */ }) }
    window.addEventListener('online', resync)
    const visible = () => { if (document.visibilityState === 'visible') resync() }
    document.addEventListener('visibilitychange', visible)
    return () => { window.removeEventListener('online', resync); document.removeEventListener('visibilitychange', visible) }
  }, [apply, state.id])

  // Writing is graded right after submission; retried on failure.
  const grade = useCallback(async () => {
    setBusy(true); setError(null)
    try {
      const next = await api.mock.grade(state.id)
      apply(next)
      if (next.stage === 'done') { celebrate('complete'); notifyProgress() }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally { setBusy(false) }
  }, [apply, state.id])
  useEffect(() => { if (state.stage === 'grading') void grade() }, [state.stage, grade])

  function change(id: string, value: unknown) {
    dirty.current = true
    setAnswers(old => ({ ...old, [id]: value }))
  }

  if (state.stage === 'done' && state.result) return <div className="mx-auto max-w-3xl space-y-4">
    <MockReport report={state.result} date={state.created_at} />
    <Button variant="outline" onClick={onExit} className="w-full">Mock testlar roʼyxatiga qaytish</Button>
  </div>

  if (state.stage === 'grading') return <div className="mx-auto max-w-xl space-y-4">
    <Stepper stage={state.stage} />
    <Panel className="space-y-4 p-8 text-center">
      <p className="text-4xl" aria-hidden="true">📝</p>
      <p className="text-lg font-semibold text-mist-50">Writing baholanmoqda…</p>
      <p className="text-sm text-mist-400">Examiner 4 ta mezon boʼyicha tekshiradi. Bu odatda 20–60 soniya oladi.</p>
      {error && <div className="space-y-3"><p role="alert" className="text-sm text-danger-400">{error}</p>
        <Button onClick={() => void grade()} loading={busy}>Qayta baholash</Button></div>}
    </Panel>
  </div>

  const content = state.content
  const urgent = left <= 300
  const listeningParts = content?.parts?.length ? content.parts : content?.questions ? [{ part: 1, questions: content.questions }] : []
  const passages = content?.passages ?? []
  const total = stage === 'listening' ? listeningParts.reduce((n, part) => n + part.questions.length, 0)
    : stage === 'reading' ? passages.reduce((n, passage) => n + passage.questions.length, 0) : 0
  const essay = typeof answers.essay === 'string' ? answers.essay : ''
  const words = wordCount(essay)

  return <div className="mx-auto max-w-4xl space-y-4" data-no-swipe>
    <Stepper stage={state.stage} />
    <div className="sticky top-[4.5rem] z-20 flex items-center lg:top-[5.5rem] justify-between gap-3 rounded-2xl border border-line/10 bg-ink-900/95 px-4 py-3 shadow-lg backdrop-blur">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-mist-100">{stage ? STAGE_LABELS[stage] : ''}</p>
        <p className="text-[11px] text-mist-500">{stage === 'writing' ? `${words} soʼz · kamida ${content?.min_words ?? 250}` : `${answeredCount(answers)}/${total} javob`}</p>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <p role="timer" aria-live="off" className={`rounded-xl px-3 py-1.5 font-mono text-xl font-bold tabular-nums ${urgent ? 'animate-pulse bg-danger-500/15 text-danger-400' : 'bg-mist-50/6 text-mist-50'}`}>{formatClock(left)}</p>
        {!confirm && <Button onClick={() => setConfirm(true)} disabled={busy} className="px-3 py-2 text-xs">Yakunlash</Button>}
      </div>
    </div>
    {confirm && <div role="alertdialog" aria-label="Boʼlimni yakunlash" className="flex flex-wrap items-center justify-end gap-3 rounded-2xl border border-amber-400/25 bg-amber-400/8 px-4 py-3">
      <p className="mr-auto text-sm text-mist-200">{stage === 'writing' ? 'Esseni topshirasizmi?' : 'Bu boʼlimga qaytib boʼlmaydi. Yakunlaysizmi?'} <span className="text-mist-500">({answeredCount(answers)}{stage === 'writing' ? '' : `/${total}`} javob)</span></p>
      <Button variant="outline" onClick={() => setConfirm(false)} disabled={busy}>Yoʼq</Button>
      <Button onClick={() => void submit()} loading={busy}>Ha, yakunlash</Button>
    </div>}

    {stage === 'listening' && content && <>
      {content.audio_url ? <AudioPlayer src={content.audio_url} title={content.title} />
        : <p role="alert" className="text-sm text-danger-400">Audio topilmadi. Savollarga javob berib, boʼlimni yakunlang.</p>}
      <p className="text-xs text-mist-500">Haqiqiy imtihondagidek: audioni bir marta tinglash tavsiya etiladi. Javoblar avtomatik saqlanadi.</p>
      {listeningParts.length > 1 && <div className="flex gap-1 overflow-x-auto rounded-xl bg-mist-50/5 p-1">
        {listeningParts.map((part, i) => <button key={part.part} type="button" onClick={() => setTab(i)}
          className={`flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold ${tab === i ? 'bg-brand-500/20 text-brand-200' : 'text-mist-500'}`}>Part {part.part}</button>)}
      </div>}
      {listeningParts[tab] && <Panel className="space-y-4 p-5">
        {listeningParts[tab]!.instruction && <p className="text-sm font-medium text-mist-300">{listeningParts[tab]!.instruction}</p>}
        <Questions questions={listeningParts[tab]!.questions} answers={answers} onChange={change} disabled={busy} />
      </Panel>}
    </>}

    {stage === 'reading' && <>
      <div className="flex gap-1 overflow-x-auto rounded-xl bg-mist-50/5 p-1">
        {passages.map((passage, i) => <button key={passage.title + i} type="button" onClick={() => setTab(i)}
          className={`flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold ${tab === i ? 'bg-brand-500/20 text-brand-200' : 'text-mist-500'}`}>Passage {i + 1}</button>)}
      </div>
      {passages[tab] && <div className="grid gap-4 lg:grid-cols-2">
        <Panel className="max-h-[70vh] space-y-3 overflow-y-auto p-5">
          <h3 className="text-lg font-semibold text-mist-50">{passages[tab]!.title}</h3>
          {passages[tab]!.material.split(/\n{2,}/).map((paragraph, i) => <p key={i} className="text-sm leading-7 text-mist-200">{paragraph}</p>)}
        </Panel>
        <Panel className="space-y-4 p-5">
          <Questions questions={passages[tab]!.questions} answers={answers} onChange={change} disabled={busy} />
        </Panel>
      </div>}
    </>}

    {stage === 'writing' && content && <Panel className="space-y-4 p-5">
      <p className="eyebrow text-mist-500">Task 2 · 40 daqiqa · kamida {content.min_words ?? 250} soʼz</p>
      <p className="whitespace-pre-line rounded-xl border border-line/10 bg-mist-50/4 p-4 text-sm leading-7 text-mist-100">{content.prompt}</p>
      <textarea value={essay} onChange={event => change('essay', event.target.value)} disabled={busy} rows={16}
        spellCheck={false} autoCorrect="off" aria-label="Esse matni" placeholder="Essengizni shu yerga yozing…"
        className="w-full resize-y rounded-xl border border-line/15 bg-ink-950 p-4 text-sm leading-7 text-mist-100 outline-none focus:border-brand-400" />
      <p className={`text-xs ${words >= (content.min_words ?? 250) ? 'text-ok-400' : 'text-mist-500'}`}>{words} soʼz</p>
    </Panel>}

    {error && <p role="alert" className="rounded-xl bg-danger-500/10 p-3 text-sm text-danger-400">{error} <button type="button" className="ml-2 underline" onClick={() => void submit()}>Qayta yuborish</button></p>}

  </div>
}
