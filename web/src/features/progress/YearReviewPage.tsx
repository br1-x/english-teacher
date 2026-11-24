import { useState } from 'react'
import { Link } from 'react-router-dom'
import { celebrate, toast } from '../../components/feedback.tsx'
import { MascotBubble } from '../../components/mascot/Mascot.tsx'
import { ErrorBox, Skeleton } from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { useHaptics } from '../../hooks/useHaptics.ts'
import { openExternal } from '../../native.ts'
import { useAccount } from '../auth/AuthGate.tsx'
import type { YearCardInput } from '../share/year-card.ts'
import { insightsApi, type YearReview } from './insights-api.ts'
import '../shared/play.css'

const MONTHS = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek']
const MONTH_NAMES = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']
const BAND_LABELS = { reading: 'Reading', listening: 'Listening', writing: 'Writing', speaking: 'Speaking' } as const

function tiles(data: YearReview): YearCardInput['tiles'] {
  return [
    { value: String(data.words_learned), label: 'soʼz oʼrganildi', color: '#ff9600' },
    { value: String(data.grammar_lessons), label: 'grammatika darsi', color: '#58cc02' },
    { value: String(data.tests), label: 'test topshirildi', color: '#1cb0f6' },
    { value: `${data.best_streak} kun`, label: 'eng uzun seriya', color: '#ff4b4b' },
    { value: data.xp.toLocaleString('ru-RU'), label: 'XP toʼplandi', color: '#ffc800' },
    { value: String(data.active_days), label: 'faol kun', color: '#ce82ff' },
  ]
}

function bandLine(data: YearReview) {
  const parts = (Object.keys(BAND_LABELS) as (keyof typeof BAND_LABELS)[])
    .filter(skill => data.best_bands[skill] !== null)
    .map(skill => `${BAND_LABELS[skill]} ${data.best_bands[skill]!.toFixed(1)}`)
  return parts.length ? parts.join(' · ') : null
}

