import { useEffect, useState } from "react"
import { Link } from "react-router-dom"
import { AnswerFeedback } from "../../components/feedback.tsx"
import { IconSpeaker } from "../../components/icons.tsx"
import { Mascot, MascotBubble, type MascotAnimation } from "../../components/mascot/Mascot.tsx"
import { SkillScene } from "../../components/scenes/SkillScene.tsx"
import { Button, ProgressBar } from "../../components/ui.tsx"
import { ChoiceTiles } from "../shared/Exercise.tsx"
import "../shared/exercise.css"
import { useTts } from "../tts/useTts.ts"
import type { Guide, GuideExample, GuideLessonStep, GuideSection } from "./types.ts"

const PRACTICE: Record<Guide["id"], string> = { listening: "/listening", reading: "/reading", writing: "/writing" }
// Varied motion so consecutive steps never feel identical.
const MOTIONS: MascotAnimation[] = ["bounce", "float", "wiggle", "idle", "jump"]

export function lessonDoneKey(guide: Guide, section: GuideSection) {
  return `selfeng-guide-done:${guide.id}:${section.id}`
}

export function isLessonDone(guide: Guide, section: GuideSection) {
  try { return localStorage.getItem(lessonDoneKey(guide, section)) === "1" } catch { return false }
}

function readStep(key: string, max: number) {
  try {
    const value = Number(localStorage.getItem(key))
    return Number.isInteger(value) && value >= 0 && value <= max ? value : 0
  } catch { return 0 }
}

