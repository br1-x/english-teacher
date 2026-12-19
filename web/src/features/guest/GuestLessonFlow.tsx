import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Mascot, MascotBubble, type MascotAnimation, type MascotMood } from '../../components/mascot/Mascot.tsx'
import { ContinueLinks, GuestFrame } from './GuestFrame.tsx'
import { grammarPath, loadGrammarIndex, type GrammarRow, type GrammarTopic } from './guest-content.ts'
import { buildLessonFlow, gradeExercise, type LessonCard, type LessonExercise, type LessonFlow } from './lesson-flow.ts'
import './guest-lesson.css'

type Phase = 'intro' | 'cards' | 'exercises' | 'finish'
type Status = 'idle' | 'right' | 'wrong' | 'revealed'

const CARD_MOODS: MascotMood[] = ['teach', 'read', 'idea', 'point']

function scrollTop() { window.scrollTo({ top: 0, behavior: 'smooth' }) }

/** Next lesson in syllabus order, so the finish screen can point forward. */
function useNextLesson(topicId: string): GrammarRow | null {
  const [next, setNext] = useState<GrammarRow | null>(null)
  useEffect(() => {
    let active = true
    loadGrammarIndex().then(rows => {
      if (!active) return
      const sorted = [...rows].sort((a, b) => a.order - b.order)
      const at = sorted.findIndex(row => row.id === topicId)
      setNext(at >= 0 ? sorted[at + 1] ?? null : null)
    }).catch(() => { if (active) setNext(null) })
    return () => { active = false }
  }, [topicId])
  return next
}

/** Intro → explanation cards → exercises → finish, in the same order as the grammar lesson. */
export function GuestLessonFlow({ topic, onReference }: { topic: GrammarTopic; onReference: () => void }) {
  const flow: LessonFlow = useMemo(() => buildLessonFlow(topic), [topic])
  const next = useNextLesson(topic.id)
  const [phase, setPhase] = useState<Phase>('intro')
  const [cardIndex, setCardIndex] = useState(0)
  const [exerciseIndex, setExerciseIndex] = useState(0)
  const [results, setResults] = useState<boolean[]>([])
  const [streak, setStreak] = useState(0)

  const go = (next: Phase) => { setPhase(next); scrollTop() }
  const restart = () => { setCardIndex(0); setExerciseIndex(0); setResults([]); setStreak(0); go('intro') }

  function finishExercise(firstTry: boolean) {
    setStreak(firstTry ? streak + 1 : 0)
    setResults(old => [...old, firstTry])
    if (exerciseIndex + 1 < flow.exercises.length) { setExerciseIndex(exerciseIndex + 1); scrollTop() }
    else go('finish')
  }

  if (phase === 'intro') return <IntroScreen topic={topic} flow={flow}
    onStart={() => go(flow.cards.length ? 'cards' : 'exercises')} onReference={onReference} />

  if (phase === 'cards') return <CardsScreen cards={flow.cards} index={cardIndex}
    onBack={() => { if (cardIndex === 0) go('intro'); else { setCardIndex(cardIndex - 1); scrollTop() } }}
    onNext={() => { if (cardIndex + 1 < flow.cards.length) { setCardIndex(cardIndex + 1); scrollTop() } else go('exercises') }} />

  if (phase === 'exercises') {
    const exercise = flow.exercises[exerciseIndex]!
    return <ExerciseScreen key={exerciseIndex} exercise={exercise} index={exerciseIndex} total={flow.exercises.length}
      streak={streak} onDone={finishExercise} />
  }

  const score = results.filter(Boolean).length
  return <FinishScreen title={topic.title} score={score} total={flow.exercises.length} next={next}
    onRestart={restart} onReference={onReference} />
}

function Bubble({ mood, children, size = 88, animate }: { mood: MascotMood; children: ReactNode; size?: number; animate?: MascotAnimation }) {
  return <MascotBubble mood={mood} size={size} animate={animate}>{children}</MascotBubble>
}

