/**
 * Yozma ish tahlili — to'rtta IELTS mezoni bo'yicha hisobot.
 *
 * Mezonlar va ularning o'zbekcha nomlari SERVERDAN keladi
 * (`criteria_labels`). Bu yerda qayta yozilmaydi: nom bir joyda
 * o'zgarsa, ikkinchi joyda eskirib qolmasligi kerak.
 *
 * Ranglar `Meter` dan farq qiladi. `Meter` foiz uchun (75% — yaxshi),
 * bu yerda esa BAND: 7.0 — maqsad, 6.0 — hali yetarli emas. Shuning
 * uchun shkalalar boshqa va ularni birlashtirib bo'lmaydi.
 *
 * Maqsad belgisi (7.0) har bir chiziqda ko'rinadi — o'quvchi "6.5
 * oldim" degan raqamni emas, "maqsadga qancha qoldi" degan savolga
 * javob ko'radi.
 */

import type { CorrectedExample, WritingFeedback } from '../../api/client.ts'
import { IconCheck, IconLightbulb, IconTarget, IconWarning } from '../../components/icons.tsx'
import { Chip, Panel } from '../../components/ui.tsx'
import { cn } from '../../lib/cn.ts'

/** Maqsad band — o'quvchining shaxsiy maqsadi (CLAUDE.md: Band 7+). */
const TARGET_BAND = 7

/**
 * Bandga qarab rang. Shkalalar `>=` bo'yicha, kattadan kichikka.
 *
 * `FALLBACK` alohida obyekt: `BAND_STYLES[1]` bilan zaxiralash
 * `noUncheckedIndexedAccess` ostida `undefined` bo'lib qolardi.
 */
const FALLBACK_STYLE = {
  text: 'text-danger-400',
  bar: 'bg-danger-500',
  chip: 'danger' as const,
}

const BAND_STYLES = [
  { min: 7, text: 'text-ok-400', bar: 'bg-ok-500', chip: 'ok' as const },
  { min: 5.5, text: 'text-warn-400', bar: 'bg-warn-500', chip: 'warn' as const },
  { min: 0, ...FALLBACK_STYLE },
]

function styleFor(band: number) {
  return BAND_STYLES.find((style) => band >= style.min) ?? FALLBACK_STYLE
}

/** Bitta mezon qatori: nom, band, maqsad belgisi bilan chiziq, izoh. */
function CriterionRow({
  label,
  band,
  comment,
}: {
  label: string
  band: number
  comment: string
}) {
  const style = styleFor(band)
  const width = Math.max(0, Math.min(100, (band / 9) * 100))

  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-sm text-mist-200">{label}</span>
        <span className={cn('text-sm font-semibold tabular-nums', style.text)}>
          {band.toFixed(1)}
        </span>
      </div>

      <div className="relative h-2 overflow-hidden rounded-full bg-mist-50/5">
        <div
          className={cn('h-full rounded-full transition-all', style.bar)}
          style={{ width: `${width}%` }}
        />
        {/* Maqsad belgisi — shkalaning ustidagi vertikal chiziq. */}
        <div
          className="absolute top-0 h-full w-px bg-mist-100/40"
          style={{ left: `${(TARGET_BAND / 9) * 100}%` }}
        />
      </div>

      {comment !== '' && (
        <p className="text-xs leading-relaxed text-mist-500">{comment}</p>
      )}
    </div>
  )
}

/** Sabab bilan tuzatilgan misol: nima yozilgan -> nima bo'lishi kerak. */
function ExampleCard({ example }: { example: CorrectedExample }) {
  return (
    <div className="space-y-2 rounded-xl border border-line/10 bg-ink-950/20 p-3">
      <p className="text-sm text-mist-400 line-through decoration-danger-400/40">
        {example.original}
      </p>
      <p className="text-sm text-ok-400">{example.improved}</p>
      {example.why_uz !== '' && (
        <p className="flex gap-1.5 text-xs leading-relaxed text-mist-500">
          <IconLightbulb className="mt-0.5 size-3.5 shrink-0 text-warn-400" />
          {example.why_uz}
        </p>
      )}
    </div>
  )
}

