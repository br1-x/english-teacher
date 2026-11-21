import { useEffect, useRef, useState } from 'react'
import { api, type WritingImproved, type WritingSubmissionOut } from '../../api/client.ts'
import { Button, ErrorBox } from '../../components/ui.tsx'
import { cn } from '../../lib/cn.ts'
import { diffWords } from './diff.ts'

const SERIES = [
  { key: 'overall', label: 'Umumiy', color: 'var(--color-brand-400)' },
  { key: 'task_achievement', label: 'Vazifa', color: '#d59a2a' },
  { key: 'coherence_cohesion', label: 'Izchillik', color: '#2f9e93' },
  { key: 'lexical_resource', label: 'Lugʼat', color: '#8b6fd6' },
  { key: 'grammatical_range_accuracy', label: 'Grammatika', color: '#d8655c' },
] as const

type SeriesKey = typeof SERIES[number]['key']

function valueOf(entry: WritingSubmissionOut, key: SeriesKey): number | null {
  return key === 'overall' ? entry.band_estimate : entry.criteria?.[key] ?? null
}

/** Band trend of past submissions: overall plus the four IELTS criteria (toggle in the legend). */
export function WritingTrendChart({ entries }: { entries: WritingSubmissionOut[] }) {
  const points = [...entries].reverse().filter(entry => entry.band_estimate !== null)
  const hasCriteria = points.some(entry => entry.criteria)
  const [shown, setShown] = useState<Set<SeriesKey>>(() => new Set<SeriesKey>(['overall']))
  const box = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(320)
  useEffect(() => {
    const node = box.current
    if (!node) return
    // Draw in real pixels so labels keep their size on phones and wide screens alike.
    const observer = new ResizeObserver(([entry]) => setWidth(Math.max(240, Math.round(entry!.contentRect.width))))
    observer.observe(node)
    return () => observer.disconnect()
  }, [points.length >= 2])
  if (points.length < 2) return null

  const W = width, H = 170, PL = 22, PR = 10, PT = 10, PB = 18
  const min = 3, max = 9
  const px = (i: number) => PL + (i / (points.length - 1)) * (W - PL - PR)
  const py = (band: number) => PT + (1 - (band - min) / (max - min)) * (H - PT - PB)
  const latest = points[points.length - 1]!.band_estimate!
  const first = points[0]!.band_estimate!
  const change = latest - first

  return (
    <div className="mt-4 space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <p className="text-xs font-medium text-mist-500">Band dinamikasi · {points.length} ta ish</p>
        <p className="text-xs text-mist-400">
          Oxirgi: <span className="font-semibold text-mist-100">{latest.toFixed(1)}</span>
          {change !== 0 && <span className={change > 0 ? 'ml-2 text-ok-400' : 'ml-2 text-danger-400'}>{change > 0 ? '▲' : '▼'} {Math.abs(change).toFixed(1)}</span>}
        </p>
      </div>
      <div ref={box} className="overflow-hidden rounded-xl border border-line/10 bg-ink-950/20 p-3 text-mist-500">
        <svg viewBox={`0 0 ${W} ${H}`} width={W} height={H} className="block max-w-full" role="img" aria-label={`Band ${first.toFixed(1)} dan ${latest.toFixed(1)} gacha`}>
          {[4, 5, 6, 7, 8, 9].map(band => (
            <g key={band}>
              <line x1={PL} y1={py(band)} x2={W - PR} y2={py(band)} stroke="currentColor" strokeOpacity={band === 7 ? 0.35 : 0.12} strokeDasharray={band === 7 ? '4 3' : undefined} />
              <text x={PL - 5} y={py(band) + 3} textAnchor="end" fontSize="8" fill="currentColor" fillOpacity={0.7}>{band}</text>
            </g>
          ))}
          {SERIES.filter(series => shown.has(series.key)).map(series => {
            const coords = points.map((entry, i) => ({ i, v: valueOf(entry, series.key) })).filter(p => p.v !== null) as { i: number; v: number }[]
            if (!coords.length) return null
            const d = coords.map((p, k) => `${k ? 'L' : 'M'}${px(p.i).toFixed(1)},${py(p.v).toFixed(1)}`).join(' ')
            return (
              <g key={series.key}>
                <path d={d} fill="none" stroke={series.color} strokeWidth={series.key === 'overall' ? 2.4 : 1.6} strokeLinejoin="round" strokeLinecap="round" />
                {coords.map(p => <circle key={p.i} cx={px(p.i)} cy={py(p.v)} r={series.key === 'overall' ? 3.2 : 2.4} fill={series.color} />)}
              </g>
            )
          })}
          <text x={PL} y={H - 4} fontSize="8" fill="currentColor" fillOpacity={0.7}>Birinchi</text>
          <text x={W - PR} y={H - 4} textAnchor="end" fontSize="8" fill="currentColor" fillOpacity={0.7}>Oxirgi</text>
        </svg>
      </div>
      {hasCriteria && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Grafikdagi chiziqlar">
          {SERIES.map(series => {
            const on = shown.has(series.key)
            return (
              <button key={series.key} type="button" aria-pressed={on}
                onClick={() => setShown(old => { const next = new Set(old); if (on && next.size > 1) next.delete(series.key); else next.add(series.key); return next })}
                className={cn('flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] transition', on ? 'border-line/20 text-mist-100' : 'border-line/10 text-mist-500 hover:text-mist-300')}>
                <span className="size-2 rounded-full" style={{ background: series.color, opacity: on ? 1 : 0.4 }} />{series.label}
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

function readCache(id: number): WritingImproved | null {
  try { const raw = localStorage.getItem(`writing-improved-${id}`); return raw ? JSON.parse(raw) as WritingImproved : null } catch { return null }
}

/** "Your text → improved version" for a saved submission, generated on request. */
export function ImprovedVersion({ id, body }: { id: number; body: string }) {
  const [data, setData] = useState<WritingImproved | null>(() => readCache(id))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [view, setView] = useState<'diff' | 'clean'>('diff')
  useEffect(() => { setData(readCache(id)); setError(null) }, [id])

  async function load() {
    setBusy(true); setError(null)
    try {
      const result = await api.writing.improve(id)
      setData(result)
      try { localStorage.setItem(`writing-improved-${id}`, JSON.stringify(result)) } catch { /* shown for this visit only */ }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally { setBusy(false) }
  }

  if (!data) return (
    <div className="space-y-2 rounded-xl border border-dashed border-brand-400/30 bg-brand-500/5 p-4">
      <p className="text-sm font-semibold text-mist-100">Yaxshilangan variant</p>
      <p className="text-xs leading-relaxed text-mist-400">AI matningizni gʼoyalaringizni saqlagan holda bir band yuqoriroq darajada qayta yozadi va eng muhim oʼzgarishlarni tushuntiradi.</p>
      {error && <ErrorBox message={error} />}
      <Button onClick={() => void load()} loading={busy} className="text-xs">Yaxshilangan variantni koʼrish</Button>
    </div>
  )

  const parts = diffWords(body, data.improved)
  return (
    <div className="space-y-3 rounded-xl border border-line/10 bg-ink-950/20 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-mist-100">Sizning matningiz → yaxshilangan variant</p>
        <div className="flex gap-1 text-[11px]">
          {(['diff', 'clean'] as const).map(mode => (
            <button key={mode} type="button" aria-pressed={view === mode} onClick={() => setView(mode)}
              className={cn('rounded-lg px-2.5 py-1', view === mode ? 'bg-brand-600 text-white' : 'text-mist-400 hover:bg-mist-50/5')}>
              {mode === 'diff' ? 'Oʼzgarishlar' : 'Toza matn'}
            </button>
          ))}
        </div>
      </div>
      {view === 'diff' ? (
        <p className="text-sm leading-7 whitespace-pre-line text-mist-200">
          {parts.map((part, i) => part.kind === 'same' ? <span key={i}>{part.text}</span>
            : part.kind === 'del' ? <del key={i} className="mx-0.5 rounded px-0.5 bg-danger-500/12 text-danger-400 decoration-danger-400/60">{part.text}</del>
              : <ins key={i} className="mx-0.5 rounded px-0.5 bg-ok-500/15 text-ok-400 no-underline">{part.text}</ins>)}
        </p>
      ) : (
        <p className="text-sm leading-7 whitespace-pre-line text-mist-100">{data.improved}</p>
      )}
      {data.changes.length > 0 && (
        <ul className="space-y-2 border-t border-line/10 pt-3">
          {data.changes.map((change, i) => (
            <li key={i} className="text-xs leading-relaxed">
              <span className="text-danger-400 line-through">{change.from}</span> <span className="text-mist-500">→</span> <span className="font-semibold text-ok-400">{change.to}</span>
              {change.why_uz && <span className="block text-mist-400">{change.why_uz}</span>}
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={() => void load()} disabled={busy} className="text-xs text-mist-500 underline hover:text-mist-300">
        {busy ? 'Tayyorlanmoqda…' : 'Boshqa variant soʼrash'}
      </button>
      {error && <ErrorBox message={error} />}
    </div>
  )
}
