import { api, type AdminLearning } from '../../api/client.ts'
import { ErrorBox, Loading } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'

function Stat({ label, value, hint }: { label: string; value: number | string; hint?: string }) {
  return <div className="rounded-xl border border-line/10 bg-ink-900 px-4 py-3">
    <p className="text-xs uppercase tracking-wide text-mist-500">{label}</p>
    <p className="text-xl font-semibold text-mist-50">{value}</p>
    {hint && <p className="text-xs text-mist-500">{hint}</p>}
  </div>
}

/** Accuracy bar: red under 60%, amber under 80%, green above. */
function Accuracy({ value }: { value: number }) {
  const color = value < 60 ? 'bg-danger-500' : value < 80 ? 'bg-amber-400' : 'bg-emerald-500'
  return <div className="flex items-center gap-2">
    <div className="h-2 w-24 overflow-hidden rounded-full bg-ink-800"><div className={`h-full ${color}`} style={{ width: `${value}%` }} /></div>
    <span className="tabular-nums text-mist-200">{value}%</span>
  </div>
}

/** «Oʼquv natijalari»: who learns, which grammar topics are hard and how practice is used. */
export function LearningAnalyticsTab() {
  const { state, reload } = useAsync(() => api.admin.learning(), [])
  if (state.kind === 'loading') return <Loading label="Yuklanmoqda..." />
  if (state.kind === 'error') return <ErrorBox message={state.message} onRetry={reload} />
  const d: AdminLearning = state.data
  return <div className="space-y-6">
    <section>
      <p className="mb-3 text-sm font-medium text-mist-200">Faol oʼquvchilar (XP olganlar)</p>
      <div className="grid grid-cols-3 gap-2">
        <Stat label="Bugun" value={d.active.today} />
        <Stat label="7 kun" value={d.active.week} />
        <Stat label={`${d.window_days} kun`} value={d.active.month} />
      </div>
    </section>
    <section>
      <p className="mb-3 text-sm font-medium text-mist-200">Grammatika mashgʼulotlari ({d.window_days} kun)</p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Stat label="Darslar" value={d.sessions.lesson} />
        <Stat label="Xatolar ustida" value={d.sessions.review} />
        <Stat label="Hikoyalar" value={d.sessions.story} />
        <Stat label="Tojli mavzular" value={d.crowns.crowned_topics} hint={`${d.crowns.cracked} tasi zaiflashgan`} />
        <Stat label="Ochiq shikoyatlar" value={d.open_reports} hint="«Mashqlar sifati» boʼlimida" />
      </div>
    </section>
    <section>
      <p className="mb-1 text-sm font-medium text-mist-200">Eng qiyin mavzular</p>
      <p className="mb-3 text-xs text-mist-500">Aniqligi eng past mavzular, kamida 10 ta javob boʼlganlari.</p>
      {d.hardest.length === 0 ? <p className="text-sm text-mist-500">Hali yetarli maʼlumot yoʼq.</p>
        : <div className="overflow-x-auto rounded-2xl border border-line/10">
          <table className="w-full text-xs">
            <thead><tr className="border-b border-line/10 bg-ink-900 text-left text-mist-500">
              <th className="px-4 py-2">Mavzu</th><th className="px-4 py-2">Daraja</th><th className="px-4 py-2">Aniqlik</th>
              <th className="px-4 py-2">Javoblar</th><th className="px-4 py-2">Oʼquvchilar</th>
            </tr></thead>
            <tbody>{d.hardest.map(t => <tr key={t.topic_id} className="border-b border-line/5">
              <td className="px-4 py-2 text-mist-200">{t.title}</td><td className="px-4 py-2 text-mist-400">{t.level}</td>
              <td className="px-4 py-2"><Accuracy value={t.accuracy} /></td>
              <td className="px-4 py-2 text-mist-400">{t.answers}</td><td className="px-4 py-2 text-mist-400">{t.learners}</td>
            </tr>)}</tbody>
          </table>
        </div>}
    </section>
    <section>
      <p className="mb-3 text-sm font-medium text-mist-200">Eng koʼp ochiq xatolar</p>
      {d.mistakes.length === 0 ? <p className="text-sm text-mist-500">Ochiq grammatika xatolari yoʼq.</p>
        : <ul className="space-y-2">{d.mistakes.map(m => <li key={m.topic_id}
          className="flex items-center justify-between gap-3 rounded-xl border border-line/10 bg-ink-900 px-4 py-2 text-sm">
          <span className="min-w-0 truncate text-mist-200">{m.title}</span>
          <span className="shrink-0 text-xs text-mist-400">{m.open} ta xato · {m.learners} oʼquvchi</span>
        </li>)}</ul>}
    </section>
  </div>
}
