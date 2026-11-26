import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { grammarExtrasApi, type GrammarStoryView, type StoryFeedback, type StoryLine, type StoryQuestion } from '../../api/grammar-extras.ts'
import { celebrate, notifyProgress } from '../../components/feedback.tsx'
import { IconArrowLeft } from '../../components/icons.tsx'
import { Mascot, MascotBubble } from '../../components/mascot/Mascot.tsx'
import { ErrorBox, Loading } from '../../components/ui.tsx'
import { playSound } from '../../native.ts'
import { reloadEconomy, useOutfit } from '../economy/store.ts'
import { ChoiceTiles, ResultScreen } from '../shared/Exercise.tsx'
import { useTts } from '../tts/useTts.ts'
import { StoryReportButton } from './DrillReport.tsx'
import { firstOpenLine, pendingQuestion } from './story-flow.ts'
import './story.css'

/** «Grammatika hikoyasi»: a short dialogue with Selfi, line by line, with questions between the lines. */
export function StoryPage() {
  const { topicId = '' } = useParams()
  const navigate = useNavigate()
  const [view, setView] = useState<GrammarStoryView | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [shown, setShown] = useState(1)
  const [busy, setBusy] = useState(false)
  const [finished, setFinished] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  const tts = useTts()
  const outfit = useOutfit()

  const load = useCallback(() => {
    setError(null)
    grammarExtrasApi.story(topicId).then(data => {
      setView(data)
      setShown(firstOpenLine(data.story, data.answers))
      setFinished(data.done)
    }).catch(caught => setError(caught instanceof Error ? caught.message : String(caught)))
  }, [topicId])
  useEffect(() => { load() }, [load])

  const lines = view?.story.lines ?? []
  const pending = view ? pendingQuestion(view.story, view.answers, shown) : null
  const allShown = shown >= lines.length

  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }) }, [shown, pending?.id, view?.answers])

  const next = useCallback(() => {
    if (!view || pending) return
    if (!allShown) { setShown(count => count + 1); return }
    setFinished(true)
    playSound('complete')
    celebrate('complete')
  }, [allShown, pending, view])

  const answer = useCallback(async (question: StoryQuestion, choice: string) => {
    if (!view || busy) return
    setBusy(true); setError(null)
    try {
      const result = await grammarExtrasApi.storyAnswer(view.topic_id, view.attempt_id, question.id, choice)
      playSound(result.correct ? 'correct' : 'wrong')
      setView(current => current && { ...current, done: result.done, xp: result.xp,
        answers: { ...current.answers, [String(question.id)]: result } })
      // The question asked what the next line says: reveal it now.
      setShown(count => Math.max(count, question.after_line + 1))
      if (result.done) { notifyProgress(); void reloadEconomy(); window.dispatchEvent(new Event('selfeng-xp')) }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally { setBusy(false) }
  }, [busy, view])

  const questionsAfter = useMemo(() => {
    const map = new Map<number, StoryQuestion[]>()
    for (const question of view?.story.questions ?? []) map.set(question.after_line, [...(map.get(question.after_line) ?? []), question])
    return map
  }, [view])

  if (error && !view) return <ErrorBox message={error} onRetry={load} />
  if (!view) return <Loading label="Selfi hikoya tayyorlayapti…" />

  const answers = Object.values(view.answers)
  const correct = answers.filter(item => item.correct).length
  if (finished && view.done) return <ResultScreen mood={correct === answers.length ? 'proud' : 'celebrate'}
    title={correct === answers.length ? 'Ajoyib hikoya!' : 'Hikoya tugadi'}
    subtitle={view.story.title_uz}
    stats={[
      { label: 'Toʼgʼri javob', value: `${correct}/${answers.length}`, emoji: '✅', color: '#398401' },
      { label: 'XP', value: `+${view.xp}`, emoji: '⚡', color: '#137cae' },
    ]}>
    {correct < answers.length && <p className="text-sm font-bold text-mist-300">Xato javoblar «Xatolar ustida ishlash» darsida qaytadi.</p>}
    <div className="grid gap-3 sm:grid-cols-2">
      <button type="button" className="play-btn" onClick={() => navigate('/grammar')}>Grammar yoʼliga</button>
      <button type="button" className="play-btn" data-tone="ghost" onClick={() => { setFinished(false); setShown(lines.length) }}>Hikoyani qayta oʼqish</button>
    </div>
  </ResultScreen>

  return <div className="animate-rise mx-auto max-w-2xl space-y-4 pb-28">
    <div className="lesson-topbar">
      <button type="button" onClick={() => navigate('/grammar')} aria-label="Grammar yoʼliga qaytish" className="lesson-topbar-back"><IconArrowLeft className="size-5" /></button>
      <div className="min-w-0 flex-1">
        <p className="eyebrow truncate text-brand-300">Hikoya · {view.level} · {view.topic_title}</p>
        <h2 className="truncate text-base font-black text-mist-50 sm:text-lg">{view.story.title_uz}</h2>
      </div>
    </div>
    <div className="play-bar" role="progressbar" aria-label="Hikoya jarayoni" aria-valuenow={shown} aria-valuemin={0} aria-valuemax={lines.length}>
      <i style={{ width: `${Math.max(4, Math.round((shown / Math.max(1, lines.length)) * 100))}%` }} />
    </div>
    <MascotBubble mood="happy" size={64} outfit={outfit}><p>{view.story.setting_uz}</p></MascotBubble>

    <ol className="story-lines">
      {lines.slice(0, shown).map(line => <li key={line.id} className="space-y-3">
        <StoryBubble line={line} tts={tts} outfit={outfit} report={{ topicId: view.topic_id, attemptId: view.attempt_id }} />
        {questionsAfter.get(line.id)?.map(question => <StoryQuestionCard key={question.id} question={question}
          report={{ topicId: view.topic_id, attemptId: view.attempt_id }}
          feedback={view.answers[String(question.id)]} busy={busy} onAnswer={choice => void answer(question, choice)} />)}
      </li>)}
    </ol>
    {error && <ErrorBox message={error} />}
    <div ref={end} />
    {/* While a question waits, its own «Tekshirish» is the only action: no footer covering it. */}
    {!pending && <div className="story-footer">
      <button type="button" className="play-btn w-full" disabled={busy} onClick={next}>
        {allShown ? 'Hikoyani yakunlash' : 'Davom etish'}
      </button>
    </div>}
  </div>
}

