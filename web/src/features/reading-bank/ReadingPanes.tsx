import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { WordPopover, type Selection } from '../../components/word-lookup.tsx'
import { lookupForm } from '../../components/word-tokens.ts'
import type { Answers, QuestionResult } from './reading-bank-api.ts'
import './reading-bank.css'

type Field = HTMLInputElement | HTMLSelectElement
/** What the panes need to show a graded attempt: the given answers and each question's result. */
export interface Review { answers: Answers; results: Record<string, QuestionResult> }
export interface PaneSource { number: number; passage_html: string; questions_html: string }

export function clock(seconds: number) {
  const s = Math.max(0, Math.round(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** 'q12' -> '12'; 'q11_12_13' -> '11_12_13'. */
export const keyOf = (name: string) => name.replace(/^q/, '')
export const numbersOf = (key: string) => key.split('_')

function fieldsByName(root: HTMLElement, name: string) {
  return Array.from(root.querySelectorAll<Field>(`[name="${CSS.escape(name)}"]`))
}

function readField(root: HTMLElement, name: string): string | string[] | null {
  const fields = fieldsByName(root, name)
  const first = fields[0]
  if (!first) return null
  if (first instanceof HTMLInputElement && first.type === 'checkbox') {
    const values = fields.filter(f => (f as HTMLInputElement).checked).map(f => f.value)
    return values.length ? values : null
  }
  if (first instanceof HTMLInputElement && first.type === 'radio') {
    return (fields.find(f => (f as HTMLInputElement).checked)?.value) ?? null
  }
  return first.value.trim() ? first.value : null
}

function writeFields(root: HTMLElement, answers: Answers) {
  for (const field of Array.from(root.querySelectorAll<Field>('input[name], select[name]'))) {
    const value = answers[keyOf(field.name)]
    if (field instanceof HTMLInputElement && (field.type === 'radio' || field.type === 'checkbox')) {
      field.checked = Array.isArray(value) ? value.includes(field.value) : value === field.value
    } else {
      field.value = typeof value === 'string' ? value : ''
    }
  }
}

/** Colours each field (or option label) right/wrong and shows the key next to wrong gaps. */
function markReview(root: HTMLElement, review: Review) {
  root.querySelectorAll('.rb-key').forEach(node => node.remove())
  root.querySelectorAll('[data-rb]').forEach(node => node.removeAttribute('data-rb'))
  const names = new Set(Array.from(root.querySelectorAll<Field>('input[name], select[name]')).map(f => f.name))
  for (const name of names) {
    const numbers = numbersOf(keyOf(name))
    const rows = numbers.map(n => review.results[n]).filter((row): row is NonNullable<typeof row> => Boolean(row))
    if (!rows.length) continue
    const fields = fieldsByName(root, name)
    for (const field of fields) {
      field.disabled = true
      if (field instanceof HTMLInputElement && (field.type === 'radio' || field.type === 'checkbox')) {
        const label = field.closest('label') ?? field
        const expected = rows.some(r => r.expected.toUpperCase() === field.value.toUpperCase())
        if (expected) label.setAttribute('data-rb', 'ok')
        else if (field.checked) label.setAttribute('data-rb', 'bad')
      } else {
        const row = rows[0]!
        field.setAttribute('data-rb', row.correct ? 'ok' : 'bad')
        if (!row.correct) {
          const key = document.createElement('span')
          key.className = 'rb-key'
          key.textContent = row.expected
          field.after(key)
        }
      }
    }
  }
}

/** Server-sanitized HTML; React never re-renders its inside, so typed answers survive. */
export const HtmlBlock = memo(function HtmlBlock({ html, refCallback }: { html: string; refCallback?: (node: HTMLDivElement | null) => void }) {
  return <div ref={refCallback} className="rb-html" dangerouslySetInnerHTML={{ __html: html }} />
})

const WORD_CHAR = /[\p{L}\p{N}'’-]/u
type CaretDocument = Document & {
  caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null
  caretRangeFromPoint?: (x: number, y: number) => Range | null
}

/** The word under a tap or click in server HTML, with its on-screen box; null off text or on a field. */
export function wordAt(event: MouseEvent): { word: string; rect: DOMRect } | null {
  if ((event.target as HTMLElement).closest('input, select, option, label, button, a')) return null
  if (window.getSelection()?.toString().trim()) return null
  const doc = document as CaretDocument
  let node: Node | null = null
  let offset = 0
  if (doc.caretPositionFromPoint) {
    const position = doc.caretPositionFromPoint(event.clientX, event.clientY)
    node = position?.offsetNode ?? null; offset = position?.offset ?? 0
  } else if (doc.caretRangeFromPoint) {
    const range = doc.caretRangeFromPoint(event.clientX, event.clientY)
    node = range?.startContainer ?? null; offset = range?.startOffset ?? 0
  }
  if (!(node instanceof Text)) return null
  const text = node.data
  let start = offset, end = offset
  while (start > 0 && WORD_CHAR.test(text[start - 1]!)) start--
  while (end < text.length && WORD_CHAR.test(text[end]!)) end++
  const raw = text.slice(start, end)
  const word = raw.replace(/^['’-]+|['’-]+$/g, '')
  if (!/\p{L}/u.test(word)) return null
  const range = document.createRange()
  range.setStart(node, start + raw.indexOf(word))
  range.setEnd(node, start + raw.indexOf(word) + word.length)
  const rect = range.getBoundingClientRect()
  // The caret snaps to the nearest word; a tap on empty space next to a line opens nothing.
  const slack = 6
  if (event.clientX < rect.left - slack || event.clientX > rect.right + slack || event.clientY < rect.top - slack || event.clientY > rect.bottom + slack) return null
  return { word, rect }
}

export function PartPanes({ part, answers, review, onAnswer, tab, register, onLookup, topic }: {
  part: PaneSource; answers: Answers; review: Review | null; onAnswer: (name: string, value: string | string[] | null) => void
  tab: 'passage' | 'questions'; register?: (kind: 'passage' | 'questions', node: HTMLDivElement | null) => void
  /** Tap-to-translate in the passage; every looked-up word is reported. */
  onLookup?: (word: string) => void
  topic?: string
}) {
  const answersRef = useRef(answers)
  answersRef.current = answers
  const lookupRef = useRef(onLookup)
  lookupRef.current = onLookup
  const nodes = useRef<{ passage: HTMLDivElement | null; questions: HTMLDivElement | null }>({ passage: null, questions: null })
  const [selection, setSelection] = useState<Selection | null>(null)

  const attach = useCallback((kind: 'passage' | 'questions') => (node: HTMLDivElement | null) => {
    nodes.current[kind] = node
    register?.(kind, node)
    if (!node) return
    writeFields(node, answersRef.current)
    const handler = (event: Event) => {
      const target = event.target as Field
      if (target?.name) onAnswer(target.name, readField(node, target.name))
    }
    node.addEventListener('input', handler)
    node.addEventListener('change', handler)
    if (kind === 'passage') node.addEventListener('click', event => {
      if (!lookupRef.current) return
      const hit = wordAt(event)
      if (!hit) return
      setSelection({ phrase: hit.word, offsets: [], rect: hit.rect })
      lookupRef.current(lookupForm(hit.word))
    })
  }, [onAnswer, register])
  const passageRef = useMemo(() => attach('passage'), [attach])
  const questionsRef = useMemo(() => attach('questions'), [attach])
  const close = useCallback(() => setSelection(null), [])

  useEffect(() => {
    for (const node of [nodes.current.passage, nodes.current.questions]) {
      if (!node) continue
      if (review) { writeFields(node, review.answers); markReview(node, review) }
    }
  }, [review, part.number])

  return <div className="grid items-start gap-4 lg:grid-cols-2">
    <section aria-label="Matn" className={`rb-pane play-card p-4 sm:p-5 ${tab === 'passage' ? '' : 'hidden lg:block'}`}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="eyebrow text-mist-500">Reading Passage {part.number}</p>
        {onLookup && <p className="text-[11px] font-bold text-mist-500">☝️ Soʼzni bosing — tarjimasi</p>}
      </div>
      <div className={onLookup ? 'rb-lookup' : undefined}><HtmlBlock html={part.passage_html} refCallback={passageRef} /></div>
    </section>
    <section aria-label="Savollar" className={`rb-pane ${tab === 'questions' ? '' : 'hidden lg:block'}`}>
      <HtmlBlock html={part.questions_html} refCallback={questionsRef} />
    </section>
    {selection && <WordPopover key={selection.phrase + selection.rect.top} selection={selection} source="reading" topic={topic}
      onSaved={() => undefined} onClose={close} />}
  </div>
}

export function ReviewList({ results }: { results: Record<string, QuestionResult> }) {
  return <section className="space-y-2">
    <h2 className="text-lg font-black text-mist-50">Javoblar tahlili</h2>
    <ul className="space-y-2">
      {Object.entries(results).map(([number, row]) => <li key={number}>
        <details className="play-card group p-3" open={!row.correct}>
          <summary className="flex cursor-pointer list-none items-center gap-3">
            <span className={`grid size-8 shrink-0 place-items-center rounded-lg text-sm font-black text-white ${row.correct ? 'bg-[#58a700]' : 'bg-[#e03e3e]'}`}>{number}</span>
            <span className="min-w-0 flex-1 text-sm font-bold text-mist-100">
              {row.correct ? <>✓ {row.given}</> : <><span className="text-danger-400 line-through">{row.given || 'javob yoʼq'}</span> → <span className="text-ok-400">{row.expected}</span></>}
            </span>
            {row.explanation?.why && <span aria-hidden="true" className="text-xs text-mist-500 transition group-open:rotate-180">▾</span>}
          </summary>
          {row.explanation && (row.explanation.why || row.explanation.evidence) && <div className="mt-2 space-y-1.5 border-t border-line/15 pt-2 text-sm leading-relaxed">
            {row.explanation.location && <p className="text-[11px] font-black uppercase tracking-wide text-mist-500">📖 {row.explanation.location}</p>}
            {row.explanation.evidence && <p className="rounded-lg bg-brand-500/10 px-2 py-1 italic text-mist-200">“{row.explanation.evidence}”</p>}
            {row.explanation.why && <p className="text-mist-300">{row.explanation.why}</p>}
            {row.explanation.others && <p className="text-xs text-mist-500">{row.explanation.others}</p>}
          </div>}
        </details>
      </li>)}
    </ul>
  </section>
}

export function SourceLine({ name, url }: { name: string; url: string }) {
  return <p className="text-xs font-bold text-mist-500">
    📚 Manba: <a href={url} target="_blank" rel="noopener noreferrer" className="text-brand-300 underline-offset-2 hover:underline">{name}</a>
  </p>
}
