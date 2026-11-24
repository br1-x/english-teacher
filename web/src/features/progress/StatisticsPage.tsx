import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api, type LearningStatistics, type ProgressTrend } from '../../api/client.ts'
import { Button, ErrorBox, Loading, Panel, SectionTitle } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { ProgressBar } from './ProgressOverview.tsx'
import { BandPredictionCard } from './BandPredictionCard.tsx'

function changeLabel(row: ProgressTrend) {
  if (row.change === null) return 'Taqqoslash uchun kamida 2 ta natija kerak'
  return `${row.change > 0 ? '+' : ''}${row.change.toFixed(1)} ${row.unit === 'band' ? 'band' : 'foiz punkt'}`
}

function History({ row }: { row: ProgressTrend }) {
  const max = row.unit === 'band' ? 9 : 100
  const points = row.history.map((point, index) => ({ ...point,
    x: row.history.length === 1 ? 150 : 14 + index / (row.history.length - 1) * 272,
    y: 90 - point.score / max * 76,
  }))
  if (!points.length) return null
  const format = (value: number) => `${value.toFixed(1)}${row.unit === 'percent' ? '%' : ' band'}`
  return <div className="space-y-2">
    <svg viewBox="0 0 300 108" role="img" aria-label={`${row.label}: oxirgi ${points.length} ta natija grafigi`} className="h-36 w-full text-brand-400">
      <title>{points.map(point => `${point.date.slice(0, 10)}: ${format(point.score)}`).join('; ')}</title>
      {[14, 52, 90].map(y => <line key={y} x1="14" x2="286" y1={y} y2={y} stroke="currentColor" opacity=".12" />)}
      <polyline points={points.map(point => `${point.x},${point.y}`).join(' ')} fill="none" stroke="currentColor" strokeWidth="2" />
      {points.map((point, index) => <circle key={index} cx={point.x} cy={point.y} r="3" fill="currentColor"><title>{point.date.slice(0, 10)} · {format(point.score)}</title></circle>)}
      <text x="14" y="106" fill="currentColor" fontSize="8">{points[0]!.date.slice(0, 10)}</text><text x="286" y="106" textAnchor="end" fill="currentColor" fontSize="8">{points.at(-1)!.date.slice(0, 10)}</text>
    </svg>
    <details className="text-xs text-mist-500"><summary className="cursor-pointer">Natijalar tarixi · oxirgi {points.length} ta</summary><div className="mt-3 max-h-52 overflow-auto"><table className="w-full text-left"><thead><tr><th className="py-2 font-medium">Sana</th><th className="py-2 text-right font-medium">Natija</th></tr></thead><tbody>{points.map((point, index) => <tr key={index} className="border-t border-line/10"><td className="py-2">{new Date(point.date).toLocaleString('uz-UZ')}</td><td className="text-right">{format(point.score)}</td></tr>)}</tbody></table></div></details>
  </div>
}

function TrendReport({ row, target }: { row: ProgressTrend; target?: number }) {
  const unit = row.unit === 'band' ? 'band' : '%'
  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3"><p className="text-3xl font-semibold text-mist-50">{row.current === null ? '—' : row.current.toFixed(1)}<span className="ml-2 text-sm font-normal text-mist-500">{unit}</span></p><span className={`rounded-lg px-3 py-1.5 text-xs ${row.change !== null && row.change > 0 ? 'bg-ok-500/10 text-ok-400' : row.change !== null && row.change < 0 ? 'bg-warn-500/10 text-warn-400' : 'bg-mist-50/5 text-mist-500'}`}>{changeLabel(row)}</span></div>
    <ProgressBar value={(row.current ?? 0) / (target ?? 100) * 100} label={`${row.label} ${target ? 'maqsad sari' : 'javob aniqligi'}`} />
    <p className="text-xs text-mist-500">{row.count} ta baholangan mashq{row.count > 0 && ` · oxirgi ${row.window_size} ta o‘rtachasi`}{target && ` · maqsad ${target.toFixed(1)} band`}</p>
    {row.baseline !== null && <div className="flex flex-wrap justify-between gap-2 rounded-xl bg-mist-50/4 px-4 py-3 text-sm text-mist-400"><span>Boshlanish: {row.baseline.toFixed(1)} {unit}</span><span>Hozir: {row.current?.toFixed(1)} {unit}</span></div>}
    <p className="text-sm leading-relaxed text-mist-400">{row.diagnosis}</p>
    <History row={row} />
  </div>
}

