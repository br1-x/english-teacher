/**
 * Savol ko'rinishlari — ettita IELTS savol turi uchun bittadan.
 *
 * Nega alohida fayl? `QuizCard` baholash va saqlash bilan shug'ullanadi,
 * bu yerda esa faqat "javob qanday kiritiladi" bor. Ikkalasi bitta
 * faylda bo'lsa, 400 qatorlik komponent ichida qaysi qism UI, qaysi
 * qism mantiq ekani yo'qoladi.
 *
 * HAMMASI KONTROLLANADIGAN (controlled): har bir ko'rinish `value` oladi
 * va `onChange` chaqiradi, o'z holatini saqlamaydi. Sabab: "Tekshirish"
 * bosilganda kartochka barcha javoblarni BIR joydan o'qiy olishi kerak,
 * ularni DOM'dan yig'ib yurishi emas (eski `app.js` shunday qilardi —
 * React'da bu tsiklni buzadi).
 *
 * Faqat bitta istisno bor: `drag_drop` da "qaysi so'z tanlangan" —
 * bu vaqtinchalik UI holati, javobning bir qismi emas, shuning uchun u
 * shu yerda saqlanadi.
 */

import { useState } from 'react'

import { IconCheck, IconClose } from '../../components/icons.tsx'
import type { QuizQuestion } from '../../api/stream.ts'

/* =============================================================================
 *  Umumiy bo'laklar
 * ========================================================================== */

function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

const INPUT_CLASS =
  'w-full rounded-xl border border-line/10 bg-ink-950/25 px-3 py-2 text-sm text-mist-100 ' +
  'placeholder:text-mist-600 focus:border-brand-400/50 focus:outline-none ' +
  'disabled:cursor-not-allowed disabled:opacity-60'

/** Bitta variant (radio) — `multiple_choice`. */
function OptionRow({
  name,
  label,
  checked,
  disabled,
  onSelect,
}: {
  name: string
  label: string
  checked: boolean
  disabled: boolean
  onSelect: () => void
}) {
  return (
    <label
      className={cn(
        'flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition focus-within:ring-2 focus-within:ring-brand-400/40',
        checked
          ? 'border-brand-400/50 bg-brand-500/10'
          : 'border-line/10 bg-ink-950/15 hover:border-brand-400/40 hover:bg-mist-50/5',
        disabled && 'cursor-not-allowed opacity-70',
      )}
    >
      <input
        type="radio"
        name={name}
        checked={checked}
        disabled={disabled}
        onChange={onSelect}
        className="size-3.5 shrink-0 accent-brand-500"
      />
      <span className="text-sm text-mist-200">{label}</span>
    </label>
  )
}

/** Ikkita/uchta holat tugmasi — `true_false` va `true_false_not_given`. */
function ChoiceButton({
  label,
  tone,
  selected,
  disabled,
  onSelect,
}: {
  label: string
  tone: 'ok' | 'danger' | 'neutral'
  selected: boolean
  disabled: boolean
  onSelect: () => void
}) {
  const selectedClass =
    tone === 'ok'
      ? 'border-ok-400/60 bg-ok-500/15 text-ok-400'
      : tone === 'danger'
        ? 'border-danger-400/60 bg-danger-500/15 text-danger-400'
        : 'border-brand-400/60 bg-brand-500/15 text-brand-200'

  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      aria-pressed={selected}
      className={cn(
        'flex-1 rounded-xl border px-4 py-2 text-sm font-medium transition sm:flex-none',
        selected
          ? selectedClass
          : 'border-line/10 text-mist-300 hover:border-line/20 hover:bg-mist-50/5',
        disabled && 'cursor-not-allowed opacity-70',
      )}
    >
      {label}
    </button>
  )
}

/* =============================================================================
 *  Ko'rinishlar
 * ========================================================================== */

function MultipleChoice({
  question,
  value,
  onChange,
  disabled,
}: ViewProps) {
  const options = question.options ?? []

  return (
    <div className="space-y-1.5">
      {options.map((option, index) => (
        <OptionRow
          key={option}
          name={`q-${question.id}`}
          // Variantning AYNAN matni yuboriladi (indeks emas): backend
          // `_validate_payload` ham `answer` ni matnga keltiradi, ya'ni
          // ikkala tomon bir xil qiymatni solishtiradi.
          label={`${String.fromCharCode(65 + index)}. ${option}`}
          checked={value === option}
          disabled={disabled}
          onSelect={() => onChange(option)}
        />
      ))}
    </div>
  )
}

