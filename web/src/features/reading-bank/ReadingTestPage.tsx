import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { celebrate, notifyProgress, toast } from '../../components/feedback.tsx'
import { ErrorBox, Skeleton } from '../../components/ui.tsx'
import { Mascot, type MascotMood } from '../../components/mascot/Mascot.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { attemptId } from '../gamification/MistakesPage.tsx'
import { extrasApi } from '../reading-extras/extras-api.ts'
import { readingBankApi, type Answers, type ReadingResult, type ReadingTest } from './reading-bank-api.ts'
import { clock, keyOf, numbersOf, PartPanes, ReviewList, SourceLine } from './ReadingPanes.tsx'
import { LookedUpWords } from './LookedUpWords.tsx'
import '../shared/play.css'
import './reading-bank.css'

const DRAFT = (id: string) => `rb-draft:${id}`
const MAX_WORDS = 40

interface Draft { attempt: string; answers: Answers; startedAt: number; words?: string[] }
/** Where the test was opened from: a friend's challenge link or the weekly championship. */
interface Context { challenge: string | null; weekly: boolean }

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

function ResultCard({ result, test, context, onRetry }: { result: ReadingResult; test: ReadingTest; context: Context; onRetry: () => void }) {
  const navigate = useNavigate()
  const [challenging, setChallenging] = useState(false)
  const ratio = result.total ? result.correct / result.total : 0
  const mood: MascotMood = ratio >= 0.85 ? 'proud' : ratio >= 0.65 ? 'celebrate' : ratio >= 0.4 ? 'happy' : 'love'

  async function challenge() {
    setChallenging(true)
    try {
      const created = await extrasApi.createChallenge(result.id)
      navigate(`/practise/reading-challenge/${created.id}`)
    } catch (caught) {
      toast(caught instanceof Error ? caught.message : String(caught), 'error')
      setChallenging(false)
    }
  }

  return <div className="play-card space-y-3 p-6 text-center">
    <Mascot mood={mood} size={100} className="mx-auto" />
    <p className="eyebrow text-mist-500">{test.label} · natija</p>
    <p className="text-6xl font-black tabular-nums text-mist-50">{result.correct}<span className="text-2xl text-mist-500">/{result.total}</span></p>
    {result.band != null && <p className="text-sm font-black text-brand-300">Taxminiy Reading band: {result.band.toFixed(1)}{test.kind === 'passage' && <span className="font-bold text-mist-500"> (bitta passage boʼyicha)</span>}</p>}
    <p className="text-xs font-bold text-mist-500">⏱️ {clock(result.duration_seconds)}{result.xp_awarded ? ` · +${result.xp_awarded} XP` : ''}</p>
    {context.challenge && <Link to={`/practise/reading-challenge/${context.challenge}`} className="play-btn w-full" data-tone="brand">⚔️ Natijani solishtirish</Link>}
    {context.weekly && <Link to="/practise/reading-weekly" className="play-btn w-full" data-tone="brand">🏆 Chempionat jadvali</Link>}
    <div className="grid gap-3 pt-2 sm:grid-cols-2">
      <button type="button" className="play-btn" onClick={onRetry}>Qayta ishlash</button>
      <Link to="/practise/reading-tests" className="play-btn" data-tone="ghost">Boshqa testlar</Link>
    </div>
    {!context.challenge && <button type="button" onClick={() => void challenge()} disabled={challenging}
      className="text-sm font-black text-brand-300 hover:text-brand-200 disabled:opacity-60">
      {challenging ? 'Chaqiruv tayyorlanmoqda…' : '⚔️ Doʼstni shu testga chaqirish →'}
    </button>}
  </div>
}

function Exam({ test, initialResult, context }: { test: ReadingTest; initialResult: ReadingResult | null; context: Context }) {
  const navigate = useNavigate()
  const [draft, setDraft] = useState<Draft>(() => loadDraft(test.id) ?? { attempt: attemptId(), answers: {}, startedAt: Date.now() })
  const [partIndex, setPartIndex] = useState(0)
  const [tab, setTab] = useState<'passage' | 'questions'>('passage')
  const [result, setResult] = useState<ReadingResult | null>(initialResult)
  const [lookedUp, setLookedUp] = useState<string[]>([])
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

  const onAnswer = useCallback((name: string, value: string | string[] | null) => {
    setDraft(current => {
      const answers = { ...current.answers }
      if (value == null) delete answers[keyOf(name)]
      else answers[keyOf(name)] = value
      return { ...current, answers }
    })
  }, [])
  const onLookup = useCallback((word: string) => {
    setDraft(current => {
      const words = current.words ?? []
      return words.includes(word) || words.length >= MAX_WORDS ? current : { ...current, words: [...words, word] }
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
      setLookedUp(draft.words ?? [])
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
    setResult(null); setLookedUp([]); setPartIndex(0); setTab('passage'); setNow(Date.now())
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
        <SourceLine name={test.source_name} url={test.source_url} />
      </div>
      {!result && <div className="flex items-center gap-2">
        <span className={`play-chip tabular-nums ${low ? 'text-danger-400' : ''}`} role="timer" aria-label="Qolgan vaqt">⏱️ {clock(left)}</span>
        <button type="button" className="play-btn !px-4 !py-2.5" onClick={confirmSubmit} disabled={sending}>{sending ? 'Tekshirilmoqda…' : 'Tekshirish'}</button>
      </div>}
    </div>

    {!result && (context.challenge || context.weekly) && <p className="play-chip w-fit">{context.challenge ? '⚔️ Doʼstingiz chaqiruvi: birinchi urinish hisoblanadi' : '🏆 Haftalik chempionat: haftadagi birinchi urinish hisoblanadi'}</p>}
    {error && <ErrorBox message={error} onRetry={() => void submit()} />}
    {result && <><ResultCard result={result} test={test} context={context} onRetry={restart} />
      {lookedUp.length > 0 && <LookedUpWords words={lookedUp} topic={test.title} />}
      <ReviewList results={result.results} /></>}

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
    <PartPanes key={`${part.number}-${result?.id ?? 'live'}`} part={part} answers={draft.answers} review={result} onAnswer={onAnswer}
      tab={tab} register={register} onLookup={onLookup} topic={part.title} />
  </div>
  {navigator(true)}
  </>
}

export function ReadingTestPage() {
  const { id = '' } = useParams()
  const [params] = useSearchParams()
  const challenge = params.get('challenge')
  const weekly = params.has('weekly')
  const context = useMemo<Context>(() => ({ challenge, weekly }), [challenge, weekly])
  const state = useAsync(async () => {
    const test = await readingBankApi.test(id)
    // Opening a finished test without a draft shows its last result; a challenge or the
    // championship always starts a fresh attempt.
    const fresh = context.challenge || context.weekly
    const last = !fresh && !loadDraft(id) && test.last_attempt_id ? await readingBankApi.attempt(test.last_attempt_id).catch(() => null) : null
    return { test, last }
  }, [id, context])
  if (state.state.kind === 'loading') return <div className="mx-auto max-w-7xl space-y-3"><Skeleton className="h-12 rounded-2xl" /><Skeleton className="h-[60vh] rounded-2xl" /></div>
  if (state.state.kind === 'error') return <ErrorBox message={state.state.message} onRetry={state.reload} />
  return <Exam key={id} test={state.state.data.test} initialResult={state.state.data.last} context={context} />
}