function IntroScreen({ topic, flow, onStart, onReference }: { topic: GrammarTopic; flow: LessonFlow; onStart: () => void; onReference: () => void }) {
  const words = flow.sample?.en.split(/\s+/) ?? []
  return <GuestFrame>
    <main id="guest-main" className="guest-lesson-main guest-coral">
      <div className="guest-lesson-top"><Link to="/">← Barcha bepul darslar</Link><span>{topic.level} · GRAMMATIKA</span></div>
      <div className="gl-stage gl-rise">
        <h1 tabIndex={-1}>{topic.title}</h1>
        <Bubble mood="wave" size={104}><p className="text-sm font-semibold">Salom! Men Selfi. Bugun birga o‘rganamiz.</p></Bubble>
        {topic.teaching.objective_uz && <p className="gl-objective">{topic.teaching.objective_uz}</p>}
        {flow.sample && <div className="gl-sample" aria-label="Misol gap">
          <p lang="en" className="gl-sample-line">{words.map((word, i) => <span key={i} className="gl-pop" style={{ animationDelay: `${i * 110}ms` }}>{word} </span>)}</p>
          <span className="gl-sample-uz">{flow.sample.uz}</span>
        </div>}
        <ul className="gl-plan" aria-label="Dars tarkibi">
          <li>{flow.cards.length} ta qisqa karta</li>
          <li>{flow.exercises.length} ta mashq</li>
          <li>Oxirida yulduzlar</li>
        </ul>
        <button type="button" className="gl-big" onClick={onStart}>Boshladik!</button>
        <button type="button" className="gl-text-link" onClick={onReference}>To‘liq qoida sahifasi</button>
      </div>
    </main>
  </GuestFrame>
}

function CardsScreen({ cards, index, onBack, onNext }: { cards: LessonCard[]; index: number; onBack: () => void; onNext: () => void }) {
  const card = cards[index]!
  const last = index === cards.length - 1
  return <GuestFrame>
    <main id="guest-main" className="guest-lesson-main guest-coral">
      <div className="gl-progress" role="progressbar" aria-label="Kartalar" aria-valuemin={0} aria-valuemax={cards.length} aria-valuenow={index + 1}>
        <i style={{ width: `${((index + 1) / cards.length) * 100}%` }} />
      </div>
      <div className="gl-stage">
        <p className="guest-eyebrow gl-eyebrow">{index + 1}/{cards.length} · {card.title}</p>
        <div key={index} className="gl-card gl-rise">
          <CardBody card={card} />
        </div>
        <Bubble mood={CARD_MOODS[index % CARD_MOODS.length]!} size={80}><p className="text-sm font-semibold">{last ? 'Endi mashq qilamiz!' : 'Yana bir muhim fikr:'}</p></Bubble>
        <div className="gl-actions">
          <button type="button" className="gl-outline" onClick={onBack}>Orqaga</button>
          <button type="button" className="gl-big" onClick={onNext}>{last ? 'Mashqlarga o‘tamiz' : 'Keyingisi'}</button>
        </div>
      </div>
    </main>
  </GuestFrame>
}

function CardBody({ card }: { card: LessonCard }) {
  if (card.kind === 'rule') return <>
    {card.formula && <><p className="guest-eyebrow gl-eyebrow">FORMULA</p><code className="guest-formula gl-formula" lang="en">{card.formula}</code></>}
    {card.paragraphs.map((text, i) => <p key={i} className="gl-text">{text}</p>)}
  </>
  if (card.kind === 'forms') return <ul className="gl-list">
    {card.rows.map((row, i) => <li key={i}><span className="gl-label">{row.label}</span><code lang="en">{row.pattern}</code><span lang="en" className="gl-example">{row.example}</span></li>)}
  </ul>
  if (card.kind === 'examples') return <ul className="gl-list">
    {card.rows.map((row, i) => <li key={i}><span lang="en" className="gl-example">{row.en}</span><span className="gl-sub">{row.uz}</span></li>)}
  </ul>
  if (card.kind === 'usage') return <ul className="gl-bullets">{card.items.map((item, i) => <li key={i}>{item}</li>)}</ul>
  return <div className="gl-mistake">
    <p lang="en" className="gl-wrong"><s>{card.wrong}</s></p>
    <p lang="en" className="gl-right">✓ {card.right}</p>
    {card.why && <p className="gl-sub">{card.why}</p>}
  </div>
}

