import { useMemo, useState, type ReactNode } from 'react'
import { api, type GrammarDrill, type GrammarDrillFeedback, type GrammarLesson, type GrammarPracticeProgress } from '../../api/client.ts'
import { IconSpeaker } from '../../components/icons.tsx'
import { MascotBubble, type MascotAnimation, type MascotMood } from '../../components/mascot/Mascot.tsx'
import { MySelfi, MySelfiBubble } from '../economy/MySelfi.tsx'
import { TopicScene } from '../../components/scenes/TopicScene.tsx'
import { TopicSceneLazy } from './TopicSceneLazy.tsx'
import { Button } from '../../components/ui.tsx'
import { useHaptics } from '../../hooks/useHaptics.ts'
import { ChoiceTiles } from '../shared/Exercise.tsx'
import { useTts } from '../tts/useTts.ts'
import './selfi-lesson.css'

type Teaching = NonNullable<GrammarLesson['teaching']>
type Speak = (text: string, key: string) => void
interface TalkStep { type: 'talk'; key: string; mood: MascotMood; animate?: MascotAnimation; say: ReactNode; body?: (speak: Speak, loading: string | null) => ReactNode; section: string }
interface CheckStep { type: 'check'; key: string; drill: Extract<GrammarDrill, { kind: 'choose' }> }
type Step = TalkStep | CheckStep

const ENTRANCES = ['sl-in-rise', 'sl-in-left', 'sl-in-pop', 'sl-in-right']

/** Marks the lesson's signal words inside an example so the learner sees what matters. */
function Highlighted({ text, words }: { text: string; words: string[] }) {
  const parts = useMemo(() => {
    const usable = words.map(w => w.trim()).filter(w => w.length > 1)
    if (!usable.length) return [text]
    const escaped = usable.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).sort((a, b) => b.length - a.length)
    return text.split(new RegExp(`\\b(${escaped.join('|')})\\b`, 'gi'))
  }, [text, words])
  return <>{parts.map((part, i) => i % 2 ? <mark key={i} className="lesson-mark">{part}</mark> : <span key={i}>{part}</span>)}</>
}

function Example({ en, uz, note, signals, id, speak, loading }: {
  en: string; uz?: string; note?: string; signals: string[]; id: string; speak: Speak; loading: string | null
}) {
  return <div className="example-card">
    <div className="flex items-start justify-between gap-2">
      <p className="text-lg font-medium leading-8 text-mist-100"><Highlighted text={en} words={signals} /></p>
      <Button variant="ghost" aria-label="Tinglash" loading={loading === id} onClick={() => speak(en, id)}><IconSpeaker className="size-4" /></Button>
    </div>
    {uz && <p className="mt-2 text-sm text-mist-400">{uz}</p>}
    {note && <p className="mt-2 text-xs leading-6 text-brand-200">{note}</p>}
  </div>
}

