/**
 * Guest lesson flow: builds explanation cards and exercises from the public
 * offline grammar bundle only. No server calls, no answer keys from the API.
 * Exercises are graded with the shared `checkAnswer` from quiz/grade.ts.
 */
import { checkAnswer } from '../quiz/grade.ts'
import type { GrammarTopic } from './guest-content.ts'

export interface RuleCard { kind: 'rule'; title: string; objective: string; formula: string; paragraphs: string[] }
export interface FormsCard { kind: 'forms'; title: string; rows: { label: string; pattern: string; example: string }[] }
export interface ExamplesCard { kind: 'examples'; title: string; rows: { en: string; uz: string }[] }
export interface UsageCard { kind: 'usage'; title: string; items: string[] }
export interface MistakeCard { kind: 'mistake'; title: string; wrong: string; right: string; why: string }
export type LessonCard = RuleCard | FormsCard | ExamplesCard | UsageCard | MistakeCard

interface ExerciseBase { id: string; prompt: string; answer: string; explanation: string }
/** Pick the correct of two sentences (noticing). */
export interface ChooseExercise extends ExerciseBase { kind: 'choose'; options: string[] }
/** Tap the words in order (word bank / tap-to-build). */
export interface OrderExercise extends ExerciseBase { kind: 'order'; tokens: string[]; translation: string }
/** Fill the gap in an English sentence. */
export interface GapExercise extends ExerciseBase { kind: 'gap'; before: string; after: string }
export type LessonExercise = ChooseExercise | OrderExercise | GapExercise

export interface LessonFlow {
  sample: { en: string; uz: string } | null
  cards: LessonCard[]
  exercises: LessonExercise[]
}

const clean = (text: string | undefined): string => (text ?? '').trim()
const paragraphs = (text: string | undefined): string[] => (text ?? '').split(/\n\s*\n/).map(clean).filter(Boolean)

function hash(text: string): number {
  let h = 0
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return h
}

/** Deterministic shuffle; never returns the original order. */
function shuffled(tokens: string[], seed: string): string[] {
  const order = tokens.map((token, i) => ({ token, key: hash(`${seed}:${i}`) })).sort((a, b) => a.key - b.key).map(item => item.token)
  return order.join(' ') === tokens.join(' ') && tokens.length > 1 ? [...tokens].reverse() : order
}

