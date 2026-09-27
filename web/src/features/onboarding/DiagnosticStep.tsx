/**
 * Onboarding 2-qadam — diagnostika testi.
 *
 * Test BO'LIMMA-BO'LIM ko'rsatiladi (Grammatika → Lug'at → O'qish), hammasi
 * bitta ekranda emas: 18 ta savolni bitta uzun varaqda ko'rsatish
 * charchatadi va foydalanuvchi qayerda qolganini yo'qotadi.
 *
 * To'g'ri javoblar bu komponentda YO'Q va bo'lishi ham mumkin emas —
 * backend ularni `GET /api/onboarding/diagnostic` javobida yubormaydi
 * (`as_public_question`). Baholashni server qiladi.
 *
 * O'qish matni Reading bo'limida YONINGIZDA turadi (yopishqoq ustun),
 * chunki savol matnga qarab javob beriladi — pastga-pastga aylantirib
 * matnni qidirish o'quvchini asossiz qiynaydi.
 */

import { useMemo, useState } from 'react'

import type { DiagnosticQuestion, DiagnosticTest } from '../../api/client.ts'
import {
  IconArrowLeft,
  IconArrowRight,
  IconCheck,
} from '../../components/icons.tsx'
import { Button, ErrorBox, Panel } from '../../components/ui.tsx'
import { OnboardingLayout } from './OnboardingLayout.tsx'

