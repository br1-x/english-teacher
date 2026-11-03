/**
 * Onboarding 3-qadam — natija va shaxsiy reja.
 *
 * Bu ekran onboardingning MAQSADI: foydalanuvchi "nima o'zgardi?" degan
 * savolga javob ko'rishi kerak. Shu sababli uchta narsa ketma-ket
 * ko'rsatiladi:
 *
 *   1. Umumiy band va daraja (katta raqam) — qayerda turibmiz
 *   2. Har bir ko'nikma bo'yicha alohida natija — qayerda zaifmiz
 *   3. Shu zaifliklar asosida qurilgan IMTIHONGACHA reja
 *
 * Uchinchisi eng muhimi: reja "umumiy shablon" emas, aynan shu
 * diagnostika natijasidan va kiritilgan imtihon sanasidan kelib
 * chiqqanini ko'rsatadi. Shu sababli reja BOSQICHLARGA bo'lib
 * ko'rsatiladi (poydevor -> ko'nikmalar -> sinov -> yakuniy), va kunlar
 * `ai_note` bilan nega shu tartibda turganini tushuntiradi.
 */

import type { OnboardingResult, PlanDay } from '../../api/client.ts'
import {
  IconArrowRight,
  IconChart,
  IconSparkle,
  IconTarget,
  IconWarning,
} from '../../components/icons.tsx'
import { Button, Panel, SectionTitle } from '../../components/ui.tsx'
import {
  dayRange,
  groupByPhase,
  phaseLabel,
  phaseTone,
} from '../progress/StudyPlanPanel.tsx'
import { OnboardingLayout } from './OnboardingLayout.tsx'

/** Imtihon sanasi haqidagi qator (imtihon kuni = 1). */
function examLine(days: number | null): string {
  if (days === null) return 'Maqsad muddati belgilanmagan'
  if (days === 1) return 'Maqsad sanasi bugun!'
  if (days <= 0) return "Maqsad muddati yakunlangan"
  return `Maqsadgacha ${days - 1} kun qoldi`
}

/** Foizga qarab rang: yashil = yaxshi, sariq = o'rtacha, qizil = zaif. */
function toneForBand(band: number): string {
  if (band >= 6.5) return 'text-ok-400'
  if (band >= 5.5) return 'text-warn-400'
  return 'text-danger-400'
}

function barForBand(band: number): string {
  if (band >= 6.5) return 'bg-linear-to-r from-ok-500 to-ok-400'
  if (band >= 5.5) return 'bg-linear-to-r from-warn-500 to-warn-400'
  return 'bg-linear-to-r from-danger-500 to-danger-400'
}

/** Bitta ko'nikma natijasi (nishon + chiziq). */
function SectionResult({
  section,
}: {
  section: OnboardingResult['sections'][number]
}) {
  // IELTS shkalasi 0-9, shuning uchun chiziq uzunligi band/9.
  const width = Math.max(4, Math.min(100, (section.band / 9) * 100))

  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-sm text-mist-100">{section.title_uz}</span>
          {section.weak && (
            <span className="rounded-full bg-warn-500/15 px-2 py-0.5 text-xs text-warn-400">
              zaif
            </span>
          )}
        </div>
        <span className="text-xs text-mist-500">
          {section.correct}/{section.total} to'g'ri
        </span>
      </div>

      <div className="mt-2 flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-mist-50/10">
          <div
            className={`h-full rounded-full ${barForBand(section.band)}`}
            style={{ width: `${width}%` }}
          />
        </div>
        <span
          className={`w-8 text-right text-sm font-semibold ${toneForBand(section.band)}`}
        >
          {section.band.toFixed(1)}
        </span>
      </div>
    </div>
  )
}

