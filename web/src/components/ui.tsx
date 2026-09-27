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
        'rounded-panel shadow-lg shadow-black/20',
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
    'bg-brand-600 text-white shadow-lg shadow-brand-900/40 hover:bg-brand-500 disabled:hover:bg-brand-600',
  ghost: 'text-mist-400 hover:bg-white/5 hover:text-mist-50',
  outline:
    'border border-white/10 text-mist-200 hover:border-white/20 hover:bg-white/5',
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
          <p className="rounded-lg bg-black/30 p-3 font-mono text-xs break-words text-mist-400">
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
