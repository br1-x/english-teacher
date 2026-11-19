import { useEffect } from 'react'
import type { ReactNode } from 'react'

export function LearningHero({ eyebrow, title, description, aside, children }: {
  eyebrow: string; title: string; description: string; aside?: ReactNode; children?: ReactNode
}) {
  return <section className="learning-hero">
    <div className="flex flex-wrap items-start justify-between gap-6">
      <div className="max-w-2xl"><p className="eyebrow text-brand-200">{eyebrow}</p>
        <h2 className="mt-3 text-3xl font-semibold tracking-tight text-mist-50 sm:text-4xl">{title}</h2>
        <p className="mt-3 max-w-xl text-sm leading-7 text-mist-400">{description}</p>
      </div>{aside}
    </div>{children && <div className="mt-6">{children}</div>}
  </section>
}

export function StepRail({ steps, current, onSelect, disabled = false, maxStep = current }: {
  steps: string[]; current: number; onSelect?: (index: number) => void; disabled?: boolean; maxStep?: number
}) {
  return <ol className="step-rail" aria-label="Mashg‘ulot bosqichlari">{steps.map((step, index) =>
    <li key={step} aria-current={index === current ? 'step' : undefined} data-state={index === current ? 'current' : index < current ? 'done' : 'next'}>
      <button type="button" disabled={disabled || !onSelect || index > maxStep} onClick={() => onSelect?.(index)}>
        <span>{index < current ? '✓' : String(index + 1).padStart(2, '0')}</span><span>{step}</span>
      </button>
    </li>)}</ol>
}

export function AnswerChoices({ id, prompt, options, value, onChange, disabled = false, correctAnswer }: {
  id: string; prompt: string; options: string[]; value: string; onChange: (value: string) => void
  disabled?: boolean; correctAnswer?: string
}) {
  // Keyboard shortcuts: A/B/C/D or 1/2/3/4 select options while this question is active.
  useEffect(() => {
    if (disabled) return
    function handle(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement) return
      if (e.ctrlKey || e.metaKey || e.altKey) return
      const upper = e.key.toUpperCase()
      const byLetter = upper >= 'A' && upper <= 'Z' ? upper.charCodeAt(0) - 65 : -1
      const byDigit = e.key >= '1' && e.key <= '9' ? parseInt(e.key) - 1 : -1
      const index = byLetter >= 0 && byLetter < options.length ? byLetter : byDigit >= 0 && byDigit < options.length ? byDigit : -1
      if (index >= 0) { e.preventDefault(); onChange(options[index]!) }
    }
    document.addEventListener('keydown', handle)
    return () => document.removeEventListener('keydown', handle)
  }, [disabled, options, onChange])

  return <fieldset disabled={disabled} className="min-w-0">
    <legend className="mb-6 w-full text-xl font-medium leading-relaxed text-mist-50 sm:text-2xl">{prompt}</legend>
    <div className="grid gap-3">{options.map((option, index) =>
      <label key={option} className="answer-choice" data-selected={value === option} data-correct={correctAnswer === option} data-wrong={Boolean(correctAnswer && value === option && value !== correctAnswer)}>
        <input type="radio" name={id} value={option} checked={value === option} onChange={() => onChange(option)} />
        <span className="answer-letter" aria-hidden="true">{String.fromCharCode(65 + index)}</span>
        <span className="min-w-0 flex-1 break-words">{option}</span>
        {correctAnswer === option && <span aria-label="To‘g‘ri javob">✓</span>}
      </label>)}</div>
  </fieldset>
}

export function QuestionMap({ count, current, answered, onSelect, results }: {
  count: number; current: number; answered: (index: number) => boolean
  onSelect: (index: number) => void; results?: (index: number) => boolean
}) {
  return <nav aria-label="Savollar bo‘yicha yurish" className="flex flex-wrap gap-2">{Array.from({ length: count }, (_, index) =>
    <button type="button" key={index} onClick={() => onSelect(index)} aria-label={`${index + 1}-savol${answered(index) ? ', javoblangan' : ', javobsiz'}`}
      aria-current={current === index ? 'step' : undefined}
      className={`question-dot ${current === index ? 'current' : ''} ${results ? results(index) ? 'correct' : 'incorrect' : answered(index) ? 'answered' : ''}`}>
      {index + 1}
    </button>)}</nav>
}
