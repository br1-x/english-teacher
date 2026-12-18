import type { CSSProperties } from 'react'
import './css/guides.css'

const lines = [
  { y: 36, w: 240 },
  { y: 52, w: 226 },
  { y: 68, w: 200 },
  { y: 84, w: 130 },
]

export default function Scene() {
  return (
    <figure className="gscene gs-writing-mistakes">
      <svg viewBox="0 0 320 180" role="img" aria-label="An essay below the word limit, with a struck-through line. Soʼz soni yetarli emas">
        <rect x="8" y="8" width="304" height="164" rx="14" fill="#1f2c33" stroke="#37464f" strokeWidth="2" />
        <rect x="20" y="20" width="280" height="84" rx="10" fill="#17222a" stroke="#37464f" strokeWidth="2" />
        {lines.map(line => (
          <g key={line.y}>
            <rect x="36" y={line.y} width={line.w} height="7" rx="3" fill="#37464f" />
          </g>
        ))}
        <rect x="36" y="84" width="130" height="2.5" rx="1" fill="#ffb020" className="gs-writing-mistakes-strike" />
        <rect x="36" y="68" width="200" height="2.5" rx="1" fill="#ffb020" className="gs-writing-mistakes-strike" style={{ animationDelay: '0.4s' }} />
        <text x="36" y="128" fill="#f1f7fb" fontSize={14} fontWeight={700}>Words: 112 of 150</text>
        <rect x="20" y="140" width="280" height="14" rx="7" fill="#17222a" stroke="#37464f" strokeWidth="1.5" />
        <rect x="20" y="140" width="280" height="14" rx="7" fill="#ffb020" className="gs-writing-mistakes-count" style={{ '--to': 0.56 } as CSSProperties} />
        <line x1="230" y1="134" x2="230" y2="160" stroke="#58cc02" strokeWidth="2" strokeDasharray="4 4" />
        <text x="230" y="172" textAnchor="middle" fill="#58cc02" fontSize={14} fontWeight={700} className="gs-writing-mistakes-warn">150 minimum</text>
      </svg>
      <figcaption className="sr-only">
        Animatsiya: esse matni qisqa boʼlib, soʼz soni chegaradan past qoladi va xato qatorlari ustidan chizilgan koʼrinadi.
      </figcaption>
    </figure>
  )
}
