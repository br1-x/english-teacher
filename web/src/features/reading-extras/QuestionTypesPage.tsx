import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { celebrate, notifyProgress, toast } from '../../components/feedback.tsx'
import { ErrorBox, Skeleton } from '../../components/ui.tsx'
import { Mascot, MascotBubble, type MascotMood } from '../../components/mascot/Mascot.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { attemptId } from '../gamification/MistakesPage.tsx'
import type { Answers } from '../reading-bank/reading-bank-api.ts'
import { keyOf, numbersOf, PartPanes, ReviewList, SourceLine } from '../reading-bank/ReadingPanes.tsx'
import { extrasApi, type Drill, type DrillKind, type DrillResult } from './extras-api.ts'
import '../shared/play.css'

/** Uzbek explanation and the key strategy for each IELTS Reading question type. */
const KIND_INFO: Record<DrillKind, { emoji: string; color: string; hint: string; tip: string }> = {
  tfng: { emoji: '✅', color: '#398401', hint: 'Matn maʼlumotiga mos keladimi?',
    tip: 'FALSE — matn aksini aytadi; NOT GIVEN — matnda bu haqda umuman maʼlumot yoʼq. Kalit soʼzlarning sinonimini qidiring.' },
  ynng: { emoji: '✍️', color: '#2b70c9', hint: 'Muallif fikriga mos keladimi?',
    tip: 'Bu yerda faktlar emas, muallifning fikri soʼraladi. “I believe”, “arguably”, “it is clear that” kabi iboralarga eʼtibor bering.' },
  headings: { emoji: '📰', color: '#aa6400', hint: 'Har bir paragrafga sarlavha',
    tip: 'Paragrafning birinchi va oxirgi gapini oʼqing — asosiy gʼoya odatda shu yerda. Bitta soʼz mos kelgani uchun tanlamang.' },
  multiple_choice: { emoji: '🔤', color: '#945db7', hint: 'A, B, C yoki D',
    tip: 'Avval savolni oʼqing, javobni matndan toping, keyin variantlarni solishtiring. Matndagi soʼz aynan takrorlangan variant koʼpincha tuzoq.' },
  gap_fill: { emoji: '📝', color: '#137cae', hint: 'Summary, notes, jadval',
    tip: 'Soʼz chegarasiga (ONE WORD / NO MORE THAN TWO WORDS) qatʼiy rioya qiling va soʼzni matndan aynan koʼchiring — imlo muhim.' },
  matching_information: { emoji: '🔬', color: '#008565', hint: 'Qaysi paragrafda?',
    tip: 'Savollar matn tartibida emas. Har bir maʼlumotning turini (misol, sabab, taqqoslash) aniqlang va scanning qiling.' },
  matching_features: { emoji: '🤝', color: '#d33e3e', hint: 'Fikrni egasiga moslang',
    tip: 'Avval matndagi barcha ismlarni belgilang, keyin har bir ism atrofidagi fikrni savol bilan solishtiring.' },
  sentence_endings: { emoji: '➡️', color: '#1b8fb8', hint: 'Gapning davomini toping',
    tip: 'Grammatik moslik birinchi filtr: gap boshi va oxiri birga toʼgʼri gap hosil qilishi kerak. Keyin maʼnoni matndan tekshiring.' },
  short_answer: { emoji: '❓', color: '#aa598b', hint: 'Qisqa javob',
    tip: 'Savoldagi soʼroq soʼziga qarang (who, when, how many) va javobni matndan soʼz chegarasi ichida koʼchiring.' },
}

