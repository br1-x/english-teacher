/**
 * Kichik UI bo'laklari (primitivlar).
 *
 * Maqsad — bir xil sinf to'plamini o'nlab faylda takrorlamaslik. Qobiq
 * ham, sahifalar ham, onboarding ham shu yerdan foydalanadi, shuning
 * uchun "karta qanday ko'rinadi" degan savolning javobi bitta faylda.
 */

import type { ButtonHTMLAttributes, ReactNode } from 'react'

import { IconRefresh, IconSpinner, IconWarning } from './icons.tsx'

/** Sinf nomlarini qo'shish (o'zimizning `cn` — kichik, lekin yetarli). */
function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

/* =============================================================================
 *  Panel
 * ========================================================================== */

export function Panel({
  children,
  className,
  raised = false,
}: {
  children: ReactNode
  className?: string
  raised?: boolean
}) {
  return (
    <div
      className={cn(
        raised ? 'panel-raised' : 'panel',
        'rounded-panel',
        className,
      )}
    >
      {children}
    </div>
  )
}

/** Sarlavha + ixtiyoriy izoh (sahifa va panel boshida). */
export function SectionTitle({
  title,
  subtitle,
  action,
}: {
  title: string
  subtitle?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-lg font-semibold tracking-tight text-mist-50">
          {title}
        </h2>
        {subtitle !== undefined && (
          <p className="mt-1 text-sm text-mist-500">{subtitle}</p>
        )}
      </div>
      {action}
    </div>
  )
}

/* =============================================================================
 *  Tugma
 * ========================================================================== */

type ButtonVariant = 'primary' | 'ghost' | 'outline'

const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary:
    'bg-brand-600 text-white shadow-sm hover:bg-brand-500 disabled:hover:bg-brand-600',
  ghost: 'text-mist-400 hover:bg-mist-50/5 hover:text-mist-50',
  outline:
    'border border-line/10 text-mist-200 hover:border-line/20 hover:bg-mist-50/5',
}

export function Button({
  variant = 'primary',
  className,
  children,
  loading = false,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant
  loading?: boolean
}) {
  return (
    <button
      {...props}
      // Yuklanayotganda ikkinchi marta bosilishini to'samiz — onboardingda
      // bu muhim (ikki marta yuborilsa, diagnostika ikki marta saqlanardi).
      disabled={props.disabled === true || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5',
        'text-sm font-medium transition',
        'disabled:cursor-not-allowed disabled:opacity-50',
        BUTTON_STYLES[variant],
        className,
      )}
    >
      {loading && <IconSpinner className="size-4 animate-spin" />}
      {children}
    </button>
  )
}

/* =============================================================================
 *  Holat
 * ========================================================================== */

/** Kichik holat nuqtasi: yashil = ishlayapti, sariq = qisman, qizil = yo'q. */
export function StatusDot({ state }: { state: 'ok' | 'warn' | 'off' }) {
  const color =
    state === 'ok'
      ? 'bg-ok-400'
      : state === 'warn'
        ? 'bg-warn-400'
        : 'bg-danger-500'

  return (
    <span
      className={cn('inline-block size-2 shrink-0 rounded-full', color)}
      aria-hidden="true"
    />
  )
}

/** Yuklanish holati (spinner + matn). */
export function Loading({ label = 'Yuklanmoqda…' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 py-10 text-sm text-mist-500">
      <IconSpinner className="size-4 animate-spin" />
      {label}
    </div>
  )
}

/**
 * Xato holati + qayta urinish.
 *
 * `onRetry` ixtiyoriy: ba'zi joylarda qayta urinishning ma'nosi yo'q
 * (masalan, onboarding yakunida), o'shanda tugma ko'rsatilmaydi.
 */
export function ErrorBox({
  message,
  onRetry,
  retryLabel = 'Qayta urinish',
}: {
  message: string
  onRetry?: () => void
  retryLabel?: string
}) {
  return (
    <Panel className="p-5">
      <div className="flex items-start gap-3">
        <IconWarning className="mt-0.5 size-5 shrink-0 text-danger-400" />
        <div className="min-w-0 flex-1 space-y-3">
          <p className="text-sm font-medium text-danger-400">
            Xatolik yuz berdi
          </p>
          <p className="rounded-lg bg-ink-950/30 p-3 font-mono text-xs break-words text-mist-400">
            {message}
          </p>
          {onRetry !== undefined && (
            <Button variant="outline" onClick={onRetry}>
              <IconRefresh className="size-4" />
              {retryLabel}
            </Button>
          )}
        </div>
      </div>
    </Panel>
  )
}

/* =============================================================================
 *  Statistika kartasi
 * ========================================================================== */

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = 'text-mist-50',
}: {
  label: string
  value: string
  hint?: string
  icon?: ReactNode
  tone?: string
}) {
  return (
    <Panel className="p-4">
      <div className="flex items-center gap-2 text-mist-500">
        {icon}
        <span className="text-xs font-medium tracking-wide uppercase">
          {label}
        </span>
      </div>
      <p className={cn('mt-2 text-2xl font-semibold tracking-tight', tone)}>
        {value}
      </p>
      {hint !== undefined && (
        <p className="mt-1 text-xs text-mist-600">{hint}</p>
      )}
    </Panel>
  )
}

