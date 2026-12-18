import { useEffect, useRef, useState } from 'react'
import { copyText, isNative } from '../../native.ts'
import type { GuestLesson, GuestStep } from './lessons.ts'
import { questionShareData, sharePublicQuestion, type QuestionShareResult } from './question-sharing.ts'

export function CopyableText({ text }: { text: string }) {
  const [copied, setCopied] = useState<boolean | null>(null)
  return <div className="guest-copyable"><p lang="en">{text}</p>
    <button className="guest-button guest-outline" type="button" onClick={() => { void copyText(text).then(setCopied) }}>Matnni nusxalash</button>
    <span role="status">{copied === true ? 'Matn nusxalandi.' : copied === false ? 'Avtomatik nusxalanmadi. Quyidagi matnni belgilab oling.' : ''}</span>
    {copied === false && <textarea aria-label="Nusxalash uchun inglizcha matn" readOnly value={text} onFocus={event => event.currentTarget.select()} />}
  </div>
}

export function GuestQuestionShare({ lesson }: { lesson: GuestLesson }) {
  const [status, setStatus] = useState<QuestionShareResult | 'busy' | null>(null)
  const question = lesson.steps[0]!
  const data = questionShareData(lesson.id, question.id)!
  async function share() {
    setStatus('busy')
    const nativeShare = isNative ? async (payload: ShareData) => {
      const { Share } = await import('@capacitor/share')
      try { await Share.share({ title: payload.title, text: payload.text, url: payload.url, dialogTitle: 'SelfENG savolini ulashish' }) }
      catch (error) {
        if (error instanceof Error && /cancel|dismiss/i.test(error.message)) throw new DOMException('Cancelled', 'AbortError')
        throw error
      }
    } : undefined
    const webShare = typeof navigator.share === 'function' ? (payload: ShareData) => navigator.share(payload) : undefined
    setStatus(await sharePublicQuestion(data, { share: nativeShare ?? webShare, copy: copyText }))
  }
  return <section className="guest-share-question" aria-label="Savolni ulashish">
    <p className="guest-eyebrow">BALL EMAS, BITTA SAVOL</p><h2>Do‘stingiz nima deb javob berardi?</h2><p>{question.prompt}</p>
    <button type="button" className="guest-button guest-outline" disabled={status === 'busy'} onClick={() => void share()}>{status === 'busy' ? 'Tayyorlanmoqda…' : 'Shu savolni ulashish'} ↗</button>
    <p className="guest-small" role="status">{status === 'shared' ? 'Ulashish oynasi yopildi.' : status === 'copied' ? 'Savol va havola nusxalandi.' : status === 'cancelled' ? 'Ulashish bekor qilindi.' : status === 'manual' ? 'Nusxalash ishlamadi. Quyidagi havolani belgilab oling.' : 'Havolani olgan odam akkauntsiz javob bera oladi. Sizning progressingiz yuborilmaydi.'}</p>
    {(status === 'copied' || status === 'manual') && <input aria-label="Savolning ochiq havolasi" readOnly value={data.url} onFocus={event => event.currentTarget.select()} />}
  </section>
}

function UpdateBuilder({ question, done, onComplete }: { question: GuestStep; done: boolean; onComplete: () => void }) {
  const parts = question.builder!
  const [picks, setPicks] = useState<(number | null)[]>(() => parts.map(part => done ? part.answer : null))
  const complete = done || parts.every((part, index) => picks[index] === part.answer)
  return <div className="guest-builder">
    {parts.map((part, index) => {
      const pick = done ? part.answer : picks[index]
      const correct = pick === part.answer
      return <fieldset key={part.label} disabled={done || correct}>
        <legend>{part.label}</legend>
        <div className="guest-choices">{part.choices.map((choice, choiceIndex) => <button type="button" className={`guest-choice ${pick === choiceIndex ? correct ? 'is-correct' : 'is-wrong' : ''}`} key={choice.text} aria-pressed={pick === choiceIndex} onClick={() => {
          const next = [...picks]; next[index] = choiceIndex; setPicks(next)
          if (parts.every((item, position) => next[position] === item.answer)) onComplete()
        }}><span className="guest-choice-letter" aria-hidden="true">{String.fromCharCode(65 + choiceIndex)}</span><span lang="en">{choice.text}</span></button>)}</div>
        <p className="guest-builder-feedback" role="status">{pick === null || pick === undefined ? 'Mos bo‘lakni tanlang.' : `${correct ? 'To‘g‘ri.' : 'Boshqa variantni sinang.'} ${part.choices[pick]!.explanation}`}</p>
      </fieldset>
    })}
    {complete && <CopyableText text={parts.map(part => part.choices[part.answer]!.text).join(' ')} />}
    {!complete && <p className="guest-small">Har bo‘lak uchun aniq gapni toping. Qadam saqlanadi; tugallanmagan bo‘laklar refreshda qaytadan tanlanadi.</p>}
  </div>
}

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
    {question.builder ? <UpdateBuilder question={question} done={correct} onComplete={() => onChoose(question.answer)} /> : <div className="guest-choices" role="group" aria-label="Javob variantlari">{question.choices.map((item, index) => <button key={item.text} type="button" className={`guest-choice ${choice === index ? correct ? 'is-correct' : 'is-wrong' : ''}`} aria-pressed={choice === index} disabled={choice !== null} onClick={() => onChoose(index)}><span className="guest-choice-letter" aria-hidden="true">{choice === index ? correct ? '✓' : '↻' : String.fromCharCode(65 + index)}</span><span lang="en">{item.text}</span></button>)}</div>}
    <div className="guest-feedback-slot" aria-live="polite" aria-atomic="true">{selected ? <div ref={feedback} tabIndex={-1} className={`guest-feedback ${correct ? 'is-correct' : 'is-wrong'}`}><h2>{correct ? 'Ha, aynan shunday!' : 'Yana bir bor ko‘rib chiqamiz.'}</h2><p>{selected.explanation}</p><button type="button" className={`guest-button ${correct ? 'guest-dark' : 'guest-outline'}`} onClick={() => {
      if (correct) onNext()
      else { onRetry(); requestAnimationFrame(() => container.current?.querySelector<HTMLButtonElement>('.guest-choice')?.focus()) }
    }}>{correct ? nextLabel : 'Qayta urinish'} <span aria-hidden="true">{correct ? '→' : '↻'}</span></button></div> : !question.builder && <p className="guest-choice-hint">Bitta javobni tanlang. Xato qilish — o‘rganishning bir qismi.</p>}</div>
  </div>
}