export function QuestionTypesPage() {
  const list = useAsync(() => extrasApi.drillKinds(), [])
  return <div className="animate-rise mx-auto max-w-3xl space-y-5 pb-10">
    <MascotBubble mood="thinking" size={88}>
      <p className="text-lg font-black text-mist-50">Savol turlari boʼyicha mashq</p>
      <p className="mt-1 text-sm font-semibold text-mist-400">Bitta savol turini tanlang: real testdan bitta savollar guruhi va uning matni. Qisqa, tez va aniq — zaif turingizni mustahkamlang.</p>
    </MascotBubble>
    {list.state.kind === 'loading' && <div className="grid gap-3 sm:grid-cols-2">{[0, 1, 2, 3].map(i => <Skeleton key={i} className="h-28 rounded-2xl" />)}</div>}
    {list.state.kind === 'error' && <ErrorBox message={list.state.message} onRetry={list.reload} />}
    {list.state.kind === 'ready' && list.state.data.kinds.length === 0 && <p className="play-card p-6 text-center text-sm font-bold text-mist-400">Hozircha Reading testlari yuklanmagan.</p>}
    {list.state.kind === 'ready' && <ul className="grid gap-3 sm:grid-cols-2">
      {list.state.data.kinds.map((item, index) => {
        const info = KIND_INFO[item.kind]
        const accuracy = item.total ? Math.round(item.correct / item.total * 100) : null
        return <li key={item.kind}>
          <Link to={`/practise/question-types/${item.kind}`} className="play-card play-pop flex h-full items-center gap-3 p-4 transition hover:-translate-y-0.5"
            style={{ animationDelay: `${index * 50}ms` }}>
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl text-2xl text-white shadow-[0_4px_0_rgb(0_0_0/.2)]" style={{ background: info.color }} aria-hidden="true">{info.emoji}</span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-black text-mist-50">{item.label}</span>
              <span className="block text-xs font-semibold text-mist-400">{info.hint}</span>
              <span className="mt-1.5 block h-2 overflow-hidden rounded-full bg-mist-50/8" aria-hidden="true">
                <span className="block h-full rounded-full" style={{ width: `${Math.min(100, item.done / Math.max(1, item.drills) * 100)}%`, background: info.color }} />
              </span>
              <span className="mt-1 block text-[11px] font-bold text-mist-500">{item.done}/{item.drills} mashq{accuracy != null ? ` · ${accuracy}% toʼgʼri` : ''}</span>
            </span>
          </Link>
        </li>
      })}
    </ul>}
    <Link to="/learn/reading" className="block text-center text-xs font-bold text-mist-500">Har bir savol turi haqida batafsil — Reading qoʼllanma →</Link>
  </div>
}

/** Drills translate tapped words but, unlike a full test, keep no word list. */
const lookupOnly = () => undefined

function DrillResultCard({ result, streak, onNext, loading }: { result: DrillResult; streak: number; onNext: () => void; loading: boolean }) {
  const ratio = result.total ? result.correct / result.total : 0
  const mood: MascotMood = ratio === 1 ? 'proud' : ratio >= 0.6 ? 'celebrate' : ratio > 0 ? 'happy' : 'love'
  return <div className="play-card space-y-3 p-6 text-center">
    <Mascot mood={mood} size={96} className="mx-auto" />
    <p className="text-5xl font-black tabular-nums text-mist-50">{result.correct}<span className="text-2xl text-mist-500">/{result.total}</span></p>
    <p className="text-sm font-black text-brand-300">{ratio === 1 ? 'Mukammal! Hammasi toʼgʼri' : ratio >= 0.6 ? 'Yaxshi natija!' : 'Tahlilni oʼqing — keyingisida osonroq boʼladi'}</p>
    <p className="text-xs font-bold text-mist-500">🔥 Bu sessiyada {streak} ta mashq{result.xp_awarded ? ` · +${result.xp_awarded} XP` : ''}</p>
    <button type="button" className="play-btn w-full" onClick={onNext} disabled={loading}>{loading ? 'Yuklanmoqda…' : 'Keyingi mashq →'}</button>
  </div>
}