/** Selfi teaches one guide section step by step, with inline checks and a celebration at the end. */
export function GuideLesson({ guide, section, onShowMistakes }: {
  guide: Guide; section: GuideSection; onShowMistakes?: () => void
}) {
  const steps = section.lesson ?? []
  const positionKey = `selfeng-guide-step:${guide.id}:${section.id}`
  const [index, setIndex] = useState(() => readStep(positionKey, steps.length))
  const [choice, setChoice] = useState("")
  const [checked, setChecked] = useState<null | boolean>(null)
  const [score, setScore] = useState({ right: 0, total: 0 })
  const tts = useTts()

  useEffect(() => {
    try { localStorage.setItem(positionKey, String(index)) } catch { /* resume is optional */ }
  }, [positionKey, index])

  const finished = index >= steps.length
  useEffect(() => {
    if (!finished) return
    try { localStorage.setItem(lessonDoneKey(guide, section), "1") } catch { /* progress stays local */ }
  }, [finished, guide, section])

  function go(next: number) {
    tts.stop()
    setChoice("")
    setChecked(null)
    setIndex(Math.max(0, Math.min(steps.length, next)))
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  if (finished) return (
    <div className="animate-rise space-y-5 rounded-3xl border-2 border-[var(--surface-border)] bg-ink-900 p-6 text-center">
      <Mascot mood="cheer" size={140} className="mx-auto" />
      <div>
        <p className="text-xl font-bold text-mist-50">Barakalla! «{section.label}» darsi tugadi</p>
        <p className="mt-1 text-sm text-mist-400">
          {score.total ? `Tekshiruvlar: ${score.right} / ${score.total} toʼgʼri.` : "Endi bilimni amalda sinab koʼring."}
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {onShowMistakes && section.mistakes?.length ? <Button variant="outline" onClick={onShowMistakes}>Xatolarni koʼrish</Button> : null}
        <Link to={PRACTICE[guide.id]} className="ex-cta inline-flex items-center justify-center rounded-2xl bg-brand-500 px-5 py-3 font-bold text-white shadow-[0_4px_0_var(--color-brand-700)]">
          Mashq qilish
        </Link>
      </div>
      <button type="button" onClick={() => { setScore({ right: 0, total: 0 }); go(0) }}
        className="text-xs text-mist-500 underline underline-offset-4">Darsni qaytadan koʼrish</button>
    </div>
  )

  const step = steps[index]!
  const motion = MOTIONS[index % MOTIONS.length]
  const needsCheck = Boolean(step.check) && checked !== true

  function check() {
    if (!step.check || !choice) return
    const right = choice === step.check.answer
    setChecked(right)
    setScore(old => ({ right: old.right + (right ? 1 : 0), total: old.total + 1 }))
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="flex-1"><ProgressBar value={Math.round(index / steps.length * 100)} size="sm" /></div>
        <span className="text-xs font-semibold text-mist-500">{index + 1}/{steps.length}</span>
      </div>

      <div key={index} className="animate-rise space-y-4 rounded-3xl border-2 border-b-[5px] border-[var(--surface-border)] bg-ink-900 p-5 sm:p-7">
        {index === 0 && <SkillScene skill={guide.id} size={200} className="mx-auto" />}
        <MascotBubble mood={step.mood} size={index === 0 ? 76 : 88} animate={motion}>
          <p className="font-semibold">{step.say}</p>
        </MascotBubble>
        <StepBody step={step} tts={tts} />
        {step.check && <div className="space-y-3 rounded-2xl border-2 border-dashed border-[var(--surface-border)] p-4">
          <p className="text-sm font-bold text-mist-50">✏️ {step.check.question}</p>
          <ChoiceTiles name={step.check.question} options={step.check.options} value={choice}
            onChange={value => { setChoice(value); if (checked === false) setChecked(null) }}
            disabled={checked === true} correct={checked === true ? step.check.answer : undefined} />
          {checked === null && <Button className="w-full" disabled={!choice} onClick={check}>Tekshirish</Button>}
        </div>}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Button variant="outline" disabled={index === 0} onClick={() => go(index - 1)}>Orqaga</Button>
        <Button disabled={needsCheck} onClick={() => go(index + 1)}>{index === steps.length - 1 ? "Yakunlash" : "Keyingisi"}</Button>
      </div>

      {checked !== null && step.check && (
        <AnswerFeedback status={checked ? "correct" : "wrong"} title={checked ? undefined : "Yana bir oʼylab koʼring"} detail={step.check.explain}
          continueLabel={checked ? "Davom etish" : "Yana urinib koʼrish"}
          onContinue={() => { if (checked) go(index + 1); else { setChecked(null); setChoice("") } }} />
      )}
    </div>
  )
}

function StepBody({ step, tts }: { step: GuideLessonStep; tts: ReturnType<typeof useTts> }) {
  return <div className="space-y-3">
    {step.title && <h3 className="text-lg font-bold text-mist-50">{step.title}</h3>}
    {step.body && <p className="text-[15px] leading-7 text-mist-200">{step.body}</p>}
    {step.points?.length ? <ul className="space-y-2">{step.points.map((point, i) => (
      <li key={point} className="flex gap-3 text-sm leading-6 text-mist-200">
        <span aria-hidden="true" className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-brand-500/20 text-xs font-bold text-brand-200">{i + 1}</span>
        <span className="min-w-0">{point}</span>
      </li>))}</ul> : null}
    {step.examples?.length ? <div className="space-y-2">{step.examples.map((example, i) => <Example key={i} example={example} id={`step-${i}`} tts={tts} />)}</div> : null}
    {step.mistake && <div className="space-y-1.5 rounded-2xl border-2 border-rose-500/25 bg-rose-500/5 p-4">
      <p lang="en" className="guide-strike text-sm font-semibold text-rose-300">{step.mistake.wrong}</p>
      <p lang="en" className="text-sm font-bold text-ok-400">✓ {step.mistake.right}</p>
      <p className="text-sm leading-6 text-mist-300">{step.mistake.why}</p>
    </div>}
  </div>
}

function Example({ example, id, tts }: { example: GuideExample; id: string; tts: ReturnType<typeof useTts> }) {
  const playing = tts.speakingKey === id
  return <div className="flex items-start gap-3 rounded-2xl bg-ink-950/50 px-4 py-3">
    <div className="min-w-0 flex-1">
      <p lang="en" className="text-[15px] font-semibold text-mist-50 [overflow-wrap:anywhere]">{example.en}</p>
      {example.uz && <p className="mt-1 text-xs leading-relaxed text-mist-400">{example.uz}</p>}
    </div>
    <button type="button" onClick={() => void tts.speak(example.speak ?? example.en, id)}
      aria-label={playing ? "Toʼxtatish" : `Eshitish: ${example.en}`}
      className={`grid size-9 shrink-0 place-items-center rounded-xl transition ${playing ? "bg-brand-500 text-white" : "bg-ink-900 text-mist-400 hover:text-mist-100"}`}>
      <IconSpeaker className={`size-4 ${tts.loadingKey === id ? "animate-pulse" : ""}`} />
    </button>
  </div>
}
