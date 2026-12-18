import './css/guides.css'

const signs = [
  { x: 60, label: 'First', color: '#58cc02', delay: '0.3s' },
  { x: 160, label: 'However', color: '#ffb020', delay: '2.9s' },
  { x: 260, label: 'Finally', color: '#58cc02', delay: '5.5s' },
]

export default function Scene() {
  return (
    <figure className="gscene gs-listening-section-4">
      <svg viewBox="0 0 320 180" role="img" aria-label="A long lecture as a path with signpost words. Maʼruza yoʼli va signal soʼzlar">
        <rect x="16" y="14" width="288" height="152" rx="14" fill="#1f2c33" stroke="#37464f" strokeWidth="2" />
        {signs.map(sign => (
          <g key={sign.label}>
            <line x1={sign.x} y1="120" x2={sign.x} y2="86" stroke="#8aa0ab" strokeWidth="3" />
            <rect x={sign.x - 44} y="54" width="88" height="32" rx="8" fill="#17222a" stroke="#37464f" strokeWidth="2" />
            <rect x={sign.x - 44} y="54" width="88" height="32" rx="8" fill={sign.color} className="gs-listening-section-4-glow" style={{ animationDelay: sign.delay }} />
            <text x={sign.x} y="75" textAnchor="middle" fill="#f1f7fb" fontSize={14} fontWeight={700}>{sign.label}</text>
          </g>
        ))}
        <path d="M24 120H296" stroke="#37464f" strokeWidth="6" strokeLinecap="round" className="gs-listening-section-4-road" />
        <circle cx="24" cy="120" r="7" fill="#58cc02" className="gs-listening-section-4-dot" style={{ transform: 'translate(272px, 0px)' }} />
        <text x="160" y="160" textAnchor="middle" fill="#8aa0ab" fontSize={14} fontWeight={700}>one speaker, no breaks</text>
      </svg>
      <figcaption className="sr-only">
        Animatsiya: maʼruza yoʼli boʼylab nuqta oʼtadi, signal soʼzlar (First, However, Finally) ketma-ket yonadi.
      </figcaption>
    </figure>
  )
}