/** Bitta reja kuni (bosqich guruhi ichida). */
function PlanDayRow({ day }: { day: PlanDay }) {
  return (
    <li
      className={`rounded-xl px-3 py-2.5 ${
        day.is_current ? 'bg-linear-to-r from-brand-500/20 to-transparent' : ''
      }`}
    >
      <div className="flex items-start gap-3">
        <span
          className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg
            text-xs font-semibold ${
              day.is_current
                ? 'bg-brand-500/25 text-brand-200'
                : 'bg-mist-50/5 text-mist-500'
            }`}
        >
          {day.day_number}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-mist-100">{day.title}</p>
          <p className="mt-1 text-xs text-mist-600">
            {dayRange(day)}
            {day.focus_skills.length > 0 && ` · ${day.focus_skills.join(' · ')}`}
          </p>
          {day.ai_note !== null && day.ai_note !== '' && (
            <p className="mt-2 text-xs leading-relaxed text-mist-500">
              {day.ai_note}
            </p>
          )}
        </div>
        {day.is_current && (
          <span className="shrink-0 rounded-full bg-brand-500/20 px-2.5 py-1 text-xs font-medium text-brand-200">
            bugun
          </span>
        )}
      </div>
    </li>
  )
}

export function ResultStep({
  result,
  onStart,
}: {
  result: OnboardingResult
  onStart: () => void
}) {
  const gap = result.target_band - result.estimated_band

  /**
   * Reja necha kunni qamraydi.
   *
   * `result.plan.length` EMAS: uzoq muddatli rejada bitta qator bir
   * haftani qamraydi (`span_days`), shuning uchun qatorlar soni kunlar
   * soniga teng emas.
   */
  const plannedDays = result.plan.reduce(
    (total, day) => total + Math.max(1, day.span_days),
    0,
  )
  const phases = groupByPhase(result.plan)

  return (
    <OnboardingLayout
      current="result"
      title="Rejangiz tayyor!"
      subtitle={`${result.total} ta savoldan ${result.correct} tasiga to'g'ri javob berdingiz. Quyida o'lchangan daraja va imtihon sanasigacha qurilgan reja.`}
      footer={
        <>
          <p className="text-xs text-mist-500">
            Reja istalgan vaqtda natijalaringizga qarab yangilanadi.
          </p>
          <Button onClick={onStart}>
            O'qishni boshlash
            <IconArrowRight className="size-4" />
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {/* --- Umumiy natija --- */}
        <Panel className="overflow-hidden">
          <div className="bg-linear-to-br from-brand-500/20 to-transparent p-6">
            <div className="flex flex-wrap items-center justify-between gap-6">
              <div>
                <p className="text-xs font-medium tracking-wide text-mist-500 uppercase">
                  {result.goal_type === 'english' ? 'O‘lchangan daraja' : 'Taxminiy band'}
                </p>
                <p className="mt-2 text-5xl font-semibold tracking-tight text-mist-50">
                  {result.goal_type === 'english' ? result.level : result.estimated_band.toFixed(1)}
                </p>
                <p className="mt-2 flex items-center gap-2 text-sm text-mist-400">
                  <span className="rounded-full bg-mist-50/5 px-2.5 py-1 text-xs font-medium text-brand-200">
                    {result.level}
                  </span>
                  <span>{result.percent.toFixed(0)}% to'g'ri javob</span>
                </p>
              </div>

              <div className="min-w-40">
                <p className="flex items-center gap-2 text-sm text-mist-400">
                  <IconTarget className="size-4" />
                  Maqsad: {result.goal_type === 'english' ? result.target_level : result.target_band.toFixed(1)}
                </p>
                <p className="mt-2 text-sm text-mist-300">
                  {result.goal_type === 'english' ? `${result.goal_days} kunlik o‘quv reja` : gap > 0
                    ? `${gap.toFixed(1)} band qoldi`
                    : "Maqsad bandga yetdingiz"}
                </p>
                <p className="mt-1 text-xs text-mist-600">
                  Kuniga {result.daily_study_minutes} daqiqa rejalashtirildi
                </p>
                {result.days_until_exam !== null && (
                  <p className="mt-1 text-xs text-mist-600">
                    {examLine(result.days_until_exam)}
                    {result.exam_date !== null && ` · ${result.exam_date}`}
                  </p>
                )}
              </div>
            </div>
          </div>
        </Panel>

        <div className="grid gap-5 lg:grid-cols-2">
          {/* --- Ko'nikmalar --- */}
          <Panel className="p-6">
            <SectionTitle
              title="Ko'nikmalar bo'yicha"
              subtitle="Har bir bo'lim vaznli baholandi: qiyin savollar qimmatroq."
            />
            <div className="mt-5 space-y-5">
              {result.sections.map((section) => (
                <SectionResult key={section.skill} section={section} />
              ))}
            </div>

            {result.weak_skills.length > 0 && (
              <div className="mt-6 rounded-xl bg-warn-500/10 p-4">
                <p className="flex items-center gap-2 text-sm font-medium text-warn-400">
                  <IconWarning className="size-4" />
                  Avval shu ko'nikmalarga e'tibor bering
                </p>
                <p className="mt-2 text-sm text-mist-300">
                  {result.weak_skills.join(', ')}
                </p>
              </div>
            )}
          </Panel>

          {/* --- Reja --- */}
          <Panel className="p-6">
            <SectionTitle
              title="Maqsad muddatigacha reja"
              subtitle="Zaif ko'nikmalar ro'yxat boshiga chiqarildi, qolgani bosqichlarga bo'lindi."
              action={
                <span className="flex items-center gap-1.5 text-xs text-mist-500">
                  <IconChart className="size-3.5" />
                  {plannedDays} kun
                </span>
              }
            />

            <div className="mt-5 space-y-5">
              {phases.map(([phase, days]) => (
                <div key={phase}>
                  <p
                    className={`text-xs font-medium tracking-wide uppercase ${phaseTone(phase)}`}
                  >
                    {phaseLabel(phase)}
                  </p>
                  <ol className="mt-2.5 space-y-2">
                    {days.map((day) => (
                      <PlanDayRow key={day.day_number} day={day} />
                    ))}
                  </ol>
                </div>
              ))}
            </div>

            <p className="mt-5 flex items-start gap-2 text-xs text-mist-600">
              <IconSparkle className="mt-0.5 size-3.5 shrink-0" />
              Reja har bir testdan keyin qayta tartiblanadi — zaif ko'nikma
              yaxshilansa, o'rni boshqa ko'nikmaga bo'shatiladi. Imtihon
              sanasi o'zgarsa, reja uzunligi ham o'zgaradi.
            </p>
          </Panel>
        </div>
      </div>
    <p className="mt-5 text-center text-xs text-mist-500">Bu qisqa AI diagnostikasi asosidagi o‘quv taxmini; rasmiy IELTS natijasi emas.</p>
    </OnboardingLayout>
  )
}
