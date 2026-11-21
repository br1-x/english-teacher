import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { OFFLINE_MESSAGE, SERVER_DOWN_MESSAGE } from '../../api/auth-fetch.ts'
import { celebrate, notifyProgress } from '../../components/feedback.tsx'
import { api, type Difficulty, type GrammarCurriculum, type GrammarGrade, type GrammarLesson, type GrammarTopic } from '../../api/client.ts'
import { Button, Chip, EmptyState, ErrorBox, FIELD_CLASS, Loading, Panel, Segmented } from '../../components/ui.tsx'
import { AnswerChoices, LearningHero, QuestionMap, StepRail } from '../../components/LearningUI.tsx'
import { IconArrowLeft, IconArrowRight, IconGrammar } from '../../components/icons.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { ActiveLesson } from './ActiveLesson.tsx'
import { HandbookList } from './HandbookPage.tsx'
import { loadHandbook } from './handbook.ts'

const isNetworkError = (message: string) => message === OFFLINE_MESSAGE || message === SERVER_DOWN_MESSAGE
const HANDBOOK_LINK = 'inline-flex items-center gap-2 rounded-xl border border-line/15 px-4 py-2 text-sm font-medium text-mist-200 transition hover:bg-mist-50/5'

const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1'] as const
const LEVEL_NAMES = { A1: 'Poydevor', A2: 'Kundalik muloqot', B1: 'Mustaqil fikr', B2: 'Murakkab tuzilmalar', C1: 'Erkin va aniq ifoda' }

export function GrammarPage() {
  const course = useAsync(() => api.grammar.curriculum(), [])
  // Warm the handbook chunk so the browser's service worker has it for offline use.
  useEffect(() => { void loadHandbook().catch(() => {}) }, [])
  if (course.state.kind === 'loading') return <Loading label="Grammatika yo‘l xaritangiz yuklanmoqda…" />
  if (course.state.kind === 'error') return isNetworkError(course.state.message)
    ? <OfflineGrammar onRetry={course.reload} />
    : <ErrorBox message={course.state.message} onRetry={course.reload} />
  return <Course initial={course.state.data} />
}

function OfflineGrammar({ onRetry }: { onRetry: () => void }) {
  const book = useAsync(() => loadHandbook(), [])
  return <div className="space-y-5">
    <Panel className="flex flex-wrap items-center justify-between gap-3 p-5">
      <div><p className="font-semibold text-mist-100">Internetsiz rejim</p><p className="mt-1 text-sm text-mist-400">Mashq va testlar uchun internet kerak. Qoidalarni esa hozir oʼqishingiz mumkin.</p></div>
      <Button variant="outline" onClick={onRetry}>Qayta ulanish</Button>
    </Panel>
    {book.state.kind === 'ready' ? <HandbookList topics={book.state.data.topics} compact /> : book.state.kind === 'error' ? <ErrorBox message={book.state.message} onRetry={book.reload} /> : <Loading label="Qoidalar kitobi ochilmoqda…" />}
  </div>
}

