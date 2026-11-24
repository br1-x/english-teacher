import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { celebrate, notifyProgress, toast } from '../../components/feedback.tsx'
import { ErrorBox, Skeleton } from '../../components/ui.tsx'
import { Mascot, type MascotMood } from '../../components/mascot/Mascot.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { attemptId } from '../gamification/MistakesPage.tsx'
import { readingBankApi, type Answers, type ReadingPart, type ReadingResult, type ReadingTest } from './reading-bank-api.ts'
import '../shared/play.css'
import './reading-bank.css'

type Field = HTMLInputElement | HTMLSelectElement
const DRAFT = (id: string) => `rb-draft:${id}`

interface Draft { attempt: string; answers: Answers; startedAt: number }

function loadDraft(id: string): Draft | null {
  try {
    const raw = localStorage.getItem(DRAFT(id))
    const draft = raw ? JSON.parse(raw) as Draft : null
    return draft && typeof draft.attempt === 'string' && draft.answers && typeof draft.startedAt === 'number' ? draft : null
  } catch { return null }
}
function saveDraft(id: string, draft: Draft | null) {
  try { if (draft) localStorage.setItem(DRAFT(id), JSON.stringify(draft)); else localStorage.removeItem(DRAFT(id)) } catch { /* storage off */ }
}