/** Bitta savol varianti (tanlanadigan qator). */
function OptionRow({
  label,
  selected,
  onClick,
}: {
  label: string
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left
        text-sm transition ${
          selected
            ? 'border-brand-400/50 bg-brand-500/15 text-mist-50'
            : 'border-white/10 text-mist-300 hover:border-white/20 hover:bg-white/5'
        }`}
    >
      <span
        className={`grid size-5 shrink-0 place-items-center rounded-full border transition ${
          selected
            ? 'border-brand-400 bg-brand-400 text-ink-950'
            : 'border-white/20 text-transparent'
        }`}
      >
        <IconCheck className="size-3" />
      </span>
      <span className="min-w-0">{label}</span>
    </button>
  )
}

/** Bitta savol — turiga qarab mos kiritish maydoni chiziladi. */
function QuestionCard({
  question,
  index,
  value,
  onChange,
}: {
  question: DiagnosticQuestion
  index: number
  value: string
  onChange: (value: string) => void
}) {
  // `multiple_choice` va `true_false_not_given` — ikkalasi ham variantdan
  // tanlash. Farqi faqat savol mazmunida, shuning uchun bitta shoxobcha.
  const isChoice =
    question.kind === 'multiple_choice' ||
    question.kind === 'true_false_not_given'

  return (
    <Panel className="p-5">
      <div className="flex items-start gap-3">
        <span
          className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg
            bg-white/5 text-xs font-semibold text-mist-400"
        >
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-relaxed text-mist-100">
            {question.prompt}
          </p>

          {isChoice ? (
            <div className="mt-4 space-y-2">
              {question.options.map((option) => (
                <OptionRow
                  key={option}
                  label={option}
                  selected={value === option}
                  onClick={() => onChange(option)}
                />
              ))}
            </div>
          ) : (
            <input
              type="text"
              value={value}
              onChange={(event) => onChange(event.target.value)}
              placeholder={
                question.kind === 'short_answer'
                  ? 'Javobni yozing'
                  : "Bo'sh joyni to'ldiring"
              }
              autoComplete="off"
              autoCapitalize="off"
              spellCheck={false}
              className="mt-4 w-full rounded-xl border border-white/10 bg-black/25 px-4 py-2.5
                text-sm text-mist-50 placeholder:text-mist-600
                focus:border-brand-400/50 focus:outline-none"
            />
          )}
        </div>
      </div>
    </Panel>
  )
}

export function DiagnosticStep({
  test,
  answers,
  onAnswer,
  onSubmit,
  onBack,
  submitting,
  error,
}: {
  test: DiagnosticTest
  answers: Record<string, string>
  onAnswer: (questionId: number, value: string) => void
  onSubmit: () => void
  onBack: () => void
  submitting: boolean
  error: string | null
}) {
  const [sectionIndex, setSectionIndex] = useState(0)

  const section = test.sections[sectionIndex]
  const isLast = sectionIndex === test.sections.length - 1

  // Umumiy jarayon — BO'LIMLAR bo'yicha emas, SAVOLLAR bo'yicha
  // hisoblanadi: bo'limlar teng emas, savollar soni bo'yicha
  // ko'rsatilsa "90%" degan raqam yolg'on bo'lardi.
  const { answered, total, percent } = useMemo(() => {
    const all = test.sections.flatMap((item) => item.questions)
    const filled = all.filter((question) => {
      const value = answers[String(question.id)]
      return value !== undefined && value.trim() !== ''
    }).length
    return {
      answered: filled,
      total: all.length,
      percent: all.length === 0 ? 0 : (filled / all.length) * 100,
    }
  }, [test, answers])

  // Faqat SHU bo'limdagi javobsiz savollar — "keyingisi" tugmasi
  // oldidagi ogohlantirish uchun.
  const missingHere =
    section === undefined
      ? 0
      : section.questions.filter((question) => {
          const value = answers[String(question.id)]
          return value === undefined || value.trim() === ''
        }).length

  // Bo'limlar har doim kamida bitta bo'ladi (backend shunday qurilgan),
  // lekin TypeScript buni bilmaydi — shuning uchun himoya.
  if (section === undefined) {
    return (
      <OnboardingLayout current="diagnostic" title="Test yuklanmadi">
        <ErrorBox message="Diagnostika bo'limlari bo'sh keldi." />
      </OnboardingLayout>
    )
  }

  const showPassage = section.skill === 'reading'

  return (
    <OnboardingLayout
      current="diagnostic"
      title={section.title_uz}
      subtitle={section.intro_uz}
      footer={
        <>
          <div className="min-w-0">
            <p className="text-xs text-mist-400">
              {answered}/{total} savol javoblandi
            </p>
            <div className="mt-2 h-1 w-40 overflow-hidden rounded-full bg-white/10 sm:w-64">
              <div
                className="h-full rounded-full bg-linear-to-r from-brand-500 to-accent-400 transition-all"
                style={{ width: `${percent}%` }}
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => {
                if (sectionIndex === 0) onBack()
                else setSectionIndex(sectionIndex - 1)
              }}
              disabled={submitting}
            >
              <IconArrowLeft className="size-4" />
              {sectionIndex === 0 ? 'Orqaga' : 'Oldingi bo\'lim'}
            </Button>

            {isLast ? (
              <Button onClick={onSubmit} loading={submitting}>
                Yakunlash va reja olish
                <IconArrowRight className="size-4" />
              </Button>
            ) : (
              <Button onClick={() => setSectionIndex(sectionIndex + 1)}>
                Keyingi bo'lim
                <IconArrowRight className="size-4" />
              </Button>
            )}
          </div>
        </>
      }
    >
      <div className="space-y-4">
        {/* --- Xatolik (masalan, 409 yoki tarmoq) --- */}
        {error !== null && <ErrorBox message={error} />}

        {/* --- Bo'lim ko'rsatkichi --- */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {test.sections.map((item, index) => (
            <button
              key={item.skill}
              type="button"
              onClick={() => setSectionIndex(index)}
              className={`rounded-full px-3 py-1.5 text-xs font-medium transition ${
                index === sectionIndex
                  ? 'bg-brand-500/20 text-brand-200'
                  : 'bg-white/5 text-mist-500 hover:bg-white/10'
              }`}
            >
              {item.title_uz}
            </button>
          ))}
        </div>

        <div
          className={
            showPassage
              ? 'grid gap-5 lg:grid-cols-[minmax(0,1fr)_22rem]'
              : 'space-y-4'
          }
        >
          {/* --- Savollar --- */}
          <div className="space-y-4">
            {section.questions.map((question, index) => (
              <QuestionCard
                key={question.id}
                question={question}
                index={index}
                value={answers[String(question.id)] ?? ''}
                onChange={(value) => onAnswer(question.id, value)}
              />
            ))}
          </div>

          {/* --- O'qish matni (faqat Reading bo'limida) --- */}
          {showPassage && (
            <aside className="lg:sticky lg:top-6 lg:self-start">
              <Panel className="p-5">
                <p className="text-xs font-medium tracking-wide text-mist-500 uppercase">
                  O'qish matni
                </p>
                <div className="mt-3 max-h-96 space-y-3 overflow-y-auto pr-1 text-sm leading-relaxed text-mist-300">
                  {test.reading_passage
                    .split('\n\n')
                    .filter((paragraph) => paragraph.trim() !== '')
                    .map((paragraph, index) => (
                      <p key={index}>{paragraph}</p>
                    ))}
                </div>
              </Panel>
            </aside>
          )}
        </div>

        {/* --- Javobsiz savollar ogohlantirishi (to'sqinlik qilmaydi) --- */}
        {missingHere > 0 && (
          <p className="text-center text-xs text-mist-500">
            Bu bo'limda {missingHere} ta savol javobsiz. Javobsiz savol
            noto'g'ri hisoblanadi — lekin keyingi bo'limga o'tish mumkin.
          </p>
        )}

        {isLast && answered < total && (
          <p className="text-center text-xs text-warn-400">
            Diqqat: {total - answered} ta savol javobsiz qolmoqda.
          </p>
        )}
      </div>
    </OnboardingLayout>
  )
}