function ExerciseScreen({ exercise, index, total, streak, onDone }: {
  exercise: LessonExercise; index: number; total: number; streak: number; onDone: (firstTry: boolean) => void
}) {
  const [attempt, setAttempt] = useState(0)
  const [misses, setMisses] = useState(0)
  const [status, setStatus] = useState<Status>('idle')

  function check(given: string) {
    if (status !== 'idle') return
    if (gradeExercise(exercise, given)) { setStatus('right'); return }
    const count = misses + 1
    setMisses(count)
    setStatus(count >= 2 ? 'revealed' : 'wrong')
  }
  const retry = () => { setStatus('idle'); setAttempt(value => value + 1) }
  const percent = Math.round((index / total) * 100)
  const mood: MascotMood = status === 'right' ? 'celebrate' : status === 'idle' ? 'thinking' : 'sad'

  return <GuestFrame>
    <main id="guest-main" className="guest-lesson-main guest-coral">
      <div className="gl-progress" role="progressbar" aria-label="Mashqlar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={index}>
        <i style={{ width: `${Math.max(4, percent)}%` }} />
      </div>
      <div className="gl-top-row"><span className="guest-eyebrow gl-eyebrow">MASHQ {index + 1}/{total}</span>
        {streak >= 2 && <span className="gl-combo" aria-live="polite">🔥 {streak} ketma-ket!</span>}</div>
      <div className="gl-stage">
        <div className="gl-bubble-row">
          <Mascot mood={mood} size={70} animate={status === 'right' ? 'jump' : undefined} className="shrink-0" />
          <p className="gl-prompt">{exercise.prompt}</p>
        </div>
        <div key={attempt}>
          {exercise.kind === 'choose' && <ChooseBody exercise={exercise} status={status} onCheck={check} />}
          {exercise.kind === 'order' && <OrderBody exercise={exercise} disabled={status !== 'idle'} onCheck={check} />}
          {exercise.kind === 'gap' && <GapBody exercise={exercise} disabled={status !== 'idle'} onCheck={check} />}
        </div>
        {status !== 'idle' && <Feedback exercise={exercise} status={status} />}
        {status === 'right' && <button type="button" className="gl-big" onClick={() => onDone(misses === 0)}>Davom etamiz <span aria-hidden="true">→</span></button>}
        {status === 'revealed' && <button type="button" className="gl-big" onClick={() => onDone(false)}>Davom etamiz <span aria-hidden="true">→</span></button>}
        {status === 'wrong' && <button type="button" className="gl-outline gl-wide" onClick={retry}>Qayta urinish ↻</button>}
        {status === 'idle' && exercise.kind !== 'choose' && <p className="gl-hint">Xato qilish — o‘rganishning bir qismi.</p>}
      </div>
    </main>
  </GuestFrame>
}

function Feedback({ exercise, status }: { exercise: LessonExercise; status: Status }) {
  if (status === 'right') return <div className="gl-feedback is-right" aria-live="polite">
    <Bubble mood="clap" size={64}><p className="text-sm font-semibold">Ha, aynan shunday!</p></Bubble>
    <p>{exercise.explanation}</p>
  </div>
  return <div className="gl-feedback is-wrong" aria-live="polite">
    <Bubble mood={status === 'revealed' ? 'oops' : 'thinking'} size={64}>
      <p className="text-sm font-semibold">{status === 'revealed' ? 'Mana to‘g‘ri javob:' : 'Yana bir bor ko‘rib chiqamiz.'}</p>
    </Bubble>
    {status === 'revealed' && <p lang="en" className="gl-answer">{exercise.answer}</p>}
    <p>{exercise.explanation}</p>
  </div>
}

function ChooseBody({ exercise, status, onCheck }: { exercise: Extract<LessonExercise, { kind: 'choose' }>; status: Status; onCheck: (given: string) => void }) {
  const [picked, setPicked] = useState<string | null>(null)
  return <div className="guest-choices" role="group" aria-label="Javob variantlari">
    {exercise.options.map((option, i) => {
      const isPicked = picked === option
      const cls = !isPicked ? '' : status === 'right' ? 'is-correct' : status === 'wrong' ? 'is-wrong' : ''
      return <button key={option} type="button" className={`guest-choice ${cls}`} disabled={status !== 'idle' && !isPicked}
        onClick={() => { setPicked(option); onCheck(option) }}>
        <span className="guest-choice-letter" aria-hidden="true">{isPicked && status === 'right' ? '✓' : String.fromCharCode(65 + i)}</span>
        <span lang="en">{option}</span>
      </button>
    })}
  </div>
}