/**
 * `multi_select` — IELTS'dagi "Choose TWO letters, A-E".
 *
 * `multiple_choice` dan farqi: javob BITTA emas, TO'PLAM. Shu sababli
 * qiymat `string[]` va uni tekshirish `grade.ts` da to'plam tengligi
 * bilan bajariladi (tartib muhim emas).
 *
 * Nechta variant tanlash kerakligi bu yerda KO'RSATILMAYDI: bu son
 * `question.answer` ning uzunligi, ya'ni javobning o'zi. U savol
 * ko'rsatmasida yozilgan ("Choose TWO letters") va Listening sahifasi
 * uni savol ustida chiqaradi.
 */
function MultiSelect({ question, value, onChange, disabled }: ViewProps) {
  const options = question.options ?? []
  const selected = Array.isArray(value) ? value.filter((v) => typeof v === 'string') : []

  function toggle(option: string) {
    // Tartib SAQLANADI (tanlangan tartibda) — baholash to'plam
    // sifatida qiladi, lekin o'quvchi o'zi tanlagan ketma-ketlikni
    // ko'rib turishi kerak.
    onChange(
      selected.includes(option)
        ? selected.filter((item) => item !== option)
        : [...selected, option],
    )
  }

  return (
    <div className="space-y-1.5">
      {options.map((option, index) => {
        const checked = selected.includes(option)
        return (
          <label
            key={option}
            className={cn(
              'flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 transition',
              checked
                ? 'border-brand-400/50 bg-brand-500/10'
                : 'border-transparent bg-mist-50/5 hover:bg-mist-50/10',
              disabled && 'cursor-not-allowed opacity-70',
            )}
          >
            <input
              type="checkbox"
              checked={checked}
              disabled={disabled}
              onChange={() => toggle(option)}
              className="size-3.5 shrink-0 accent-brand-500"
            />
            <span className="text-sm text-mist-200">
              {String.fromCharCode(65 + index)}. {option}
            </span>
          </label>
        )
      })}
      <p className="pt-1 text-xs text-mist-600">
        {selected.length} ta variant tanlandi
      </p>
    </div>
  )
}

function TextAnswer({
  question,
  value,
  onChange,
  disabled,
  multiline,
}: ViewProps & { multiline?: boolean }) {
  const shared = {
    id: `q-${question.id}`,
    value: typeof value === 'string' ? value : '',
    disabled,
    placeholder: 'Javobingizni yozing…',
    className: INPUT_CLASS,
  }

  return multiline === true ? (
    <textarea
      {...shared}
      rows={3}
      spellCheck={false}
      onChange={(event) => onChange(event.target.value)}
      className={`${INPUT_CLASS} resize-y`}
    />
  ) : (
    <input
      {...shared}
      type="text"
      autoComplete="off"
      spellCheck={false}
      onChange={(event) => onChange(event.target.value)}
    />
  )
}

function TrueFalse({ value, onChange, disabled }: ViewProps) {
  return (
    <div className="flex gap-2">
      <ChoiceButton
        label="To'g'ri"
        tone="ok"
        selected={value === true}
        disabled={disabled}
        onSelect={() => onChange(true)}
      />
      <ChoiceButton
        label="Noto'g'ri"
        tone="danger"
        selected={value === false}
        disabled={disabled}
        onSelect={() => onChange(false)}
      />
    </div>
  )
}

/** Uch holat: javob matnda BOR / ZID / UMUMAN YO'Q. */
function TrueFalseNotGiven({ value, onChange, disabled }: ViewProps) {
  const options: Array<{ label: string; tone: 'ok' | 'danger' | 'neutral' }> = [
    { label: 'True', tone: 'ok' },
    { label: 'False', tone: 'danger' },
    { label: 'Not Given', tone: 'neutral' },
  ]

  return (
    <div className="flex flex-wrap gap-2">
      {options.map((option) => (
        <ChoiceButton
          key={option.label}
          label={option.label}
          tone={option.tone}
          selected={value === option.label.toLowerCase()}
          disabled={disabled}
          onSelect={() => onChange(option.label.toLowerCase())}
        />
      ))}
    </div>
  )
}

/** Moslashtirish javobi: `{itemId: targetId}`. */
type Assignment = Record<string, string>

