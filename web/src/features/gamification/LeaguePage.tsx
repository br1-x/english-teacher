import { api } from '../../api/client.ts'
import { EmptyState, ErrorBox, Panel, Skeleton } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { ShareButton } from '../share/ShareButton.tsx'
import { useProgressRefresh } from './widgets.tsx'

const MEDALS = ['🥇', '🥈', '🥉']

function shortDate(iso: string) {
  const [, month, day] = iso.split('-').map(Number)
  const months = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek']
  return `${day}-${months[(month ?? 1) - 1]}`
}

export function LeaguePage() {
  const league = useAsync(() => api.xp.league(), [])
  useProgressRefresh(league.reload)

  if (league.state.kind === 'loading') return <div className="mx-auto max-w-2xl space-y-3">{[0, 1, 2, 3, 4].map(i => <Skeleton key={i} className="h-16 rounded-2xl" />)}</div>
  if (league.state.kind === 'error') return <ErrorBox message={league.state.message} onRetry={league.reload} />
  const data = league.state.data
  const top = data.rows[0]

  return (
    <div className="animate-rise mx-auto max-w-2xl space-y-5">
      <Panel className="relative overflow-hidden p-6">
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-amber-400/15 blur-3xl" />
        <p className="eyebrow text-amber-300">Haftalik liga</p>
        <h2 className="mt-2 text-2xl font-bold text-mist-50">{shortDate(data.week_start)} – {shortDate(data.week_end)}</h2>
        <p className="mt-1 text-sm text-mist-500">
          {data.days_left === 0 ? 'Liga bugun yarim tunda yakunlanadi.' : `Yakunlanishiga ${data.days_left} kun qoldi.`} Har dushanba hammasi noldan boshlanadi.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <div className="rounded-2xl bg-mist-50/5 px-4 py-3">
            <p className="text-[11px] text-mist-500">Sizning oʼrningiz</p>
            <p className="text-2xl font-bold tabular-nums text-mist-50">{data.me.rank} <span className="text-sm text-mist-500">/ {data.participants}</span></p>
          </div>
          <div className="rounded-2xl bg-mist-50/5 px-4 py-3">
            <p className="text-[11px] text-mist-500">Bu hafta</p>
            <p className="text-2xl font-bold tabular-nums text-amber-300">{data.me.weekly_xp} XP</p>
          </div>
          {data.me.weekly_xp > 0 && <ShareButton className="ml-auto bg-amber-400/15 px-4 py-2.5 text-amber-200 hover:bg-amber-400/25"
            card={{ emoji: MEDALS[data.me.rank - 1] ?? '🏅', headline: `#${data.me.rank}`, title: 'Haftalik ligada',
              subtitle: `${data.me.weekly_xp} XP · ${data.participants} ishtirokchi`, name: data.me.name, accent: 'gold' }}
            message={`SelfENG haftalik ligasida ${data.me.rank}-oʼrindaman — ${data.me.weekly_xp} XP!`} />}
        </div>
      </Panel>

      <Panel className="p-2 sm:p-3">
        {data.rows.length <= 1 && !data.me.weekly_xp
          ? <EmptyState icon={<span className="text-2xl">🏁</span>} title="Bu hafta hali hech kim XP toʼplamadi"
              hint="Birinchi boʼling: soʼz oʼrganing, test yeching yoki kunlik vazifalarni bajaring." />
          : <ol className="divide-y divide-line/10">
            {data.rows.map(row => (
              <li key={`${row.rank}-${row.is_me}`} className={`flex items-center gap-3 rounded-xl px-3 py-3 ${row.is_me ? 'bg-brand-500/10' : ''}`}>
                <span className="w-8 shrink-0 text-center text-lg font-bold tabular-nums text-mist-400">{MEDALS[row.rank - 1] ?? row.rank}</span>
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-mist-50/8 text-sm font-bold text-mist-200">{row.name.trim().charAt(0).toUpperCase() || '?'}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold text-mist-100">{row.name}{row.is_me && <span className="ml-2 text-xs font-medium text-brand-300">siz</span>}</span>
                  <span className="text-[11px] text-mist-500">{row.level}-daraja</span>
                </span>
                <span className="text-sm font-bold tabular-nums text-amber-300">{row.weekly_xp} XP</span>
              </li>
            ))}
          </ol>}
      </Panel>
      {top && top.weekly_xp > 0 && !top.is_me && <p className="text-center text-xs text-mist-500">Yetakchigacha {Math.max(0, top.weekly_xp - data.me.weekly_xp + 1)} XP qoldi.</p>}
      <p className="text-center text-[11px] text-mist-600">Reytingda faqat ism va daraja koʼrinadi.</p>
    </div>
  )
}
