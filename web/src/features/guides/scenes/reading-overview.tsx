import './css/guides.css'

const passages = [
  { x: 20, label: 'Passage 1', delay: '0s' },
  { x: 116, label: 'Passage 2', delay: '1.1s' },
  { x: 212, label: 'Passage 3', delay: '2.2s' },
]

export default function Scene() {
  return (
    <figure className="gscene gs-reading-overview">
      <svg viewBox="0 0 320 180" role="img" aria-label="Three passages and 60 minutes in total. Uchta passage, 60 daqiqa">
        <rect x="8" y="12" width="304" height="158" rx="14" fill="#1f2c33" stroke="#37464f" strokeWidth="2" />
        {passages.map(passage => (
          <g key={passage.label}>
            <rect x={passage.x} y="30" width="88" height="64" rx="10" fill="#17222a" stroke="#58cc02" strokeWidth="2" className="gs-reading-overview-card" style={{ animationDelay: passage.delay }} />
            <text x={passage.x + 44} y="68" textAnchor="middle" fill="#f1f7fb" fontSize={14} fontWeight={700}>{passage.label}</text>
          </g>
        ))}
        <rect x="20" y="116" width="280" height="10" rx="5" fill="#17222a" />
        <rect x="20" y="116" width="280" height="10" rx="5" fill="#58cc02" className="gs-reading-overview-bar" />
        <text x="160" y="152" textAnchor="middle" fill="#8aa0ab" fontSize={14} fontWeight={700}>60 minutes, 40 questions</text>
      </svg>
      <figcaption className="sr-only">
        Animatsiya: uchta passage ketma-ket oʼqiladi, vaqt chizigʼi 60 daqiqa davomida toʼladi.
      </figcaption>
    </figure>
  )
}