export function FeedbackReport({
  feedback,
  wordCount,
  minWords,
  hideExamples = false,
}: {
  feedback: WritingFeedback
  /** Server hisoblagan so'z soni (mahalliy emas — u taxminiy). */
  wordCount: number
  minWords: number
  /** The rewrite loop below asks the learner to fix these sentences first. */
  hideExamples?: boolean
}) {
  const overall = feedback.overall_band
  const style = styleFor(overall)
  const short = wordCount < minWords

  // Mezonlar `criteria_labels` tartibida chiqadi — server qaysi
  // tartibda bersa, o'sha. Aks holda har chaqiruvda joy almashardi.
  const entries = Object.entries(feedback.criteria)

  return (
    <Panel raised className="overflow-hidden">
      {/* --- Umumiy band --- */}
      <div className="flex flex-wrap items-center gap-4 border-b border-line/10 bg-brand-500/10 px-4 py-4">
        <div className="flex items-baseline gap-2">
          <span className={cn('text-3xl font-semibold tabular-nums', style.text)}>
            {overall.toFixed(1)}
          </span>
          <span className="text-xs text-mist-500">umumiy band</span>
        </div>

        <Chip tone={style.chip}>
          <IconTarget className="size-3.5" />
          Maqsad {TARGET_BAND.toFixed(1)}
        </Chip>

        <span className="text-xs text-mist-500">
          {overall >= TARGET_BAND
            ? `Maqsaddan ${(overall - TARGET_BAND).toFixed(1)} yuqori`
            : `Maqsadga ${(TARGET_BAND - overall).toFixed(1)} qoldi`}
        </span>

        <span
          className={cn(
            'ml-auto text-xs',
            short ? 'text-warn-400' : 'text-mist-500',
          )}
        >
          {wordCount} so'z{short ? ` · kamida ${minWords} kerak` : ''}
        </span>
      </div>

      <div className="space-y-5 p-4">
        {/* --- To'rtta mezon --- */}
        <div className="space-y-4">
          {entries.map(([key, assessment]) => (
            <CriterionRow
              key={key}
              label={feedback.criteria_labels[key] ?? key}
              band={assessment.band}
              comment={assessment.comment_uz}
            />
          ))}
        </div>

        {/* --- Kuchli va zaif tomonlar --- */}
        <div className="grid gap-4 sm:grid-cols-2">
          {feedback.strengths_uz.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold tracking-wide text-ok-400 uppercase">
                Kuchli tomonlar
              </h4>
              <ul className="space-y-1.5">
                {feedback.strengths_uz.map((item, index) => (
                  <li key={index} className="flex gap-2 text-sm leading-relaxed text-mist-300">
                    <IconCheck className="mt-0.5 size-3.5 shrink-0 text-ok-400" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {feedback.improvements_uz.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-xs font-semibold tracking-wide text-warn-400 uppercase">
                Yaxshilash kerak
              </h4>
              <ul className="space-y-1.5">
                {feedback.improvements_uz.map((item, index) => (
                  <li key={index} className="flex gap-2 text-sm leading-relaxed text-mist-300">
                    <IconWarning className="mt-0.5 size-3.5 shrink-0 text-warn-400" />
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* --- Tuzatilgan misollar --- */}
        {!hideExamples && feedback.corrected_examples.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-xs font-semibold tracking-wide text-mist-500 uppercase">
              Gaplaringiz qanday bo'lishi kerak edi
            </h4>
            <div className="space-y-2">
              {feedback.corrected_examples.map((example, index) => (
                <ExampleCard key={index} example={example} />
              ))}
            </div>
          </div>
        )}
      </div>
    </Panel>
  )
}