/** Minutes per month: one series, so no legend; the busiest month is labelled. */
function MonthBars({ months, top }: { months: number[]; top: number | null }) {
  const max = Math.max(1, ...months)
  return <div className="mt-4 flex h-32 items-end gap-1.5" role="img" aria-label={`Oylar boʼyicha daqiqalar: ${months.map((m, i) => `${MONTHS[i]} ${m}`).join(', ')}`}>
    {months.map((minutes, index) => <div key={MONTHS[index]} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${MONTH_NAMES[index]}: ${minutes} daqiqa`}>
      {top === index + 1 && <span className="text-[10px] font-black tabular-nums text-mist-200">{minutes}</span>}
      <span className={`w-full rounded-t-md ${top === index + 1 ? 'bg-brand-500' : 'bg-brand-500/45'}`} style={{ height: `${minutes ? Math.max(4, minutes / max * 100) : 2}%` }} />
      <span className="text-[9px] font-bold text-mist-500">{MONTHS[index]}</span>
    </div>)}
  </div>
}

/** "2026 yilingiz": the year's words, lessons, tests, best bands, streak and XP with a shareable card. */
export function YearReviewPage() {
  const thisYear = new Date().getFullYear()
  const [year, setYear] = useState(thisYear)
  const review = useAsync(() => insightsApi.year(year), [year])
  const account = useAccount()
  const haptics = useHaptics()
  const [busy, setBusy] = useState(false)

  async function share(data: YearReview) {
    if (busy) return
    setBusy(true); haptics.tap()
    try {
      const { shareYearCard } = await import('../share/year-card.ts')
      const result = await shareYearCard({ name: account.name, year: data.year, tiles: tiles(data), bands: bandLine(data) })
      if (result === 'downloaded') toast('Rasm yuklab olindi — doʼstlaringizga yuboring', 'success', '🖼️')
      if (result !== 'cancelled') celebrate('complete')
    } catch (caught) {
      toast(caught instanceof Error ? caught.message : 'Ulashib boʼlmadi', 'error')
    } finally { setBusy(false) }
  }

  async function telegram(data: YearReview) {
    const { telegramYearUrl } = await import('../share/year-card.ts')
    void openExternal(telegramYearUrl({ year: data.year, tiles: tiles(data) }))
  }

  const data = review.state.kind === 'ready' ? review.state.data : null
  return <div className="mx-auto max-w-lg space-y-5 pb-4">
    <div className="flex gap-2" role="tablist" aria-label="Yil">
      {[thisYear - 1, thisYear].map(value => <button key={value} type="button" role="tab" aria-selected={year === value}
        className={`rounded-xl border-2 px-4 py-1.5 text-sm font-black transition ${year === value ? 'border-brand-400 bg-brand-500/15 text-brand-200' : 'border-line/15 text-mist-400'}`}
        onClick={() => setYear(value)}>{value}</button>)}
    </div>
    {review.state.kind === 'loading' && <div className="space-y-4"><Skeleton className="h-40 rounded-3xl" /><Skeleton className="h-64 rounded-3xl" /></div>}
    {review.state.kind === 'error' && <ErrorBox message={review.state.message} onRetry={review.reload} />}
    {data && !data.has_activity && <section className="play-card p-6">
      <MascotBubble mood="sleep" size={80}>
        <p className="font-black text-mist-50">{data.year}-yilda hali natija yoʼq</p>
        <p className="mt-1 text-sm text-mist-400">Bugundan boshlang — yil yakunida bu sahifa sizning yutuqlaringiz bilan toʼladi.</p>
      </MascotBubble>
      <Link to="/today" className="play-btn mt-5 w-full">Bugungi rejaga</Link>
    </section>}
    {data && data.has_activity && <>
      <section className="relative overflow-hidden rounded-3xl p-6 text-center" style={{ background: 'linear-gradient(135deg,#2b1660,#123d1f)' }}>
        <MascotBubble mood="celebrate" size={96} className="text-left">
          <p className="text-2xl font-black text-white">{data.year} yilingiz</p>
          <p className="mt-1 text-sm font-semibold text-white/75">{data.active_days} kun, {Math.round(data.minutes / 60)} soat ingliz tili. {data.top_month ? `Eng faol oy — ${MONTH_NAMES[data.top_month - 1]}.` : ''}</p>
        </MascotBubble>
      </section>
      <div className="grid grid-cols-2 gap-3">
        {tiles(data).map((tile, index) => <div key={tile.label} className="play-stat play-pop bg-ink-900" style={{ ['--stat' as string]: tile.color, animationDelay: `${index * 70}ms` }}>
          <b>{tile.label}</b><strong>{tile.value}</strong>
        </div>)}
      </div>
      <section className="play-card p-5">
        <p className="eyebrow text-brand-300">Eng yaxshi bandlar</p>
        <ul className="mt-3 grid grid-cols-2 gap-2">
          {(Object.keys(BAND_LABELS) as (keyof typeof BAND_LABELS)[]).map(skill => <li key={skill} className="rounded-2xl bg-mist-50/4 px-3 py-2.5">
            <span className="block text-xs font-bold text-mist-400">{BAND_LABELS[skill]}</span>
            <span className="text-xl font-black tabular-nums text-mist-50">{data.best_bands[skill]?.toFixed(1) ?? '—'}</span>
          </li>)}
        </ul>
        <p className="mt-3 text-[11px] text-mist-500">Yana: {data.daily_words} ta kunlik soʼz mashqi · {data.writing} ta Writing · {data.speaking} ta Speaking javobi · {data.mock_tests} ta Mock test</p>
      </section>
      <section className="play-card p-5">
        <p className="eyebrow text-brand-300">Oylar boʼyicha mashgʼulot (daqiqa)</p>
        <MonthBars months={data.months} top={data.top_month} />
      </section>
      <div className="space-y-2.5">
        <button type="button" className="play-btn w-full" disabled={busy} onClick={() => void share(data)}>{busy ? 'Rasm tayyorlanmoqda…' : '🎉 Yil kartasini ulashish'}</button>
        <button type="button" className="play-btn w-full" data-tone="ghost" onClick={() => void telegram(data)}>Telegramʼda yuborish</button>
      </div>
    </>}
  </div>
}
