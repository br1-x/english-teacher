import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ErrorBox, Skeleton } from '../../components/ui.tsx'
import { Mascot } from '../../components/mascot/Mascot.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { useProgressRefresh } from '../gamification/widgets.tsx'
import { insightsApi, type BandPrediction, type Confidence } from './insights-api.ts'
import '../shared/play.css'

const CONFIDENCE: Record<Confidence, { label: string; hint: string; tone: string }> = {
  none: { label: 'Maʼlumot yetarli emas', hint: '', tone: 'bg-mist-50/8 text-mist-400' },
  low: { label: 'Ishonch: past', hint: 'Natijalar kam — har yangi test taxminni aniqlashtiradi.', tone: 'bg-warn-500/12 text-warn-400' },
  medium: { label: 'Ishonch: oʼrtacha', hint: 'Yana bir nechta test va Speaking natijasi taxminni mustahkamlaydi.', tone: 'bg-sky-500/12 text-sky-300' },
  high: { label: 'Ishonch: yuqori', hint: 'Toʼrt boʼlim boʼyicha yetarli yangi natija bor.', tone: 'bg-ok-500/12 text-ok-400' },
}
const MONTHS = ['yan', 'fev', 'mar', 'apr', 'may', 'iyn', 'iyl', 'avg', 'sen', 'okt', 'noy', 'dek']
const shortDate = (iso: string) => { const d = new Date(`${iso}T00:00:00`); return `${d.getDate()}-${MONTHS[d.getMonth()]}` }