function asAssignment(value: unknown): Assignment {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return {}
  const result: Assignment = {}
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (typeof item === 'string') result[key] = item
  }
  return result
}

/**
 * `matching_headings` — har bir paragraf uchun ro'yxatdan tanlash.
 *
 * `drag_drop` bilan bir xil ma'lumot (`items` + `targets` + lug'at javob),
 * lekin boshqa o'zaro ta'sir: bu yerda sudrash yo'q. IELTS'da bu tur
 * odatda ro'yxatdan tanlash bilan bajariladi va sudrash mos emas
 * (sarlavhalar uzun).
 */
function MatchingHeadings({ question, value, onChange, disabled }: ViewProps) {
  const items = question.items ?? []
  const targets = question.targets ?? []
  const assignment = asAssignment(value)

  function assign(targetId: string, itemId: string) {
    const next: Assignment = { ...assignment }
    // Bitta sarlavha ikki paragrafga biriktirilmasin — avvalgisini
    // bo'shatamiz. Aks holda javob jimgina "yo'qoladi" (bir xil kalit
    // ikki marta yoziladi).
    for (const [key, current] of Object.entries(next)) {
      if (current === itemId) delete next[key]
    }
    if (itemId === '') delete next[targetId]
    else next[targetId] = itemId
    onChange(next)
  }

  return (
    <div className="space-y-2">
      {targets.map((target) => (
        <div key={target.id} className="flex items-center gap-3">
          <span className="w-10 shrink-0 text-sm font-medium text-mist-400">
            {target.label}
          </span>
          <select
            value={assignment[target.id] ?? ''}
            disabled={disabled}
            onChange={(event) => assign(target.id, event.target.value)}
            className={`${INPUT_CLASS} flex-1`}
          >
            <option value="">— tanlang —</option>
            {items.map((item) => (
              <option key={item.id} value={item.id}>
                {item.text}
              </option>
            ))}
          </select>
        </div>
      ))}
    </div>
  )
}

/**
 * `drag_drop` — sudrash YOKI bosish orqali biriktirish.
 *
 * Bosish yo'li MAJBURIY, "qulaylik uchun qo'shimcha" emas: mobil
 * brauzerlarda `dragstart` hodisasi umuman ishga tushmaydi, ya'ni faqat
 * sudrash qoldirilsa, telefonda bu savolni bajarib bo'lmaydi.
 * Tartib: avval so'zni bosing, keyin ma'noni bosing.
 */
