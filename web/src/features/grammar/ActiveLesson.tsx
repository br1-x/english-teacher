import { useCallback, useEffect, useState } from 'react'
import { api, ApiError, type GrammarDrillFeedback, type GrammarLesson, type GrammarPracticeFeedback, type GrammarPracticeProgress } from '../../api/client.ts'
import { StepRail } from '../../components/LearningUI.tsx'
import { Button, ErrorBox, FIELD_CLASS, Panel } from '../../components/ui.tsx'
import { IconSpeaker } from '../../components/icons.tsx'
import { AnswerFeedback } from '../../components/feedback.tsx'
import '../shared/play.css'
import { useTts } from '../tts/useTts.ts'
import { LessonIntro } from './LessonIntro.tsx'
import { DrillSession, readDrillStats } from './DrillSession.tsx'
import { SentenceReveal, ThinkingBubble } from './SentenceReveal.tsx'
import { ChoiceTiles, ResultScreen } from '../shared/Exercise.tsx'
import { useNavigate } from 'react-router-dom'
import type { HeartsState } from '../../api/economy.ts'
import { HeartsChip, OutOfHearts } from '../economy/Hearts.tsx'
import { getEconomy, reloadEconomy, setHearts, useEconomy } from '../economy/store.ts'

/** Mirrors backend XP['grammar']: credited when the topic's mastery test is passed. */
const TOPIC_XP = 20

const STEPS = ['Farqni topish', 'Yordamli mashq', 'O‘z gapingiz', 'Mustaqil sinov']

