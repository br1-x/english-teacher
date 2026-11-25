import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import type { GrammarDrill, GrammarLesson } from '../../api/client.ts'
import { grammarExtrasApi, type ReviewResult, type ReviewSession } from '../../api/grammar-extras.ts'
import { celebrate, notifyProgress, toast } from '../../components/feedback.tsx'
import { IconArrowLeft } from '../../components/icons.tsx'
import { MascotBubble } from '../../components/mascot/Mascot.tsx'
import { ErrorBox, Loading } from '../../components/ui.tsx'
import { useLessonFocus } from '../../app/lesson-mode.ts'
import { playSound } from '../../native.ts'
import { reloadEconomy } from '../economy/store.ts'
import { ResultScreen } from '../shared/Exercise.tsx'
import { DrillSession } from './DrillSession.tsx'
import { shortDate } from './MistakeReviewCard.tsx'
import './selfi-lesson.css'

/** The review as the minimal lesson shape DrillSession reads (drills, progress, ids). */
function asLesson(session: ReviewSession): GrammarLesson {
  return {
    attempt_id: session.attempt_id ?? 'review', topic_id: 'review', title: 'Xatolar ustida ishlash', level: 'A1',
    rule_uz: '', examples: [], questions: [], progress: session.progress, practice_feedback: {},
    drill_feedback: session.drill_feedback,
    teaching: { drills: session.items } as unknown as GrammarLesson['teaching'],
  }
}

/** «Xatolar ustida ishlash»: due grammar mistakes as one drill lesson, graded on the server. */
export function ReviewSessionPage() {
  const navigate = useNavigate()
  const [session, setSession] = useState<ReviewSession | null>(null)
  const [result, setResult] = useState<ReviewResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [finishing, setFinishing] = useState(false)
  const [fraction, setFraction] = useState(0)
  const active = Boolean(session?.attempt_id && session.items.length && !result)
  useLessonFocus(active)

  const load = useCallback(() => {
    setError(null)
    grammarExtrasApi.reviewStart().then(setSession).catch(caught => setError(caught instanceof Error ? caught.message : String(caught)))
  }, [])
  useEffect(() => { load() }, [load])

  const lesson = useMemo(() => session?.attempt_id ? asLesson(session) : null, [session])
  const titles = useMemo(() => new Map(session?.items.map(item => [item.id, item.topic_title]) ?? []), [session])

  const grade = useCallback(async (drill: GrammarDrill, answer: string) => {
    if (!session?.attempt_id) throw new Error('Sessiya topilmadi.')
    return grammarExtrasApi.reviewAnswer(session.attempt_id, drill.id, answer)
  }, [session?.attempt_id])

  const finish = useCallback(async () => {
    if (!session?.attempt_id || finishing) return
    setFinishing(true); setError(null)
    try {
      const done = await grammarExtrasApi.reviewFinish(session.attempt_id)
      setResult(done)
      if (done.total > 0) {
        playSound('complete')
        celebrate(done.perfect ? 'complete' : 'correct')
        if (done.crowns_gained > 0) toast(`+${done.crowns_gained} toj!`, 'success', '👑')
      }
      notifyProgress()
      void reloadEconomy()
      window.dispatchEvent(new Event('selfeng-xp'))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally { setFinishing(false) }
  }, [finishing, session?.attempt_id])

  const done = useCallback(() => { void finish() }, [finish])
  const ignore = useCallback(() => {}, [])

  if (error && !session) return <ErrorBox message={error} onRetry={load} />
  if (!session) return <Loading label="Xatolaringiz yigʼilmoqda…" />

  if (result) return <ResultScreen mood={result.perfect ? 'proud' : result.percent >= 60 ? 'celebrate' : 'happy'}
    title={result.perfect ? 'Mukammal takrorlash!' : 'Takrorlash yakunlandi'}
    subtitle={result.next_due_on ? `Keyingi takrorlash: ${shortDate(result.next_due_on)}` : 'Xatolar keyingi oraliqqa oʼtdi.'}
    stats={[
      { label: 'Birinchi urinishda', value: `${result.correct}/${result.total}`, emoji: '✅', color: '#398401' },
      { label: 'XP', value: `+${result.xp_awarded}`, emoji: '⚡', color: '#137cae' },
      { label: 'Toj', value: `+${result.crowns_gained}`, emoji: '👑', color: '#8e6f00' },
    ]}>
    {result.crowns.filter(change => change.after > change.before).map(change =>
      <p key={change.topic_id} className="text-sm font-bold text-mist-300">👑 {change.title}: {change.after}-toj</p>)}
    <div className="grid gap-3 sm:grid-cols-2">
      {result.due > 0 && <button type="button" className="play-btn" onClick={() => { setResult(null); setSession(null); load() }}>Yana {result.due} ta xato</button>}
      <button type="button" className="play-btn" data-tone={result.due > 0 ? 'ghost' : undefined} onClick={() => navigate('/grammar')}>Grammar yoʼliga</button>
    </div>
  </ResultScreen>

  if (!lesson) return <div className="animate-rise mx-auto max-w-xl space-y-6 pt-6 text-center">
    <MascotBubble mood="sleep" size={110} align="center">
      <p className="text-lg font-bold text-mist-50">Bugun takrorlanadigan xato yoʼq</p>
      <p className="mt-1 text-sm text-mist-300">{session.next_due_on
        ? `Keyingi takrorlash ${shortDate(session.next_due_on)} kuni. Navbatda ${session.scheduled ?? 0} ta xato.`
        : 'Darslarda xato qilsangiz, ular shu yerga tushadi va 1, 3, 7, 14, 30 kundan keyin qaytadi.'}</p>
    </MascotBubble>
    <Link to="/grammar" className="play-btn inline-flex">Grammar yoʼliga</Link>
  </div>

  const current = session.items[Math.min(session.items.length - 1, Math.floor(fraction * session.items.length))]
  return <div className="animate-rise mx-auto max-w-3xl space-y-4">
    <div className="lesson-topbar">
      <button type="button" onClick={() => navigate('/grammar')} aria-label="Grammar yoʼliga qaytish" className="lesson-topbar-back"><IconArrowLeft className="size-5" /></button>
      <div className="min-w-0 flex-1">
        <p className="eyebrow truncate text-danger-400">Xatolar ustida ishlash · {session.items.length} ta</p>
        <h2 className="truncate text-base font-black text-mist-50 sm:text-lg">{(current && titles.get(current.id)) || 'Oʼtgan xatolaringiz'}</h2>
      </div>
    </div>
    <div className="play-bar" role="progressbar" aria-label="Takrorlash jarayoni" aria-valuenow={Math.round(fraction * 100)} aria-valuemin={0} aria-valuemax={100}>
      <i style={{ width: `${Math.max(4, Math.round(fraction * 100))}%` }} />
    </div>
    {error && <ErrorBox message={error} onRetry={() => void finish()} />}
    {finishing ? <Loading label="Natija hisoblanmoqda…" />
      : <DrillSession key={lesson.attempt_id} lesson={lesson} grade={grade} onProgress={ignore} onDone={done} onPercent={setFraction} />}
  </div>
}
