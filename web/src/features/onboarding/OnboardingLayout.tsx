/**
 * Onboarding ekranlarining umumiy qobig'i.
 *
 * Onboarding ATAYLAB ilova qobig'isiz (chap menyusiz) ko'rsatiladi:
 * foydalanuvchi hali hech narsani sozlamagan, menyu esa bo'sh
 * bo'lardi va diqqatni bo'lardi. Shu sababli bu yerda alohida,
 * markazlashtirilgan layout.
 *
 * Qadam ko'rsatkichi (1-2-3) yuqorida turadi — foydalanuvchi qancha
 * qolganini bilsin. Uchtadan ko'p qadam qo'shilsa, `STEPS` ni
 * yangilang.
 */

import type { ReactNode } from 'react'

import { IconSparkle } from '../../components/icons.tsx'

export const STEPS = [
  { key: 'profile', label: 'Tanishuv' },
  { key: 'level', label: 'Daraja' },
  { key: 'diagnostic', label: 'Diagnostika' },
  { key: 'result', label: 'Reja' },
] as const

export type StepKey = (typeof STEPS)[number]['key']

/** Yuqoridagi qadam ko'rsatkichi. */
function StepIndicator({ current }: { current: StepKey }) {
  const currentIndex = STEPS.findIndex((step) => step.key === current)

  return (
    <ol className="flex flex-wrap items-center justify-center gap-2" aria-label="Qadamlar">
      {STEPS.map((step, index) => {
        const done = index < currentIndex
        const active = index === currentIndex

        return (
          <li key={step.key} className="flex items-center gap-2">
            <span
              className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-xs
                font-medium transition ${
                  active
                    ? 'bg-brand-500/20 text-brand-200'
                    : done
                      ? 'bg-ok-500/15 text-ok-400'
                      : 'bg-mist-50/5 text-mist-600'
                }`}
            >
              <span
                className={`grid size-4 place-items-center rounded-full text-[0.65rem] ${
                  active
                    ? 'bg-brand-400 text-ink-950'
                    : done
                      ? 'bg-ok-500 text-ink-950'
                      : 'bg-mist-50/10 text-mist-500'
                }`}
              >
                {done ? '✓' : index + 1}
              </span>
              {step.label}
            </span>
            {index < STEPS.length - 1 && (
              <span
                className={`h-px w-6 ${done ? 'bg-ok-500/40' : 'bg-mist-50/10'}`}
                aria-hidden="true"
              />
            )}
          </li>
        )
      })}
    </ol>
  )
}

export function OnboardingLayout({
  current,
  title,
  subtitle,
  children,
  /** Pastki qism (tugmalar) — har doim ko'rinib turadi. */
  footer,
}: {
  current: StepKey
  title: string
  subtitle?: string
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="relative z-10 flex min-h-screen flex-col">
      <header className="px-6 pt-10 pb-6">
        <div className="mx-auto flex max-w-4xl flex-col items-center gap-6">
          <span className="flex items-center gap-2.5">
            <span
              className="grid size-9 place-items-center rounded-xl
                bg-linear-to-br from-brand-400 to-brand-700
                shadow-lg shadow-brand-900/50"
            >
              <IconSparkle className="size-5 text-white" />
            </span>
            <span className="text-sm font-semibold tracking-tight text-mist-100">
              Easy Vocabulary
            </span>
          </span>
          <StepIndicator current={current} />
        </div>
      </header>

      <main className="flex-1 px-6 pb-10">
        <div className="mx-auto w-full max-w-4xl">
          <div className="animate-rise text-center">
            <h1 className="text-2xl font-semibold tracking-tight text-mist-50 sm:text-3xl">
              {title}
            </h1>
            {subtitle !== undefined && (
              <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-mist-400">
                {subtitle}
              </p>
            )}
          </div>

          <div className="animate-rise mt-8">{children}</div>
        </div>
      </main>

      {footer !== undefined && (
        <footer className="panel sticky bottom-0 border-x-0 border-b-0 px-6 py-4">
          <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-4">
            {footer}
          </div>
        </footer>
      )}
    </div>
  )
}
