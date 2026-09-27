/**
 * Chap menyu — ilovaning asosiy navigatsiyasi.
 *
 * Uch qismdan iborat:
 *   1. Brend bloki (yuqorida)
 *   2. 7 ta bo'lim (o'rtada, aylanadigan)
 *   3. Tizim holati (pastda) — Ollama/Whisper/baza ishlayaptimi
 *
 * Uchinchi qism ataylab shu yerda: ilova to'liq lokal va model CPU'da
 * ishlaydi, shuning uchun "nega javob sekin?" degan savol doim tug'iladi.
 * Javob har doim ko'rinib turishi kerak, alohida sahifaga yashirilmaydi.
 */

import { NavLink } from 'react-router-dom'

import { api } from '../api/client.ts'
import { useAsync } from '../hooks/useAsync.ts'
import { NAV_ITEMS } from '../app/nav.ts'
import { IconSparkle } from './icons.tsx'
import { StatusDot } from './ui.tsx'

function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

/** Brend bloki — logotip belgisi va ilova nomi. */
function Brand() {
  return (
    <div className="flex items-center gap-3 px-2 py-1">
      <span
        className="grid size-10 shrink-0 place-items-center rounded-xl
          bg-linear-to-br from-brand-400 to-brand-700
          shadow-lg shadow-brand-900/50"
      >
        <IconSparkle className="size-5 text-white" />
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold tracking-tight text-mist-50">
          Easy Vocabulary
        </span>
        <span className="block truncate text-xs text-mist-500">
          IELTS repetitori
        </span>
      </span>
    </div>
  )
}

/** Bitta menyu bandi. */
function SidebarLink({
  item,
  onNavigate,
}: {
  item: (typeof NAV_ITEMS)[number]
  onNavigate?: () => void
}) {
  const Icon = item.icon

  return (
    <NavLink
      to={item.path}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'group relative flex items-center gap-3 rounded-xl px-3 py-2.5',
          'text-sm transition',
          isActive
            ? cn('bg-linear-to-r to-transparent font-medium', item.glow, item.accent)
            : 'text-mist-400 hover:bg-white/5 hover:text-mist-100',
        )
      }
    >
      {({ isActive }) => (
        <>
          {/* Faol bandning chap chekkasidagi belgi — rangli "tilcha". */}
          <span
            className={cn(
              'absolute top-1/2 left-0 h-6 w-1 -translate-y-1/2 rounded-r-full',
              'bg-current transition-opacity',
              isActive ? 'opacity-100' : 'opacity-0',
            )}
            aria-hidden="true"
          />
          <Icon className="size-[1.15rem] shrink-0" />
          <span className="min-w-0 flex-1 truncate">{item.label}</span>
        </>
      )}
    </NavLink>
  )
}

/** Tizim holati qatori (kichik nuqta + nom + qiymat). */
function StatusRow({
  label,
  value,
  state,
}: {
  label: string
  value: string
  state: 'ok' | 'warn' | 'off'
}) {
  return (
    <div className="flex items-center gap-2 text-xs">
      <StatusDot state={state} />
      <span className="w-14 shrink-0 text-mist-500">{label}</span>
      <span className="truncate text-mist-400" title={value}>
        {value}
      </span>
    </div>
  )
}

/**
 * Pastki blok — tizim holati.
 *
 * `GET /api/health` ni bir marta so'raydi. Xato bo'lsa ham menyu
 * ishlashda davom etadi (navigatsiya backendga bog'liq emas).
 */
function SystemStatus() {
  const { state } = useAsync(() => api.health(), [])

  if (state.kind === 'loading') {
    return <p className="px-2 text-xs text-mist-600">Tizim tekshirilmoqda…</p>
  }

  if (state.kind === 'error') {
    return (
      <div className="space-y-1 px-2">
        <StatusRow label="Backend" value="javob bermadi" state="off" />
        <p className="text-[0.7rem] leading-snug text-mist-600">
          <code>docker compose ps</code> bilan tekshiring
        </p>
      </div>
    )
  }

  const { ollama, whisper, database, student_name } = state.data
  const ollamaOk = ollama.reachable && ollama.model_available

  return (
    <div className="space-y-1.5 px-2">
      <StatusRow
        label="Ollama"
        value={
          ollamaOk
            ? ollama.model
            : ollama.reachable
              ? `${ollama.model} (yuklanmagan)`
              : "ulanib bo'lmadi"
        }
        state={ollamaOk ? 'ok' : ollama.reachable ? 'warn' : 'off'}
      />
      <StatusRow
        label="Whisper"
        value={whisper.loaded ? whisper.model : 'yuklanmoqda…'}
        state={whisper.loaded ? 'ok' : 'warn'}
      />
      <StatusRow
        label="Baza"
        value={database.connected ? 'ulandi' : 'xato'}
        state={database.connected ? 'ok' : 'off'}
      />
      <p className="pt-1 text-[0.7rem] text-mist-600">
        O'quvchi: <span className="text-mist-400">{student_name}</span>
      </p>
    </div>
  )
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <div className="p-4 pb-2">
        <Brand />
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Bo'limlar">
        {NAV_ITEMS.map((item) => (
          <SidebarLink key={item.path} item={item} onNavigate={onNavigate} />
        ))}
      </nav>

      <div className="border-t border-white/5 p-4">
        <SystemStatus />
      </div>
    </div>
  )
}
