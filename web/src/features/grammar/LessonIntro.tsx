import { useMemo, useState, type ReactNode } from 'react'
import type { GrammarLesson } from '../../api/client.ts'
import { IconSpeaker } from '../../components/icons.tsx'
import { Mascot, MascotBubble } from '../../components/mascot/Mascot.tsx'
import { Button } from '../../components/ui.tsx'
import { useTts } from '../tts/useTts.ts'

type Teaching = NonNullable<GrammarLesson['teaching']>
type Mood = 'happy' | 'wave' | 'thinking' | 'celebrate' | 'sad' | 'sleep'
interface Card { key: string; title: string; mood: Mood; say: string; body: ReactNode }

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

function buildCards(teaching: Teaching, speak: (text: string, key: string) => void, loadingKey: string | null): Card[] {
  const signals = teaching.signal_words ?? []
  const cards: Card[] = []
  const rule = teaching.explanation_uz?.split(/\n{2,}/)[0] || teaching.usage_uz
  cards.push({
    key: 'rule', title: 'Qoida', mood: 'happy', say: 'Avval qoidaning oʼzini koʼramiz.',
    body: <div className="space-y-4">
      <p className="text-base leading-8 text-mist-200">{rule}</p>
      <div className="formula-card"><span>Gap tuzilishi</span><p>{teaching.formula}</p></div>
    </div>,
  })
  if (teaching.forms?.length) cards.push({
    key: 'forms', title: 'Shakllari', mood: 'thinking', say: 'Darak, inkor va soʼroq gapda shunday boʼladi.',
    body: <div className="space-y-3">{teaching.forms.map((row, i) => <div key={i} className="example-card">
      <p className="text-xs font-semibold uppercase tracking-wider text-mist-500">{row.label_uz}</p>
      <p className="mt-1 font-semibold text-brand-200">{row.pattern}</p>
      <p className="mt-1 text-sm text-mist-200">{row.example}</p>
    </div>)}</div>,
  })
  if (teaching.usage_cases_uz?.length || signals.length) cards.push({
    key: 'usage', title: 'Qachon ishlatiladi', mood: 'wave', say: 'Mana bu soʼzlarni koʼrsangiz, shu qoida kerak!',
    body: <div className="space-y-4">
      {!!teaching.usage_cases_uz?.length && <ul className="space-y-2">{teaching.usage_cases_uz.map((item, i) => <li key={i} className="flex gap-3 text-sm leading-7 text-mist-200"><span aria-hidden className="mt-1 grid size-6 shrink-0 place-items-center rounded-full bg-brand-500/20 text-xs font-bold text-brand-200">{i + 1}</span>{item}</li>)}</ul>}
      {!!signals.length && <div><p className="text-xs font-semibold uppercase tracking-wider text-mist-500">Signal soʼzlar</p><div className="mt-2 flex flex-wrap gap-2">{signals.map(word => <span key={word} className="lesson-chip">{word}</span>)}</div></div>}
    </div>,
  })
  cards.push({
    key: 'examples', title: 'Misollar', mood: 'happy', say: 'Tinglang va belgilangan soʼzlarga eʼtibor bering.',
    body: <div className="space-y-3">{teaching.examples.slice(0, 3).map((item, i) => <div key={i} className="example-card">
      <div className="flex items-start justify-between gap-2">
        <p className="text-lg font-medium leading-8 text-mist-100"><Highlighted text={item.en} words={signals} /></p>
        <Button variant="ghost" aria-label={`${i + 1}-misolni tinglash`} loading={loadingKey === `intro-${i}`} onClick={() => speak(item.en, `intro-${i}`)}><IconSpeaker className="size-4" /></Button>
      </div>
      <p className="mt-2 text-sm text-mist-400">{item.uz}</p>
      {item.note_uz && <p className="mt-2 text-xs leading-6 text-brand-200">{item.note_uz}</p>}
    </div>)}</div>,
  })
  if (teaching.mistakes.length) cards.push({
    key: 'mistakes', title: 'Ehtiyot boʼling', mood: 'thinking', say: 'Koʼpchilik shu yerda adashadi. Siz adashmang!',
    body: <div className="space-y-3">{teaching.mistakes.slice(0, 2).map((item, i) => <div key={i} className="mistake-card">
      <p className="text-sm text-danger-400 line-through decoration-2">{item.wrong}</p>
      <p className="mt-2 text-sm font-semibold text-ok-400">{item.right}</p>
      <p className="mt-2 text-sm leading-7 text-mist-400">{item.why_uz}</p>
    </div>)}</div>,
  })
  return cards
}

/** Steps 1–2 of a lesson: Selfi sets the scene, then the rule as short swipeable cards. */
export function LessonIntro({ teaching, title, onDone }: { teaching: Teaching; title: string; onDone: () => void }) {
  const tts = useTts()
  const [step, setStep] = useState(0)
  const cards = buildCards(teaching, (text, key) => void tts.speak(text, key), tts.loadingKey)
  const total = cards.length + 1
  const go = (next: number) => { tts.stop(); setStep(next) }

  if (step === 0) return <div key="intro" className="lesson-intro animate-rise space-y-6">
    <div className="flex flex-col items-center gap-4 pt-2 text-center">
      <Mascot mood="wave" size={132} />
      <div className="lesson-bubble">
        <p className="text-lg font-bold text-mist-50">Salom! Bugun: {title}</p>
        <p className="mt-2 text-sm leading-7 text-mist-300">Men Selfi. Avval qoidani qisqa kartochkalarda koʼramiz, keyin birga mashq qilamiz.</p>
      </div>
    </div>
    {teaching.discovery.context_uz && <div className="lesson-scene">
      <p className="text-xs font-semibold uppercase tracking-wider text-mist-500">Vaziyat</p>
      <p className="mt-2 text-sm leading-7 text-mist-200">{teaching.discovery.context_uz}</p>
    </div>}
    <Button className="w-full" onClick={() => go(1)}>Boshladik!</Button>
    <button type="button" onClick={onDone} className="w-full text-center text-xs text-mist-500 underline underline-offset-4">Qoidani bilaman — mashqqa oʼtish</button>
  </div>

  const card = cards[step - 1]!
  const last = step === cards.length
  return <div className="space-y-5">
    <div className="flex items-center justify-center gap-1.5" aria-label={`Tushuntirish ${step}/${cards.length}`}>
      {cards.map((c, i) => <span key={c.key} className={`lesson-dot ${i + 1 === step ? 'is-active' : i + 1 < step ? 'is-done' : ''}`} />)}
    </div>
    <div key={card.key} className="lesson-card animate-rise space-y-5">
      <MascotBubble mood={card.mood} size={72} align="left"><p className="text-sm font-semibold text-mist-100">{card.say}</p></MascotBubble>
      <h3 className="text-xl font-bold text-mist-50">{card.title}</h3>
      {card.body}
    </div>
    <div className="grid grid-cols-2 gap-3">
      <Button variant="outline" onClick={() => go(step - 1)}>Orqaga</Button>
      <Button onClick={() => last ? (tts.stop(), onDone()) : go(step + 1)}>{last ? 'Mashqqa oʼtamiz' : 'Keyingisi'}</Button>
    </div>
    <p className="text-center text-xs text-mist-600">{step} / {total - 1}</p>
  </div>
}