/* =============================================================================
 *  Forma elementlari
 * ========================================================================== */

/**
 * Barcha maydonlar uchun umumiy sinflar.
 *
 * Eksport qilinadi, chunki ba'zi joylarda `<input>` ni to'g'ridan-to'g'ri
 * yozish kerak bo'ladi (masalan kontrolsiz fayl maydoni) — o'shanda ham
 * ko'rinish bir xil qolishi shart.
 */
export const FIELD_CLASS =
  'w-full rounded-xl border border-line/10 bg-ink-950/25 px-3 py-2 text-sm ' +
  'text-mist-100 placeholder:text-mist-600 transition ' +
  'focus:border-brand-400/50 focus:outline-none ' +
  'disabled:cursor-not-allowed disabled:opacity-60'

/** Yorliq + izoh + maydon. */
export function Field({
  label,
  hint,
  children,
  className,
}: {
  label: string
  hint?: string
  children: ReactNode
  className?: string
}) {
  return (
    <label className={cn('block', className)}>
      <span className="mb-1.5 block text-xs font-medium text-mist-400">
        {label}
      </span>
      {children}
      {hint !== undefined && (
        <span className="mt-1 block text-xs text-mist-600">{hint}</span>
      )}
    </label>
  )
}

/** Variant tanlash (segmented control) — kichik to'plamlar uchun. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  disabled = false,
}: {
  value: T
  options: Array<{ value: T; label: string }>
  onChange: (value: T) => void
  disabled?: boolean
}) {
  return (
    <div className="inline-flex max-w-full flex-wrap rounded-xl border border-line/10 bg-ink-950/25 p-0.5">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          disabled={disabled}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'rounded-[0.6rem] px-3 py-1.5 text-xs font-medium transition',
            value === option.value
              ? 'bg-brand-600 text-white shadow-sm shadow-brand-900/40'
              : 'text-mist-400 hover:bg-mist-50/5 hover:text-mist-100',
            disabled && 'cursor-not-allowed opacity-60',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

/* =============================================================================
 *  Kichik belgilar
 * ========================================================================== */

type ChipTone = 'neutral' | 'brand' | 'ok' | 'warn' | 'danger' | 'accent'

const CHIP_STYLES: Record<ChipTone, string> = {
  neutral: 'bg-mist-50/5 text-mist-400',
  brand: 'bg-brand-500/15 text-brand-200',
  ok: 'bg-ok-500/15 text-ok-400',
  warn: 'bg-warn-500/15 text-warn-400',
  danger: 'bg-danger-500/15 text-danger-400',
  accent: 'bg-accent-500/15 text-accent-300',
}

/** Kichik yorliq (daraja, ko'nikma, holat). */
export function Chip({
  children,
  tone = 'neutral',
}: {
  children: ReactNode
  tone?: ChipTone
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs',
        CHIP_STYLES[tone],
      )}
    >
      {children}
    </span>
  )
}

/**
 * Foiz ko'rsatkichi (aniqlik, natija).
 *
 * `tone` — rang MA'NOGA qarab tanlanadi: 75%+ yashil (o'tdi), 50%+
 * sariq, undan past qizil. Bu chegara `crud.get_weak_areas` dagi bilan
 * bir xil, ya'ni ekrandagi rang bilan "zaif tomon" ro'yxati mos keladi.
 */
export function Meter({ value, label }: { value: number; label?: string }) {
  const clamped = Math.max(0, Math.min(100, value))
  const color =
    clamped >= 75 ? 'bg-ok-500' : clamped >= 50 ? 'bg-warn-500' : 'bg-danger-500'

  return (
    <div className="space-y-1">
      {label !== undefined && (
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs text-mist-400">{label}</span>
          <span className="text-xs font-medium text-mist-200">
            {Math.round(clamped)}%
          </span>
        </div>
      )}
      <div className="h-1.5 overflow-hidden rounded-full bg-mist-50/5">
        <div
          className={cn('h-full rounded-full transition-all', color)}
          style={{ width: `${clamped}%` }}
        />
      </div>
    </div>
  )
}

/* =============================================================================
 *  Skelet yuklanish
 * ========================================================================== */

/** Pulsatsiyalanuvchi to'ldiruvchi — tarkib yuklanayotganda. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('animate-shimmer rounded-xl bg-mist-50/8', className)}
    />
  )
}

/* =============================================================================
 *  Bo'sh holat
 * ========================================================================== */

/**
 * Bo'sh ekran.
 *
 * Bo'sh sahifa "buzilgan" taassurotini beradi, shuning uchun har bir
 * bo'sh holat NIMA qilish kerakligini aytadi (`hint`) va imkon bo'lsa
 * bitta tugma beradi (`action`).
 */
export function EmptyState({
  icon,
  title,
  hint,
  action,
}: {
  icon?: ReactNode
  title: string
  hint?: string
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
      {icon !== undefined && (
        <span className="grid size-12 place-items-center rounded-2xl bg-mist-50/5 text-mist-500">
          {icon}
        </span>
      )}
      <p className="text-sm font-medium text-mist-200">{title}</p>
      {hint !== undefined && (
        <p className="max-w-md text-xs leading-relaxed text-mist-500">{hint}</p>
      )}
      {action !== undefined && <div className="mt-1">{action}</div>}
    </div>
  )
}
