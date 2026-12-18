import './css/guides.css'

const bins = [
  { x: 10, label: 'YES', color: '#58cc02' },
  { x: 114, label: 'NO', color: '#ffb020' },
  { x: 218, label: 'NOT GIVEN', color: '#8aa0ab' },
]

export default function Scene() {
  return (
    <figure className="gscene gs-reading-passage-3">
      <svg viewBox="0 0 320 180" role="img" aria-label="Sorting statements into YES, NO and NOT GIVEN. Jumlalarni YES, NO yoki NOT GIVEN ga ajratish">
        <rect x="12" y="8" width="296" height="168" rx="14" fill="#1f2c33" stroke="#37464f" strokeWidth="2" />
        {bins.map(bin => (
          <g key={bin.label}>
            <rect x={bin.x} y="116" width="92" height="46" rx="10" fill="#17222a" stroke={bin.color} strokeWidth="2" />
            <text x={bin.x + 46} y="144" textAnchor="middle" fill="#f1f7fb" fontSize={14} fontWeight={800}>{bin.label}</text>
          </g>
        ))}
        <g className="gs-reading-passage-3-card" style={{ transform: 'translate(104px, 110px)' }}>
          <rect x="112" y="16" width="96" height="28" rx="8" fill="#ffb020" />
          <text x="160" y="35" textAnchor="middle" fill="#0b1a10" fontSize={14} fontWeight={800}>Statement</text>
        </g>
      </svg>
      <figcaption className="sr-only">
        Animatsiya: jumla ketma-ket YES, NO va NOT GIVEN qutilariga tushadi, bu javob turlarining farqini koʼrsatadi.
      </figcaption>
    </figure>
  )
}
