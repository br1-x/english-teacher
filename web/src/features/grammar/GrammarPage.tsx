import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { OFFLINE_MESSAGE, SERVER_DOWN_MESSAGE } from '../../api/auth-fetch.ts'
import { celebrate, notifyProgress } from '../../components/feedback.tsx'
import { api, type GrammarCurriculum, type GrammarGrade, type GrammarLesson, type GrammarTopic } from '../../api/client.ts'
import { Button, ErrorBox, Loading, Panel, ProgressRing } from '../../components/ui.tsx'
import { IconArrowLeft } from '../../components/icons.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { ActiveLesson } from './ActiveLesson.tsx'
import { GrammarPath, isLevelLocked, LEVELS, levelTestPath } from './GrammarPath.tsx'
import { Mascot } from '../../components/mascot/Mascot.tsx'
import { MySelfi } from '../economy/MySelfi.tsx'
import { MyHearts } from '../economy/Hearts.tsx'
import { ChoiceTiles, ExerciseShell, ResultScreen } from '../shared/Exercise.tsx'
import { HandbookList } from './HandbookPage.tsx'
import { loadHandbook } from './handbook.ts'
import { useLessonFocus } from '../../app/lesson-mode.ts'
import { playSound } from '../../native.ts'
import { grammarExtrasApi } from '../../api/grammar-extras.ts'
import { MistakeReviewCard } from './MistakeReviewCard.tsx'

const isNetworkError = (message: string) => message === OFFLINE_MESSAGE || message === SERVER_DOWN_MESSAGE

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
      <Mascot mood="sleep" size={64} className="shrink-0" />
      <div className="min-w-0 flex-1"><p className="font-semibold text-mist-100">Internetsiz rejim</p><p className="mt-1 text-sm text-mist-400">Mashq va testlar uchun internet kerak. Qoidalarni esa hozir oʼqishingiz mumkin.</p></div>
      <Button variant="outline" onClick={onRetry}>Qayta ulanish</Button>
    </Panel>
    {book.state.kind === 'ready' ? <HandbookList topics={book.state.data.topics} compact /> : book.state.kind === 'error' ? <ErrorBox message={book.state.message} onRetry={book.reload} /> : <Loading label="Qoidalar kitobi ochilmoqda…" />}
  </div>
}