function OrderBody({ exercise, disabled, onCheck }: { exercise: Extract<LessonExercise, { kind: 'order' }>; disabled: boolean; onCheck: (given: string) => void }) {
  const [placed, setPlaced] = useState<number[]>([])
  const pool = exercise.tokens.map((_, i) => i).filter(i => !placed.includes(i))
  const full = placed.length === exercise.tokens.length
  return <div className="space-y-4">
    <p className="gl-sub">Tarjima: {exercise.translation}</p>
    <div className="gl-answer-line" aria-label="Sizning gapingiz">
      {placed.length === 0 && <span className="gl-placeholder">Soʼzlarni bosing…</span>}
      {placed.map((tokenIndex, position) => <button key={tokenIndex} type="button" className="gl-token" disabled={disabled}
        onClick={() => setPlaced(placed.filter((_, i) => i !== position))}>{exercise.tokens[tokenIndex]}</button>)}
    </div>
    <div className="gl-pool" aria-label="Soʼzlar">
      {pool.map(tokenIndex => <button key={tokenIndex} type="button" className="gl-token is-pool" disabled={disabled}
        onClick={() => setPlaced([...placed, tokenIndex])}>{exercise.tokens[tokenIndex]}</button>)}
    </div>
    <button type="button" className="gl-big" disabled={!full || disabled}
      onClick={() => onCheck(placed.map(i => exercise.tokens[i]).join(' '))}>Tekshirish</button>
  </div>
}

function GapBody({ exercise, disabled, onCheck }: { exercise: Extract<LessonExercise, { kind: 'gap' }>; disabled: boolean; onCheck: (given: string) => void }) {
  const [value, setValue] = useState('')
  return <form className="gl-gap-form" onSubmit={event => { event.preventDefault(); if (value.trim() && !disabled) onCheck(value) }}>
    <p lang="en" className="gl-gap-line"><span>{exercise.before}</span>
      <input aria-label="Boʼsh joy" autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false}
        maxLength={40} value={value} disabled={disabled} onChange={event => setValue(event.target.value)}
        style={{ width: `${Math.max(4, value.length + 2)}ch` }} />
      <span>{exercise.after}</span></p>
    <button type="submit" className="gl-big" disabled={!value.trim() || disabled}>Tekshirish</button>
  </form>
}

function FinishScreen({ title, score, total, next, onRestart, onReference }: {
  title: string; score: number; total: number; next: GrammarRow | null; onRestart: () => void; onReference: () => void
}) {
  const ratio = total ? score / total : 0
  const stars = ratio >= 0.8 ? 3 : ratio >= 0.5 ? 2 : 1
  return <GuestFrame>
    <main id="guest-main" className="guest-lesson-main guest-coral">
      <div className="gl-stage gl-finish">
        <div className="gl-confetti" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 5) * 120}ms`, background: ['#58cc02', '#1cb0f6', '#ffc800', '#ff4b4b'][i % 4] }} />)}</div>
        <Mascot mood="cheer" size={120} animate="jump" />
        <h1 tabIndex={-1}>Ajoyib! Dars tugadi.</h1>
        <p className="gl-stars" aria-label={`${stars} ta yulduz`}>{[1, 2, 3].map(n => <span key={n} className={n <= stars ? 'is-on' : ''}>★</span>)}</p>
        <p className="gl-sub">{title}: {score}/{total} mashq birinchi urinishda to‘g‘ri.</p>
        {next
          ? <Link className="gl-big" to={grammarPath(next.id)}>Keyingi dars: {next.title} <span aria-hidden="true">→</span></Link>
          : <Link className="gl-big" to="/">Barcha bepul darslar</Link>}
        <div className="gl-actions">
          <button type="button" className="gl-outline" onClick={onRestart}>Qayta ishlash</button>
          <button type="button" className="gl-outline" onClick={onReference}>Qoida sahifasi</button>
        </div>
        <section className="guest-after-lesson"><h2>Mashqlar uchun hisobga kiring.</h2><p>Hisobga kirish ixtiyoriy. Mashqlar va progress faqat hisobda saqlanadi.</p><ContinueLinks /></section>
      </div>
    </main>
  </GuestFrame>
}
