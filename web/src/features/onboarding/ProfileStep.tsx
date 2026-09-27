/**
 * Onboarding 1-qadam — tanishuv.
 *
 * To'rtta savol: ism, maqsad band, kunlik vaqt va IMTIHON SANASI.
 * Hammasi KEYIN ishlatiladi (shuning uchun so'raladi, "bilish uchun" emas):
 *
 *   ism            -> AI shu ism bilan murojaat qiladi, sarlavhalarda chiqadi
 *   maqsad band    -> tahlil shunga qarab qattiqroq/yumshoqroq bo'ladi
 *   kunlik vaqt    -> reja hajmi shunga moslanadi
 *   imtihon sanasi -> reja UZUNLIGI va bosqichlari shundan chiqadi
 *
 * Maqsad band va vaqt TUGMALAR bilan tanlanadi, kiritilmaydi: telefon
 * klaviaturasida "6.5" yozish noqulay, va noto'g'ri qiymat (masalan 6.7)
 * keyin butun tahlilni buzardi. Tugmalar esa faqat to'g'ri qiymatlarni
 * beradi (IELTS yarim ball qadamlarida baholaydi).
 *
 * Imtihon sanasi esa tabiiy ravishda `<input type="date">` — uni
 * tugmalar bilan berib bo'lmaydi (sana erkin).
 */

import { useState } from 'react'
import type { ReactNode } from 'react'

import { Button, Panel } from '../../components/ui.tsx'
import { IconArrowRight, IconCheck, IconTarget } from '../../components/icons.tsx'
import { OnboardingLayout } from './OnboardingLayout.tsx'

/** Tanlanadigan maqsad bandlar — IELTS yarim ball qadamlarida. */
const TARGET_BANDS = [5.0, 5.5, 6.0, 6.5, 7.0, 7.5, 8.0, 8.5, 9.0] as const

/**
 * Kunlik vaqt. Qiymat DAQIQADA saqlanadi (backend `daily_study_minutes`
 * kutadi), ekranda esa soatlarda ko'rsatiladi — foydalanuvchi "90
 * daqiqa" emas, "1,5 soat" deb o'ylaydi.
 */
const DAILY_OPTIONS = [
  { minutes: 30, label: '30 daqiqa' },
  { minutes: 60, label: '1 soat' },
  { minutes: 90, label: '1,5 soat' },
  { minutes: 120, label: '2 soat' },
  { minutes: 180, label: '3 soat' },
] as const

/**
 * Imtihon sanasi chegaralari — backend bilan AYNAN bir xil
 * (`backend/services/plan.py` dagi `MIN_HORIZON_DAYS` / `MAX_HORIZON_DAYS`,
 * `schemas.ExamDateMixin` shularni ishlatadi).
 *
 * Qiymatlar KUN hisobida va imtihon kuni = 1 (`horizon_days`):
 * `MIN` — bugun, `MAX` — bugundan 729 kun keyin. Sana ko'rinishiga
 * o'girishda `- 1` ayiriladi, chunki "bugun" — bu 0 kun emas, 1 kun.
 *
 * UI o'zi qabul qilmaydigan qiymatni server qabul qilsa (yoki teskarisi)
 * foydalanuvchi tushunarsiz `422` olardi.
 */
const MIN_HORIZON_DAYS = 1 // bugun
const MAX_HORIZON_DAYS = 730 // ~2 yil

/**
 * `Date` ni `YYYY-MM-DD` ga o'giradi (MAHALLIY vaqt bo'yicha).
 *
 * `toISOString()` ishlatilmaydi: u UTC'ga o'giradi va kechqurun soat
 * 21:00 dan keyin sanani bir kun oldinga surib yuborardi.
 */
function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function addDays(days: number): Date {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return date
}

/**
 * `horizon` kunini sanaga o'giradi (imtihon kuni = 1).
 *
 * `horizon = 1` -> bugun, ya'ni `addDays(0)`.
 */
function dateForHorizon(horizon: number): string {
  return toIsoDate(addDays(horizon - 1))
}

/**
 * Imtihongacha qolgan kunlar (imtihon kuni = 1) — backend
 * `services.plan.horizon_days` bilan bir xil hisob.
 *
 * `null` — sana hali kiritilmagan yoki buzuq.
 */
function daysUntil(isoDate: string): number | null {
  if (isoDate === '') return null
  // `new Date('2026-01-05')` UTC yarim tunini beradi — mahalliy sanaga
  // o'tkazamiz, aks holda hisob bir kunga siljib ketardi.
  const [year, month, day] = isoDate.split('-').map(Number)
  if (year === undefined || month === undefined || day === undefined) return null
  const target = new Date(year, month - 1, day)
  if (Number.isNaN(target.getTime())) return null

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const diff = Math.round((target.getTime() - today.getTime()) / 86_400_000)
  return diff + 1
}

export interface Profile {
  name: string
  targetBand: number
  dailyMinutes: number
  /** `YYYY-MM-DD` — backend `exam_date` kutadi. */
  examDate: string
}

