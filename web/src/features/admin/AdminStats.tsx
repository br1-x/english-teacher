import { useMemo, useState } from 'react'
import { api, type AdminStats } from '../../api/client.ts'
import { ErrorBox, Skeleton } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'

const KIND_LABELS: Record<string, string> = {
  fill_blank: 'Boʼsh joyni toʼldirish', short_answer: 'Qisqa javob', multiple_choice: 'Test (A/B/C/D)',
  multi_select: 'Bir nechta tanlov', true_false: 'True/False/Not Given', true_false_ng: 'True/False/Not Given',
  matching: 'Moslashtirish', ordering: 'Tartiblash',
}
const SKILL_LABELS: Record<string, string> = {
  listening: 'Listening', reading: 'Reading', writing: 'Writing', grammar: 'Grammar', vocabulary: 'Vocabulary',
  mock_overall: 'Mock test (umumiy)',
}
const ACTIVITY_KEYS: { key: string; label: string; color: string }[] = [
  { key: 'grammar', label: 'Grammar', color: 'bg-violet-400' },
  { key: 'listening', label: 'Listening', color: 'bg-sky-400' },
  { key: 'placement', label: 'Diagnostika', color: 'bg-amber-400' },
  { key: 'tests', label: 'Testlar', color: 'bg-brand-400' },
]

