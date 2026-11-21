/**
 * Kichik UI bo'laklari (primitivlar).
 *
 * Maqsad — bir xil sinf to'plamini o'nlab faylda takrorlamaslik. Qobiq
 * ham, sahifalar ham, onboarding ham shu yerdan foydalanadi, shuning
 * uchun "karta qanday ko'rinadi" degan savolning javobi bitta faylda.
 */

import type { ButtonHTMLAttributes, ReactNode, Ref } from 'react'

import { IconRefresh, IconSpinner, IconWarning } from './icons.tsx'
import { Mascot, type MascotMood } from './mascot/Mascot.tsx'
import { OFFLINE_MESSAGE, SERVER_DOWN_MESSAGE } from '../api/auth-fetch.ts'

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
  interactive = false,
  id,
}: {
  children: ReactNode
  id?: string
  className?: string
  raised?: boolean
  /** Hover lift and press-down, for cards that open something. */
  interactive?: boolean
}) {
  return (
    <div
      id={id}
      className={cn(
        raised ? 'panel-raised' : 'panel',
        interactive && 'panel-interactive',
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

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'success' | 'gold'

const BUTTON_STYLES: Record<ButtonVariant, string> = {
  primary: 'btn3d',
  secondary: 'btn3d btn3d-secondary',
  outline: 'btn3d btn3d-outline',
  ghost: 'btn3d btn3d-ghost',
  danger: 'btn3d btn3d-danger',
  success: 'btn3d btn3d-success',
  gold: 'btn3d btn3d-gold',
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
  ref?: Ref<HTMLButtonElement>
}) {
  return (
    <button
      {...props}
      // Yuklanayotganda ikkinchi marta bosilishini to'samiz — onboardingda
      // bu muhim (ikki marta yuborilsa, diagnostika ikki marta saqlanardi).
      disabled={props.disabled === true || loading}
      className={cn(
        'inline-flex items-center justify-center gap-2 px-4 py-2.5',
        'text-sm select-none',
        'disabled:cursor-not-allowed disabled:opacity-55',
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
        <Mascot mood={message === OFFLINE_MESSAGE || message === SERVER_DOWN_MESSAGE ? 'sleep' : 'oops'} size={52} className="shrink-0" />
        <div className="min-w-0 flex-1 space-y-3">
          <p className="flex items-center gap-1.5 text-sm font-extrabold text-danger-400">
            <IconWarning className="size-4 shrink-0" />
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
        <span className="text-xs font-bold tracking-wide uppercase">
          {label}
        </span>
      </div>
      <p className={cn('mt-2 text-2xl font-black tracking-tight', tone)}>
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
    <div className="inline-flex max-w-full flex-wrap gap-1 rounded-2xl border-2 border-[var(--surface-border)] bg-ink-850 p-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          disabled={disabled}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
          className={cn(
            'rounded-xl px-3 py-1.5 text-xs font-bold transition',
            value === option.value
              ? 'bg-brand-600 text-white shadow-[0_3px_0_var(--color-brand-800)]'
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
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold',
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
  const tone: ProgressTone = clamped >= 75 ? 'ok' : clamped >= 50 ? 'gold' : 'danger'
  return (
    <div className="space-y-1.5">
      {label !== undefined && (
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-semibold text-mist-400">{label}</span>
          <span className="text-xs font-extrabold text-mist-200">{Math.round(clamped)}%</span>
        </div>
      )}
      <ProgressBar value={clamped} tone={tone} size="sm" />
    </div>
  )
}

export type ProgressTone = 'brand' | 'ok' | 'gold' | 'danger' | 'sky' | 'grape'

const PROGRESS_COLORS: Record<ProgressTone, string> = {
  /* Graphics stay bright in both themes; text shades differ per theme. */
  brand: 'var(--brand-bright)',
  ok: '#58cc02',
  gold: '#ffc800',
  danger: '#ff4b4b',
  sky: '#1cb0f6',
  grape: '#ce82ff',
}

/** Thick rounded progress bar with a glossy stripe; `value` is 0–100. */
export function ProgressBar({
  value,
  tone = 'brand',
  size = 'md',
  className,
  label,
}: {
  value: number
  tone?: ProgressTone
  size?: 'sm' | 'md' | 'lg'
  className?: string
  /** Accessible name; the bar is announced as a progressbar. */
  label?: string
}) {
  const clamped = Math.max(0, Math.min(100, value))
  const height = size === 'sm' ? 'h-2.5' : size === 'lg' ? 'h-5' : 'h-4'
  return (
    <div className={cn('progress-track', height, className)} role="progressbar" aria-label={label}
      aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clamped)}>
      <div className="progress-fill" style={{ width: `${clamped}%`, ['--progress-color' as string]: PROGRESS_COLORS[tone] }} />
    </div>
  )
}

/** Circular progress (daily goal, XP); children render in the centre. */
export function ProgressRing({
  value,
  size = 72,
  stroke = 9,
  tone = 'brand',
  children,
  className,
  label,
}: {
  value: number
  size?: number
  stroke?: number
  tone?: ProgressTone
  children?: ReactNode
  className?: string
  label?: string
}) {
  const clamped = Math.max(0, Math.min(100, value))
  const r = (size - stroke) / 2
  const length = 2 * Math.PI * r
  return (
    <div className={cn('relative inline-grid place-items-center', className)} style={{ width: size, height: size }}
      role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(clamped)}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--progress-track)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={PROGRESS_COLORS[tone]} strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={length} strokeDashoffset={length * (1 - clamped / 100)}
          style={{ transition: 'stroke-dashoffset .7s cubic-bezier(.2,.9,.3,1.1)' }} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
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
  mood = 'thinking',
}: {
  icon?: ReactNode
  title: string
  hint?: string
  action?: ReactNode
  /** Mascot expression; the mascot replaces the old grey icon tile. */
  mood?: MascotMood
}) {
  return (
    <div className="flex flex-col items-center gap-3 px-6 py-10 text-center">
      <Mascot mood={mood} size={92} />
      <div className="mascot-bubble bubble-up relative max-w-md rounded-2xl border-2 border-[var(--surface-border)] bg-ink-900 px-5 py-3">
        <p className="flex items-center justify-center gap-2 text-sm font-extrabold text-mist-100">
          {icon !== undefined && <span className="inline-grid size-5 place-items-center [&>svg]:size-5">{icon}</span>}
          {title}
        </p>
        {hint !== undefined && (
          <p className="mt-1 text-xs leading-relaxed text-mist-500">{hint}</p>
        )}
      </div>
      {action !== undefined && <div className="mt-1">{action}</div>}
    </div>
  )
}