/** Turns the whole v3 theory into short Selfi turns, one idea each. */
export function buildTalk(teaching: Teaching, title: string): TalkStep[] {
  const signals = teaching.signal_words ?? []
  const steps: TalkStep[] = []
  const examples = teaching.examples
  const used = new Set<number>()
  const take = (index: number) => { used.add(index); return examples[index] }
  steps.push({ type: 'talk', key: 'goal', section: 'Maqsad', mood: 'teach', say: <>Bugungi maqsadimiz: <b>{teaching.objective_uz}</b></> })
  const paragraphs = (teaching.explanation_uz || teaching.usage_uz).split(/\n{2,}/).map(p => p.trim()).filter(Boolean)
  const explainMoods: MascotMood[] = ['teach', 'read', 'idea', 'point']
  paragraphs.forEach((paragraph, i) => steps.push({ type: 'talk', key: `p${i}`, section: 'Tushuntirish', mood: explainMoods[i % explainMoods.length]!, say: paragraph }))
  steps.push({ type: 'talk', key: 'formula', section: 'Formula', mood: 'point', animate: 'bounce', say: 'Mana gapning tuzilishi. Shu qolipni eslab qoling:',
    body: () => <div className="formula-card"><span>Gap tuzilishi</span><p>{teaching.formula}</p></div> })
  ;(teaching.forms ?? []).forEach((row, i) => steps.push({ type: 'talk', key: `f${i}`, section: 'Shakllari', mood: i % 2 ? 'write' : 'point',
    say: <><b>{row.label_uz}</b> shakli shunday tuziladi:</>,
    body: (speak, loading) => <div className="space-y-3"><div className="formula-card"><span>{row.label_uz}</span><p>{row.pattern}</p></div>
      <Example en={row.example} signals={signals} id={`form-${i}`} speak={speak} loading={loading} /></div> }))
  ;(teaching.usage_cases_uz ?? []).forEach((usage, i) => {
    const example = i < examples.length ? take(i) : undefined
    steps.push({ type: 'talk', key: `u${i}`, section: 'Qachon ishlatiladi', mood: i % 2 ? 'idea' : 'teach', animate: i % 2 ? 'bounce' : undefined,
      say: <><span className="sl-count">{i + 1}</span>{usage}</>,
      body: example ? (speak, loading) => <Example en={example.en} uz={example.uz} note={example.note_uz} signals={signals} id={`usage-${i}`} speak={speak} loading={loading} /> : undefined })
  })
  if (signals.length) steps.push({ type: 'talk', key: 'signals', section: 'Signal soʼzlar', mood: 'listen', say: 'Gapda mana bu soʼzlarni eshitsangiz yoki koʼrsangiz — shu qoida kerak:',
    body: () => <div className="flex flex-wrap gap-2">{signals.map((word, i) => <span key={word} className="lesson-chip sl-chip" style={{ animationDelay: `${i * 70}ms` }}>{word}</span>)}</div> })
  const rest = examples.map((example, i) => ({ example, i })).filter(({ i }) => !used.has(i))
  for (let i = 0; i < rest.length; i += 2) {
    const pair = rest.slice(i, i + 2)
    steps.push({ type: 'talk', key: `e${i}`, section: 'Misollar', mood: i % 4 ? 'read' : 'happy', say: i ? 'Yana misollar. Tinglab, takrorlab koʼring:' : 'Endi misollarni tinglaymiz. Belgilangan soʼzlarga eʼtibor bering:',
      body: (speak, loading) => <div className="space-y-3">{pair.map(({ example, i: index }) =>
        <Example key={index} en={example.en} uz={example.uz} note={example.note_uz} signals={signals} id={`ex-${index}`} speak={speak} loading={loading} />)}</div> })
  }
  if (teaching.compare) {
    const compare = teaching.compare
    steps.push({ type: 'talk', key: 'compare', section: 'Solishtiring', mood: 'confused', animate: 'wiggle', say: <>Koʼpchilik buni <b>{compare.topic}</b> bilan adashtiradi. Farqi:</>,
      body: () => <div className="lesson-note space-y-3"><p className="text-sm leading-7 text-mist-200">{compare.explanation_uz}</p>
        {compare.examples.map((item, i) => <p key={i} className="text-sm text-mist-200">{item.en} <span className="text-mist-500">— {item.uz}</span></p>)}</div> })
  }
  teaching.mistakes.forEach((item, i) => steps.push({ type: 'talk', key: `m${i}`, section: 'Koʼp uchraydigan xatolar', mood: 'oops', animate: 'shake',
    say: i ? 'Yana bitta tuzoq:' : 'Ehtiyot boʼling! Mana shu xato juda koʼp uchraydi:',
    body: () => <div className="mistake-card"><p className="sl-strike text-sm text-danger-400">{item.wrong}</p>
      <p className="sl-fix mt-2 text-sm font-semibold text-ok-400">✓ {item.right}</p>
      <p className="mt-2 text-sm leading-7 text-mist-400">{item.why_uz}</p></div> }))
  if (teaching.ielts_tip_uz) steps.push({ type: 'talk', key: 'ielts', section: 'IELTS', mood: 'proud', say: 'IELTS uchun maslahat:',
    body: () => <div className="rounded-xl border border-brand-500/25 bg-brand-500/8 p-4"><p className="text-sm leading-7 text-mist-200">{teaching.ielts_tip_uz}</p></div> })
  steps.push({ type: 'talk', key: 'done', section: 'Tayyor', mood: 'cheer', animate: 'jump', say: <>Ajoyib! <b>{title}</b> qoidasini toʼliq koʼrib chiqdik. Endi mashq qilamiz!</> })
  return steps
}

