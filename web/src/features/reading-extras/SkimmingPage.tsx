import { useCallback, useEffect, useRef, useState } from 'react'
import { celebrate, notifyProgress, toast } from '../../components/feedback.tsx'
import { ErrorBox, Panel } from '../../components/ui.tsx'
import { Mascot } from '../../components/mascot/Mascot.tsx'
import { attemptId } from '../gamification/MistakesPage.tsx'
import { HtmlBlock, SourceLine } from '../reading-bank/ReadingPanes.tsx'
import { ChoiceTiles, ExerciseShell, ResultScreen } from '../shared/Exercise.tsx'
import { extrasApi, type SkimState } from './extras-api.ts'
import '../shared/play.css'
import '../reading-bank/reading-bank.css'

const OPEN_ROUND = 'skim-round'

function remember(key: string | null) {
  try { if (key) localStorage.setItem(OPEN_ROUND, key); else localStorage.removeItem(OPEN_ROUND) } catch { /* storage off */ }
}
function openRound() {
  try { return localStorage.getItem(OPEN_ROUND) } catch { return null }
}

function Reading({ state, onDone }: { state: SkimState; onDone: () => void }) {
  const deadline = useRef(Date.now() + state.seconds_left * 1000)
  const [left, setLeft] = useState(state.seconds_left)
  const finished = useRef(false)
  const done = useCallback(() => { if (!finished.current) { finished.current = true; onDone() } }, [onDone])
  useEffect(() => {
    const timer = setInterval(() => {
      const remaining = Math.max(0, (deadline.current - Date.now()) / 1000)
      setLeft(remaining)
      if (remaining <= 0) { clearInterval(timer); done() }
    }, 100)
    return () => clearInterval(timer)
  }, [done])
  const urgent = left <= 10
  return <div className="mx-auto max-w-3xl space-y-4 pb-28">
    <div className="sticky top-16 z-20 -mx-2 space-y-2 rounded-2xl bg-ink-950/90 px-2 py-2 backdrop-blur lg:top-20">
      <div className="flex items-center justify-between gap-3">
        <span className={`play-chip tabular-nums ${urgent ? 'animate-pulse text-danger-400' : ''}`} role="timer">⏱️ {Math.ceil(left)} s</span>
        <p className="text-xs font-bold text-mist-400">Faqat asosiy gʼoyani ushlang — detallarga berilmang</p>
        <button type="button" className="play-btn !px-4 !py-2 text-sm" onClick={done}>Tayyorman</button>
      </div>
      <div className="play-bar" data-tone={urgent ? undefined : 'gold'} aria-hidden="true">
        <i style={{ width: `${(left / state.read_seconds) * 100}%`, transition: 'width .1s linear', ...(urgent ? { background: '#d33e3e' } : {}) }} />
      </div>
    </div>
    <Panel className="p-4 sm:p-6"><HtmlBlock html={state.passage_html ?? ''} /></Panel>
  </div>
}

function Questions({ state, onSubmit, sending }: { state: SkimState; onSubmit: (picks: (number | null)[]) => void; sending: boolean }) {
  const [index, setIndex] = useState(0)
  const [picks, setPicks] = useState<(number | null)[]>(() => state.questions.map(() => null))
  const question = state.questions[index]!
  const pick = picks[index] ?? null
  const last = index === state.questions.length - 1
  return <ExerciseShell value={index + (pick != null ? 1 : 0)} total={state.questions.length} label={`${index + 1}/${state.questions.length}`}
    footer={<button type="button" className="play-btn flex-1" disabled={pick == null || sending}
      onClick={() => last ? onSubmit(picks) : setIndex(index + 1)}>{last ? (sending ? 'Tekshirilmoqda…' : 'Tekshirish') : 'Keyingi'}</button>}>
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <Mascot mood="thinking" size={64} />
        <div className="lesson-bubble"><p className="text-xs font-black uppercase tracking-wide text-mist-500">🔒 Matn yashirildi</p>
          <p className="mt-1 text-lg font-black text-mist-50">{question.question}</p></div>
      </div>
      <ChoiceTiles key={index} name={question.question} options={question.options} value={pick == null ? '' : question.options[pick]!}
        onChange={option => setPicks(old => old.map((value, i) => i === index ? question.options.indexOf(option) : value))} />
    </div>
  </ExerciseShell>
}

