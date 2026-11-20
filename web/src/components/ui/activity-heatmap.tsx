import { useMemo, useState } from 'react'

const MONTHS = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek']
const DAYS = ['Du', '', 'Ch', '', 'Ju', '', 'Ya']
const LEVELS = [
  { min: 30, cls: 'bg-[var(--heat-4)]' },
  { min: 20, cls: 'bg-[var(--heat-3)]' },
  { min: 10, cls: 'bg-[var(--heat-2)]' },
  { min: 1, cls: 'bg-[var(--heat-1)]' },
]

function cellColor(minutes: number) {
  return LEVELS.find(level => minutes >= level.min)?.cls ?? 'bg-[var(--heat-0)]'
}

/** Parse YYYY-MM-DD as a calendar date, never shifted by the viewer's timezone. */
function parts(date: string) {
  const [y, m, d] = date.split('-').map(Number)
  return { month: (m ?? 1) - 1, day: d ?? 1, weekday: (new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay() + 6) % 7 }
}

/** Server-provided days (oldest first) drawn as Monday-first week columns. */
export function ActivityHeatmap({ data }: { data: { date: string; minutes: number }[] }) {
  const [focus, setFocus] = useState<{ date: string; minutes: number } | null>(null)
  const { weeks, labels } = useMemo(() => {
    const cells: ({ date: string; minutes: number } | null)[] = []
    if (data.length) for (let i = 0; i < parts(data[0]!.date).weekday; i++) cells.push(null)
    cells.push(...data)
    const columns: typeof cells[] = []
    for (let i = 0; i < cells.length; i += 7) columns.push(cells.slice(i, i + 7))
    let last = -1
    const monthLabels = columns.map(column => {
      const first = column.find(Boolean)
      const month = first ? parts(first.date).month : last
      const label = month !== last ? MONTHS[month] ?? '' : ''
      last = month
      return label
    })
    return { weeks: columns, labels: monthLabels }
  }, [data])
  const total = data.reduce((sum, day) => sum + day.minutes, 0)

  return (
    <div className="select-none">
      <div className="overflow-x-auto pb-1">
        <div className="inline-flex flex-col gap-1">
          <div className="flex gap-[3px] pl-6">
            {labels.map((label, index) => <span key={index} className="w-3 shrink-0 overflow-visible whitespace-nowrap text-[9px] text-mist-600">{label}</span>)}
          </div>
          <div className="flex gap-[3px]">
            <div className="flex w-5 flex-col gap-[3px] pr-1">
              {DAYS.map((day, index) => <span key={index} className="h-3 text-[9px] leading-3 text-mist-600">{day}</span>)}
            </div>
            {weeks.map((week, col) => (
              <div key={col} className="flex flex-col gap-[3px]">
                {week.map((cell, row) => cell
                  ? <button key={cell.date} type="button"
                      aria-label={`${cell.date}: ${cell.minutes} daqiqa`}
                      onClick={() => setFocus(cell)} onMouseEnter={() => setFocus(cell)}
                      className={`size-3 rounded-[3px] ${cellColor(cell.minutes)} ${focus?.date === cell.date ? 'ring-1 ring-mist-100' : ''}`} />
                  : <span key={`pad-${row}`} className="size-3" />)}
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-mist-500">
        <span aria-live="polite">
          {focus ? `${parts(focus.date).day}-${MONTHS[parts(focus.date).month]}: ${focus.minutes ? `~${focus.minutes} daqiqa` : 'mashq yo‘q'}` : `12 haftada ~${total} daqiqa`}
        </span>
        <span className="flex items-center gap-1">Kam
          {[0, 5, 15, 25, 40].map(value => <span key={value} className={`size-2.5 rounded-[3px] ${cellColor(value)}`} />)}
          Ko‘p</span>
      </div>
    </div>
  )
}
