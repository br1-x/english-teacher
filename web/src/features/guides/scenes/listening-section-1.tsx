import './css/guides.css'

const letters = ['S', 'M', 'I', 'T', 'H']

export default function Scene() {
  return (
    <figure className="gscene gs-listening-section-1">
      <svg viewBox="0 0 320 180" role="img" aria-label="Spelling a name letter by letter as the speaker dictates. Ism harf-harf yoziladi">
        <rect x="70" y="24" width="236" height="132" rx="14" fill="#1f2c33" stroke="#37464f" strokeWidth="2" />
        <text x="88" y="50" fill="#8aa0ab" fontSize={14} fontWeight={700}>Surname</text>
        {letters.map((letter, i) => (
          <g key={letter} className="gs-listening-section-1-letter" style={{ animationDelay: `${i * 0.8}s` }}>
            <rect x={88 + i * 32} y="66" width="26" height="34" rx="6" fill="#17222a" stroke="#37464f" strokeWidth="2" />
            <text x={101 + i * 32} y="90" textAnchor="middle" fill="#f1f7fb" fontSize={18} fontWeight={800}>{letter}</text>
          </g>
        ))}
        <g className="gs-listening-section-1-ok" opacity="1">
          <circle cx="262" cy="130" r="16" fill="#58cc02" />
          <path d="M254 130l6 6 10-11" fill="none" stroke="#0b1a10" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <text x="88" y="134" fill="#8aa0ab" fontSize={14} fontWeight={700}>Spelled</text>
        <g>
          <circle cx="34" cy="90" r="14" fill="#1f2c33" stroke="#37464f" strokeWidth="2" />
          <path d="M30 86h-2v8h2l5 4V82l-5 4z" fill="#f1f7fb" />
          <path d="M46 84q4 6 0 12" fill="none" stroke="#ffb020" strokeWidth="2.5" strokeLinecap="round" className="gs-listening-section-1-wave" />
          <path d="M51 80q7 10 0 20" fill="none" stroke="#ffb020" strokeWidth="2.5" strokeLinecap="round" className="gs-listening-section-1-wave" style={{ animationDelay: '0.4s' }} />
        </g>
      </svg>
      <figcaption className="sr-only">
        Animatsiya: ogʼzaki diktovka paytida ism formadagi katakchalarga harf-harf yoziladi, oxirida yashil belgi chiqadi.
      </figcaption>
    </figure>
  )
}
