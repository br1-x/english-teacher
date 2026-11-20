interface RadarItem { skill: string; score: number | null }

function polar(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) }
}

function pointsStr(pts: { x: number; y: number }[]) {
  return pts.map(p => `${p.x.toFixed(2)},${p.y.toFixed(2)}`).join(' ')
}

export function SkillsRadar({ items }: { items: RadarItem[] }) {
  const cx = 140; const cy = 130; const R = 90; const n = items.length
  const levels = [0.25, 0.5, 0.75, 1]
  const angles = items.map((_, i) => (360 / n) * i)

  const gridPolygons = levels.map(lvl =>
    pointsStr(angles.map(a => polar(cx, cy, R * lvl, a)))
  )
  const dataPoints = items.map((item, i) => polar(cx, cy, R * Math.max(0.04, (item.score ?? 0) / 100), angles[i]!))
  const dataPolygon = pointsStr(dataPoints)

  return (
    <svg viewBox="-36 0 352 260" className="w-full max-w-[340px] text-mist-300" role="img" aria-label="Ko'nikmalar radari">
      {/* Grid polygons */}
      {gridPolygons.map((pts, i) => (
        <polygon key={i} points={pts} fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1" />
      ))}
      {/* Grid spokes */}
      {angles.map((a, i) => {
        const outer = polar(cx, cy, R, a)
        return <line key={i} x1={cx} y1={cy} x2={outer.x} y2={outer.y} stroke="currentColor" strokeOpacity="0.12" strokeWidth="1" />
      })}
      {/* Data polygon */}
      <polygon
        points={dataPolygon}
        fill="rgba(54,134,86,0.35)"
        stroke="rgba(54,134,86,0.9)"
        strokeWidth="1.5"
        className="transition-all duration-500"
      />
      {/* Data dots */}
      {dataPoints.map((pt, i) => (
        <circle key={i} cx={pt.x} cy={pt.y} r="3.5" fill="rgb(54,134,86)" />
      ))}
      {/* Labels */}
      {items.map((item, i) => {
        const a = angles[i]!
        const lpt = polar(cx, cy, R + 18, a)
        const value = item.score === null ? '—' : `${item.score}%`
        const anchor = lpt.x < cx - 5 ? 'end' : lpt.x > cx + 5 ? 'start' : 'middle'
        return (
          <g key={i}>
            <text x={lpt.x} y={lpt.y + 4} textAnchor={anchor} fontSize="10" fill="currentColor" fillOpacity="0.75">
              {item.skill}
            </text>
            <text x={lpt.x} y={lpt.y + 15} textAnchor={anchor} fontSize="9" fill="rgb(54,134,86)" fontWeight="600">
              {value}
            </text>
          </g>
        )
      })}
      {/* Center dot */}
      <circle cx={cx} cy={cy} r="2" fill="currentColor" fillOpacity="0.3" />
    </svg>
  )
}
