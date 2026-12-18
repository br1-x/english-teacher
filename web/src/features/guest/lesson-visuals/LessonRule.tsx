import type { GuestLesson } from '../lessons.ts'
import './visuals.css'

export function LessonRule({ rule }: { rule?: GuestLesson['rule'] }) {
  if (!rule) return null
  return <section className="lv-rule" aria-labelledby="lv-rule-title">
    <p className="lv-kicker">QOIDA</p>
    <h2 id="lv-rule-title">{rule.title}</h2>
    <p className="lv-rule-body">{rule.body}</p>
    {rule.examples.length > 0 && <ul className="lv-examples">
      {rule.examples.map(example => <li key={example.en}>
        <span lang="en">{example.en}</span>
        <span lang="uz">{example.uz}</span>
      </li>)}
    </ul>}
  </section>
}
