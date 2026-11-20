import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api, type MistakeItem, type MistakeResult } from '../../api/client.ts'
import { celebrate, notifyProgress, toast } from '../../components/feedback.tsx'
import { IconCheck, IconClose } from '../../components/icons.tsx'
import { Button, EmptyState, ErrorBox, Panel, Skeleton } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { useHaptics } from '../../hooks/useHaptics.ts'
import { formatAnswer, QuestionView } from '../quiz/QuestionView.tsx'

const SOURCES: Record<string, string> = {
  grammar: 'Grammar', reading: 'Reading', listening: 'Listening', vocabulary: 'Vocabulary', quiz: 'Test', writing: 'Writing', speaking: 'Speaking',
}

export function attemptId() {
  try { return crypto.randomUUID() } catch { return `${Date.now()}-${Math.random().toString(36).slice(2, 12)}` }
}

function hasValue(value: unknown) {
  if (value === null || value === undefined) return false
  if (typeof value === 'string') return value.trim() !== ''
  if (Array.isArray(value)) return value.length > 0
  if (typeof value === 'object') return Object.keys(value).length > 0
  return true
}

function Practice({ item, onAnswered, onNext }: {
  item: MistakeItem; onAnswered: (result: MistakeResult) => void; onNext: () => void
}) {
  const [value, setValue] = useState<unknown>(null)
  const [result, setResult] = useState<MistakeResult | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const attempt = useMemo(attemptId, [item.id])
  const haptics = useHaptics()

  async function check() {
    if (busy || result || !hasValue(value)) return
    setBusy(true); setError(null)
    try {
      const graded = await api.mistakes.answer(item.id, value, attempt)
      setResult(graded); onAnswered(graded)
      if (graded.correct) haptics.correct(); else haptics.wrong()
      if (graded.resolved) {
        celebrate('correct'); notifyProgress()
        toast('Daftardan chiqdi! +5 XP', 'success', '✅')
      } else if (!graded.correct) celebrate('wrong')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally { setBusy(false) }
  }

  const streak = result?.correct_streak ?? item.correct_streak
  return (
    <Panel className="space-y-5 p-5 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="rounded-full bg-mist-50/6 px-3 py-1 text-[11px] font-semibold text-mist-300">{SOURCES[item.source] ?? item.source}</span>
        <span className="flex items-center gap-1.5 text-[11px] text-mist-500" aria-label={`${streak} / ${item.needed} ketma-ket toʼgʼri`}>
          {Array.from({ length: item.needed }, (_, i) => <span key={i} className={`size-2.5 rounded-full ${i < streak ? 'bg-ok-400' : 'bg-mist-50/12'}`} />)}
          <span className="ml-1">{item.times_wrong}× xato qilingan</span>
        </span>
      </div>
      <p className="text-base font-medium leading-relaxed text-mist-50">{item.question.prompt}</p>
      <QuestionView question={item.question} value={value} onChange={setValue} disabled={busy || result !== null} />
      {error && <p role="alert" className="text-sm text-danger-400">{error}</p>}
      {result && (
        <div role="status" className={`space-y-2 rounded-2xl p-4 text-sm ${result.correct ? 'bg-ok-500/10' : 'bg-danger-500/10'}`}>
          <p className={`flex items-center gap-2 font-semibold ${result.correct ? 'text-ok-400' : 'text-danger-400'}`}>
            {result.correct ? <IconCheck className="size-4" /> : <IconClose className="size-4" />}
            {result.resolved ? 'Toʼgʼri — ikki marta ketma-ket! Bu savol daftardan chiqdi.' : result.correct ? 'Toʼgʼri! Yana bir marta toʼgʼri javob bering.' : 'Hali xato.'}
          </p>
          {!result.correct && <p className="text-mist-300">Toʼgʼri javob: <strong className="text-mist-50">{formatAnswer(result.answer)}</strong></p>}
          {result.explanation_uz && <p className="leading-relaxed text-mist-400">{result.explanation_uz}</p>}
        </div>
      )}
      <div className="flex flex-wrap gap-3">
        {!result
          ? <Button onClick={() => void check()} loading={busy} disabled={!hasValue(value)}>Tekshirish</Button>
          : <Button onClick={onNext}>Keyingi savol →</Button>}
      </div>
    </Panel>
  )
}

export function MistakesPage() {
  const notebook = useAsync(() => api.mistakes.list(), [])
  const [filter, setFilter] = useState<string | null>(null)
  const [index, setIndex] = useState(0)
  const [session, setSession] = useState({ answered: 0, correct: 0, resolved: 0 })

  if (notebook.state.kind === 'loading') return <div className="mx-auto max-w-2xl space-y-4"><Skeleton className="h-24 rounded-panel" /><Skeleton className="h-72 rounded-panel" /></div>
  if (notebook.state.kind === 'error') return <ErrorBox message={notebook.state.message} onRetry={notebook.reload} />
  const data = notebook.state.data
  const items = data.items.filter(item => !filter || item.source === filter)
  const item = items[index]

  function restart() { setIndex(0); notebook.reload() }

  return (
    <div className="animate-rise mx-auto max-w-2xl space-y-5">
      <Panel className="p-5 sm:p-6">
        <p className="eyebrow text-mist-500">Xatolar daftari</p>
        <h2 className="mt-1 text-2xl font-bold text-mist-50">{data.open} ta savol kutmoqda</h2>
        <p className="mt-1 text-sm text-mist-500">Testlarda xato qilingan savollar shu yerga tushadi. Ketma-ket 2 marta toʼgʼri javob bersangiz — daftardan chiqadi. Jami tuzatilgan: {data.resolved}.</p>
        {Object.keys(data.by_source).length > 1 && <div className="mt-4 flex flex-wrap gap-2">
          {[null, ...Object.keys(data.by_source)].map(source => (
            <button key={source ?? 'all'} type="button" onClick={() => { setFilter(source); setIndex(0) }}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${filter === source ? 'bg-brand-500 text-white' : 'bg-mist-50/6 text-mist-400 hover:text-mist-200'}`}>
              {source ? `${SOURCES[source] ?? source} · ${data.by_source[source]}` : `Hammasi · ${data.open}`}
            </button>
          ))}
        </div>}
        {session.answered > 0 && <p className="mt-4 text-xs text-mist-400">Bu mashgʼulot: {session.correct}/{session.answered} toʼgʼri · {session.resolved} ta daftardan chiqdi</p>}
      </Panel>

      {data.open === 0
        ? <EmptyState icon={<span className="text-2xl">📗</span>} title="Daftar boʼsh — ajoyib!"
            hint="Grammar, Reading yoki Listening testlarida xato qilsangiz, savollar shu yerda paydo boʼladi."
            action={<Link to="/practise" className="text-sm font-semibold text-brand-300">Mashq qilish →</Link>} />
        : item
          ? <Practice key={`${item.id}-${index}`} item={item}
              onAnswered={result => setSession(old => ({ answered: old.answered + 1, correct: old.correct + Number(result.correct), resolved: old.resolved + Number(result.resolved) }))}
              onNext={() => setIndex(old => old + 1)} />
          : <Panel className="space-y-4 p-6 text-center">
              <p className="text-3xl" aria-hidden="true">🎯</p>
              <p className="text-lg font-semibold text-mist-50">Bu aylana tugadi</p>
              <p className="text-sm text-mist-500">Hali chiqmagan savollarni yana bir marta takrorlang — ikkinchi toʼgʼri javob ularni daftardan chiqaradi.</p>
              <Button onClick={restart}>Yana takrorlash</Button>
            </Panel>}
    </div>
  )
}