function Course({ initial }: { initial: GrammarCurriculum }) {
  const [course, setCourse] = useState(initial)
  const [filter, setFilter] = useState<Difficulty>(initial.level)
  const [status, setStatus] = useState<'all' | 'pending' | 'completed'>('all')
  const [query, setQuery] = useState('')
  const [params, setParams] = useSearchParams()
  const topicId = params.get('topic')
  const selected = course.topics.find(topic => topic.id === topicId)
  const [lesson, setLesson] = useState<GrammarLesson | null>(null)
  const [phase, setPhase] = useState(0)
  const [learningStage, setLearningStage] = useState<number | null>(null)
  const [questionIndex, setQuestionIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [result, setResult] = useState<GrammarGrade | null>(null)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const requestId = useRef(0)
  const pending = course.topics.filter(topic => !topic.completed)
  const next = pending.find(topic => topic.id === course.next_topic_id) || pending.find(topic => topic.level === course.level) || pending[0]

  async function load(id: string, refresh = false) {
    const mine = ++requestId.current
    setLoading(true); setError(null); setLesson(null); setResult(null); setAnswers({}); setPhase(0); setLearningStage(null); setQuestionIndex(0)
    try {
      const data = await api.grammar.lesson(id, refresh)
      if (mine === requestId.current) {
        setLesson(data)
        if (!refresh) {
          try {
            const draft: unknown = JSON.parse(sessionStorage.getItem(`selfeng-grammar-${data.attempt_id}`) || 'null')
            if (draft && typeof draft === 'object') {
              const safe: Record<string, string> = {}
              for (const question of data.questions) {
                const value = (draft as Record<string, unknown>)[String(question.id)]
                if (typeof value === 'string' && question.options.includes(value)) safe[String(question.id)] = value
              }
              setAnswers(safe)
            }
          } catch { /* A damaged draft must not block a lesson. */ }
        }
      }
    } catch (caught) { if (mine === requestId.current) setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { if (mine === requestId.current) setLoading(false) }
  }
  useEffect(() => {
    if (topicId && course.topics.some(topic => topic.id === topicId)) void load(topicId)
    return () => { requestId.current += 1 }
    // Topic changes own the request; grading updates the course separately.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topicId])
  useEffect(() => {
    if (!lesson) return
    try {
      if (result) sessionStorage.removeItem(`selfeng-grammar-${lesson.attempt_id}`)
      else sessionStorage.setItem(`selfeng-grammar-${lesson.attempt_id}`, JSON.stringify(answers))
    } catch { /* Continue in memory when browser storage is unavailable. */ }
  }, [lesson, answers, result])
  function open(topic: GrammarTopic) {
    setParams({ topic: topic.id })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  function back() { setParams({}); setLesson(null); setError(null) }
  async function grade() {
    if (!lesson || !selected || saving) return
    const id = requestId.current
    setSaving(true); setError(null)
    try {
      const feedback = await api.grammar.grade(selected.id, lesson.attempt_id, answers)
      if (id !== requestId.current) return
      setResult(feedback)
      notifyProgress()
      celebrate(feedback.completed ? 'complete' : feedback.percent >= 60 ? 'correct' : 'wrong')
      setCourse(old => {
        const topics = old.topics.map(topic => topic.id === selected.id ? { ...topic,
          completed: topic.completed || feedback.completed, best_score: Math.max(topic.best_score, feedback.percent) } : topic)
        const nextTopic = topics.find(topic => !topic.completed && topic.order > selected.order) || topics.find(topic => !topic.completed)
        return { ...old, topics, completed: topics.filter(topic => topic.completed).length,
          next_topic_id: feedback.completed ? nextTopic?.id || null : selected.id }
      })
    } catch (caught) { if (id === requestId.current) setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setSaving(false) }
  }

  if (topicId && !selected) return <ErrorBox message="Bu grammatika mavzusi topilmadi." onRetry={back} retryLabel="Kursga qaytish" />
  if (selected) {
    const teaching = lesson?.teaching
    const question = lesson?.questions[questionIndex]
    const answered = lesson?.questions.filter(q => answers[String(q.id)]).length || 0
    const feedback = question && result?.details.find(item => item.id === question.id)
    return <div className="animate-rise mx-auto max-w-5xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><Button variant="ghost" disabled={saving} onClick={back}><IconArrowLeft className="size-4" />Kursga qaytish</Button><div className="flex flex-wrap items-center gap-2"><Link to={`/grammar/handbook/${selected.id}`} className={HANDBOOK_LINK}>Qoidani oʼqish</Link><Chip tone="brand">{selected.level} · {LEVEL_NAMES[selected.level]}</Chip></div></div>
      <div className="lesson-heading"><p className="eyebrow text-brand-300">Grammar studio / {String(selected.order + 1).padStart(2, '0')}-dars</p><h2>{selected.title}</h2><p>{teaching?.objective_uz || 'Misoldagi farqni toping, yordam bilan mashq qiling va o‘z fikringizni ifodalang.'}</p></div>
      {loading && <Panel className="p-6"><Loading label="Siz uchun qoida, misollar va yangi sinov tayyorlanmoqda…" /><p className="pb-4 text-center text-xs text-mist-500">Dars tayyor bo‘lgach avtomatik ochiladi.</p></Panel>}
      {error && <ErrorBox message={error} onRetry={!lesson ? () => void load(selected.id) : undefined} />}
      {error && isNetworkError(error) && <p className="text-sm text-mist-400">Mashq qilish uchun internet kerak. <Link to={`/grammar/handbook/${selected.id}`} className="text-brand-300 underline">Qoidani oflayn oʼqing</Link></p>}
      {lesson && <>
        {phase !== 2 && <ActiveLesson key={lesson.attempt_id} lesson={lesson} initialStage={learningStage} onUpdate={updated => setLesson(current => current?.attempt_id === updated.attempt_id ? updated : current)} onMastery={() => setPhase(2)} />}
        {phase === 2 && question && <>
          <StepRail steps={['Farqni topish', 'Yordamli mashq', 'O‘z gapingiz', 'Mustaqil sinov']} current={3} onSelect={index => { if (index < 3) { setLearningStage(index); setPhase(0) } }} disabled={saving} />
          {result && <section className="result-banner" role="status"><div><p className="eyebrow">{result.percent >= 80 ? 'Mavzu o‘zlashtirildi' : 'Yana biroz mashq qilamiz'}</p><h3>{result.percent}% <span>· {result.correct}/{result.total} to‘g‘ri</span></h3><p>{result.percent >= 80 ? 'Yaxshi natija! Xatolar bo‘lsa, sababini ko‘rib chiqing.' : 'Maqsad — kamida 80%. Xatolarni tushunib, yangi savollarda qayta sinang.'}</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" disabled={saving} onClick={() => void load(selected.id, true)}>Yangi sinov</Button>{result.completed && next && <Button onClick={() => open(next)}>Keyingi dars →</Button>}</div></section>}
          <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
            <Panel className="space-y-6 p-6 sm:p-8"><p className="eyebrow text-brand-300">{result ? 'Javoblar tahlili' : '03 / Mustaqil sinov'} · {questionIndex + 1}/{lesson.questions.length}</p>
              <AnswerChoices id={`grammar-${question.id}`} prompt={question.prompt} options={question.options} value={answers[String(question.id)] || ''} onChange={value => setAnswers(old => ({ ...old, [String(question.id)]: value }))} disabled={saving || Boolean(result)} correctAnswer={feedback?.answer} />
              {feedback && <div role="status" className={`rounded-xl p-5 ${feedback.correct ? 'bg-ok-500/10' : 'bg-warn-500/10'}`}><p className="font-medium text-mist-100">{feedback.correct ? 'To‘g‘ri javob!' : `To‘g‘ri javob: ${feedback.answer}`}</p><p className="mt-2 text-sm leading-7 text-mist-300">{feedback.explanation_uz}</p></div>}
              <div className="flex flex-wrap justify-between gap-3 border-t border-line/10 pt-5"><Button variant="ghost" disabled={questionIndex === 0 || saving} onClick={() => setQuestionIndex(index => index - 1)}>← Oldingi</Button>{questionIndex < lesson.questions.length - 1 ? <Button onClick={() => setQuestionIndex(index => index + 1)} disabled={saving}>Keyingi savol →</Button> : !result ? <Button loading={saving} disabled={answered < lesson.questions.length} onClick={() => void grade()}>Sinovni yakunlash</Button> : <Button variant="outline" onClick={back}>Kursga qaytish</Button>}</div>
            </Panel>
            <aside className="lesson-note"><h3>{result ? 'Natijalar xaritasi' : 'Savollar xaritasi'}</h3><QuestionMap count={lesson.questions.length} current={questionIndex} answered={index => Boolean(answers[String(lesson.questions[index]!.id)])} onSelect={index => { if (!saving) setQuestionIndex(index) }} results={result ? index => Boolean(result.details.find(item => item.id === lesson.questions[index]!.id)?.correct) : undefined} /><p>{answered}/{lesson.questions.length} savol javoblandi. {result ? 'Istalgan savolni bosib tushuntirishini o‘qing.' : 'Javoblarni yakunlashdan oldin o‘zgartirishingiz mumkin.'}</p>{!result && <Button variant="outline" onClick={() => setPhase(0)} disabled={saving}>Darsni qayta ko‘rish</Button>}</aside>
          </div>
        </>}
      </>}
    </div>
  }

  const levelTopics = course.topics.filter(topic => topic.level === filter)
  const filtered = levelTopics.filter(topic => (status === 'all' || (status === 'completed' ? topic.completed : !topic.completed)) && topic.title.toLocaleLowerCase().includes(query.toLocaleLowerCase().trim()))
  return <div className="animate-rise space-y-7">
    <LearningHero eyebrow="Grammar studio" title="Qoidani yodlamang. Uni ishlating." description="Misoldan qoidani o‘zingiz toping. Yordam bilan mashq qiling, o‘z gapingizni tuzing va yordamsiz sinovdan o‘ting. Har javobingizdan keyin keyingi qadam aniq bo‘ladi."
      aside={<span className="learning-orbit" aria-hidden="true"><IconGrammar className="size-10" /></span>}>
      <div className="flex flex-wrap items-center gap-4">{next && <Button onClick={() => open(next)}>{course.completed > 0 ? 'O‘qishni davom ettirish' : 'Birinchi darsni boshlash'}<IconArrowRight className="size-4" /></Button>}<Link to="/grammar/handbook" className={HANDBOOK_LINK}>Qoidalar kitobi</Link><span className="text-sm text-mist-400">{next?.title || 'Barcha mavzular yakunlangan!'}</span></div>
    </LearningHero>
    <div className="learning-stats"><div><span>Hozirgi darajangiz</span><strong>{course.level}</strong></div><div><span>O‘zlashtirilgan darslar</span><strong>{course.completed}<small> / {course.total}</small></strong></div><div><span>Kursdagi o‘sish</span><strong>{Math.round(course.completed / course.total * 100)}<small>%</small></strong></div></div>
    <section className="space-y-5" aria-label="Grammatika kursi">
      <div className="flex flex-wrap items-end justify-between gap-4"><div><p className="eyebrow text-brand-300">Sizning yo‘l xaritangiz</p><h2 className="mt-2 text-2xl font-semibold text-mist-50">Bir darsdan keyingisiga</h2></div><p className="text-sm text-mist-500">Istalgan mavzuni ochishingiz mumkin.</p></div>
      <div className="level-tabs">{LEVELS.map(level => <button type="button" key={level} aria-pressed={filter === level} onClick={() => setFilter(level)}><strong>{level}</strong><span>{LEVEL_NAMES[level]}</span><small>{course.topics.filter(topic => topic.level === level && topic.completed).length}/{course.topics.filter(topic => topic.level === level).length} dars</small></button>)}</div>
      <div className="flex flex-wrap items-center justify-between gap-3"><Segmented value={status} onChange={setStatus} options={[{ value: 'all', label: 'Barcha darslar' }, { value: 'pending', label: 'O‘rganiladigan' }, { value: 'completed', label: 'O‘zlashtirilgan' }]} /><input aria-label="Grammatika mavzusini qidirish" type="search" placeholder="Mavzuni qidirish…" value={query} onChange={event => setQuery(event.target.value)} className={`${FIELD_CLASS} sm:max-w-64`} /></div>
      <div className="grid gap-3 md:grid-cols-2">{filtered.map(topic => <button type="button" key={topic.id} onClick={() => open(topic)} className="course-card group" data-completed={topic.completed}>
        <span className="course-number">{topic.completed ? '✓' : String(levelTopics.indexOf(topic) + 1).padStart(2, '0')}</span><span className="min-w-0 flex-1"><span className="block text-base font-medium text-mist-100">{topic.title}</span><span className="mt-2 block text-xs text-mist-500">{topic.completed ? `O‘zlashtirilgan · ${topic.best_score}%` : topic.best_score > 0 ? `Qayta mashq · ${topic.best_score}%` : 'Farqni topish · mashq · o‘z gapingiz · sinov'}{next?.id === topic.id && ' · Tavsiya etiladi'}</span></span><IconArrowRight className="size-4 shrink-0 text-mist-500 transition group-hover:text-brand-300" /></button>)}</div>
      {filtered.length === 0 && <Panel><EmptyState icon={<IconGrammar className="size-5" />} title="Mos mavzu topilmadi" hint="Qidiruv matnini o’zgartiring yoki boshqa filtr tanlang." /></Panel>}
    </section>
  </div>
}
