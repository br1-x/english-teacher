import { useMemo, useState } from 'react'

const MONTHS = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek']
const DAYS = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh']

function cellColor(minutes: number): string {
  if (minutes === 0) return 'bg-ink-800'
  if (minutes < 10) return 'bg-brand-900'
  if (minutes < 20) return 'bg-brand-700'
  if (minutes < 30) return 'bg-brand-500'
  return 'bg-brand-300'
}

export function ActivityHeatmap({ data }: { data: { date: string; minutes: number }[] }) {
  const [tooltip, setTooltip] = useState<{ date: string; minutes: number; x: number; y: number } | null>(null)

  const { weeks, monthLabels } = useMemo(() => {
    const today = new Date()
    // Start from Sunday 12 weeks ago
    const startOffset = today.getDay() // days since last Sunday
    const totalDays = 84 // 12 weeks
    const start = new Date(today)
    start.setDate(today.getDate() - (totalDays - 1 + startOffset))
    // pad start to previous Sunday
    const cells: { date: string; minutes: number; dayOfWeek: number }[] = []
    // leading empty cells
    for (let i = 0; i < start.getDay(); i++) cells.push({ date: '', minutes: 0, dayOfWeek: i })
    // 84 actual days
    for (let i = 0; i < totalDays; i++) {
      const d = new Date(start)
      d.setDate(start.getDate() + i)
      const key = d.toISOString().slice(0, 10)
      const found = data.find(x => x.date === key)
      cells.push({ date: key, minutes: found?.minutes ?? 0, dayOfWeek: d.getDay() })
    }
    // group into weeks
    const weeks2: typeof cells[] = []
    for (let i = 0; i < cells.length; i += 7) weeks2.push(cells.slice(i, i + 7))

    // month labels per week column
    const labels: { label: string; col: number }[] = []
    let lastMonth = -1
    weeks2.forEach((week, col) => {
      const firstReal = week.find(c => c.date)
      if (!firstReal) return
      const month = new Date(firstReal.date).getMonth()
      if (month !== lastMonth) { labels.push({ label: MONTHS[month]!, col }); lastMonth = month }
    })

    return { weeks: weeks2, monthLabels: labels }
  }, [data])

  return (
    <div className="select-none overflow-x-auto">
      {/* Month labels */}
      <div className="mb-1 flex gap-[3px] pl-6">
        {weeks.map((_, col) => {
          const lbl = monthLabels.find(m => m.col === col)
          return <div key={col} className="w-3 shrink-0 text-[9px] text-mist-600">{lbl?.label ?? ''}</div>
        })}
      </div>
      <div className="flex gap-[3px]">
        {/* Day labels */}
        <div className="flex flex-col gap-[3px] pr-1">
          {DAYS.map((d, i) => (
            <div key={d} className={`h-3 w-4 text-right text-[9px] leading-3 text-mist-600 ${i % 2 === 0 ? 'opacity-0' : ''}`}>{d}</div>
          ))}
        </div>
        {/* Week columns */}
        {weeks.map((week, col) => (
          <div key={col} className="flex flex-col gap-[3px]">
            {week.map((cell, row) => (
              <div
                key={row}
                className={`h-3 w-3 rounded-[2px] transition-opacity ${cell.date ? cellColor(cell.minutes) : 'opacity-0'} cursor-default`}
                onMouseEnter={e => {
                  if (!cell.date) return
                  const rect = (e.target as HTMLElement).getBoundingClientRect()
                  setTooltip({ date: cell.date, minutes: cell.minutes, x: rect.left + rect.width / 2, y: rect.top - 8 })
                }}
                onMouseLeave={() => setTooltip(null)}
              />
            ))}
          </div>
        ))}
      </div>
      {/* Legend */}
      <div className="mt-2 flex items-center gap-1 pl-6 text-[9px] text-mist-600">
        <span>Kam</span>
        {['bg-ink-800', 'bg-brand-900', 'bg-brand-700', 'bg-brand-500', 'bg-brand-300'].map(c => (
          <div key={c} className={`h-3 w-3 rounded-[2px] ${c}`} />
        ))}
        <span>Ko'p</span>
      </div>
      {tooltip && (
        <div
          className="pointer-events-none fixed z-50 rounded-lg border border-line/15 bg-ink-900 px-2 py-1 text-xs text-mist-200 shadow-lg"
          style={{ left: tooltip.x, top: tooltip.y, transform: 'translate(-50%, -100%)' }}
        >
          {tooltip.date}: {tooltip.minutes > 0 ? `${tooltip.minutes} daqiqa` : 'O\'qilmadi'}
        </div>
      )}
    </div>
  )
}
