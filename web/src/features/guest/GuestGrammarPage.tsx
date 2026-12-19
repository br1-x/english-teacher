import { useEffect, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ContinueLinks, GuestFrame } from './GuestFrame.tsx'
import { loadGrammarTopic, type GrammarTopic } from './guest-content.ts'
import { GuestLessonFlow } from './GuestLessonFlow.tsx'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className="guest-section"><p className="guest-eyebrow">{title}</p>{children}</section>
}

function Paragraphs({ text }: { text: string }) {
  return <>{text.split(/\n\s*\n/).map(part => part.trim()).filter(Boolean).map((part, index) => <p key={index}>{part}</p>)}</>
}

/** Teaching text only. Exercises and answer keys are never in the offline bundle. */
export function GuestGrammarPage({ topicId }: { topicId: string }) {
  const [topic, setTopic] = useState<GrammarTopic | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'missing'>('loading')
  const [reference, setReference] = useState(false)
  useEffect(() => {
    let active = true
    setState('loading')
    loadGrammarTopic(topicId)
      .then(data => { if (active) { setTopic(data); setState('ready') } })
      .catch(() => { if (active) { setTopic(null); setState('missing') } })
    return () => { active = false }
  }, [topicId])
  useEffect(() => {
    const previous = document.title
    document.title = topic ? `${topic.title} — SelfENG` : 'SelfENG — Grammatika'
    return () => { document.title = previous }
  }, [topic])
  if (state === 'loading') return <GuestFrame><main id="guest-main" className="guest-lesson-main"><p>Yuklanmoqda…</p></main></GuestFrame>
  if (!topic) return <GuestFrame>
    <main id="guest-main" className="guest-lesson-main">
      <h1 tabIndex={-1}>Dars topilmadi.</h1>
      <p>Sinab ko‘rish uchun darslardan birini tanlang.</p>
      <Link className="guest-text-button guest-back-link" to="/">← Barcha bepul darslar</Link>
    </main>
  </GuestFrame>

  if (!reference) return <GuestLessonFlow key={topic.id} topic={topic} onReference={() => { setReference(true); window.scrollTo({ top: 0 }) }} />
  return <LessonReference topic={topic} onBack={() => { setReference(false); window.scrollTo({ top: 0 }) }} />
}

/** Full written theory for the lesson, shown on demand from the lesson flow. */
function LessonReference({ topic, onBack }: { topic: GrammarTopic; onBack: () => void }) {
  const teaching = topic.teaching
  const examples = teaching.examples ?? []
  return <GuestFrame>
    <main id="guest-main" className="guest-lesson-main guest-coral">
      <div className="guest-lesson-top"><button type="button" className="guest-text-button" onClick={onBack}>← Mashqqa qaytish</button><span>{topic.level} · GRAMMATIKA</span></div>
      <div className="guest-question-heading">
        <p className="guest-eyebrow">{topic.level} · SELFENG KURSI</p>
        <h1 tabIndex={-1}>{topic.title}</h1>
        {teaching.objective_uz && <p>{teaching.objective_uz}</p>}
      </div>
      {topic.material && <Section title="KIRISH"><Paragraphs text={topic.material} /></Section>}
      {teaching.formula && <Section title="FORMULA"><code className="guest-formula" lang="en">{teaching.formula}</code></Section>}
      {teaching.usage_uz && <Section title="QACHON ISHLATILADI"><Paragraphs text={teaching.usage_uz} /></Section>}
      {teaching.explanation_uz && <Section title="BATAFSIL"><Paragraphs text={teaching.explanation_uz} /></Section>}
      {teaching.forms?.length ? <Section title="SHAKLLAR">
        <div className="guest-table-wrap"><table className="guest-table">
          <thead><tr><th scope="col">Turi</th><th scope="col">Tuzilishi</th><th scope="col">Misol</th></tr></thead>
          <tbody>{teaching.forms.map((row, index) => <tr key={index}><td>{row.label_uz}</td><td lang="en">{row.pattern}</td><td lang="en">{row.example}</td></tr>)}</tbody>
        </table></div>
      </Section> : null}
      {teaching.usage_cases_uz?.length ? <Section title="HOLATLAR"><ul className="guest-recap">{teaching.usage_cases_uz.map(line => <li key={line}>{line}</li>)}</ul></Section> : null}
      {teaching.signal_words?.length ? <Section title="BELGILAR"><div className="guest-chips">{teaching.signal_words.map(word => <span key={word} className="guest-chip">{word}</span>)}</div></Section> : null}
      {teaching.examples?.length ? <Section title="MISOLLAR"><ul className="guest-examples">{examples.map((row, index) => <li key={index}>
        <p lang="en">{row.en}</p><span>{row.uz}</span>{row.note_uz && <small>{row.note_uz}</small>}
      </li>)}</ul></Section> : topic.examples?.length ? <Section title="MISOLLAR"><ul className="guest-examples">{topic.examples.map(line => <li key={line}><p lang="en">{line}</p></li>)}</ul></Section> : null}
      {teaching.mistakes?.length ? <Section title="KO‘P UCHRAYDIGAN XATOLAR"><ul className="guest-examples">{teaching.mistakes.map((row, index) => <li key={index}>
        <p lang="en"><s>{row.wrong}</s></p><p lang="en"><strong>{row.right}</strong></p>{row.why_uz && <span>{row.why_uz}</span>}
      </li>)}</ul></Section> : null}
      {teaching.compare?.topic && <Section title={`FARQ: ${teaching.compare.topic}`}>
        {teaching.compare.explanation_uz && <Paragraphs text={teaching.compare.explanation_uz} />}
        {teaching.compare.examples?.length ? <ul className="guest-examples">{teaching.compare.examples.map((row, index) => <li key={index}><p lang="en">{row.en}</p><span>{row.uz}</span></li>)}</ul> : null}
      </Section>}
      {teaching.ielts_tip_uz && <aside className="guest-takeaway"><p className="guest-eyebrow">IELTS MASLAHATI</p><p>{teaching.ielts_tip_uz}</p></aside>}
      <section className="guest-after-lesson"><h2>Mashqlar uchun hisobga kiring.</h2><p>Hisobga kirish ixtiyoriy. Mashqlar va progress faqat hisobda saqlanadi.</p><ContinueLinks /></section>
    </main>
  </GuestFrame>
}