function clock(seconds: number) {
  const s = Math.max(0, Math.round(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** 'q12' -> '12'; 'q11_12_13' -> '11_12_13'. */
const keyOf = (name: string) => name.replace(/^q/, '')
const numbersOf = (key: string) => key.split('_')

function fieldsByName(root: HTMLElement, name: string) {
  return Array.from(root.querySelectorAll<Field>(`[name="${CSS.escape(name)}"]`))
}

function readField(root: HTMLElement, name: string): string | string[] | null {
  const fields = fieldsByName(root, name)
  const first = fields[0]
  if (!first) return null
  if (first instanceof HTMLInputElement && first.type === 'checkbox') {
    const values = fields.filter(f => (f as HTMLInputElement).checked).map(f => f.value)
    return values.length ? values : null
  }
  if (first instanceof HTMLInputElement && first.type === 'radio') {
    return (fields.find(f => (f as HTMLInputElement).checked)?.value) ?? null
  }
  return first.value.trim() ? first.value : null
}

function writeFields(root: HTMLElement, answers: Answers) {
  for (const field of Array.from(root.querySelectorAll<Field>('input[name], select[name]'))) {
    const value = answers[keyOf(field.name)]
    if (field instanceof HTMLInputElement && (field.type === 'radio' || field.type === 'checkbox')) {
      field.checked = Array.isArray(value) ? value.includes(field.value) : value === field.value
    } else {
      field.value = typeof value === 'string' ? value : ''
    }
  }
}

/** Colours each field (or option label) right/wrong and shows the key next to wrong gaps. */
function markReview(root: HTMLElement, result: ReadingResult) {
  root.querySelectorAll('.rb-key').forEach(node => node.remove())
  root.querySelectorAll('[data-rb]').forEach(node => node.removeAttribute('data-rb'))
  const names = new Set(Array.from(root.querySelectorAll<Field>('input[name], select[name]')).map(f => f.name))
  for (const name of names) {
    const numbers = numbersOf(keyOf(name))
    const rows = numbers.map(n => result.results[n]).filter((row): row is NonNullable<typeof row> => Boolean(row))
    if (!rows.length) continue
    const fields = fieldsByName(root, name)
    for (const field of fields) {
      field.disabled = true
      if (field instanceof HTMLInputElement && (field.type === 'radio' || field.type === 'checkbox')) {
        const label = field.closest('label') ?? field
        const expected = rows.some(r => r.expected.toUpperCase() === field.value.toUpperCase())
        if (expected) label.setAttribute('data-rb', 'ok')
        else if (field.checked) label.setAttribute('data-rb', 'bad')
      } else {
        const row = rows[0]!
        field.setAttribute('data-rb', row.correct ? 'ok' : 'bad')
        if (!row.correct) {
          const key = document.createElement('span')
          key.className = 'rb-key'
          key.textContent = row.expected
          field.after(key)
        }
      }
    }
  }
}

/** Server-sanitized HTML; React never re-renders its inside, so typed answers survive. */
const HtmlBlock = memo(function HtmlBlock({ html, refCallback }: { html: string; refCallback: (node: HTMLDivElement | null) => void }) {
  return <div ref={refCallback} className="rb-html" dangerouslySetInnerHTML={{ __html: html }} />
})

function Source({ test }: { test: ReadingTest }) {
  return <p className="text-xs font-bold text-mist-500">
    📚 Manba: <a href={test.source_url} target="_blank" rel="noopener noreferrer" className="text-brand-300 underline-offset-2 hover:underline">{test.source_name}</a>
  </p>
}

function PartPanes({ part, answers, review, onAnswer, tab, register }: {
  part: ReadingPart; answers: Answers; review: ReadingResult | null; onAnswer: (name: string, root: HTMLElement) => void
  tab: 'passage' | 'questions'; register: (kind: 'passage' | 'questions', node: HTMLDivElement | null) => void
}) {
  const answersRef = useRef(answers)
  answersRef.current = answers
  const nodes = useRef<{ passage: HTMLDivElement | null; questions: HTMLDivElement | null }>({ passage: null, questions: null })

  const attach = useCallback((kind: 'passage' | 'questions') => (node: HTMLDivElement | null) => {
    nodes.current[kind] = node
    register(kind, node)
    if (!node) return
    writeFields(node, answersRef.current)
    const handler = (event: Event) => {
      const target = event.target as Field
      if (target?.name) onAnswer(target.name, node)
    }
    node.addEventListener('input', handler)
    node.addEventListener('change', handler)
  }, [onAnswer, register])
  const passageRef = useMemo(() => attach('passage'), [attach])
  const questionsRef = useMemo(() => attach('questions'), [attach])

  useEffect(() => {
    for (const node of [nodes.current.passage, nodes.current.questions]) {
      if (!node) continue
      if (review) { writeFields(node, review.answers); markReview(node, review) }
    }
  }, [review, part.number])

  return <div className="grid items-start gap-4 lg:grid-cols-2">
    <section aria-label="Matn" className={`rb-pane play-card p-4 sm:p-5 ${tab === 'passage' ? '' : 'hidden lg:block'}`}>
      <p className="eyebrow mb-2 text-mist-500">Reading Passage {part.number}</p>
      <HtmlBlock html={part.passage_html} refCallback={passageRef} />
    </section>
    <section aria-label="Savollar" className={`rb-pane ${tab === 'questions' ? '' : 'hidden lg:block'}`}>
      <HtmlBlock html={part.questions_html} refCallback={questionsRef} />
    </section>
  </div>
}

function ResultCard({ result, test, onRetry }: { result: ReadingResult; test: ReadingTest; onRetry: () => void }) {
  const ratio = result.total ? result.correct / result.total : 0
  const mood: MascotMood = ratio >= 0.85 ? 'proud' : ratio >= 0.65 ? 'celebrate' : ratio >= 0.4 ? 'happy' : 'love'
  return <div className="play-card space-y-3 p-6 text-center">
    <Mascot mood={mood} size={100} className="mx-auto" />
    <p className="eyebrow text-mist-500">{test.label} · natija</p>
    <p className="text-6xl font-black tabular-nums text-mist-50">{result.correct}<span className="text-2xl text-mist-500">/{result.total}</span></p>
    {result.band != null && <p className="text-sm font-black text-brand-300">Taxminiy Reading band: {result.band.toFixed(1)}{test.kind === 'passage' && <span className="font-bold text-mist-500"> (bitta passage boʼyicha)</span>}</p>}
    <p className="text-xs font-bold text-mist-500">⏱️ {clock(result.duration_seconds)}{result.xp_awarded ? ` · +${result.xp_awarded} XP` : ''}</p>
    <div className="grid gap-3 pt-2 sm:grid-cols-2">
      <button type="button" className="play-btn" onClick={onRetry}>Qayta ishlash</button>
      <Link to="/practise/reading-tests" className="play-btn" data-tone="ghost">Boshqa testlar</Link>
    </div>
  </div>
}

function ReviewList({ result }: { result: ReadingResult }) {
  return <section className="space-y-2">
    <h2 className="text-lg font-black text-mist-50">Javoblar tahlili</h2>
    <ul className="space-y-2">
      {Object.entries(result.results).map(([number, row]) => <li key={number}>
        <details className="play-card group p-3" open={!row.correct}>
          <summary className="flex cursor-pointer list-none items-center gap-3">
            <span className={`grid size-8 shrink-0 place-items-center rounded-lg text-sm font-black text-white ${row.correct ? 'bg-[#58a700]' : 'bg-[#e03e3e]'}`}>{number}</span>
            <span className="min-w-0 flex-1 text-sm font-bold text-mist-100">
              {row.correct ? <>✓ {row.given}</> : <><span className="text-danger-400 line-through">{row.given || 'javob yoʼq'}</span> → <span className="text-ok-400">{row.expected}</span></>}
            </span>
            {row.explanation?.why && <span aria-hidden="true" className="text-xs text-mist-500 transition group-open:rotate-180">▾</span>}
          </summary>
          {row.explanation && (row.explanation.why || row.explanation.evidence) && <div className="mt-2 space-y-1.5 border-t border-line/15 pt-2 text-sm leading-relaxed">
            {row.explanation.location && <p className="text-[11px] font-black uppercase tracking-wide text-mist-500">📍 {row.explanation.location}</p>}
            {row.explanation.evidence && <p className="rounded-lg bg-brand-500/10 px-2 py-1 italic text-mist-200">“{row.explanation.evidence}”</p>}
            {row.explanation.why && <p className="text-mist-300">{row.explanation.why}</p>}
            {row.explanation.others && <p className="text-xs text-mist-500">{row.explanation.others}</p>}
          </div>}
        </details>
      </li>)}
    </ul>
  </section>
}

function Exam({ test, initialResult }: { test: ReadingTest; initialResult: ReadingResult | null }) {
  const navigate = useNavigate()
  const [draft, setDraft] = useState<Draft>(() => loadDraft(test.id) ?? { attempt: attemptId(), answers: {}, startedAt: Date.now() })
  const [partIndex, setPartIndex] = useState(0)
  const [tab, setTab] = useState<'passage' | 'questions'>('passage')
  const [result, setResult] = useState<ReadingResult | null>(initialResult)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [now, setNow] = useState(() => Date.now())
  const panes = useRef<{ passage: HTMLDivElement | null; questions: HTMLDivElement | null }>({ passage: null, questions: null })
  const submitted = useRef(false)
  const part = test.parts[partIndex]!
  const limit = test.minutes * 60
  const elapsed = Math.floor((now - draft.startedAt) / 1000)
  const left = limit - elapsed

  useEffect(() => { if (!result) saveDraft(test.id, draft) }, [draft, result, test.id])
  useEffect(() => {
    if (result) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [result])

  const onAnswer = useCallback((name: string, root: HTMLElement) => {
    const value = readField(root, name)
    setDraft(current => {
      const answers = { ...current.answers }
      if (value == null) delete answers[keyOf(name)]
      else answers[keyOf(name)] = value
      return { ...current, answers }
    })
  }, [])
  const register = useCallback((kind: 'passage' | 'questions', node: HTMLDivElement | null) => { panes.current[kind] = node }, [])

  const answered = useMemo(() => {
    const set = new Set<string>()
    for (const [key, value] of Object.entries(draft.answers)) {
      const numbers = numbersOf(key)
      const count = Array.isArray(value) ? value.length : 1
      numbers.slice(0, count).forEach(n => set.add(n))
    }
    return set
  }, [draft.answers])

  const submit = useCallback(async () => {
    if (sending || result) return
    submitted.current = true
    setSending(true); setError(null)
    try {
      const graded = await readingBankApi.submit(test.id, draft.attempt, draft.answers, Math.min(elapsed, 6 * 3600))
      setResult(graded)
      saveDraft(test.id, null)
      celebrate('complete')
      if (graded.xp_awarded) toast(`+${graded.xp_awarded} XP`, 'success', '⚡')
      notifyProgress()
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (caught) {
      submitted.current = false
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally { setSending(false) }
  }, [draft, elapsed, result, sending, test.id])

  useEffect(() => {
    if (!result && left <= 0 && !submitted.current) {
      toast('Vaqt tugadi — javoblaringiz tekshirilmoqda', 'info', '⏰')
      void submit()
    }
  }, [left, result, submit])

  function confirmSubmit() {
    const missing = test.question_count - answered.size
    if (missing > 0 && !window.confirm(`${missing} ta savol javobsiz qoldi. Baribir tekshirilsinmi?`)) return
    void submit()
  }

  function jump(number: string) {
    const index = test.parts.findIndex(p => p.questions.includes(Number(number)))
    const go = () => {
      for (const kind of ['questions', 'passage'] as const) {
        const root = panes.current[kind]
        const field = root?.querySelector<HTMLElement>(`[name="q${number}"], [name^="q${number}_"], [name*="_${number}_"], [name$="_${number}"]`)
        if (!field) continue
        setTab(kind)
        const target = field.closest('.question, label, p, li, td') as HTMLElement ?? field
        requestAnimationFrame(() => {
          target.scrollIntoView({ behavior: 'smooth', block: 'center' })
          target.classList.remove('rb-flash'); void target.offsetWidth; target.classList.add('rb-flash')
          if (field instanceof HTMLInputElement && field.type === 'text' && !result) field.focus({ preventScroll: true })
        })
        return
      }
    }
    if (index >= 0 && index !== partIndex) { setPartIndex(index); setTimeout(go, 60) } else go()
  }

  function restart() {
    saveDraft(test.id, null)
    setDraft({ attempt: attemptId(), answers: {}, startedAt: Date.now() })
    setResult(null); setPartIndex(0); setTab('passage'); setNow(Date.now())
    submitted.current = false
    navigate(`/practise/reading-tests/${test.id}`, { replace: true })
    window.scrollTo({ top: 0 })
  }

  const numbers = part.questions.map(String)
  const navigator = (mobile: boolean) => mobile
    ? createPortal(<nav aria-label="Savollar (mobil)" className="fixed inset-x-0 bottom-[calc(4.6rem+env(safe-area-inset-bottom))] z-30 border-t border-line/15 bg-ink-950/95 px-3 py-2 backdrop-blur lg:hidden">
      <div className="mx-auto flex max-w-7xl gap-1.5 overflow-x-auto pb-1">
        {numbers.map(number => {
          const row = result?.results[number]
          const tone = row ? (row.correct ? 'bg-[#58a700] text-white border-transparent' : 'bg-[#e03e3e] text-white border-transparent')
            : answered.has(number) ? 'bg-[#1cb0f6] text-white border-transparent' : 'border-line/25 text-mist-300'
          return <button key={number} type="button" onClick={() => jump(number)} aria-label={`${number}-savol`}
            className={`grid size-9 shrink-0 place-items-center rounded-xl border-2 text-sm font-black tabular-nums ${tone}`}>{number}</button>
        })}
      </div>
    </nav>, document.body)
    : <nav aria-label="Savollar" className="hidden rounded-2xl border-2 border-line/15 px-3 py-2 lg:block">
      <div className="mx-auto flex max-w-7xl gap-1.5 overflow-x-auto pb-1">
        {numbers.map(number => {
          const row = result?.results[number]
          const tone = row ? (row.correct ? 'bg-[#58a700] text-white border-transparent' : 'bg-[#e03e3e] text-white border-transparent')
            : answered.has(number) ? 'bg-[#1cb0f6] text-white border-transparent' : 'border-line/25 text-mist-300'
          return <button key={number} type="button" onClick={() => jump(number)} aria-label={`${number}-savol`}
            className={`grid size-9 shrink-0 place-items-center rounded-xl border-2 text-sm font-black tabular-nums ${tone}`}>{number}</button>
        })}
      </div>
    </nav>
  const low = !result && left < 5 * 60
  return <><div className="animate-rise mx-auto max-w-7xl space-y-4 pb-40 lg:pb-10">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <Link to="/practise/reading-tests" className="text-sm font-bold text-mist-500 hover:text-mist-300">← Testlar</Link>
        <h1 className="truncate text-xl font-black text-mist-50">{test.label}</h1>
        <Source test={test} />
      </div>
      {!result && <div className="flex items-center gap-2">
        <span className={`play-chip tabular-nums ${low ? 'text-danger-400' : ''}`} role="timer" aria-label="Qolgan vaqt">⏱️ {clock(left)}</span>
        <button type="button" className="play-btn !px-4 !py-2.5" onClick={confirmSubmit} disabled={sending}>{sending ? 'Tekshirilmoqda…' : 'Tekshirish'}</button>
      </div>}
    </div>

    {error && <ErrorBox message={error} onRetry={() => void submit()} />}
    {result && <><ResultCard result={result} test={test} onRetry={restart} /><ReviewList result={result} /></>}

    {test.parts.length > 1 && <div role="tablist" aria-label="Passagelar" className="grid grid-cols-3 gap-2">
      {test.parts.map((item, index) => <button key={item.number} type="button" role="tab" aria-selected={index === partIndex}
        onClick={() => { setPartIndex(index); setTab('passage'); window.scrollTo({ top: 0 }) }}
        className={`rounded-2xl border-2 px-3 py-2 text-left transition ${index === partIndex ? 'border-brand-400 bg-brand-500/12' : 'border-line/15 hover:border-brand-400/50'}`}>
        <span className="block text-xs font-black text-mist-50">Passage {item.number}</span>
        <span className="block truncate text-[11px] font-bold text-mist-500">{item.title}</span>
      </button>)}
    </div>}

    <div className="grid grid-cols-2 gap-2 lg:hidden" role="tablist" aria-label="Koʼrinish">
      {(['passage', 'questions'] as const).map(kind => <button key={kind} type="button" role="tab" aria-selected={tab === kind} onClick={() => setTab(kind)}
        className={`rounded-xl border-2 py-2 text-sm font-black ${tab === kind ? 'border-brand-400 bg-brand-500/12 text-mist-50' : 'border-line/15 text-mist-400'}`}>
        {kind === 'passage' ? '📖 Matn' : `✍️ Savollar ${numbers.filter(n => answered.has(n)).length}/${numbers.length}`}
      </button>)}
    </div>

    {navigator(false)}
    <PartPanes key={`${part.number}-${result?.id ?? 'live'}`} part={part} answers={draft.answers} review={result} onAnswer={onAnswer} tab={tab} register={register} />
  </div>
  {navigator(true)}
  </>
}

export function ReadingTestPage() {
  const { id = '' } = useParams()
  const state = useAsync(async () => {
    const test = await readingBankApi.test(id)
    // Opening a finished test without a draft shows its last result.
    const last = !loadDraft(id) && test.last_attempt_id ? await readingBankApi.attempt(test.last_attempt_id).catch(() => null) : null
    return { test, last }
  }, [id])
  if (state.state.kind === 'loading') return <div className="mx-auto max-w-7xl space-y-3"><Skeleton className="h-12 rounded-2xl" /><Skeleton className="h-[60vh] rounded-2xl" /></div>
  if (state.state.kind === 'error') return <ErrorBox message={state.state.message} onRetry={state.reload} />
  return <Exam key={id} test={state.state.data.test} initialResult={state.state.data.last} />
}
