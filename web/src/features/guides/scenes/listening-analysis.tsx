import './css/guides.css'

const chips = [
  { x: 28, w: 96, label: 'keyword', color: '#58cc02', delay: '0s' },
  { x: 130, w: 96, label: 'answer type', color: '#ffb020', delay: '0.9s' },
  { x: 232, w: 72, label: 'synonym', color: '#8aa0ab', delay: '1.8s' },
]

export default function Scene() {
  return (
    <figure className="gscene gs-listening-analysis">
      <svg viewBox="0 0 320 180" role="img" aria-label="Reading a question first, marking keywords and predicting the answer type. Savolni eshitishdan oldin tahlil qilish">
        <rect x="28" y="18" width="264" height="92" rx="14" fill="#1f2c33" stroke="#37464f" strokeWidth="2" />
        <rect x="40" y="30" width="224" height="24" rx="6" fill="#58cc02" opacity="0.28" className="gs-listening-analysis-hl" />
        <text x="48" y="48" fill="#f1f7fb" fontSize={14} fontWeight={700}>Where is the library?</text>
        <text x="48" y="78" fill="#ffb020" fontSize={14} fontWeight={700} className="gs-listening-analysis-note">Write ONE WORD.</text>
        <text x="48" y="102" fill="#8aa0ab" fontSize={14} fontWeight={700}>Predict before you hear</text>
        {chips.map(chip => (
          <g key={chip.label} className="gs-listening-analysis-chip" style={{ animationDelay: chip.delay }}>
            <rect x={chip.x} y="128" width={chip.w} height="28" rx="14" fill="#17222a" stroke={chip.color} strokeWidth="2" />
            <text x={chip.x + chip.w / 2} y="147" textAnchor="middle" fill="#f1f7fb" fontSize={14} fontWeight={700}>{chip.label}</text>
          </g>
        ))}
      </svg>
      <figcaption className="sr-only">
        Animatsiya: savol oldindan oʼqiladi, kalit soʼz ajratiladi, keyin javob turi va sinonim taxmin qilinadi.
      </figcaption>
    </figure>
  )
}