/** Interleaves a quick check after every three explanation turns. */
function withChecks(talk: TalkStep[], drills: GrammarDrill[]): Step[] {
  const checks = drills.filter((d): d is Extract<GrammarDrill, { kind: 'choose' }> => d.kind === 'choose').slice(0, 3)
  const result: Step[] = []
  let since = 0
  talk.forEach((step, i) => {
    result.push(step)
    since += 1
    const last = i === talk.length - 1
    if (since >= 3 && !last && checks.length && ['Tushuntirish', 'Shakllari', 'Qachon ishlatiladi', 'Misollar', 'Koʼp uchraydigan xatolar'].includes(step.section)) {
      const drill = checks.shift()!
      result.push({ type: 'check', key: `check-${drill.id}`, drill })
      since = 0
    }
  })
  return result
}

function QuickCheck({ step, lesson, onResult }: {
  step: CheckStep; lesson: GrammarLesson; onResult: (id: number, result: GrammarDrillFeedback & { progress: GrammarPracticeProgress }) => void
}) {
  const previous = lesson.drill_feedback?.[String(step.drill.id)]
  const [choice, setChoice] = useState(previous?.given ?? '')
  const [result, setResult] = useState<GrammarDrillFeedback | null>(previous ?? null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const haptics = useHaptics()
  async function check() {
    if (!choice || busy) return
    setBusy(true); setError(null)
    try {
      const verdict = await api.grammar.drill(lesson.topic_id, { attempt_id: lesson.attempt_id, drill_id: step.drill.id, answer: choice })
      setResult(verdict); onResult(step.drill.id, verdict)
      if (verdict.correct) haptics.correct(); else haptics.wrong()
    } catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setBusy(false) }
  }
  return <div className="space-y-4">
    <MascotBubble mood={result ? result.correct ? 'clap' : 'oops' : 'thinking'} variant={result ? 'shout' : 'thought'} size={76}
      animate={result ? 'none' : undefined} motion={result ? (result.correct ? 'celebrate' : 'head-shake') : undefined}>
      <p className="text-sm font-semibold text-mist-100">{result ? result.correct ? 'Barakalla! Toʼgʼri topdingiz.' : 'Hechqisi yoʼq — mana toʼgʼrisi:' : 'Tezkor tekshiruv! Qaysi biri toʼgʼri?'}</p>
    </MascotBubble>
    <p className="ex-prompt">{step.drill.prompt_uz}</p>
    <ChoiceTiles name={`quick-${step.drill.id}`} options={step.drill.options} value={choice} onChange={setChoice} disabled={busy || Boolean(result)} correct={result ? result.answer : undefined} />
    {result && <p className="text-sm leading-7 text-mist-300">{result.explanation_uz}</p>}
    {error && <p role="alert" className="text-sm text-danger-400">{error}</p>}
    {!result && <Button className="w-full" disabled={!choice} loading={busy} onClick={() => void check()}>Tekshirish</Button>}
  </div>
}

function TalkBody({ step, speak, loading }: { step: TalkStep; speak: Speak; loading: string | null }) {
  return <>{step.body?.(speak, loading)}</>
}