type ReportTarget = { topicId: string; attemptId: string }

function StoryBubble({ line, tts, outfit, report }: {
  line: StoryLine; tts: ReturnType<typeof useTts>; outfit: ReturnType<typeof useOutfit>; report: ReportTarget
}) {
  const [translated, setTranslated] = useState(false)
  const selfi = line.speaker === 'Selfi'
  const key = `story-line-${line.id}`
  return <div className="story-line animate-rise" data-side={selfi ? 'left' : 'right'}>
    {selfi ? <Mascot mood="happy" size={40} outfit={outfit} className="shrink-0" />
      : <span className="story-avatar" aria-hidden="true">{line.speaker.slice(0, 1)}</span>}
    <div className="story-bubble">
      <p className="story-speaker">{line.speaker}</p>
      <p className="story-en">{line.text_en}</p>
      {translated && <p className="story-uz">{line.text_uz}</p>}
      <div className="mt-2 flex gap-2">
        <button type="button" className="story-chip" onClick={() => void tts.speak(line.text_en, key)}
          aria-label={tts.speakingKey === key ? 'Toʼxtatish' : 'Tinglash'}>
          {tts.loadingKey === key ? '⏳' : tts.speakingKey === key ? '⏹️' : '🔊'}
        </button>
        <button type="button" className="story-chip" aria-pressed={translated} onClick={() => setTranslated(value => !value)}>
          {translated ? 'Tarjimani yopish' : 'Tarjima'}
        </button>
        <span className="ml-auto"><StoryReportButton topicId={report.topicId} attemptId={report.attemptId} target="line" itemId={line.id} compact /></span>
      </div>
    </div>
  </div>
}

function StoryQuestionCard({ question, feedback, busy, onAnswer, report }: {
  question: StoryQuestion; feedback: StoryFeedback | undefined; busy: boolean; onAnswer: (choice: string) => void
  report: ReportTarget
}) {
  const [choice, setChoice] = useState(feedback?.given ?? '')
  return <div className="story-question animate-rise" data-state={feedback ? (feedback.correct ? 'right' : 'wrong') : undefined}>
    <div className="flex items-center justify-between gap-2">
      <p className="eyebrow text-brand-300">Savol</p>
      <StoryReportButton topicId={report.topicId} attemptId={report.attemptId} target="question" itemId={question.id} compact />
    </div>
    <p className="mt-1 font-bold text-mist-50">{question.prompt_uz}</p>
    <div className="mt-3">
      <ChoiceTiles name={question.prompt_uz} options={question.options} value={choice} onChange={setChoice}
        disabled={Boolean(feedback) || busy} correct={feedback?.answer} />
    </div>
    {feedback
      ? <p className="mt-3 text-sm font-bold" data-tone={feedback.correct ? 'right' : 'wrong'}>
        {feedback.correct ? '✅ Toʼgʼri! ' : `❌ Toʼgʼri javob: ${feedback.answer}${/[.!?]$/.test(feedback.answer) ? '' : '.'} `}{feedback.explanation_uz}
      </p>
      : <button type="button" className="play-btn mt-3 w-full" disabled={!choice || busy} onClick={() => onAnswer(choice)}>Tekshirish</button>}
  </div>
}