export function ActiveLesson({ lesson, onUpdate, onMastery, initialStage }: {
  lesson: GrammarLesson; onUpdate: (lesson: GrammarLesson) => void; onMastery: () => void; initialStage?: number | null
}) {
  const teaching = lesson.teaching!
  const progress = lesson.progress
  const [stage, setStage] = useState(() => initialStage ?? (!progress.discovery ? 0 : teaching.guided.some(q => !progress.guided[String(q.id)]) ? 1 : 2))
  const [guidedIndex, setGuidedIndex] = useState(() => Math.max(0, teaching.guided.findIndex(q => !progress.guided[String(q.id)])))
  const [discoveryChoice, setDiscoveryChoice] = useState(lesson.practice_feedback['discovery:1']?.given || '')
  const [guidedChoice, setGuidedChoice] = useState('')
  const [hint, setHint] = useState(false)
  const [sentence, setSentence] = useState(() => {
    try { return lesson.application_feedback?.sentence || sessionStorage.getItem(`selfeng-grammar-sentence-${lesson.attempt_id}`) || '' }
    catch { return lesson.application_feedback?.sentence || '' }
  })
  const [busy, setBusy] = useState(false)
  const [sheet, setSheet] = useState<GrammarPracticeFeedback | null>(null)
  const [error, setError] = useState<string | null>(null)
  const introKey = `selfeng-grammar-intro-${lesson.attempt_id}`
  // A fresh lesson opens with Selfi and the rule cards; resumed lessons go straight on.
  const [intro, setIntro] = useState(() => {
    if (initialStage != null || progress.discovery) return false
    try { return sessionStorage.getItem(introKey) !== 'done' } catch { return true }
  })
  const [introSeen, setIntroSeen] = useState(() => { try { return sessionStorage.getItem(introKey) === 'done' } catch { return false } })
  const drills = teaching.drills ?? []
  // Drills (steps 3–5) run before the own-sentence step; they are optional and never gate mastery.
  const [drillsOpen, setDrillsOpen] = useState(() => !progress.application && drills.some(d => !progress.drills_done?.[String(d.id)]))
  const [drillFraction, setDrillFraction] = useState(0)
  const [finished, setFinished] = useState(false)
  const closeDrills = useCallback(() => { setDrillsOpen(false); window.scrollTo({ top: 0, behavior: 'smooth' }) }, [])
  const tts = useTts()
  // Guided practice costs a heart per new wrong answer (the discovery guess is free).
  const economy = useEconomy()
  const navigate = useNavigate()
  const [noHearts, setNoHearts] = useState(false)
  const resume = useCallback(() => setNoHearts(false), [])
  function drillProgress(next: GrammarPracticeProgress, id: number, result: GrammarDrillFeedback) {
    onUpdate({ ...lesson, progress: { ...lesson.progress, ...next }, drill_feedback: { ...lesson.drill_feedback, [String(id)]: result } })
  }
  useEffect(() => {
    try { sessionStorage.setItem(`selfeng-grammar-sentence-${lesson.attempt_id}`, sentence) }
    catch { /* Keep the current draft in memory if storage is unavailable. */ }
  }, [lesson.attempt_id, sentence])
  const question = stage === 0 ? teaching.discovery.question : teaching.guided[guidedIndex]!
  const key = `${stage === 0 ? 'discovery' : 'guided'}:${question.id}`
  const feedback = lesson.practice_feedback[key]
  const choice = stage === 0 ? discoveryChoice : guidedChoice || feedback?.given || ''

  async function check() {
    if (!choice || busy) return
    setBusy(true); setError(null)
    try {
      const result = await api.grammar.practice(lesson.topic_id, { attempt_id: lesson.attempt_id,
        stage: stage === 0 ? 'discovery' : 'guided', question_id: question.id, answer: choice })
      onUpdate({ ...lesson, progress: result.progress, practice_feedback: { ...lesson.practice_feedback, [key]: result } })
      const heartState = (result as { hearts?: HeartsState }).hearts
      if (heartState) setHearts(heartState)
      setSheet(result)
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        await reloadEconomy()
        if ((getEconomy()?.hearts.hearts ?? 1) <= 0) { setNoHearts(true); return }
      }
      setError(caught instanceof Error ? caught.message : String(caught))
    }
    finally { setBusy(false) }
  }
  async function apply() {
    if (busy || sentence.trim().length < 3) return
    setBusy(true); setError(null)
    try {
      const result = await api.grammar.apply(lesson.topic_id, { attempt_id: lesson.attempt_id, sentence: sentence.trim() })
      onUpdate({ ...lesson, progress: result.progress, application_feedback: result })
    } catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setBusy(false) }
  }
  const maxStep = progress.application ? 3 : teaching.guided.every(q => progress.guided[String(q.id)]) ? 2 : progress.discovery ? 1 : 0
  function move(value: number) {
    if (value > maxStep) return
    tts.stop(); setError(null)
    if (value === 3) onMastery()
    else setStage(value)
  }
  function nextGuided() {
    if (guidedIndex < teaching.guided.length - 1) { setGuidedIndex(index => index + 1); setGuidedChoice(''); setHint(false) }
    else move(2)
  }
  function continueAfterSheet() {
    const shown = sheet
    setSheet(null)
    if (!shown) return
    if (stage === 0) setTimeout(() => document.getElementById('lesson-rule')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
    else if (shown.correct) nextGuided()
  }
  function finishIntro() {
    try { sessionStorage.setItem(introKey, 'done') } catch { /* show once per visit */ }
    setIntro(false); setIntroSeen(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  if (intro) return <LessonIntro lesson={lesson} onDone={finishIntro} onDrill={(id, result) => drillProgress(result.progress, id, result)} />
  const lessonPercent = Math.round(((stage === 1 ? 1 + guidedIndex / Math.max(1, teaching.guided.length) : stage === 2 && drillsOpen ? 2 + drillFraction * 0.7 : stage === 2 && progress.application ? 2.9 : stage === 2 && drills.length ? 2.7 : stage) / 4) * 100)
  if (finished) return <LessonFinish lesson={lesson} onMastery={onMastery} />
  if (noHearts) return <OutOfHearts onRefilled={resume} onLeave={() => navigate('/grammar')} />
  return <div className="space-y-5">
    <div className="play-bar" role="progressbar" aria-label="Dars jarayoni" aria-valuenow={lessonPercent} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${Math.max(4, lessonPercent)}%` }} /></div>
    <StepRail steps={STEPS} current={stage} maxStep={maxStep} onSelect={move} disabled={busy} />
    {stage === 0 && <>
      <Panel className="space-y-6 p-5 sm:p-8"><div><p className="eyebrow text-brand-300">01 / Avval o‘zingiz payqang</p><h3 className="mt-3 text-xl font-semibold text-mist-50">Bu misollarda nima o‘zgargan?</h3><p className="mt-3 text-sm leading-7 text-mist-400">{teaching.discovery.context_uz}</p></div>
        <div className="grid gap-4 sm:grid-cols-2">{teaching.discovery.examples.map((example, index) => <div key={index} className="example-card"><div className="flex items-start justify-between gap-2"><p className="text-lg font-medium leading-8 text-mist-100">{example.en}</p><Button variant="ghost" aria-label={`${index + 1}-misolni tinglash`} loading={tts.loadingKey === `discovery-${index}`} onClick={() => void tts.speak(example.en, `discovery-${index}`)}><IconSpeaker className="size-4" /></Button></div><p className="mt-3 text-sm leading-6 text-mist-500">{example.uz}</p></div>)}</div>
        <p className="ex-prompt">{question.prompt}</p><ChoiceTiles name={question.prompt} options={question.options} value={discoveryChoice} disabled={busy || Boolean(feedback)} onChange={setDiscoveryChoice} />
        {!feedback && <div className="space-y-3"><p className="text-xs text-mist-500">Bu taxmin uchun ball kamaymaydi. Farqni topib ko‘ring.</p><Button disabled={!choice} loading={busy} onClick={() => void check()}>Taxminimni tekshirish</Button></div>}
        {feedback && !sheet && <Feedback feedback={feedback} />}
      </Panel>
      {progress.discovery && introSeen && <div id="lesson-rule" className="scroll-mt-24 space-y-4"><details className="rounded-2xl border border-line/15 p-4"><summary className="cursor-pointer text-sm font-semibold text-mist-200">📘 Qoidani yana bir koʼrish</summary><div className="mt-4"><RuleDetails teaching={teaching} /></div></details><Button className="w-full" onClick={() => move(1)}>Birga mashq qilamiz →</Button></div>}
      {progress.discovery && !introSeen && <div id="lesson-rule" className="scroll-mt-24"><Panel className="space-y-5 p-5 sm:p-8"><p className="eyebrow text-brand-300">Endi farqning sababini ko‘ramiz</p><h3 className="text-xl font-semibold text-mist-50">Siz topgan qoida</h3><p className="text-base leading-8 text-mist-300">{teaching.usage_uz}</p><div className="formula-card"><span>Gap tuzilishi</span><p>{teaching.formula}</p></div><RuleDetails teaching={teaching} /><details className="rounded-xl border border-line/10 p-4"><summary className="text-sm font-medium text-mist-300">Yana misollar va odatiy xatolar</summary><div className="mt-5 space-y-4">{teaching.examples.map((item,index) => <div key={index} className="example-card"><p className="text-base text-mist-100">{item.en}</p><p className="mt-2 text-sm text-mist-500">{item.uz}</p><p className="mt-3 text-xs leading-6 text-brand-200">{item.note_uz}</p></div>)}{teaching.mistakes.map((item,index) => <div key={index} className="mistake-card"><p className="text-sm text-danger-400">✕ {item.wrong}</p><p className="mt-2 text-sm text-ok-400">✓ {item.right}</p><p className="mt-3 text-sm leading-7 text-mist-400">{item.why_uz}</p></div>)}{teaching.compare && <div className="lesson-note space-y-3"><p className="text-sm font-semibold text-mist-100">Solishtiring: {teaching.compare.topic}</p><p className="text-sm leading-7 text-mist-300">{teaching.compare.explanation_uz}</p>{teaching.compare.examples.map((item, index) => <p key={index} className="text-sm text-mist-200">{item.en} <span className="text-mist-500">— {item.uz}</span></p>)}</div>}</div></details>{teaching.ielts_tip_uz && <div className="rounded-xl border border-brand-500/25 bg-brand-500/8 p-4"><p className="eyebrow text-brand-300">IELTS maslahati</p><p className="mt-2 text-sm leading-7 text-mist-200">{teaching.ielts_tip_uz}</p></div>}<Button onClick={() => move(1)}>Birga mashq qilamiz →</Button></Panel></div>}
    </>}
    {stage === 1 && <Panel className="space-y-6 p-5 sm:p-8"><div><div className="flex items-center justify-between gap-3"><p className="eyebrow text-brand-300">02 / Yordam bilan qo‘llang · {guidedIndex + 1}/{teaching.guided.length}</p><HeartsChip hearts={economy?.hearts.hearts} /></div><h3 className="mt-3 text-xl font-semibold text-mist-50">{guidedIndex === 0 ? 'Birinchi misolni birga yechamiz' : 'Endi kamroq yordam bilan'}</h3><p className="mt-3 text-sm leading-7 text-mist-400">Adashsangiz, sababini tushuntiramiz. Bu mashq yakuniy ballga qo‘shilmaydi.</p></div>
      <p className="ex-prompt">{question.prompt}</p><ChoiceTiles name={question.prompt} options={question.options} value={choice} disabled={busy || Boolean(progress.guided[String(question.id)])} onChange={setGuidedChoice} />
      {!progress.guided[String(question.id)] && <div className="flex flex-wrap gap-3"><Button variant="outline" onClick={() => setHint(value => !value)}>{hint ? 'Yordamni yopish' : 'Kichik yordam kerak'}</Button><Button disabled={!choice} loading={busy} onClick={() => void check()}>Javobimni tekshirish</Button></div>}
      {hint && <div className="lesson-note"><p className="text-sm leading-7 text-mist-300">{teaching.guided[guidedIndex]!.hint_uz}</p></div>}
      {feedback && !sheet && <Feedback feedback={feedback} />}
      {progress.guided[String(question.id)] && !sheet && <Button onClick={nextGuided}>{guidedIndex < teaching.guided.length - 1 ? 'Yana bir yangi vaziyat →' : 'Endi o‘z gapingizni tuzing →'}</Button>}
      {feedback && !feedback.correct && !progress.guided[String(question.id)] && <p className="text-sm text-mist-500">Izohga tayanib, javobni o‘zgartiring va yana tekshiring.</p>}
    </Panel>}
    {stage === 2 && drillsOpen && <DrillSession lesson={lesson} onProgress={drillProgress} onDone={closeDrills} onPercent={setDrillFraction} />}
    {stage === 2 && !drillsOpen && <Panel className="space-y-6 p-5 sm:p-8"><div><p className="eyebrow text-brand-300">03 / Qoidani o‘z hayotingizga bog‘lang</p><h3 className="mt-3 text-xl font-semibold text-mist-50">Endi gapni o‘zingiz tuzing</h3><p className="mt-3 text-sm leading-7 text-mist-400">{teaching.production.context_uz}</p></div>
      <form className="space-y-4" onSubmit={event => { event.preventDefault(); void apply() }}><label className="block space-y-3"><span className="text-base leading-7 text-mist-200">{teaching.production.prompt_uz}</span><textarea aria-label="Grammar uchun o‘z gapingiz" autoFocus rows={3} maxLength={1000} value={sentence} disabled={busy || progress.application} onChange={event => setSentence(event.target.value)} placeholder={teaching.production.starter || 'O‘zingiz bitta inglizcha gap yozing…'} className={FIELD_CLASS} /></label><p className="text-xs leading-6 text-mist-500">Namunadagi gapni ko‘chirmang. AI gapning ma’nosi va shu qoidaning ishlatilishini tekshiradi.</p>{!progress.application && <Button type="submit" loading={busy} disabled={sentence.trim().length < 3}>Gapimni tekshirish</Button>}</form>
      {busy && !lesson.application_feedback && <ThinkingBubble />}
      {lesson.application_feedback && !busy && <div role="status" className="space-y-4"><SentenceReveal key={lesson.application_feedback.sentence} sentence={lesson.application_feedback.sentence} issues={lesson.application_feedback.issues ?? []} correct={lesson.application_feedback.correct} /><div className={`space-y-3 rounded-xl p-5 ${lesson.application_feedback.correct ? 'bg-ok-500/10' : 'bg-warn-500/10'}`}><p className="text-sm leading-7 text-mist-200">{lesson.application_feedback.feedback_uz}</p><p className="text-sm font-medium text-mist-100">{lesson.application_feedback.improved_sentence}</p></div></div>}
      {progress.application && <div className="space-y-3"><p className="text-sm text-ok-400">Qoidani o‘z gapingizda qo‘lladingiz. Endi yordamsiz tekshiramiz.</p><Button onClick={() => { setFinished(true); window.scrollTo({ top: 0, behavior: 'smooth' }) }}>Darsni yakunlash →</Button></div>}
    </Panel>}
    {error && <ErrorBox message={error} />}
    {sheet && <AnswerFeedback status={sheet.correct ? 'correct' : 'wrong'}
      title={stage === 0 && !sheet.correct ? 'Yaqin keldingiz!' : undefined}
      detail={<>{!sheet.correct && <b className="block">{stage === 0 ? `Toʼgʼri javob: ${sheet.answer}` : sheet.answer}</b>}{sheet.explanation_uz}</>}
      continueLabel={stage === 0 ? 'Qoidani koʼrish' : sheet.correct ? (guidedIndex < teaching.guided.length - 1 ? 'Davom etish' : 'Oʼz gapimni tuzaman') : 'Qayta urinish'}
      onContinue={continueAfterSheet} />}
    {tts.error && <p role="alert" className="text-sm text-danger-400">{tts.error}</p>}
  </div>
}

function RuleDetails({ teaching }: { teaching: NonNullable<GrammarLesson['teaching']> }) {
  if (!teaching.explanation_uz && !teaching.forms?.length) return null
  return <div className="space-y-5">
    {teaching.explanation_uz?.split(/\n{2,}/).map((paragraph, index) => <p key={index} className="text-sm leading-7 text-mist-300">{paragraph}</p>)}
    {!!teaching.forms?.length && <div className="-mx-1 overflow-x-auto"><table className="w-full min-w-[300px] border-separate border-spacing-0 text-left text-sm">
      <tbody>{teaching.forms.map((row, index) => <tr key={index}>
        <th scope="row" className="border-b border-line/10 px-2 py-2 align-top text-xs font-semibold text-mist-400">{row.label_uz}</th>
        <td className="border-b border-line/10 px-2 py-2 align-top font-medium text-brand-200">{row.pattern}</td>
        <td className="border-b border-line/10 px-2 py-2 align-top text-mist-200">{row.example}</td>
      </tr>)}</tbody></table></div>}
    {!!teaching.usage_cases_uz?.length && <div><p className="text-sm font-semibold text-mist-100">Qachon ishlatiladi</p><ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-7 text-mist-300">{teaching.usage_cases_uz.map((item, index) => <li key={index}>{item}</li>)}</ul></div>}
    {!!teaching.signal_words?.length && <div className="flex flex-wrap gap-2">{teaching.signal_words.map(word => <span key={word} className="rounded-full border border-line/15 bg-mist-50/5 px-3 py-1 text-xs text-mist-200">{word}</span>)}</div>}
  </div>
}

function Feedback({ feedback }: { feedback: GrammarPracticeFeedback }) {
  return <div role="status" className={`space-y-2 rounded-xl p-5 ${feedback.correct ? 'bg-ok-500/10' : 'bg-warn-500/10'}`}><p className="text-sm font-medium text-mist-100">{feedback.correct ? 'To‘g‘ri payqadingiz!' : `Keling, farqni tushunamiz. To‘g‘ri javob: ${feedback.answer}`}</p><p className="text-sm leading-7 text-mist-300">{feedback.explanation_uz}</p></div>
}

/** Step 7: Selfi celebrates the lesson before the independent mastery test. */
function LessonFinish({ lesson, onMastery }: { lesson: GrammarLesson; onMastery: () => void }) {
  const stats = readDrillStats(lesson.attempt_id)
  const practice = Object.values(lesson.practice_feedback)
  const attempted = stats.attempted || practice.length
  const firstTry = stats.attempted ? stats.firstTry : practice.filter(item => item.correct).length
  const accuracy = attempted ? Math.round(firstTry / attempted * 100) : 100
  const perfect = stats.attempted > 0 && stats.mistakes === 0 && Boolean(lesson.application_feedback?.correct)
  return <ResultScreen mood="celebrate" title="Dars tugadi!" subtitle={lesson.title}
    stats={[
      { label: 'Aniqlik', value: `${accuracy}%`, emoji: '🎯', color: 'var(--color-ok-400)' },
      { label: 'Mashqlar', value: `${firstTry}/${attempted}`, emoji: '✅', color: 'var(--color-brand-400)' },
      { label: 'Mukofot', value: `+${TOPIC_XP}`, emoji: '⚡', color: 'var(--color-gold-400, #f5b800)' },
    ]}>
    {perfect && <p><span className="lesson-badge">🏅 Mukammal dars</span></p>}
    <p className="text-sm text-mist-400">+{TOPIC_XP} XP mustaqil sinovdan oʼtganda qoʼshiladi. Endi mustaqil sinov: darsdagi va mashqlardagi savollar aralash keladi. Uni topshirsangiz, mavzu oʼzlashtirilgan hisoblanadi.</p>
    <Button className="w-full" onClick={onMastery}>Mustaqil sinovni boshlash →</Button>
  </ResultScreen>
}
