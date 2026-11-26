import { useState } from 'react'
import { useAsync } from '../../hooks/useAsync.ts'
import { api } from '../../api/client.ts'
import { Loading, ErrorBox } from '../../components/ui.tsx'
import { AdminStatsTab } from './AdminStats.tsx'
import { DrillQualityTab } from './DrillQuality.tsx'
import { LearningAnalyticsTab } from './LearningAnalytics.tsx'

type Tab = 'stats' | 'overview' | 'users' | 'analytics' | 'learning' | 'drills'

function StatCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-2xl border border-line/10 bg-ink-900 p-5">
      <p className="text-xs text-mist-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-mist-50">{value}</p>
    </div>
  )
}

function OverviewTab() {
  const { state } = useAsync(() => api.admin.overview(), [])
  if (state.kind === 'loading') return <Loading label="Yuklanmoqda..." />
  if (state.kind === 'error') return <ErrorBox message={state.message} />
  const d = state.data as Record<string, unknown>
  const cache = d['grammar_cache_coverage'] as { cached: number; total: number }
  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Jami foydalanuvchilar" value={d['total_users'] as number} />
        <StatCard label="Oxirgi 7 kunda faol" value={d['active_last_7_days'] as number} />
        <StatCard label="Writing topshiriqlari" value={d['total_writing_submissions'] as number} />
        <StatCard label="Grammar urinishlari" value={d['total_grammar_attempts'] as number} />
      </div>
      <div className="rounded-2xl border border-line/10 bg-ink-900 p-5">
        <p className="text-sm font-medium text-mist-200">Grammar kesh qamrovi</p>
        <p className="mt-2 text-mist-400">
          {cache.cached} / {cache.total} mavzu keshda
        </p>
        <div className="mt-3 h-2 overflow-hidden rounded-full bg-ink-800">
          <div
            className="h-full rounded-full bg-brand-500"
            style={{ width: `${Math.round((cache.cached / cache.total) * 100)}%` }}
          />
        </div>
      </div>
    </div>
  )
}

interface AdminUser {
  id: number
  name: string
  username: string | null
  level: string
  estimated_band: number
  streak_days: number
  is_admin: boolean
}