function Course({ initial }: { initial: GrammarCurriculum }) {
  const [course, setCourse] = useState(initial)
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
  const [reviewing, setReviewing] = useState(false)
  const requestId = useRef(0)
  const navigate = useNavigate()
  useLessonFocus(Boolean(selected) && !isLevelLocked(course, selected?.level ?? ''))
  // Lessons in locked levels wait for the level test, so they are never "next".
  const pending = course.topics.filter(topic => !topic.completed && !isLevelLocked(course, topic.level))
  const gate = course.levels ? LEVELS.find(level => isLevelLocked(course, level)) ?? null : null
  const gateFrom = gate ? LEVELS[LEVELS.indexOf(gate) - 1] ?? null : null
  const next = pending.find(topic => topic.id === course.next_topic_id) || pending.find(topic => topic.level === course.level) || pending[0]

  async function load(id: string, refresh = false) {
    const mine = ++requestId.current
    setLoading(true); setError(null); setLesson(null); setResult(null); setAnswers({}); setPhase(0); setLearningStage(null); setQuestionIndex(0); setReviewing(false)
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
    if (topicId && course.topics.some(topic => topic.id === topicId && !isLevelLocked(course, topic.level))) void load(topicId)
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
  // The mastery test adds questions from the topic's drills; the server freezes them on this call.
  async function startMastery() {
    if (!lesson || !selected) return
    try {
      const data = await api.grammar.lesson(selected.id, false, true)
      if (data.attempt_id === lesson.attempt_id) setLesson(data)
    } catch { /* The five lesson questions still make a complete test. */ }
    setQuestionIndex(0); setPhase(2)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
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
      if (feedback.completed) playSound('complete')
      void grammarExtrasApi.mastery().then(data => setCourse(old => ({ ...old, mastery: data.topics }))).catch(() => {})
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
    if (lesson && phase === 2 && question && result && !reviewing) {
      const passed = result.percent >= 80
      return <ResultScreen mood={passed ? (result.percent >= 90 ? 'proud' : 'celebrate') : result.percent >= 60 ? 'happy' : 'oops'}
        title={passed ? 'Mavzu oʼzlashtirildi!' : 'Yana biroz mashq qilamiz'}
        subtitle={passed ? selected.title : 'Maqsad — kamida 80%. Xatolarni koʼrib, yangi sinovda qayta urining.'}
        stats={[
          { label: 'Toʼgʼri', value: `${result.correct}/${result.total}`, emoji: '✅', color: '#398401' },
          { label: 'Natija', value: `${result.percent}%`, emoji: '🎯', color: '#137cae' },
          { label: 'Eng yaxshi', value: `${Math.max(selected.best_score, result.percent)}%`, emoji: passed ? '👑' : '📈', color: '#8e6f00' },
        ]}>
        <div className="grid gap-3 sm:grid-cols-2">
          {result.completed && next ? <button type="button" className="play-btn" onClick={() => open(next)}>Keyingi dars</button>
            : result.completed && gate ? <button type="button" className="play-btn" onClick={() => navigate(levelTestPath(gate))}>{gateFrom} daraja testi</button>
            : <button type="button" className="play-btn" disabled={saving} onClick={() => void load(selected.id, true)}>Yangi sinov</button>}
          <button type="button" className="play-btn" data-tone="ghost" onClick={() => { setReviewing(true); setQuestionIndex(0) }}>Javoblarni koʼrish</button>
          <button type="button" className="play-btn sm:col-span-2" data-tone="ghost" onClick={back}>Grammar yoʼliga</button>
        </div>
      </ResultScreen>
    }
    if (lesson && phase === 2 && question) {
      const total = lesson.questions.length
      const last = questionIndex === total - 1
      const chosen = answers[String(question.id)] || ''
      return <ExerciseShell value={result ? total : answered} total={total} label={`${questionIndex + 1}/${total}`} onClose={back}
        footer={<>
          {questionIndex > 0 && <button type="button" className="play-btn" data-tone="ghost" aria-label="Oldingi savol" disabled={saving} onClick={() => setQuestionIndex(index => index - 1)}>←</button>}
          {result
            ? last ? <button type="button" className="play-btn" onClick={() => setReviewing(false)}>Natijaga qaytish</button>
              : <button type="button" className="play-btn" onClick={() => setQuestionIndex(index => index + 1)}>Keyingisi</button>
            : last ? <button type="button" className="play-btn" disabled={saving || answered < total} onClick={() => void grade()}>{saving ? 'Tekshirilmoqda…' : 'Tekshirish'}</button>
              : <button type="button" className="play-btn" disabled={!chosen} onClick={() => setQuestionIndex(index => index + 1)}>Davom etish</button>}
        </>}>
        <p className="ex-eyebrow">{result ? 'Javoblar tahlili' : 'Mustaqil sinov'} · {selected.title}</p>
        <h2 className="ex-prompt">{question.prompt}</h2>
        <ChoiceTiles name={`Savol ${questionIndex + 1}`} options={question.options} value={chosen} correct={feedback?.answer}
          disabled={saving || Boolean(result)} onChange={value => setAnswers(old => ({ ...old, [String(question.id)]: value }))} />
        {feedback && <div role="status" className="play-card space-y-1 p-4"><p className={`font-black ${feedback.correct ? 'text-ok-400' : 'text-danger-400'}`}>{feedback.correct ? 'Toʼgʼri!' : `Toʼgʼri javob: ${feedback.answer}`}</p><p className="text-sm leading-7 text-mist-300">{feedback.explanation_uz}</p></div>}
        {!result && last && answered < total && <p className="text-sm font-bold text-mist-500">Hali {total - answered} ta savolga javob berilmagan.</p>}
        {!result && <button type="button" className="self-start text-sm font-bold text-brand-300 underline-offset-4 hover:underline" disabled={saving} onClick={() => setPhase(0)}>📘 Darsni qayta koʼrish</button>}
        {error && <ErrorBox message={error} />}
      </ExerciseShell>
    }
    return <div className="animate-rise mx-auto max-w-3xl space-y-4">
      {/* One compact row instead of a page heading: the lesson itself starts right under it. */}
      <div className="lesson-topbar">
        <button type="button" disabled={saving} onClick={back} aria-label="Kursga qaytish" className="lesson-topbar-back"><IconArrowLeft className="size-5" /></button>
        <div className="min-w-0 flex-1">
          <p className="eyebrow truncate text-brand-300">{selected.level} · {String(selected.order + 1).padStart(2, '0')}-dars</p>
          <h2 className="truncate text-base font-black text-mist-50 sm:text-lg">{selected.title}</h2>
        </div>
        <Link to={`/grammar/handbook/${selected.id}`} className="lesson-topbar-rule" aria-label="Qoidani oʼqish" title="Qoidani oʼqish"><span aria-hidden="true">📖</span><span className="hidden sm:inline">Qoida</span></Link>
      </div>
      {!lesson && <p className="text-sm leading-7 text-mist-400">{teaching?.objective_uz || 'Misoldagi farqni toping, yordam bilan mashq qiling va o‘z fikringizni ifodalang.'}</p>}
      {loading && <Panel className="p-6"><Loading label="Siz uchun qoida, misollar va yangi sinov tayyorlanmoqda…" /><p className="pb-4 text-center text-xs text-mist-500">Dars tayyor bo‘lgach avtomatik ochiladi.</p></Panel>}
      {error && <ErrorBox message={error} onRetry={!lesson ? () => void load(selected.id) : undefined} />}
      {error && isNetworkError(error) && <p className="text-sm text-mist-400">Mashq qilish uchun internet kerak. <Link to={`/grammar/handbook/${selected.id}`} className="text-brand-300 underline">Qoidani oflayn oʼqing</Link></p>}
      {lesson && <>
        {phase !== 2 && <ActiveLesson key={lesson.attempt_id} lesson={lesson} initialStage={learningStage} onUpdate={updated => setLesson(current => current?.attempt_id === updated.attempt_id ? updated : current)} onMastery={() => void startMastery()} />}
      </>}
    </div>
  }

  const percent = Math.round(course.completed / course.total * 100)
  return <div className="animate-rise space-y-7">
    <section className="relative overflow-hidden rounded-3xl p-5 sm:p-7" style={{ background: 'var(--hero-bg, var(--color-ink-900))' }}>
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="eyebrow text-brand-300">Grammatika yoʼli</p>
          <h1 className="mt-1 text-2xl font-black text-mist-50 sm:text-3xl">{next ? next.title : gate ? `${gateFrom} daraja testi` : 'Barcha mavzular yakunlangan!'}</h1>
          <p className="mt-1 text-sm font-semibold text-mist-400">{next ? `${next.level} · ${LEVEL_NAMES[next.level]}`
            : gate ? `${gateFrom} darslari tugadi. Testdan oʼting va ${gate} darajasini oching.` : 'Ajoyib natija — istalgan darsni takrorlang.'}</p>
        </div>
        {/* Selfi lives on the path beside the current lesson; one companion per screen. */}
        <ProgressRing value={percent} size={84} tone="gold" className="shrink-0" label={`${percent}% yakunlangan`}><span className="text-lg font-black text-mist-50">{percent}%</span></ProgressRing>
      </div>
      <div className="mt-4 flex flex-wrap gap-2 text-sm font-extrabold">
        <span className="rounded-full bg-mist-50/8 px-3 py-1.5 text-mist-100">🎯 {course.level} daraja</span>
        <span className="rounded-full bg-mist-50/8 px-3 py-1.5 text-mist-100">👑 {course.completed}/{course.total} dars</span>
        <Link to="/shop" className="ml-auto" aria-label="Yuraklar va doʼkon"><MyHearts /></Link>
      </div>
      {next ? <button type="button" onClick={() => open(next)} className="gp-hero-go mt-5">{course.completed > 0 ? 'Davom etish' : 'Birinchi darsni boshlash'}</button>
        : gate && <button type="button" onClick={() => navigate(levelTestPath(gate))} className="gp-hero-go mt-5">Boss bilan jang</button>}
    </section>
    <nav className="gp-quick" aria-label="Grammatika boʼlimlari">
      <Link to="/grammar/handbook"><span aria-hidden="true">📖</span>Qoidalar kitobi</Link>
      <Link to="/grammar-test"><span aria-hidden="true">📝</span>Grammar test</Link>
      <Link to="/mistakes"><span aria-hidden="true">🧠</span>Xatolar daftari</Link>
    </nav>
    <MistakeReviewCard />
    <GrammarPath course={course} nextId={next?.id ?? null} onOpen={open} mascot={<MySelfi mood="point" size={64} />} />
  </div>
}
