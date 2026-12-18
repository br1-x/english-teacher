import type { CSSProperties } from 'react'
import './css/guides.css'

const criteria = [
  { y: 34, label: 'Task', to: 0.72 },
  { y: 70, label: 'Coherence', to: 0.66 },
  { y: 106, label: 'Lexical', to: 0.6 },
  { y: 142, label: 'Grammar', to: 0.64 },
]

export default function Scene() {
  return (
    <figure className="gscene gs-writing-criteria">
      <svg viewBox="0 0 320 180" role="img" aria-label="Four scoring criteria filling up toward a band 6 level. Baholash mezonlari va band 6 daraja">
        <rect x="8" y="8" width="304" height="164" rx="14" fill="#1f2c33" stroke="#37464f" strokeWidth="2" />
        {criteria.map(c => (
          <g key={c.label}>
            <text x="22" y={c.y + 13} fill="#f1f7fb" fontSize={14} fontWeight={700}>{c.label}</text>
            <rect x="120" y={c.y} width="180" height="18" rx="9" fill="#17222a" stroke="#37464f" strokeWidth="1.5" />
            <rect
              x="120"
              y={c.y}
              width="180"
              height="18"
              rx="9"
              fill="#58cc02"
              className="gs-writing-criteria-fill"
              style={{ '--to': c.to } as CSSProperties}
            />
          </g>
        ))}
        <line x1="228" y1="26" x2="228" y2="160" stroke="#ffb020" strokeWidth="2" strokeDasharray="5 5" />
        <text x="228" y="20" textAnchor="middle" fill="#ffb020" fontSize={14} fontWeight={700}>Band 6</text>
      </svg>
      <figcaption className="sr-only">
        Animatsiya: esse 4 ta mezon boʼyicha toʼldiriladi, band 6 darajasi punktir chiziq bilan koʼrsatiladi.
      </figcaption>
    </figure>
  )
}