function UsersTab() {
  const [page, setPage] = useState(1)
  const { state } = useAsync(() => api.admin.users(page, 20), [page])
  if (state.kind === 'loading') return <Loading label="Yuklanmoqda..." />
  if (state.kind === 'error') return <ErrorBox message={state.message} />
  const d = state.data as { users: AdminUser[]; total: number; per_page: number }
  const totalPages = Math.ceil(d.total / d.per_page)
  return (
    <div className="space-y-4">
      <p className="text-xs text-mist-500">Jami: {d.total} ta foydalanuvchi</p>
      <div className="overflow-x-auto rounded-2xl border border-line/10">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line/10 bg-ink-900 text-left text-xs text-mist-500">
              <th className="px-4 py-3">Ism</th>
              <th className="px-4 py-3">Login</th>
              <th className="px-4 py-3">Daraja</th>
              <th className="px-4 py-3">Band</th>
              <th className="px-4 py-3">Streak</th>
              <th className="px-4 py-3">Admin</th>
            </tr>
          </thead>
          <tbody>
            {d.users.map((u) => (
              <tr key={u.id} className="border-b border-line/5 hover:bg-ink-900/50">
                <td className="px-4 py-3 text-mist-100">{u.name}</td>
                <td className="px-4 py-3 text-mist-400">{u.username ?? '—'}</td>
                <td className="px-4 py-3 text-mist-400">{u.level}</td>
                <td className="px-4 py-3 text-mist-400">{u.estimated_band}</td>
                <td className="px-4 py-3 text-mist-400">{u.streak_days}</td>
                <td className="px-4 py-3">
                  {u.is_admin
                    ? <span className="text-brand-300">Ha</span>
                    : <span className="text-mist-600">Yo&apos;q</span>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {totalPages > 1 && (
        <div className="flex gap-2">
          <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
            className="rounded-lg border border-line/10 px-3 py-1.5 text-xs text-mist-400 disabled:opacity-40">
            Oldingi
          </button>
          <span className="px-3 py-1.5 text-xs text-mist-500">{page} / {totalPages}</span>
          <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
            className="rounded-lg border border-line/10 px-3 py-1.5 text-xs text-mist-400 disabled:opacity-40">
            Keyingi
          </button>
        </div>
      )}
    </div>
  )
}

interface GrammarTopicStat {
  id: string
  title: string
  level: string
  cached: boolean
  completions: number
}

function AnalyticsTab() {
  const { state } = useAsync(() => api.admin.analytics(), [])
  if (state.kind === 'loading') return <Loading label="Yuklanmoqda..." />
  if (state.kind === 'error') return <ErrorBox message={state.message} />
  const d = state.data as {
    module_attempts: Record<string, number>
    grammar_topics: GrammarTopicStat[]
  }
  return (
    <div className="space-y-6">
      <div>
        <p className="mb-3 text-sm font-medium text-mist-200">Modul bo&apos;yicha urinishlar</p>
        <div className="grid gap-2 sm:grid-cols-3">
          {Object.entries(d.module_attempts).map(([kind, count]) => (
            <div key={kind} className="rounded-xl border border-line/10 bg-ink-900 px-4 py-3">
              <p className="text-xs uppercase tracking-wide text-mist-500">{kind}</p>
              <p className="text-xl font-semibold text-mist-50">{count}</p>
            </div>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-3 text-sm font-medium text-mist-200">Grammar mavzulari</p>
        <div className="overflow-x-auto rounded-2xl border border-line/10">
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b border-line/10 bg-ink-900 text-left text-mist-500">
                <th className="px-4 py-2">Mavzu</th>
                <th className="px-4 py-2">Daraja</th>
                <th className="px-4 py-2">Kesh</th>
                <th className="px-4 py-2">Yakunlagan</th>
              </tr>
            </thead>
            <tbody>
              {d.grammar_topics.map((t) => (
                <tr key={t.id} className="border-b border-line/5">
                  <td className="px-4 py-2 text-mist-200">{t.title}</td>
                  <td className="px-4 py-2 text-mist-400">{t.level}</td>
                  <td className="px-4 py-2">
                    {t.cached
                      ? <span className="text-emerald-400">Ha</span>
                      : <span className="text-mist-600">Yo&apos;q</span>}
                  </td>
                  <td className="px-4 py-2 text-mist-400">{t.completions}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

const TABS: Array<{ id: Tab; label: string }> = [
  { id: 'stats', label: 'Statistika' },
  { id: 'overview', label: 'Ko\'rinish' },
  { id: 'users', label: 'Foydalanuvchilar' },
  { id: 'analytics', label: 'Analitika' },
  { id: 'learning', label: 'Oʼquv natijalari' },
  { id: 'drills', label: 'Mashqlar sifati' },
]

export function AdminPage() {
  const [tab, setTab] = useState<Tab>('stats')

  return (
    <div className="animate-rise space-y-6">
      <div>
        <p className="eyebrow text-mist-600">Boshqaruv paneli</p>
        <h1 className="mt-1 text-xl font-semibold text-mist-50">Admin</h1>
      </div>
      <div className="flex gap-1 overflow-x-auto rounded-xl border border-line/10 bg-ink-900 p-1" role="tablist">
        {TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={[
              'flex-1 shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-medium transition',
              tab === id ? 'bg-ink-800 text-mist-100' : 'text-mist-500 hover:text-mist-300',
            ].join(' ')}
          >
            {label}
          </button>
        ))}
      </div>
      {tab === 'stats' && <AdminStatsTab />}
      {tab === 'overview' && <OverviewTab />}
      {tab === 'users' && <UsersTab />}
      {tab === 'analytics' && <AnalyticsTab />}
      {tab === 'learning' && <LearningAnalyticsTab />}
      {tab === 'drills' && <DrillQualityTab />}
    </div>
  )
}