/** Tanlanadigan tugma (chip). */
function Choice({
  selected,
  onClick,
  children,
  className = '',
}: {
  selected: boolean
  onClick: () => void
  children: ReactNode
  className?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex items-center justify-center gap-1.5 rounded-xl border px-4 py-2.5
        text-sm font-medium transition ${
          selected
            ? 'border-brand-400/50 bg-brand-500/20 text-brand-100'
            : 'border-white/10 text-mist-300 hover:border-white/20 hover:bg-white/5'
        } ${className}`}
    >
      {selected && <IconCheck className="size-3.5" />}
      {children}
    </button>
  )
}

export function ProfileStep({ onSubmit }: { onSubmit: (profile: Profile) => void }) {
  const [name, setName] = useState('')
  const [targetBand, setTargetBand] = useState<number>(7.0)
  const [dailyMinutes, setDailyMinutes] = useState<number>(60)
  const [examDate, setExamDate] = useState('')

  const trimmed = name.trim()
  const daysLeft = daysUntil(examDate)
  // Sana MAJBURIY: usiz reja shablon bo'lib qoladi va butun "imtihongacha"
  // g'oyasi yo'qoladi. Xato qiymat (o'tib ketgan yoki juda uzoq) ham
  // to'siladi — backend baribir `422` qaytarardi, lekin buni oldindan
  // aytgan yaxshi.
  const dateValid =
    daysLeft !== null && daysLeft >= MIN_HORIZON_DAYS && daysLeft <= MAX_HORIZON_DAYS
  const canContinue = trimmed.length > 0 && dateValid

  function handleSubmit() {
    if (!canContinue) return
    onSubmit({ name: trimmed, targetBand, dailyMinutes, examDate })
  }

  return (
    <OnboardingLayout
      current="profile"
      title="Xush kelibsiz!"
      subtitle="Avval bir necha savol — keyin qisqa test orqali darajangizni aniqlaymiz va shaxsiy reja tuzamiz."
      footer={
        <>
          <p className="text-xs text-mist-500">
            Ma'lumot faqat shu kompyuterda saqlanadi.
          </p>
          <Button onClick={handleSubmit} disabled={!canContinue}>
            Davom etish
            <IconArrowRight className="size-4" />
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {/* --- Ism --- */}
        <Panel className="p-6">
          <label
            htmlFor="student-name"
            className="text-sm font-medium text-mist-100"
          >
            Ismingiz nima?
          </label>
          <p className="mt-1 text-sm text-mist-500">
            Repetitor shu ism bilan murojaat qiladi.
          </p>
          <input
            id="student-name"
            type="text"
            value={name}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') handleSubmit()
            }}
            autoFocus
            maxLength={64}
            placeholder="Masalan: Doniyor"
            className="mt-4 w-full rounded-xl border border-white/10 bg-black/25 px-4 py-3
              text-sm text-mist-50 placeholder:text-mist-600
              focus:border-brand-400/50 focus:outline-none"
          />
        </Panel>

        {/* --- Maqsad band --- */}
        <Panel className="p-6">
          <p className="text-sm font-medium text-mist-100">
            Maqsad band qancha?
          </p>
          <p className="mt-1 text-sm text-mist-500">
            Tahlil va mashqlar shu darajaga qaratiladi. Keyin o'zgartirish
            mumkin.
          </p>
          <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {TARGET_BANDS.map((band) => (
              <Choice
                key={band}
                selected={targetBand === band}
                onClick={() => setTargetBand(band)}
              >
                {band.toFixed(1)}
              </Choice>
            ))}
          </div>
        </Panel>

        {/* --- Kunlik vaqt --- */}
        <Panel className="p-6">
          <p className="text-sm font-medium text-mist-100">
            Kuniga qancha vaqt ajratasiz?
          </p>
          <p className="mt-1 text-sm text-mist-500">
            Reja shunga moslanadi — kam vaqt bilan ko'p vazifa berilmaydi.
          </p>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {DAILY_OPTIONS.map((option) => (
              <Choice
                key={option.minutes}
                selected={dailyMinutes === option.minutes}
                onClick={() => setDailyMinutes(option.minutes)}
              >
                {option.label}
              </Choice>
            ))}
          </div>
        </Panel>

        {/* --- Imtihon sanasi --- */}
        <Panel className="p-6">
          <label
            htmlFor="exam-date"
            className="text-sm font-medium text-mist-100"
          >
            Imtihon kuningiz qachon?
          </label>
          <p className="mt-1 text-sm text-mist-500">
            Butun reja shu sanaga qarab tuziladi — 6 oy qolsa bosqichlarga
            bo'linadi, 2 hafta qolsa siqiladi.
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <input
              id="exam-date"
              type="date"
              value={examDate}
              min={dateForHorizon(MIN_HORIZON_DAYS)}
              max={dateForHorizon(MAX_HORIZON_DAYS)}
              onChange={(event) => setExamDate(event.target.value)}
              className="rounded-xl border border-white/10 bg-black/25 px-4 py-3 text-sm
                text-mist-50 focus:border-brand-400/50 focus:outline-none
                [color-scheme:dark]"
            />

            {/* Jonli hisob: sana tanlanayotganda raqam darhol ko'rinadi —
                "12 kun" ni ko'rish "2026-10-10" ni o'qishdan ancha tez. */}
            {daysLeft !== null && dateValid && (
              <span className="inline-flex items-center gap-2 rounded-full bg-brand-500/15 px-3 py-1.5 text-sm text-brand-200">
                <IconTarget className="size-3.5" />
                {daysLeft === 1
                  ? 'Imtihon bugun!'
                  : `Imtihonga ${daysLeft - 1} kun qoldi`}
              </span>
            )}
          </div>

          {examDate !== '' && !dateValid && (
            <p className="mt-3 text-xs text-danger-400">
              Sana bugundan oldin yoki ikki yildan uzoq bo'lmasligi kerak.
            </p>
          )}
        </Panel>
      </div>
    </OnboardingLayout>
  )
}