function Review({ state, onAgain }: { state: SkimState; onAgain: () => void }) {
  const results = state.results ?? []
  const correct = state.correct ?? 0
  const total = state.total ?? results.length
  return <ResultScreen mood={correct === total ? 'proud' : correct > 0 ? 'celebrate' : 'love'}
    title={correct === total ? 'Ajoyib skimming!' : correct > 0 ? 'Yaxshi!' : 'Mashq qilsak boʼladi'}
    subtitle={state.title ? `“${state.title}”` : undefined}
    stats={[
      { label: 'Toʼgʼri', value: `${correct}/${total}`, emoji: '🎯', color: '#398401' },
      { label: 'Oʼqish', value: `${state.read_seconds}s`, emoji: '⏱️', color: '#137cae' },
      { label: 'XP', value: `+${state.xp_awarded ?? 0}`, emoji: '⚡', color: '#8e6f00' },
    ]}>
    <ul className="space-y-3 text-left">
      {results.map((row, index) => <li key={index} className="play-card space-y-2 p-4">
        <p className="font-black text-mist-50">{index + 1}. {row.question}</p>
        <p className="text-sm font-bold text-ok-400">✓ {row.options[row.answer]}</p>
        {!row.correct && <p className="text-sm font-bold text-danger-400 line-through">{row.pick == null ? 'javob yoʼq' : row.options[row.pick]}</p>}
        {row.explanation_uz && <p className="text-sm text-mist-400">{row.explanation_uz}</p>}
      </li>)}
    </ul>
    <button type="button" className="play-btn w-full" onClick={onAgain}>Yana bir matn</button>
    {state.passage_html && <details className="play-card p-4 text-left">
      <summary className="cursor-pointer text-sm font-black text-mist-100">📖 Matnni qayta oʼqish</summary>
      <div className="mt-3"><HtmlBlock html={state.passage_html} /></div>
    </details>}
    <SourceLine name={state.source_name} url={state.source_url} />
  </ResultScreen>
}

export function SkimmingPage() {
  const [state, setState] = useState<SkimState | null>(null)
  const [hidden, setHidden] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const start = useCallback(async (key: string) => {
    setBusy(true); setError(null)
    try {
      const next = await extrasApi.skimStart(key)
      remember(next.submitted ? null : key)
      setState(next); setHidden(!next.passage_html || next.seconds_left <= 0)
    } catch (caught) {
      remember(null)
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally { setBusy(false) }
  }, [])

  // An unfinished round continues after a reload; its reading window keeps running on the server.
  useEffect(() => { const key = openRound(); if (key) void start(key) }, [start])

  async function submit(picks: (number | null)[]) {
    if (!state) return
    setBusy(true); setError(null)
    try {
      const graded = await extrasApi.skimSubmit(state.session, picks)
      remember(null); setState(graded)
      celebrate(graded.correct === graded.total ? 'achievement' : 'complete')
      if (graded.xp_awarded) toast(`+${graded.xp_awarded} XP`, 'success', '⚡')
      notifyProgress()
    } catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setBusy(false) }
  }

  const again = () => { setState(null); void start(attemptId()) }
  const hide = useCallback(() => setHidden(true), [])

  if (error && !state) return <ErrorBox message={error} onRetry={() => void start(attemptId())} />
  if (state?.submitted) return <Review state={state} onAgain={again} />
  if (state && !hidden) return <Reading state={state} onDone={hide} />
  if (state) return <>{error && <ErrorBox message={error} />}<Questions state={state} sending={busy} onSubmit={picks => void submit(picks)} /></>

  return <div className="animate-rise mx-auto max-w-md space-y-4">
    <Panel className="space-y-5 p-7 text-center">
      <Mascot mood="run" size={110} className="mx-auto" />
      <h2 className="text-3xl font-black text-mist-50">⚡ Skimming</h2>
      <p className="text-sm leading-relaxed text-mist-400">Real IELTS matni bor-yoʼgʼi bir daqiqa koʼrinadi. Keyin u yashiriladi va siz asosiy gʼoya haqidagi savollarga javob berasiz.</p>
      <ul className="space-y-2 text-left text-sm font-semibold text-mist-300">
        <li>📰 Sarlavha, birinchi va oxirgi gaplarga qarang</li>
        <li>⚡ Har bir paragrafning birinchi gapini oʼqing</li>
        <li>⛔ Raqam va ismlarga toʼxtamang</li>
      </ul>
      <button type="button" className="play-btn w-full" onClick={() => void start(attemptId())} disabled={busy}>{busy ? 'Matn tayyorlanmoqda…' : 'Boshlash'}</button>
    </Panel>
  </div>
}
