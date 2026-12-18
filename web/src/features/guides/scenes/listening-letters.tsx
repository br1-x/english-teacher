import './css/guides.css'

const tiles = ['E', 'M', 'A', 'I', 'L', '@']

export default function Scene() {
  return (
    <figure className="gscene gs-listening-letters">
      <svg viewBox="0 0 320 180" role="img" aria-label="Spelling an email address letter by letter, with confusable letters. Email harf-harf yoziladi">
        <rect x="12" y="18" width="296" height="146" rx="14" fill="#1f2c33" stroke="#37464f" strokeWidth="2" />
        {tiles.map((letter, i) => (
          <g key={letter + i} className="gs-listening-letters-tile" style={{ animationDelay: `${i * 0.6}s` }}>
            <rect x={20 + i * 50} y="36" width="40" height="48" rx="9" fill="#17222a" stroke={letter === '@' ? '#58cc02' : '#37464f'} strokeWidth="2" />
            <text x={40 + i * 50} y="68" textAnchor="middle" fill="#f1f7fb" fontSize={22} fontWeight={800}>{letter}</text>
          </g>
        ))}
        <g className="gs-listening-letters-pill">
          <rect x="20" y="108" width="110" height="28" rx="14" fill="#17222a" stroke="#58cc02" strokeWidth="2" />
          <text x="75" y="127" textAnchor="middle" fill="#f1f7fb" fontSize={14} fontWeight={700}>double L</text>
        </g>
        <g className="gs-listening-letters-pill" style={{ animationDelay: '0.5s' }}>
          <rect x="150" y="108" width="150" height="28" rx="14" fill="#17222a" stroke="#ffb020" strokeWidth="2" />
          <text x="225" y="127" textAnchor="middle" fill="#f1f7fb" fontSize={14} fontWeight={700}>b or d?</text>
        </g>
        <text x="160" y="160" textAnchor="middle" fill="#8aa0ab" fontSize={14} fontWeight={700}>say it, then write it</text>
      </svg>
      <figcaption className="sr-only">
        Animatsiya: email harf-harf yoziladi, double va oʼxshash harflar (b yoki d) alohida koʼrsatiladi.
      </figcaption>
    </figure>
  )
}
