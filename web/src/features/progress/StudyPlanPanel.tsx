/**
 * Reja paneli — imtihon sanasigacha bo'lgan shaxsiy reja.
 *
 * Reja ENDI KUNLARGA QAT'IY BOG'LANMAGAN: uzunligi imtihon sanasidan
 * kelib chiqadi (30 kun bo'lsa 30 qator, 6 oy bo'lsa haftalik qatorlar).
 * Shu sababli panel ikkita narsani ko'rsatishi kerak:
 *
 *   1. Qancha kun qolgani (eng muhim raqam — hamma narsa shundan)
 *   2. Reja qaysi bosqichlardan iborat va hozir qaysi bosqichdamiz
 *
 * Kunlar `span_days` bilan ko'rsatiladi: "3–9-kun" kabi. Bir haftalik
 * qator "3-kun" deb ko'rinsa, o'quvchi uni bir kunga sig'adi deb
 * o'ylardi.
 */

import { useState } from 'react'
import { Link } from 'react-router-dom'

import type { PlanDay, ProgressSummary } from '../../api/client.ts'
import {
  IconChart,
  IconClock,
  IconFlame,
  IconTarget,
} from '../../components/icons.tsx'
import { ErrorBox, Loading, Panel, SectionTitle } from '../../components/ui.tsx'
import type { AsyncState } from '../../hooks/useAsync.ts'

/**
 * Imtihon sanasi haqidagi qator.
 *
 * `days_until_exam` da imtihon kuni 1 (reja ham shu kundan boshlanadi),
 * shuning uchun odam tushunadigan "N kun qoldi" = `n - 1`. Nol va
 * manfiy qiymatlar "o'tib ketdi" degani — ularni "1 kun qoldi" deb
 * yumaloqlab ko'rsatish o'quvchini chalg'itardi.
 */
function examLine(days: number | null): string {
  if (days === null) return 'Maqsad muddati belgilanmagan'
  if (days === 1) return 'Maqsad sanasi bugun!'
  if (days <= 0) return "Maqsad muddati yakunlangan"
  return `Maqsadgacha ${days - 1} kun qoldi`
}

/** Bosqich nomlari — backend `services/plan.py` dagi `PHASE_LABELS` bilan bir xil. */
export const PHASE_LABELS: Record<string, string> = {
  foundation: 'Poydevor',
  skills: "Ko'nikmalar",
  mock: 'Sinov imtihonlari',
  final: 'Yakuniy takrorlash',
}

const PHASE_TONES: Record<string, string> = {
  foundation: 'text-mist-300',
  skills: 'text-brand-200',
  mock: 'text-accent-300',
  final: 'text-warn-400',
}

/** Bosqichning o'zbekcha nomi (noma'lum bo'lsa — o'zi). */
export function phaseLabel(phase: string): string {
  return PHASE_LABELS[phase] ?? phase
}

/**
 * Bosqich rangi.
 *
 * Tailwind sinflari TO'LIQ yozilgan bo'lishi shart — dinamik qurilgan
 * nom (`text-${phase}-300`) skanerda topilmaydi va uslub jimgina
 * yo'qoladi.
 */
export function phaseTone(phase: string): string {
  return PHASE_TONES[phase] ?? 'text-mist-500'
}

/** Kun raqamini "3-kun" yoki "3–9-kun" ko'rinishida yozadi. */
export function dayRange(day: PlanDay): string {
  const start = day.day_number
  const end = day.day_number + Math.max(1, day.span_days) - 1
  return end > start ? `${start}–${end}-kun` : `${start}-kun`
}

/** Reja kunlarini bosqichlar bo'yicha guruhlaydi (tartib saqlanadi). */
export function groupByPhase(days: PlanDay[]): Array<[string, PlanDay[]]> {
  const groups = new Map<string, PlanDay[]>()
  for (const day of days) {
    const bucket = groups.get(day.phase)
    if (bucket === undefined) groups.set(day.phase, [day])
    else bucket.push(day)
  }
  return [...groups.entries()]
}