function DragDrop({ question, value, onChange, disabled }: ViewProps) {
  const items = question.items ?? []
  const targets = question.targets ?? []
  const assignment = asAssignment(value)
  const [selected, setSelected] = useState<string | null>(null)

  const placed = new Set(Object.values(assignment))
  const pool = items.filter((item) => !placed.has(item.id))

  function assign(targetId: string, itemId: string) {
    const next: Assignment = { ...assignment }
    for (const [key, current] of Object.entries(next)) {
      if (current === itemId) delete next[key]
    }
    next[targetId] = itemId
    setSelected(null)
    onChange(next)
  }

  function release(targetId: string) {
    const next: Assignment = { ...assignment }
    delete next[targetId]
    onChange(next)
  }

  return (
    <div className="space-y-3">
      {/* So'zlar havzasi */}
      <div className="flex min-h-12 flex-wrap gap-2 rounded-xl bg-ink-950/25 p-2.5">
        {pool.length === 0 && (
          <span className="px-2 py-1 text-xs text-mist-600">
            Barcha so'zlar joylashtirildi
          </span>
        )}
        {pool.map((item) => (
          <button
            key={item.id}
            type="button"
            disabled={disabled}
            draggable={!disabled}
            onDragStart={(event) => {
              event.dataTransfer.setData('text/plain', item.id)
              event.dataTransfer.effectAllowed = 'move'
            }}
            onClick={() =>
              setSelected((previous) => (previous === item.id ? null : item.id))
            }
            className={cn(
              'rounded-lg border px-3 py-1.5 text-sm transition',
              selected === item.id
                ? 'border-brand-400/70 bg-brand-500/20 text-brand-100'
                : 'border-line/10 bg-mist-50/5 text-mist-200 hover:border-brand-400/40',
              disabled && 'cursor-not-allowed opacity-60',
            )}
          >
            {item.text}
          </button>
        ))}
      </div>

      {/* Ma'nolar (tashlash zonalari) */}
      <div className="space-y-2">
        {targets.map((target) => {
          const itemId = assignment[target.id]
          const item = items.find((candidate) => candidate.id === itemId)

          return (
            <div key={target.id} className="flex items-center gap-3">
              <button
                type="button"
                disabled={disabled}
                onDragOver={(event) => event.preventDefault()}
                onDrop={(event) => {
                  event.preventDefault()
                  const dropped = event.dataTransfer.getData('text/plain')
                  if (dropped) assign(target.id, dropped)
                }}
                onClick={() => {
                  if (disabled) return
                  if (selected !== null) assign(target.id, selected)
                  else if (itemId !== undefined) release(target.id)
                }}
                className={cn(
                  'flex min-h-11 flex-1 items-center rounded-xl border-2 border-dashed px-3 py-2 text-left transition',
                  item !== undefined
                    ? 'border-brand-400/50 bg-brand-500/10 text-mist-100'
                    : 'border-line/15 text-mist-600 hover:border-line/25',
                  selected !== null && item === undefined && 'border-brand-400/40',
                  disabled && 'cursor-not-allowed opacity-70',
                )}
              >
                {item !== undefined ? (
                  <span className="flex w-full items-center justify-between gap-2">
                    <span className="text-sm">{item.text}</span>
                    {/* Bosilsa — so'z havzaga qaytadi. */}
                    <IconClose className="size-3.5 shrink-0 text-mist-500" />
                  </span>
                ) : (
                  <span className="text-xs">bu yerga tashlang</span>
                )}
              </button>
              <span className="w-1/2 shrink-0 text-sm text-mist-400">
                {target.label}
              </span>
            </div>
          )
        })}
      </div>

      <p className="text-xs text-mist-600">
        So'zni sudrab tashlang yoki bosing (avval so'z, keyin ma'no).
      </p>
    </div>
  )
}

/* =============================================================================
 *  Tanlash
 * ========================================================================== */

/** Barcha ko'rinishlar uchun umumiy props. */
interface ViewProps {
  question: QuizQuestion
  value: unknown
  onChange: (value: unknown) => void
  /** Baholangandan keyin maydonlar bloklanadi. */
  disabled: boolean
}

/**
 * Savol turiga mos ko'rinishni qaytaradi.
 *
 * Noma'lum tur — `short_answer` ga tushadi (eng erkin shakl). Bu ataylab:
 * model yangi tur o'ylab topsa ham savol YO'QOLMAYDI, o'quvchi javob
 * yozib ko'radi.
 */
export function QuestionView(props: ViewProps) {
  switch (props.question.kind) {
    case 'multiple_choice':
      return <MultipleChoice {...props} />
    case 'multi_select':
      return <MultiSelect {...props} />
    case 'fill_blank':
      return <TextAnswer {...props} />
    case 'short_answer':
      return <TextAnswer {...props} multiline />
    case 'true_false':
      return <TrueFalse {...props} />
    case 'true_false_not_given':
      return <TrueFalseNotGiven {...props} />
    case 'matching_headings':
      return <MatchingHeadings {...props} />
    case 'drag_drop':
      return <DragDrop {...props} />
    default:
      return <TextAnswer {...props} multiline />
  }
}

/** Javobni o'qish uchun qulay ko'rinish (`crud.save_test_result` bilan bir xil). */
export function formatAnswer(answer: unknown): string {
  if (answer === null || answer === undefined) return '—'
  if (typeof answer === 'boolean') return answer ? "To'g'ri" : "Noto'g'ri"
  if (Array.isArray(answer)) return answer.map((item) => String(item)).join(', ')
  if (typeof answer === 'object') {
    return Object.entries(answer as Record<string, unknown>)
      .map(([key, value]) => `${key} → ${String(value)}`)
      .join(', ')
  }
  return String(answer)
}

/** To'g'ri/xato belgisi (baholangandan keyin savol ostida chiqadi). */
export function AnswerMark({ correct }: { correct: boolean }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 text-xs font-medium',
        correct ? 'text-ok-400' : 'text-danger-400',
      )}
    >
      {correct ? (
        <IconCheck className="size-3.5" />
      ) : (
        <IconClose className="size-3.5" />
      )}
      {correct ? "To'g'ri" : 'Xato'}
    </span>
  )
}