function Statistics({ data }: { data: LearningStatistics }) {
  const [task, setTask] = useState(data.writing.filter(row => row.count).at(-1)?.key ?? 'task2')
  const [level, setLevel] = useState(data.listening[0]?.key ?? '')
  const writing = data.writing.find(row => row.key === task)!
  const listening = data.listening.find(row => row.key === level)
  return <div className="space-y-6">
    <div className="grid gap-5 lg:grid-cols-2">
      <Panel className="space-y-5 p-6">
        <SectionTitle title="So‘zlarni o‘rganish" subtitle="Bankdagi so‘zlar bilan haqiqiy mashqlar alohida hisoblanadi." />
        <div className="flex items-end justify-between"><p className="text-4xl font-semibold text-mist-50">{data.vocabulary.completed}<span className="ml-2 text-sm font-normal text-mist-500">/ {data.vocabulary.total} so‘z</span></p><span className="text-brand-200">{data.vocabulary.percent}%</span></div>
        <ProgressBar value={data.vocabulary.percent} label="Muvaffaqiyatli mashq qilingan so‘zlar" />
        <p className="text-xs leading-relaxed text-mist-500">Kamida bir marta muvaffaqiyatli mashq qilingan so‘zlar. Shundan <strong className="text-mist-200">{data.vocabulary_mastered} ta</strong> so‘z takrorlash tizimi (SRS) bo‘yicha mustahkam yodlangan.</p>
        <div className="space-y-3 border-t border-line/10 pt-4"><div className="flex justify-between text-sm text-mist-400"><span>Bugungi so‘z mashqlari</span><span>{data.vocabulary_today.completed} / {data.vocabulary_today.total}</span></div><ProgressBar value={data.vocabulary_today.percent} label="Bugungi so‘z mashqlari" /></div>
        <Link to="/vocabulary" className="inline-block text-sm text-brand-200 underline">So‘zlarni mashq qilish</Link>
      </Panel>
      <Panel className="space-y-5 p-6">
        <SectionTitle title="Grammatika kursi" subtitle="Sinovdan kamida 80% olgan mavzular o‘tilgan hisoblanadi." />
        <div className="flex items-end justify-between"><p className="text-4xl font-semibold text-mist-50">{data.grammar.completed}<span className="ml-2 text-sm font-normal text-mist-500">/ {data.grammar.total} mavzu</span></p><span className="text-brand-200">{data.grammar.percent}%</span></div>
        <ProgressBar value={data.grammar.percent} label="O‘rganilgan grammatika mavzulari" />
        <p className="text-sm leading-relaxed text-mist-400">{data.grammar.completed === data.grammar.total ? 'Barcha mavzular yakunlangan. Bilimingizni takrorlash bilan mustahkamlang.' : `Kursda yana ${data.grammar.total - data.grammar.completed} ta mavzu bor. Navbatdagi darsni rejangiz bo‘yicha davom ettiring.`}</p>
        <Link to="/grammar" className="inline-block text-sm text-brand-200 underline">Grammatikani davom ettirish</Link>
      </Panel>
    </div>
    <div className="grid items-start gap-5 lg:grid-cols-2">
      <Panel className="space-y-5 p-6">
        <SectionTitle title="Writing o‘sishi" subtitle="AI baholagan yozma ishlaringizdagi band o‘zgarishi" />
        <div className="flex gap-2">{data.writing.map(row => <button key={row.key} type="button" aria-pressed={task === row.key} onClick={() => setTask(row.key)} className={`rounded-lg px-4 py-2 text-sm ${task === row.key ? 'bg-brand-500/15 text-brand-200' : 'bg-mist-50/5 text-mist-500'}`}>{row.label} · {row.count}</button>)}</div>
        <TrendReport row={writing} target={data.target_band} />
        <div className="space-y-3 border-t border-line/10 pt-4"><p className="text-sm font-medium text-mist-200">Writing mezonlari</p>{writing.criteria.map(row => <div key={row.key} className="flex flex-wrap justify-between gap-2 text-xs"><span className="text-mist-500">{row.label}</span><span className="text-mist-300">{row.current === null ? 'Hali baholanmagan' : `${row.current.toFixed(1)} band`}{row.change !== null && ` · ${changeLabel(row)}`}</span></div>)}</div>
        <Link to="/writing" className="inline-block text-sm text-brand-200 underline">Yozma ishni mashq qilish</Link>
      </Panel>
      <Panel className="space-y-5 p-6">
        <SectionTitle title="Listening o‘sishi" subtitle="Bir xil darajadagi mashqlarda to‘g‘ri javoblar ulushi" />
        {data.listening.length > 0 && <div className="flex flex-wrap gap-2">{data.listening.map(row => <button key={row.key} type="button" aria-pressed={level === row.key} onClick={() => setLevel(row.key)} className={`rounded-lg px-3 py-2 text-xs ${level === row.key ? 'bg-brand-500/15 text-brand-200' : 'bg-mist-50/5 text-mist-500'}`}>{row.label} · {row.count}</button>)}</div>}
        {listening ? <TrendReport row={listening} /> : <p className="py-8 text-sm leading-relaxed text-mist-500">Hali yakunlangan listening mashqi yo‘q. Birinchi testdan keyin aniqlik, keyingi testdan so‘ng o‘sish ko‘rinadi.</p>}
        <Link to="/listening" className="inline-block text-sm text-brand-200 underline">Listening mashqini boshlash</Link>
      </Panel>
    </div>
    <p className="text-xs leading-relaxed text-mist-500">O‘sish hisobi: bir xil tur/darajadagi dastlabki va oxirgi 1–3 ta natija o‘rtachasi taqqoslanadi; guruhlar bir-birini takrorlamaydi. Writing — band, listening — foiz punkt farqi. Grafikda oxirgi 20 ta natija ko‘rsatiladi. Mashqlar murakkabligi va savollar soni farqlanishi mumkin; bu mashqlardagi o‘zgarish, rasmiy imtihon bahosi emas.</p>
  </div>
}

export function StatisticsPage() {
  const stats = useAsync(() => api.progress.statistics(), [])
  return <div className="animate-rise space-y-6"><div className="flex flex-wrap items-start justify-between gap-3"><SectionTitle title="O‘sish statistikasi" subtitle="Nimalarni o‘rgandingiz va natijalaringiz qanday o‘zgaryapti?" /><Button variant="outline" onClick={stats.reload}>Yangilash</Button></div><BandPredictionCard />{stats.state.kind === 'loading' ? <Loading label="Natijalaringiz tahlil qilinmoqda…" /> : stats.state.kind === 'error' ? <ErrorBox message={stats.state.message} onRetry={stats.reload} /> : <Statistics data={stats.state.data} />}</div>
}
