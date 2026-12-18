import './css/guides.css'

const series = [
  { d: 'M50 120L100 96L150 104L200 66L250 52L290 40', color: '#58cc02', delay: '0s' },
  { d: 'M50 140L100 136L150 130L200 124L250 118L290 112', color: '#ffb020', delay: '0.6s' },
]

export default function Scene() {
  return (
    <figure className="gscene gs-writing-task-1">
      <svg viewBox="0 0 320 180" role="img" aria-label="A chart with two lines drawn and compared, then summarised in an overview. Grafik va umumiy tendensiya">
        <rect x="8" y="8" width="304" height="164" rx="14" fill="#1f2c33" stroke="#37464f" strokeWidth="2" />
        <path d="M36 24V150H300" fill="none" stroke="#8aa0ab" strokeWidth="2" strokeLinecap="round" />
        {series.map(s => (
          <path key={s.color} d={s.d} pathLength={100} fill="none" stroke={s.color} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" className="gs-writing-task-1-line" style={{ animationDelay: s.delay }} />
        ))}
        <g className="gs-writing-task-1-tag">
          <rect x="196" y="22" width="100" height="26" rx="13" fill="#17222a" stroke="#58cc02" strokeWidth="2" />
          <text x="246" y="40" textAnchor="middle" fill="#f1f7fb" fontSize={14} fontWeight={700}>overview</text>
        </g>
        <text x="36" y="170" fill="#8aa0ab" fontSize={14} fontWeight={700}>2024 vs 2025</text>
      </svg>
      <figcaption className="sr-only">
        Animatsiya: ikki chiziqli grafik chiziladi, keyin umumiy tendensiya (overview) belgisi chiqadi.
      </figcaption>
    </figure>
  )
}