export function DrillPage() {
  const { kind = 'tfng' } = useParams() as { kind: DrillKind }
  const info = KIND_INFO[kind]
  const [drill, setDrill] = useState<Drill | null>(null)
  const [answers, setAnswers] = useState<Answers>({})
  const [attempt, setAttempt] = useState(attemptId)
  const [startedAt, setStartedAt] = useState(() => Date.now())
  const [result, setResult] = useState<DrillResult | null>(null)
  const [tab, setTab] = useState<'passage' | 'questions'>('questions')
  const [streak, setStreak] = useState(0)
  const [loading, setLoading] = useState(true)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async (exclude?: string) => {
    setLoading(true); setError(null)
    try {
      const next = await extrasApi.nextDrill(kind, exclude)
      setDrill(next); setAnswers({}); setResult(null); setAttempt(attemptId()); setStartedAt(Date.now()); setTab('questions')
      window.scrollTo({ top: 0 })
    } catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setLoading(false) }
  }, [kind])
  useEffect(() => { void load() }, [load])

  const onAnswer = useCallback((name: string, value: string | string[] | null) => {
    setAnswers(current => {
      const next = { ...current }
      if (value == null) delete next[keyOf(name)]
      else next[keyOf(name)] = value
      return next
    })
  }, [])

  const answered = useMemo(() => Object.entries(answers)
    .reduce((sum, [key, value]) => sum + Math.min(numbersOf(key).length, Array.isArray(value) ? value.length : 1), 0), [answers])

  async function submit() {
    if (!drill || sending) return
    setSending(true); setError(null)
    try {
      const graded = await extrasApi.submitDrill(drill.id, attempt, answers, Math.round((Date.now() - startedAt) / 1000))
      setResult(graded); setStreak(old => old + 1)
      celebrate(graded.correct === graded.total ? 'achievement' : 'complete')
      if (graded.xp_awarded) toast(`+${graded.xp_awarded} XP`, 'success', '⚡')
      notifyProgress()
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setSending(false) }
  }

  if (!info) return <ErrorBox message="Bunday savol turi yoʼq." />
  if (loading && !drill) return <div className="mx-auto max-w-7xl space-y-3"><Skeleton className="h-24 rounded-2xl" /><Skeleton className="h-[50vh] rounded-2xl" /></div>
  if (!drill) return <ErrorBox message={error ?? 'Mashq topilmadi.'} onRetry={() => void load()} />

  const total = drill.questions.length
  return <div className="animate-rise mx-auto max-w-7xl space-y-4 pb-32 lg:pb-10">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl text-xl text-white" style={{ background: info.color }} aria-hidden="true">{info.emoji}</span>
        <div className="min-w-0">
          <Link to="/practise/question-types" className="text-xs font-bold text-mist-500 hover:text-mist-300">← Savol turlari</Link>
          <h1 className="truncate text-lg font-black text-mist-50">{drill.kind_label}</h1>
          <p className="truncate text-xs font-bold text-mist-500">{drill.test_label} · {drill.title} · {total} savol</p>
        </div>
      </div>
      {!result && <button type="button" className="play-btn !px-5 !py-2.5" onClick={() => void submit()} disabled={sending || answered === 0}>
        {sending ? 'Tekshirilmoqda…' : `Tekshirish ${answered}/${total}`}
      </button>}
    </div>

    {!result && <details className="play-card p-3" open={streak === 0}>
      <summary className="cursor-pointer text-sm font-black text-mist-100">💡 Strategiya</summary>
      <p className="mt-2 text-sm leading-relaxed text-mist-300">{info.tip}</p>
    </details>}
    {error && <ErrorBox message={error} onRetry={() => void submit()} />}
    {result && <><DrillResultCard result={result} streak={streak} loading={loading} onNext={() => void load(drill.id)} /><ReviewList results={result.results} /></>}

    <div className="grid grid-cols-2 gap-2 lg:hidden" role="tablist" aria-label="Koʼrinish">
      {(['questions', 'passage'] as const).map(item => <button key={item} type="button" role="tab" aria-selected={tab === item} onClick={() => setTab(item)}
        className={`rounded-xl border-2 py-2 text-sm font-black ${tab === item ? 'border-brand-400 bg-brand-500/12 text-mist-50' : 'border-line/15 text-mist-400'}`}>
        {item === 'passage' ? '📖 Matn' : `✍️ Savollar ${answered}/${total}`}
      </button>)}
    </div>
    <PartPanes key={`${drill.id}-${result?.id ?? 'live'}`} part={{ number: drill.part, passage_html: drill.passage_html, questions_html: drill.questions_html }}
      answers={answers} review={result} onAnswer={onAnswer} tab={tab} onLookup={lookupOnly} topic={drill.title} />
    <SourceLine name={drill.source_name} url={drill.source_url} />
  </div>
}