/** English words from the signal list, e.g. "a / an (bitta, birinchi marta)" -> ["a", "an"]. */
function signalTargets(signals: string[]): string[] {
  return signals.flatMap(signal => signal.split('(')[0]!.split('/')
    .map(clean).filter(part => /^[A-Za-z][A-Za-z' ]*$/.test(part)))
}

function buildCards(topic: GrammarTopic): LessonCard[] {
  const t = topic.teaching
  const cards: LessonCard[] = []
  const body = paragraphs(t.usage_uz)
  cards.push({
    kind: 'rule', title: 'Qoida', objective: clean(t.objective_uz), formula: clean(t.formula),
    paragraphs: body.length ? body.slice(0, 2) : paragraphs(t.explanation_uz).slice(0, 1),
  })
  const forms = (t.forms ?? []).map(row => ({ label: clean(row.label_uz), pattern: clean(row.pattern), example: clean(row.example) }))
    .filter(row => row.pattern && row.example)
  if (forms.length) cards.push({ kind: 'forms', title: 'Shakllari', rows: forms })
  else {
    const rows = (t.examples ?? []).map(e => ({ en: clean(e.en), uz: clean(e.uz) })).filter(e => e.en).slice(0, 3)
    if (rows.length) cards.push({ kind: 'examples', title: 'Misollar', rows })
  }
  const items = (t.usage_cases_uz ?? []).map(clean).filter(Boolean)
  if (items.length) cards.push({ kind: 'usage', title: 'Qachon ishlatiladi', items })
  const mistake = (t.mistakes ?? []).map(m => ({ wrong: clean(m.wrong), right: clean(m.right), why: clean(m.why_uz) }))
    .find(m => m.wrong && m.right && m.wrong !== m.right)
  if (mistake) cards.push({ kind: 'mistake', title: 'Ehtiyot bo‘ling', ...mistake })
  return cards.slice(0, 4)
}

function chooseExercise(index: number, mistake: { wrong: string; right: string; why_uz?: string }, id: string): ChooseExercise {
  const right = clean(mistake.right)
  const wrong = clean(mistake.wrong)
  const options = hash(id) % 2 === 0 ? [right, wrong] : [wrong, right]
  return {
    kind: 'choose', id: `choose-${index}`, prompt: 'Qaysi gap to‘g‘ri?', options, answer: right,
    explanation: clean(mistake.why_uz) || `To‘g‘ri variant: ${right}`,
  }
}

function orderExercise(index: number, example: { en: string; uz: string; note: string }): OrderExercise {
  const tokens = example.en.split(/\s+/)
  return {
    kind: 'order', id: `order-${index}`, prompt: 'So‘zlarni to‘g‘ri tartibda terib, gapni tuzing.',
    tokens: shuffled(tokens, example.en), answer: tokens.join(' '), translation: example.uz,
    explanation: example.note || `To‘g‘ri gap: ${example.en}`,
  }
}

function gapFrom(index: number, example: { en: string; note: string }, word: string, at: number): GapExercise {
  return {
    kind: 'gap', id: `gap-${index}`, prompt: 'Bo‘sh joyni to‘ldiring.',
    before: example.en.slice(0, at), after: example.en.slice(at + word.length), answer: word,
    explanation: example.note || `Javob: ${word}`,
  }
}

function buildGap(index: number, examples: { en: string; note: string }[], targets: string[]): GapExercise | null {
  for (const example of examples) {
    for (const target of targets) {
      const match = new RegExp(`\\b${target.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').exec(example.en)
      if (match) return gapFrom(index, example, match[0], match.index)
    }
  }
  // Fallback: blank the last English word of the first example that has one.
  for (const example of examples) {
    const words = [...example.en.matchAll(/[A-Za-z]{2,}/g)]
    const last = words[words.length - 1]
    if (last) return gapFrom(index, example, last[0], last.index!)
  }
  return null
}

function buildExercises(topic: GrammarTopic): LessonExercise[] {
  const t = topic.teaching
  const mistakes = (t.mistakes ?? [])
    .map(m => ({ wrong: clean(m.wrong), right: clean(m.right), why_uz: clean(m.why_uz) }))
    .filter(m => m.wrong && m.right && m.wrong !== m.right)
  const examples = (t.examples ?? []).map(e => ({ en: clean(e.en), uz: clean(e.uz), note: clean(e.note_uz) })).filter(e => e.en && e.en.split(/\s+/).length >= 3)
  // Gap sentences come from examples not used by the word-order drills when possible.
  const gapPool = [...examples.slice(2), ...examples.slice(0, 2)]
  const targets = signalTargets(t.signal_words ?? [])
  const exercises: LessonExercise[] = []
  const pick = (i: number) => mistakes[i] ?? mistakes[0]
  const choose1 = pick(1)
  if (choose1) exercises.push(chooseExercise(1, choose1, `${topic.id}-1`))
  if (examples[0]) exercises.push(orderExercise(0, examples[0]))
  const gap = buildGap(2, gapPool, targets)
  if (gap) exercises.push(gap)
  if (examples[1]) exercises.push(orderExercise(1, examples[1]))
  const choose2 = pick(2)
  if (choose2 && choose2 !== choose1) exercises.push(chooseExercise(2, choose2, `${topic.id}-2`))
  return exercises
}

export function buildLessonFlow(topic: GrammarTopic): LessonFlow {
  const first = (topic.teaching.examples ?? []).map(e => ({ en: clean(e.en), uz: clean(e.uz) })).find(e => e.en)
  return { sample: first ?? null, cards: buildCards(topic), exercises: buildExercises(topic) }
}

/** Grades an exercise answer with the shared quiz rules (same as backend check_answer). */
export function gradeExercise(exercise: LessonExercise, given: string): boolean {
  if (exercise.kind === 'choose') return checkAnswer('multiple_choice', given, exercise.answer)
  return checkAnswer('fill_blank', given.trim(), exercise.answer)
}