function Card({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return <div className="rounded-2xl border border-line/10 bg-ink-900 p-4">
    <p className="text-xs text-mist-500">{label}</p>
    <p className="mt-1 text-2xl font-semibold tabular-nums text-mist-50">{value}</p>
    {hint && <p className="mt-0.5 text-[11px] text-mist-600">{hint}</p>}
  </div>
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="space-y-3 rounded-2xl border border-line/10 bg-ink-900 p-5">
    <h3 className="text-sm font-semibold text-mist-100">{title}</h3>
    {children}
  </section>
}

function ActivityChart({ data }: { data: AdminStats['activity'] }) {
  const totals = data.map(row => ACTIVITY_KEYS.reduce((sum, { key }) => sum + Number(row[key] ?? 0), 0))
  const max = Math.max(1, ...totals)
  return <div className="space-y-3">
    <div className="flex h-36 items-end gap-1.5" role="img" aria-label="Kunlik faollik grafigi">
      {data.map((row, index) => (
        <div key={row.date} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={`${row.date}: ${totals[index]}`}>
          {ACTIVITY_KEYS.map(({ key, color }) => {
            const value = Number(row[key] ?? 0)
            return value ? <div key={key} className={`${color} w-full first:rounded-t`} style={{ height: `${(value / max) * 100}%` }} /> : null
          })}
          {!totals[index] && <div className="h-0.5 w-full rounded bg-mist-50/10" />}
        </div>
      ))}
    </div>
    <div className="flex justify-between text-[10px] text-mist-600"><span>{data[0]?.date.slice(5)}</span><span>{data.at(-1)?.date.slice(5)}</span></div>
    <div className="flex flex-wrap gap-3 text-[11px] text-mist-500">
      {ACTIVITY_KEYS.map(({ key, label, color }) => <span key={key} className="inline-flex items-center gap-1.5"><span className={`size-2.5 rounded-sm ${color}`} />{label}</span>)}
    </div>
  </div>
}

function Bar({ value, tone = 'bg-brand-400' }: { value: number; tone?: string }) {
  return <div className="h-1.5 w-full overflow-hidden rounded-full bg-mist-50/8">
    <div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.max(2, Math.min(100, value))}%` }} />
  </div>
}

export function AdminStatsTab() {
  const { state, reload } = useAsync(() => api.admin.stats(), [])
  const [query, setQuery] = useState('')
  const learners = useMemo(() => {
    if (state.kind !== 'ready') return []
    const q = query.trim().toLowerCase()
    return state.data.learners.filter(row => !q || row.name.toLowerCase().includes(q) || (row.username ?? '').toLowerCase().includes(q))
  }, [state, query])

  if (state.kind === 'loading') return <div className="space-y-3"><Skeleton className="h-24 rounded-2xl" /><Skeleton className="h-48 rounded-2xl" /></div>
  if (state.kind === 'error') return <ErrorBox message={state.message} onRetry={reload} />
  const data = state.data
  const registrations = data.registrations.reduce((sum, row) => sum + row.count, 0)
  const pool = data.cache.test_pool as { target?: number; placement?: Record<string, Record<string, number>>; grammar?: Record<string, number> }
  const perSlot = Number(pool.target ?? 0)
  const slots = [...Object.values(pool.placement ?? {}).flatMap(byCount => Object.values(byCount)), ...Object.values(pool.grammar ?? {})]
  const poolFilled = slots.reduce((sum, count) => sum + Math.min(perSlot, count), 0)
  const poolTarget = perSlot * slots.length

  return <div className="space-y-5">
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      <Card label="Bugun faol" value={data.active_users.day} />
      <Card label="7 kunda faol" value={data.active_users.week} />
      <Card label="30 kunda faol" value={data.active_users.month} hint={`Jami: ${data.total_users}`} />
      <Card label="Yangi (14 kun)" value={registrations} />
    </div>

    <Section title="Kunlik faollik (14 kun)"><ActivityChart data={data.activity} /></Section>

    <div className="grid gap-5 lg:grid-cols-2">
      <Section title="Eng qiyin grammar mavzulari">
        {data.missed_grammar_topics.length ? <ul className="space-y-3">
          {data.missed_grammar_topics.map(topic => <li key={topic.id} className="space-y-1">
            <div className="flex justify-between gap-3 text-xs"><span className="min-w-0 truncate text-mist-200">{topic.level} · {topic.title}</span>
              <span className="shrink-0 tabular-nums text-mist-500">{topic.average_score}% · {topic.learners} kishi</span></div>
            <Bar value={topic.average_score} tone={topic.average_score < 60 ? 'bg-danger-400' : 'bg-amber-400'} />
          </li>)}
        </ul> : <p className="text-xs text-mist-500">Hali grammar natijalari yoʼq.</p>}
      </Section>
      <Section title="Savol turlari boʼyicha aniqlik">
        {data.question_types.length ? <ul className="space-y-3">
          {data.question_types.map(row => <li key={row.kind} className="space-y-1">
            <div className="flex justify-between gap-3 text-xs"><span className="text-mist-200">{KIND_LABELS[row.kind] ?? row.kind}</span>
              <span className="tabular-nums text-mist-500">{row.accuracy}% · {row.wrong}/{row.answers} xato</span></div>
            <Bar value={row.accuracy} tone={row.accuracy < 60 ? 'bg-danger-400' : 'bg-brand-400'} />
          </li>)}
        </ul> : <p className="text-xs text-mist-500">Hali test javoblari yoʼq.</p>}
      </Section>
    </div>

    <div className="grid gap-5 lg:grid-cols-2">
      <Section title="Oʼrtacha band">
        {Object.keys(data.average_bands).length ? <div className="grid grid-cols-2 gap-3">
          {Object.entries(data.average_bands).map(([skill, row]) => <div key={skill} className="rounded-xl bg-mist-50/5 p-3">
            <p className="text-[11px] text-mist-500">{SKILL_LABELS[skill] ?? skill}</p>
            <p className="text-lg font-bold tabular-nums text-mist-50">{row.band.toFixed(1)}</p>
            <p className="text-[10px] text-mist-600">{row.count} ta natija</p>
          </div>)}
        </div> : <p className="text-xs text-mist-500">Hali band natijalari yoʼq.</p>}
      </Section>
      <Section title="Kesh holati">
        <div className="space-y-3 text-xs">
          <div className="space-y-1">
            <div className="flex justify-between"><span className="text-mist-300">Grammar darslari (v3)</span><span className="tabular-nums text-mist-500">{data.cache.grammar.v3} / {data.cache.grammar.total}</span></div>
            <Bar value={(data.cache.grammar.v3 / Math.max(1, data.cache.grammar.total)) * 100} />
          </div>
          {poolTarget > 0 && <div className="space-y-1">
            <div className="flex justify-between"><span className="text-mist-300">Test pool</span><span className="tabular-nums text-mist-500">{poolFilled} / {poolTarget}</span></div>
            <Bar value={(poolFilled / poolTarget) * 100} />
          </div>}
          <details className="text-mist-500"><summary className="cursor-pointer">Test pool tafsiloti</summary>
            <pre className="mt-2 max-h-48 overflow-auto rounded-lg bg-mist-50/5 p-2 text-[10px]">{JSON.stringify(data.cache.test_pool, null, 1)}</pre>
          </details>
        </div>
      </Section>
    </div>

    <Section title={`Oʼquvchilar (${data.learners.length})`}>
      <input type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder="Ism yoki login boʼyicha qidirish…"
        className="w-full rounded-xl border border-line/15 bg-ink-950 px-3 py-2 text-sm text-mist-100 outline-none focus:border-brand-400" />
      <div className="-mx-1 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead><tr className="border-b border-line/10 text-[11px] uppercase tracking-wider text-mist-500">
            <th className="px-2 py-2">Ism</th><th className="px-2 py-2">Daraja</th><th className="px-2 py-2">Oxirgi faollik</th>
            <th className="px-2 py-2">Streak</th><th className="px-2 py-2">XP</th><th className="px-2 py-2">30 kunda</th>
          </tr></thead>
          <tbody>
            {learners.map(row => <tr key={row.id} className="border-b border-line/5">
              <td className="px-2 py-2"><p className="font-medium text-mist-100">{row.name}{row.is_admin && <span className="ml-1.5 rounded bg-brand-500/15 px-1 text-[10px] text-brand-300">admin</span>}</p>
                <p className="text-[10px] text-mist-600">{row.username ?? '—'}</p></td>
              <td className="px-2 py-2 text-mist-300">{row.level} · {row.target_band.toFixed(1)}</td>
              <td className="px-2 py-2 tabular-nums text-mist-400">{row.last_active ?? '—'}</td>
              <td className="px-2 py-2 tabular-nums text-mist-300">{row.streak_days ? `🔥 ${row.streak_days}` : '0'}</td>
              <td className="px-2 py-2 tabular-nums text-mist-300">{row.total_xp} <span className="text-mist-600">· L{row.xp_level}</span></td>
              <td className="px-2 py-2 tabular-nums text-mist-400">{row.active_days_30} kun</td>
            </tr>)}
          </tbody>
        </table>
      </div>
    </Section>
    <p className="text-right text-[10px] text-mist-600">Yangilangan: {new Date(data.generated_at).toLocaleString()}</p>
  </div>
}
