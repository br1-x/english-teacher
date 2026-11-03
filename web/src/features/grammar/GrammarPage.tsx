import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api, type Difficulty, type GrammarCurriculum, type GrammarGrade, type GrammarLesson, type GrammarTopic } from '../../api/client.ts'
import { Button, Chip, ErrorBox, Loading, Panel, SectionTitle, Segmented } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { MessageText } from '../chat/MessageText.tsx'

export function GrammarPage() {
  const course = useAsync(() => api.grammar.curriculum(), [])
  if (course.state.kind === 'loading') return <Loading label="Grammatika yo‘l xaritasi yuklanmoqda…" />
  if (course.state.kind === 'error') return <ErrorBox message={course.state.message} onRetry={course.reload} />
  return <Course initial={course.state.data} />
}

function Course({ initial }: { initial: GrammarCurriculum }) {
  const [course, setCourse] = useState(initial)
  const [filter, setFilter] = useState<Difficulty | 'all'>('all')
  const [params, setParams] = useSearchParams()
  const topicId = params.get('topic')
  const selected = course.topics.find(topic => topic.id === topicId)
  const [lesson, setLesson] = useState<GrammarLesson | null>(null)
  const [phase, setPhase] = useState<'rule' | 'examples' | 'quiz'>('rule')
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [result, setResult] = useState<GrammarGrade | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const requestId = useRef(0)
  const lessonRef = useRef<HTMLDivElement>(null)
  const pending = course.topics.filter(topic => !topic.completed)
  const next = pending.find(topic => topic.id === course.next_topic_id) || pending.find(topic => topic.level === course.level) || pending[0]

  async function load(id: string, refresh = false) {
    const mine = ++requestId.current
    setLoading(true); setError(null); setLesson(null); setResult(null); setAnswers({}); setPhase('rule')
    try {
      const data = await api.grammar.lesson(id, refresh)
      if (mine === requestId.current) setLesson(data)
    } catch (caught) { if (mine === requestId.current) setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { if (mine === requestId.current) setLoading(false) }
  }
  useEffect(() => {
    if (topicId && course.topics.some(topic => topic.id === topicId)) void load(topicId)
    return () => { requestId.current += 1 }
    // Mavzu o‘zgargandagina dars ochiladi; natija kurs holatini alohida yangilaydi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topicId])
  function open(topic: GrammarTopic) {
    setParams({ topic: topic.id })
    setTimeout(() => lessonRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }
  async function grade() {
    if (!lesson || !selected || saving) return
    const id = requestId.current
    setSaving(true); setError(null)
    try {
      const feedback = await api.grammar.grade(selected.id, lesson.attempt_id, answers)
      if (id !== requestId.current) return
      setResult(feedback)
      setCourse(old => {
        const topics = old.topics.map(topic => topic.id === selected.id ? { ...topic,
          completed: topic.completed || feedback.completed, best_score: Math.max(topic.best_score, feedback.percent) } : topic)
        const nextTopic = topics.find(topic => !topic.completed && topic.order > selected.order)
          || topics.find(topic => !topic.completed)
        return { ...old, topics, completed: topics.filter(topic => topic.completed).length,
          next_topic_id: feedback.completed ? nextTopic?.id || null : selected.id }
      })
    } catch (caught) { if (id === requestId.current) setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setSaving(false) }
  }
  function topicList(topics: GrammarTopic[]) {
    return <ol className="grid gap-2 sm:grid-cols-2">{topics.map(topic => <li key={topic.id}><button disabled={saving} onClick={() => open(topic)} aria-current={selected?.id === topic.id ? 'step' : undefined} className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition hover:border-brand-400/40 ${selected?.id === topic.id ? 'border-brand-400 bg-brand-500/10' : 'border-line/10'}`}><span className="grid size-8 shrink-0 place-items-center rounded-lg bg-mist-50/5 text-xs text-mist-500">{topic.completed ? '✓' : topic.order + 1}</span><span className="min-w-0 flex-1"><span className="block text-sm text-mist-200">{topic.title}</span><span className="mt-1 block text-xs text-mist-500">{topic.level}{topic.best_score > 0 ? ` · Eng yaxshi natija: ${topic.best_score}%` : ''}</span></span></button></li>)}</ol>
  }
  return <div className="animate-rise space-y-6">
    <Panel className="space-y-4 p-5 sm:p-6"><SectionTitle title="Grammatika: qadam-baqadam" subtitle={`A1 dan C1 gacha ${course.total} ta mavzu. Qoida → misollar → sinov. Kamida 80% natija mavzuni yakunlaydi.`} /><div className="flex flex-wrap items-center justify-between gap-4"><span className="text-sm text-brand-200">{course.completed} / {course.total} mavzu o‘rganilgan</span>{next && <Button disabled={saving} onClick={() => open(next)}>Davom etish: {next.title}</Button>}</div><div className="h-2 overflow-hidden rounded-full bg-mist-50/5"><div className="h-full bg-brand-400 transition-all" style={{ width: `${course.completed / course.total * 100}%` }} /></div></Panel>
    <div ref={lessonRef} className="scroll-mt-5">
      {selected && <Panel className="space-y-5 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3"><div><Chip tone="brand">{selected.level}</Chip><h2 className="mt-3 text-xl font-semibold text-mist-50">{selected.title}</h2></div><Button disabled={loading || saving} variant="ghost" onClick={() => { setParams({}); setLesson(null) }}>Mavzular ro‘yxati</Button></div>
        {loading && <Loading label="AI qoida, misollar va tekshiruv savollarini tayyorlamoqda…" />}
        {error && <ErrorBox message={error} onRetry={!lesson ? () => void load(selected.id) : undefined} />}
        {lesson && <>
          <ol className="flex flex-wrap gap-2">{(['rule', 'examples', 'quiz'] as const).map((value, index) => <li key={value} aria-current={phase === value ? 'step' : undefined} className={`rounded-full px-3 py-1.5 text-xs ${phase === value ? 'bg-brand-600 text-white' : 'bg-mist-50/5 text-mist-500'}`}>{index + 1}. {value === 'rule' ? 'Qoida' : value === 'examples' ? 'Misollar' : 'Sinov'}</li>)}</ol>
          {phase === 'rule' && <div className="space-y-5"><MessageText text={lesson.rule_uz} /><Button onClick={() => setPhase('examples')}>Tushundim — misollar</Button></div>}
          {phase === 'examples' && <div className="space-y-4">{lesson.examples.map((example, index) => <p key={index} className="rounded-xl bg-brand-500/8 p-4 text-sm leading-relaxed text-mist-200">{example}</p>)}<div className="flex gap-3"><Button variant="outline" onClick={() => setPhase('rule')}>Qoidaga qaytish</Button><Button onClick={() => setPhase('quiz')}>5 savollik sinov</Button></div></div>}
          {phase === 'quiz' && <form className="space-y-6" onSubmit={event => { event.preventDefault(); void grade() }}>
            {lesson.questions.map((question, index) => {
              const feedback = result?.details.find(item => item.id === question.id)
              return <fieldset key={question.id} disabled={saving || Boolean(result)} className="space-y-3 rounded-xl border border-line/10 p-4"><legend className="px-2 text-sm text-mist-100">{index + 1}. {question.prompt}</legend>{question.options.map(option => <label key={option} className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm ${answers[String(question.id)] === option ? 'border-brand-400/50 bg-brand-500/10 text-mist-100' : 'border-line/10 text-mist-400'}`}><input type="radio" name={String(question.id)} value={option} checked={answers[String(question.id)] === option} onChange={() => setAnswers(old => ({ ...old, [String(question.id)]: option }))} className="mt-0.5 accent-brand-500" /><span>{option}</span></label>)}{feedback && <div className={`rounded-xl p-3 text-sm ${feedback.correct ? 'bg-ok-500/10 text-ok-400' : 'bg-warn-500/10 text-warn-400'}`}><p>{feedback.correct ? 'To‘g‘ri' : `To‘g‘ri javob: ${feedback.answer}`}</p><p className="mt-2 text-mist-300">{feedback.explanation_uz}</p></div>}</fieldset>
            })}
            {!result && <Button type="submit" loading={saving} disabled={lesson.questions.some(q => !answers[String(q.id)])}>Tekshirish va saqlash</Button>}
            {result && <div role="status" className="space-y-4 rounded-xl bg-brand-500/8 p-5"><h3 className="font-semibold text-mist-50">{result.correct} / {result.total} · {result.percent}%</h3><p className="text-sm text-mist-400">{result.completed ? 'Mavzu o‘rganilganlar bo‘limiga o‘tdi. Keyingi qadamga tayyorsiz.' : 'Mavzuni yakunlash uchun kamida 80% kerak. Qoidani ko‘rib, yangi savollar bilan mashq qiling.'}</p><div className="flex flex-wrap gap-3"><Button type="button" variant="outline" onClick={() => void load(selected.id, true)}>Yangi savollar bilan qayta mashq</Button>{result.completed && next && <Button type="button" onClick={() => open(next)}>Keyingi mavzu</Button>}</div></div>}
          </form>}
        </>}
      </Panel>}
      {topicId && !selected && <ErrorBox message="Bu grammatika mavzusi topilmadi." onRetry={() => setParams({})} retryLabel="Kursga qaytish" />}
    </div>
    <Segmented value={filter} onChange={setFilter} options={[{ value: 'all' as const, label: 'Hammasi' }, ...(['A1', 'A2', 'B1', 'B2', 'C1'] as const).map(value => ({ value, label: value }))]} />
    <Panel className="space-y-4 p-5"><SectionTitle title="O‘rganiladigan mavzular" subtitle="Mavzular osondan murakkabga tartiblangan. Istalgan oldingi mavzuni ham qayta ko‘rishingiz mumkin." />{topicList(pending.filter(topic => filter === 'all' || topic.level === filter))}{!pending.some(topic => filter === 'all' || topic.level === filter) && <p className="text-sm text-ok-400">Bu darajadagi barcha mavzular tugallandi.</p>}</Panel>
    <Panel className="space-y-4 p-5"><SectionTitle title="O‘rganilganlar" subtitle="Yakunlangan mavzular shu yerga tushadi. Natijalar sahifa yangilanganda ham saqlanadi." />{topicList(course.topics.filter(topic => topic.completed && (filter === 'all' || topic.level === filter)))}{course.completed === 0 && <p className="text-sm text-mist-500">Birinchi mavzuni tugatganingizdan keyin shu yerda ko‘rinadi.</p>}</Panel>
  </div>
}
