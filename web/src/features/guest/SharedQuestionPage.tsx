import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { GuestFrame } from './GuestExperience.tsx'
import { QuestionAnswer } from './QuestionTools.tsx'
import { publicQuestion } from './question-sharing.ts'

/** Intentionally no progress hook, account lookup or storage writes in this isolated exercise. */
export function SharedQuestionPage() {
  const { lessonId, questionId } = useParams()
  const content = publicQuestion(lessonId, questionId)
  const identity = `${lessonId}/${questionId}`
  const [answer, setAnswer] = useState({ identity, choice: null as number | null, replay: 0 })
  // Never display feedback from the previous URL while React is switching questions.
  const choice = answer.identity === identity ? answer.choice : null
  const replay = answer.identity === identity ? answer.replay : 0
  const choose = (value: number | null) => setAnswer({ identity, choice: value, replay })
  useEffect(() => {
    const previous = document.title
    document.title = content ? `${content.question.prompt} — SelfENG savoli` : 'Savol topilmadi — SelfENG'
    return () => { document.title = previous }
  }, [content?.question])
  return <GuestFrame><main id="guest-main" className="guest-lesson-main">
    <p className="guest-eyebrow">SELFENG · BITTA OCHIQ SAVOL</p>
    {content ? <>
      <div className="guest-question-heading"><h1>{content.question.prompt}</h1><p>{content.question.context}</p></div>
      {content.question.dialogue && <div className="guest-dialogue">{content.question.dialogue.map((line, index) => <div key={index}><span>{line.speaker}</span><p lang="en">{line.text}</p></div>)}</div>}
      <QuestionAnswer key={`${lessonId}-${questionId}-${replay}`} question={content.question} choice={choice} onChoose={choose} onRetry={() => choose(null)} onNext={() => setAnswer({ identity, choice: null, replay: replay + 1 })} nextLabel="Yana sinab ko‘rish" />
      <p className="guest-device-note guest-small">Bu alohida savol. Javobingiz odatiy dars progressiga yozilmaydi.</p>
      <Link className="guest-button guest-primary" to={`/free/${content.lesson.id}`}>To‘liq bepul darsni ochish ↗</Link>
    </> : <><h1>Savol topilmadi.</h1><p>Havoladagi dars yoki savol mavjud emas. Ochiq darslardan birini tanlashingiz mumkin.</p></>}
    <Link className="guest-text-button guest-back-link" to="/">← Barcha bepul darslar</Link>
  </main></GuestFrame>
}