/** Weekly overall-band line (one series), target as a dashed rule, hover/tap tooltip per week. */
function TrendChart({ trend, target }: { trend: BandPrediction['trend']; target: number }) {
  const [active, setActive] = useState<number | null>(null)
  const values = trend.map(point => point.band).filter((band): band is number => band !== null)
  const low = Math.max(0, Math.floor(Math.min(...values, target) - 0.5))
  const high = Math.min(9, Math.ceil(Math.max(...values, target) + 0.5))
  const W = 320, H = 132, left = 26, right = 8, top = 10, bottom = 22
  const x = (index: number) => left + index * (W - left - right) / Math.max(1, trend.length - 1)
  const y = (band: number) => top + (high - band) / Math.max(0.5, high - low) * (H - top - bottom)
  // Consecutive weeks with a value form one segment; empty weeks leave a gap.
  const segments: string[] = []
  let path = ''
  trend.forEach((point, index) => {
    if (point.band === null) { if (path) segments.push(path); path = ''; return }
    path += `${path ? 'L' : 'M'}${x(index).toFixed(1)},${y(point.band).toFixed(1)}`
  })
  if (path) segments.push(path)
  const ticks = Array.from({ length: high - low + 1 }, (_, i) => low + i).filter(v => (high - low > 4 ? v % 2 === 0 : true))
  const shown = active !== null ? trend[active] : null

  return <figure className="relative mt-4" aria-label="Haftalik band trendi">
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-hidden="true" onMouseLeave={() => setActive(null)}>
      {ticks.map(tick => <g key={tick}>
        <line x1={left} x2={W - right} y1={y(tick)} y2={y(tick)} stroke="currentColor" strokeOpacity=".08" className="text-mist-50" />
        <text x={left - 6} y={y(tick) + 3} textAnchor="end" fontSize="9" fontWeight="700" fill="currentColor" className="text-mist-500">{tick}</text>
      </g>)}
      <line x1={left} x2={W - right} y1={y(target)} y2={y(target)} stroke="#ffc800" strokeWidth="1.5" strokeDasharray="4 4" />
      <text x={W - right} y={y(target) - 4} textAnchor="end" fontSize="9" fontWeight="800" fill="currentColor" className="text-mist-400">maqsad {target.toFixed(1)}</text>
      {segments.map(d => <path key={d} d={d} fill="none" stroke="var(--color-brand-500)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />)}
      {trend.map((point, index) => point.band !== null && <circle key={point.week_start} cx={x(index)} cy={y(point.band)} r={active === index ? 5 : 4}
        fill="var(--color-brand-500)" stroke="var(--color-ink-900)" strokeWidth="2" />)}
      {active !== null && <line x1={x(active)} x2={x(active)} y1={top} y2={H - bottom} stroke="currentColor" strokeOpacity=".25" className="text-mist-50" />}
      {[0, trend.length - 1].map(index => <text key={index} x={x(index)} y={H - 6} textAnchor={index ? 'end' : 'start'} fontSize="9" fontWeight="700" fill="currentColor" className="text-mist-500">{shortDate(trend[index]!.week_start)}</text>)}
      {trend.map((point, index) => <rect key={`hit-${point.week_start}`} x={x(index) - (W - left - right) / trend.length / 2} y={0} width={(W - left - right) / trend.length} height={H}
        fill="transparent" onMouseEnter={() => setActive(index)} onClick={() => setActive(active === index ? null : index)} />)}
    </svg>
    {shown && <div className="pointer-events-none absolute top-0 -translate-x-1/2 rounded-xl border border-line/15 bg-ink-950 px-2.5 py-1.5 text-center shadow-lg"
      style={{ left: `${Math.min(85, Math.max(15, x(active!) / W * 100))}%` }}>
      <p className="text-[10px] font-bold text-mist-500">{shortDate(shown.week_start)} haftasi</p>
      <p className="text-sm font-black text-mist-50">{shown.band === null ? 'Natija yoʼq' : `Band ${shown.band.toFixed(1)}`}</p>
      {shown.band !== null && <p className="text-[10px] font-semibold text-mist-500">{shown.skills}/4 boʼlim</p>}
    </div>}
    <figcaption className="sr-only">{trend.filter(p => p.band !== null).map(p => `${shortDate(p.week_start)}: ${p.band!.toFixed(1)}`).join(', ')}</figcaption>
  </figure>
}

function Prediction({ data }: { data: BandPrediction }) {
  const confidence = CONFIDENCE[data.confidence]
  const weeksWithBand = data.trend.filter(point => point.band !== null).length
  if (data.band === null) return <div className="mt-4 flex items-start gap-4">
    <Mascot mood="search" size={72} className="shrink-0" />
    <div className="min-w-0">
      <p className="text-sm font-bold text-mist-100">Bandʼingizni taxmin qilish uchun hali natija yoʼq.</p>
      <p className="mt-1 text-xs leading-relaxed text-mist-400">Reading testi, Listening, Writing yoki Speaking — istalgan bittasini bajaring, taxmin shu yerda paydo boʼladi.</p>
      <div className="mt-3 flex flex-wrap gap-2">
        {data.missing.map(item => <Link key={item.skill} to={item.path} className="rounded-xl border-2 border-line/15 px-3 py-1.5 text-xs font-black text-mist-100 transition hover:border-brand-400">{item.label} →</Link>)}
      </div>
    </div>
  </div>

  return <>
    <div className="mt-3 flex flex-wrap items-end gap-x-4 gap-y-2">
      <p className="text-6xl font-black leading-none tabular-nums text-mist-50">{data.band.toFixed(1)}</p>
      <div className="pb-1">
        {data.range && <p className="text-xs font-bold text-mist-400">{data.range[0].toFixed(1)}–{data.range[1].toFixed(1)} oraligʼida</p>}
        <p className="mt-0.5 text-xs font-bold text-mist-500">Maqsad: <span className="text-mist-200">{data.target_band.toFixed(1)}</span></p>
      </div>
    </div>
    {confidence.hint && <p className="mt-2 text-[11px] leading-relaxed text-mist-500">{confidence.hint}</p>}

    <ul className="mt-4 grid grid-cols-2 gap-2">
      {data.skills.map(skill => <li key={skill.skill}>
        <Link to={skill.path} className="block rounded-2xl border border-line/10 bg-mist-50/4 px-3 py-2.5 transition hover:border-brand-400/40">
          <span className="flex items-baseline justify-between gap-2">
            <span className="text-xs font-bold text-mist-300">{skill.label}</span>
            <span className="text-sm font-black tabular-nums text-mist-50">{skill.band === null ? '—' : skill.band.toFixed(1)}</span>
          </span>
          <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-mist-50/8">
            <span className="block h-full rounded-full bg-brand-500" style={{ width: `${skill.band === null ? 0 : skill.band / 9 * 100}%` }} />
          </span>
          <span className="mt-1 block text-[10px] font-semibold text-mist-500">{skill.band === null ? 'Hali baholanmagan' : `${skill.results} ta natija`}</span>
        </Link>
      </li>)}
    </ul>

    {weeksWithBand >= 2
      ? <TrendChart trend={data.trend} target={data.target_band} />
      : <p className="mt-4 rounded-2xl bg-mist-50/4 p-3 text-xs text-mist-500">Haftalik trend kamida ikki haftalik natijadan keyin chiziladi.</p>}

    {data.weakest && <div className="mt-4 flex items-start gap-3 rounded-2xl border-2 border-warn-400/25 bg-warn-500/8 p-3.5">
      <Mascot mood="point" size={56} className="shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-black uppercase tracking-wide text-warn-400">Eng zaif joy</p>
        <p className="mt-0.5 text-sm font-black text-mist-50">{data.weakest.title}
          {data.weakest.area && <span className="ml-1.5 text-xs font-bold text-mist-400">
            {data.weakest.area.unit === 'percent' ? `${data.weakest.area.score}% toʼgʼri` : `band ${data.weakest.area.score.toFixed(1)}`}</span>}
        </p>
        <p className="mt-1 text-xs leading-relaxed text-mist-300">{data.weakest.advice}</p>
        <Link to={data.weakest.path} className="mt-2 inline-block text-xs font-black text-brand-300 hover:text-brand-200">Hozir mashq qilish →</Link>
      </div>
    </div>}

    {data.missing.length > 0 && <p className="mt-3 text-[11px] leading-relaxed text-mist-500">
      Taxmin {4 - data.missing.length} ta boʼlimga asoslangan. {data.missing.map(item => item.advice).join(' ')}
    </p>}
  </>
}

/** "Taxminiy IELTS band": recent results across four skills, weekly trend and the weakest area. */
export function BandPredictionCard() {
  const prediction = useAsync(() => insightsApi.band(), [])
  useProgressRefresh(prediction.reload)
  const data = prediction.state.kind === 'ready' ? prediction.state.data : null

  return <section className="play-card p-5" aria-label="Taxminiy IELTS band">
    <div className="flex items-center justify-between gap-2">
      <p className="eyebrow text-brand-300">Taxminiy IELTS band</p>
      {data && <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-black ${CONFIDENCE[data.confidence].tone}`}>{CONFIDENCE[data.confidence].label}</span>}
    </div>
    {prediction.state.kind === 'loading' && <div className="mt-4 space-y-3"><Skeleton className="h-14 w-32" /><Skeleton className="h-24" /></div>}
    {prediction.state.kind === 'error' && <div className="mt-4"><ErrorBox message={prediction.state.message} onRetry={prediction.reload} /></div>}
    {data && <Prediction data={data} />}
  </section>
}
