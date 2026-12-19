import { useEffect, useRef } from 'react'

export interface GuestChoice { text: string; explanation: string }
export interface GuestStep {
  id: string
  label: string
  prompt: string
  context: string
  dialogue?: { speaker: string; text: string }[]
  choices: GuestChoice[]
  answer: number
}

/** Single multiple-choice question used by the standalone "Nega eshitmadim?" exercise. */
export function QuestionAnswer({ question, choice, onChoose, onRetry, onNext, nextLabel }: {
  question: GuestStep; choice: number | null; onChoose: (choice: number) => void
  onRetry: () => void; onNext: () => void; nextLabel: string
}) {
  const container = useRef<HTMLDivElement>(null)
  const feedback = useRef<HTMLDivElement>(null)
  const selected = choice === null ? undefined : question.choices[choice]
  const correct = choice === question.answer
  useEffect(() => {
    if (choice !== null) { feedback.current?.focus({ preventScroll: true }); feedback.current?.scrollIntoView({ block: 'nearest' }) }
  }, [choice])
  return <div ref={container}>
    <div className="guest-choices" role="group" aria-label="Javob variantlari">{question.choices.map((item, index) => <button key={item.text} type="button" className={`guest-choice ${choice === index ? correct ? 'is-correct' : 'is-wrong' : ''}`} aria-pressed={choice === index} disabled={choice !== null} onClick={() => onChoose(index)}><span className="guest-choice-letter" aria-hidden="true">{choice === index ? correct ? '✓' : '↻' : String.fromCharCode(65 + index)}</span><span lang="en">{item.text}</span></button>)}</div>
    <div className="guest-feedback-slot" aria-live="polite" aria-atomic="true">{selected ? <div ref={feedback} tabIndex={-1} className={`guest-feedback ${correct ? 'is-correct' : 'is-wrong'}`}><h2>{correct ? 'Ha, aynan shunday!' : 'Yana bir bor ko‘rib chiqamiz.'}</h2><p>{selected.explanation}</p><button type="button" className={`guest-button ${correct ? 'guest-dark' : 'guest-outline'}`} onClick={() => {
      if (correct) onNext()
      else { onRetry(); requestAnimationFrame(() => container.current?.querySelector<HTMLButtonElement>('.guest-choice')?.focus()) }
    }}>{correct ? nextLabel : 'Qayta urinish'} <span aria-hidden="true">{correct ? '→' : '↻'}</span></button></div> : <p className="guest-choice-hint">Bitta javobni tanlang. Xato qilish — o‘rganishning bir qismi.</p>}</div>
  </div>
}