/** Bitta reja qatori. */
function PlanRow({ day }: { day: PlanDay }) {
  return (
    <li
      className={`flex items-start gap-3 rounded-xl px-3 py-2.5 transition ${
        day.is_current ? 'bg-linear-to-r from-brand-500/20 to-transparent' : ''
      }`}
    >
      <span
        className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg text-xs font-semibold ${
          day.is_completed
            ? 'bg-ok-500/20 text-ok-400'
            : day.is_current
              ? 'bg-brand-500/25 text-brand-200'
              : 'bg-mist-50/5 text-mist-500'
        }`}
      >
        {day.is_completed ? '✓' : day.day_number}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <p
            className={`text-sm ${
              day.is_completed ? 'text-mist-500 line-through' : 'text-mist-100'
            }`}
          >
            {day.title}
          </p>
          <span className={`text-xs ${phaseTone(day.phase)}`}>
            {phaseLabel(day.phase)}
          </span>
        </div>
        <p className="mt-1 text-xs text-mist-600">
          {dayRange(day)}
          {day.focus_skills.length > 0 && ` · ${day.focus_skills.join(' · ')}`}
        </p>
        {day.tasks?.grammar_topic_ids?.length ? <div className="mt-3 flex flex-wrap gap-2"><Link to={`/grammar?topic=${day.tasks.grammar_topic_ids[0]}`} className="rounded-lg bg-brand-500/10 px-3 py-2 text-xs text-brand-200">Grammar darsini ochish</Link><Link to="/vocabulary" className="rounded-lg bg-brand-500/10 px-3 py-2 text-xs text-brand-200">{day.tasks.vocabulary_daily_goal} ta so‘z · {day.tasks.vocabulary_topic}</Link></div> : null}
        {day.ai_note !== null && day.ai_note !== '' && (
          <p className="mt-1.5 text-xs leading-relaxed text-mist-500">
            {day.ai_note}
          </p>
        )}
      </div>

      {day.is_current && (
        <span className="shrink-0 rounded-full bg-brand-500/20 px-2.5 py-1 text-xs font-medium text-brand-200">
          bugun
        </span>
      )}
    </li>
  )
}

export function StudyPlanPanel({
  summary,
  plan,
}: {
  summary: ProgressSummary
  plan: AsyncState<PlanDay[]>
}) {
  const [open, setOpen] = useState(false)

  const days = plan.kind === 'ready' ? plan.data : []
  const groups = groupByPhase(days)
  const current = days.find((day) => day.is_current)

  /** Qamrab olingan kunlar soni — haftalik qatorlar bir kundan ko'proq. */
  const coveredDays = days.reduce((total, day) => total + Math.max(1, day.span_days), 0)

  return (
    <Panel className="p-5">
      {/* --- Qisqa qator: imtihon sanasi va joriy bosqich --- */}
      <button
        type="button"
        onClick={() => setOpen((previous) => !previous)}
        aria-expanded={open}
        className="flex w-full flex-wrap items-center gap-x-5 gap-y-2 text-left"
      >
        <div className="flex items-center gap-2">
          <IconTarget className="size-4 text-brand-300" />
          <span className="text-sm text-mist-200">
            {examLine(summary.days_until_exam)}
          </span>
        </div>

        {current !== undefined && (
          <div className="flex items-center gap-2">
            <IconClock className="size-4 text-mist-500" />
            <span className="text-sm text-mist-400">
              Hozir: {phaseLabel(current.phase)} · {dayRange(current)}
            </span>
          </div>
        )}

        <div className="flex items-center gap-2">
          <IconFlame className="size-4 text-warn-400" />
          <span className="text-sm text-mist-400">{summary.streak_days} kun seriya</span>
        </div>

        <span className="ml-auto text-xs text-mist-500">
          {open ? 'Yopish' : `Rejani ko'rish (${coveredDays} kun)`}
        </span>
      </button>

      {/* --- Ochilgan reja --- */}
      {open && (
        <div className="animate-fade mt-5 border-t border-line/10 pt-5">
          {plan.kind === 'loading' && <Loading label="Reja yuklanmoqda…" />}
          {plan.kind === 'error' && <ErrorBox message={plan.message} />}

          {plan.kind === 'ready' && (
            <div className="space-y-5">
              {groups.map(([phase, phaseDays]) => (
                <div key={phase}>
                  <SectionTitle
                    title={phaseLabel(phase)}
                    subtitle={`${phaseDays.length} qator`}
                  />
                  <ol className="mt-3 space-y-1.5">
                    {phaseDays.map((day) => (
                      <PlanRow key={day.day_number} day={day} />
                    ))}
                  </ol>
                </div>
              ))}

              <p className="flex items-start gap-2 text-xs text-mist-600">
                <IconChart className="mt-0.5 size-3.5 shrink-0" />
                Reja har bir testdan keyin zaif ko'nikmalar bo'yicha qayta
                tartiblanadi. Imtihon sanasi o'zgarsa, uzunligi ham o'zgaradi.
              </p>
            </div>
          )}
        </div>
      )}
    </Panel>
  )
}
