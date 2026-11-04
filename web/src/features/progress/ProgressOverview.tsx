import { Link } from 'react-router-dom'
import { api } from '../../api/client.ts'
import { IconArrowRight } from '../../components/icons.tsx'
import { ErrorBox, Loading, Panel, SectionTitle } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'

export function ProgressBar({ value, label }: { value: number; label: string }) {
  const percent = Math.min(100, Math.max(0, value))
  return <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="h-2 overflow-hidden rounded-full bg-mist-50/8">
    <div className="h-full rounded-full bg-brand-400 transition-all duration-500" style={{ width: `${percent}%` }} />
  </div>
}

export function ProgressOverview() {
  const stats = useAsync(() => api.progress.statistics(), [])
  if (stats.state.kind === 'loading') return <Loading label="O‘sish statistikasi yuklanmoqda…" />
  if (stats.state.kind === 'error') return <ErrorBox message={stats.state.message} onRetry={stats.reload} />
  const data = stats.state.data
  const writing = data.writing.filter(row => row.count > 0).sort((a, b) =>
    b.history.at(-1)!.date.localeCompare(a.history.at(-1)!.date))[0]
  const listening = data.listening[0]
  const cards = [
    { title: 'O‘rganilgan so‘zlar', value: `${data.vocabulary.completed} / ${data.vocabulary.total}`, percent: data.vocabulary.percent, detail: `${data.vocabulary_mastered} ta SRS bo‘yicha mustahkam yodlangan` },
    { title: 'O‘tilgan grammatika', value: `${data.grammar.completed} / ${data.grammar.total}`, percent: data.grammar.percent, detail: 'Kamida 80% bilan yakunlangan mavzular' },
    { title: 'Writing', value: writing?.current != null ? `${writing.current.toFixed(1)} band` : 'Hali natija yo‘q', percent: (writing?.current ?? 0) / data.target_band * 100, detail: writing ? `${writing.label} · oxirgi ${writing.window_size} ta o‘rtachasi` : 'Baholangan yozma ishdan so‘ng ko‘rinadi' },
    { title: 'Listening', value: listening?.current != null ? `${listening.current.toFixed(1)}%` : 'Hali natija yo‘q', percent: listening?.current ?? 0, detail: listening ? `${listening.label} · oxirgi ${listening.window_size} ta o‘rtachasi` : 'Tinglash mashqidan so‘ng ko‘rinadi' },
  ]
  return <section className="space-y-4">
    <div className="flex flex-wrap items-center justify-between gap-3"><SectionTitle title="O‘sishingiz" subtitle="So‘zlar, grammatika va mashqlardagi natijalar" /><Link to="/statistics" className="flex items-center gap-2 text-sm text-brand-200">To‘liq statistika<IconArrowRight className="size-4" /></Link></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{cards.map(card => <Panel key={card.title} className="space-y-4 p-5"><p className="text-xs text-mist-500">{card.title}</p><p className="text-xl font-semibold text-mist-50">{card.value}</p><ProgressBar value={card.percent} label={card.title} /><p className="text-xs leading-relaxed text-mist-500">{card.detail}</p></Panel>)}</div>
  </section>
}
