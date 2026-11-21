import { MascotBubble } from '../../components/mascot/Mascot.tsx'
import { useEffect, useRef, useState } from 'react'
import { api, type Difficulty, type ReadingGenerateResponse } from '../../api/client.ts'
import { Button, Chip, ErrorBox, Field, FIELD_CLASS, Loading, Panel, SectionTitle, Segmented } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { QuizCard } from '../quiz/QuizCard.tsx'
import { PassagePane } from './PassagePane.tsx'

type Source = 'ai' | 'cache' | 'url'
export function ReadingPage() {
  const profile = useAsync(() => api.onboarding.status(), [])
  const articles = useAsync(() => api.content.articles(20), [])
  const [difficulty, setDifficulty] = useState<Difficulty>('A1')
  const [source, setSource] = useState<Source>('ai')
  const [topic, setTopic] = useState('')
  const [url, setUrl] = useState('')
  const [count, setCount] = useState(5)
  const [exercise, setExercise] = useState<ReadingGenerateResponse | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  const request = useRef<AbortController | null>(null)
  useEffect(() => {
    if (profile.state.kind === 'ready' && ['A1', 'A2', 'B1', 'B2', 'C1'].includes(profile.state.data.level)) setDifficulty(profile.state.data.level as Difficulty)
  }, [profile.state])
  useEffect(() => () => request.current?.abort(), [])
  async function generate(selectedUrl = url) {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    setBusy(true); setError(null)
    try {
      const next = await api.content.readingGenerate({ source, topic: topic.trim() || 'Everyday life, learning and the world',
        url: source === 'ai' ? null : selectedUrl.trim() || null, difficulty, num_questions: count, force_refresh: false }, controller.signal)
      if (controller.signal.aborted) return
      setExercise(next); setVersion(value => value + 1)
    } catch (caught) { if (!controller.signal.aborted) setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { if (!controller.signal.aborted) setBusy(false) }
  }
  const cached = articles.state.kind === 'ready' ? articles.state.data : []
  return <div className="animate-rise space-y-5">
    <Panel className="space-y-5 p-5 sm:p-6">
      <MascotBubble mood="read" size={64}><p className="font-semibold">Avval savollarni oʼqing, keyin matndan kalit soʼzlarni qidiring.</p></MascotBubble>
      <SectionTitle title="Reading: o‘qing va tushuning" subtitle="AI darajangizga mos original matn va savollar yaratadi. Tashqi saytdan maqola qidirishingiz shart emas." />
      <Segmented value={source} onChange={value => { setSource(value); setUrl('') }} disabled={busy} options={[{ value: 'ai', label: 'AI bilan yangi matn' }, { value: 'cache', label: 'Saqlangan maqola' }, { value: 'url', label: 'Maqola havolasi' }]} />
      {source === 'ai' && <Field label="Mavzu (ixtiyoriy)"><input disabled={busy} value={topic} maxLength={200} onChange={e => setTopic(e.target.value)} placeholder="Masalan: travel, technology, daily life" className={FIELD_CLASS} /></Field>}
      {source === 'url' && <Field label="IELTS Extremes maqolasi havolasi" hint="Matn sahifasini kiriting, javoblar kaliti sahifasini emas."><input type="url" disabled={busy} value={url} onChange={e => setUrl(e.target.value)} placeholder="https://www.ieltsextremes.com/..." className={FIELD_CLASS} /></Field>}
      {source === 'cache' && <div className="space-y-3">{articles.state.kind === 'loading' ? <Loading label="Saqlangan maqolalar yuklanmoqda…" /> : articles.state.kind === 'error' ? <ErrorBox message={articles.state.message} onRetry={articles.reload} /> : cached.length ? <Field label="Maqola"><select value={url} disabled={busy} onChange={e => setUrl(e.target.value)} className={FIELD_CLASS}><option value="">Tasodifiy maqola</option>{cached.map(article => <option key={article.id} value={article.url}>{article.title} · {article.word_count} so‘z</option>)}</select></Field> : <p className="text-sm text-mist-500">Saqlangan maqola yo‘q. “AI bilan yangi matn” orqali darhol mashq boshlang.</p>}</div>}
      <div className="flex flex-wrap items-end gap-5"><div className="space-y-2"><p className="text-xs text-mist-400">Daraja</p><Segmented value={difficulty} onChange={setDifficulty} disabled={busy} options={(['A1', 'A2', 'B1', 'B2', 'C1'] as const).map(value => ({ value, label: value }))} /></div><Field label="Savollar soni"><select value={count} disabled={busy} onChange={e => setCount(Number(e.target.value))} className={FIELD_CLASS}>{[3, 5, 7, 10, 13].map(value => <option key={value} value={value}>{value} ta</option>)}</select></Field></div>
      <Button loading={busy} disabled={source === 'url' && !url.trim() || source === 'cache' && !cached.length} onClick={() => void generate()}>{exercise ? 'Yangi mashq tuzish' : 'Mashqni boshlash'}</Button>
      {busy && <p role="status" className="text-sm text-mist-500">AI matn va {count} ta savolni tayyorlamoqda. Tayyor bo‘lgach, matn va savollar birga ochiladi.</p>}
      {error && <ErrorBox message={error} onRetry={() => void generate()} />}
    </Panel>
    {exercise && <div key={version} className={busy ? 'pointer-events-none space-y-4 opacity-50' : 'space-y-4'} aria-busy={busy}>
      <div className="flex flex-wrap items-center gap-3"><h2 className="text-lg font-semibold text-mist-50">{exercise.title}</h2><Chip tone="accent">{exercise.difficulty}</Chip><span className="text-xs text-mist-500">{exercise.word_count} so‘z · {exercise.source === 'ai' ? 'AI yaratgan original matn' : 'Maqola asosida'}</span></div>
      <div className="grid items-start gap-5 lg:grid-cols-2"><PassagePane title={exercise.title} passage={exercise.passage} difficulty={exercise.difficulty} /><div>{exercise.test ? <QuizCard payload={exercise.test} hintContext={{ mode: 'reading', passage: exercise.passage, passageTitle: exercise.title }} /> : <ErrorBox message="Savollar to‘liq tuzilmadi. Yangi mashq tuzing." onRetry={() => void generate()} />}</div></div>
    </div>}
  </div>
}