/** Selfi teaches the whole topic as a conversation, then hands over to practice. */
export function LessonIntro({ lesson, onDone, onDrill }: {
  lesson: GrammarLesson; onDone: () => void
  onDrill: (id: number, result: GrammarDrillFeedback & { progress: GrammarPracticeProgress }) => void
}) {
  const teaching = lesson.teaching!
  const tts = useTts()
  const speak: Speak = (text, key) => void tts.speak(text, key)
  const talk = useMemo(() => buildTalk(teaching, lesson.title), [teaching, lesson.title])
  const steps = useMemo(() => withChecks(talk, teaching.drills ?? []), [talk, teaching.drills])
  const [index, setIndex] = useState(-1)
  const [summary, setSummary] = useState(false)
  const [answered, setAnswered] = useState<Set<string>>(() => new Set())
  const go = (next: number) => { tts.stop(); setIndex(next); window.scrollTo({ top: 0, behavior: 'smooth' }) }

  if (summary) return <div className="animate-rise space-y-5">
    <MascotBubble mood="read" size={72}><p className="text-sm font-semibold text-mist-100">Butun qoida bir sahifada. Shoshilmasdan oʼqing.</p></MascotBubble>
    <h3 className="text-2xl font-black text-mist-50">{lesson.title}</h3>
    {talk.map(step => <section key={step.key} className="sl-summary-item space-y-3">
      <p className="eyebrow text-brand-300">{step.section}</p>
      <div className="text-base leading-8 text-mist-200">{step.say}</div>
      <TalkBody step={step} speak={speak} loading={tts.loadingKey} />
    </section>)}
    <div className="lesson-actions grid grid-cols-2 gap-3">
      <Button variant="outline" onClick={() => setSummary(false)}>Selfi bilan davom</Button>
      <Button onClick={() => { tts.stop(); onDone() }}>Mashqqa oʼtamiz</Button>
    </div>
  </div>

  if (index < 0) return <div className="lesson-intro lesson-stage animate-rise space-y-6">
    <div className="sl-scene">
      <TopicSceneLazy topicId={lesson.topic_id} fallback={<TopicScene topicId={lesson.topic_id} size={220} />} />
      <MySelfi mood="wave" size={110} className="sl-scene-mascot" />
    </div>
    <div className="lesson-bubble mx-auto text-center">
      <p className="text-lg font-bold text-mist-50">Salom! Men Selfi. Bugun: {lesson.title}</p>
      <p className="mt-2 text-sm leading-7 text-mist-300">Qoidani boshidan oxirigacha birga, qadamma-qadam oʼrganamiz. Oraliqda kichik savollar ham boʼladi.</p>
    </div>
    {teaching.discovery.context_uz && <div className="lesson-scene">
      <p className="text-xs font-semibold uppercase tracking-wider text-mist-500">Vaziyat</p>
      <p className="mt-2 text-sm leading-7 text-mist-200">{teaching.discovery.context_uz}</p>
    </div>}
    <div className="lesson-actions"><Button className="w-full" onClick={() => go(0)}>Boshladik!</Button></div>
    <div className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-mist-500">
      <button type="button" onClick={() => setSummary(true)} className="underline underline-offset-4">Hammasini bir sahifada koʼrish</button>
      <button type="button" onClick={() => { tts.stop(); onDone() }} className="underline underline-offset-4">Qoidani bilaman — mashqqa oʼtish</button>
    </div>
  </div>

  const step = steps[index]!
  const last = index === steps.length - 1
  const locked = step.type === 'check' && !answered.has(step.key) && !lesson.drill_feedback?.[String(step.drill.id)]
  const percent = Math.round((index + 1) / steps.length * 100)
  const section = step.type === 'talk' ? step.section : 'Tekshiruv'
  return <div className="lesson-stage space-y-5">
    <div className="flex items-center gap-3">
      <div className="play-bar flex-1" role="progressbar" aria-label="Tushuntirish" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${Math.max(4, percent)}%` }} /></div>
      <span className="text-xs font-bold text-mist-500">{index + 1}/{steps.length}</span>
    </div>
    <div key={step.key} className={`lesson-card space-y-5 ${ENTRANCES[index % ENTRANCES.length]}`}>
      <p className="eyebrow text-brand-300">{section}</p>
      {step.type === 'talk'
        ? <><MySelfiBubble mood={step.mood} animate={step.animate} size={80}><div className="text-sm leading-7 text-mist-100">{step.say}</div></MySelfiBubble>
          <TalkBody step={step} speak={speak} loading={tts.loadingKey} /></>
        : <QuickCheck step={step} lesson={lesson} onResult={(id, result) => { setAnswered(old => new Set(old).add(step.key)); onDrill(id, result) }} />}
    </div>
    <div className="lesson-actions grid grid-cols-2 gap-3">
      <Button variant="outline" onClick={() => go(index - 1)}>Orqaga</Button>
      <Button disabled={locked} onClick={() => last ? (tts.stop(), onDone()) : go(index + 1)}>{last ? 'Mashqqa oʼtamiz' : 'Keyingisi'}</Button>
    </div>
    <div className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-xs text-mist-500">
      <button type="button" onClick={() => setSummary(true)} className="underline underline-offset-4">Hammasini bir sahifada koʼrish</button>
    </div>
    {tts.error && <p role="alert" className="text-sm text-danger-400">{tts.error}</p>}
  </div>
}
