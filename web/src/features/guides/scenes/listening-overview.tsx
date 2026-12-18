import './css/guides.css'

const cells = Array.from({ length: 40 }, (_, i) => i)

export default function Scene() {
  return (
    <figure className="gscene gs-listening-overview">
      <svg viewBox="0 0 320 180" role="img" aria-label="One listening pass, 40 questions, about 30 minutes. Bir marta eshitiladi, 40 savol">
        <rect x="16" y="14" width="288" height="152" rx="14" fill="#1f2c33" stroke="#37464f" strokeWidth="2" />
        <circle cx="64" cy="90" r="40" fill="#17222a" stroke="#37464f" strokeWidth="2" />
        <path d="M64 54v4M64 122v4M28 90h4M96 90h4" stroke="#8aa0ab" strokeWidth="2" strokeLinecap="round" />
        <line x1="64" y1="90" x2="64" y2="62" stroke="#f1f7fb" strokeWidth="3" strokeLinecap="round" className="gs-listening-overview-hand" style={{ transform: 'rotate(180deg)' }} />
        <circle cx="64" cy="90" r="4" fill="#58cc02" />
        <text x="64" y="152" textAnchor="middle" fill="#8aa0ab" fontSize={14} fontWeight={700}>30 min</text>
        {cells.map(i => (
          <rect
            key={i}
            x={136 + (i % 10) * 15}
            y={40 + Math.floor(i / 10) * 15}
            width="12"
            height="12"
            rx="3"
            fill="#58cc02"
            className="gs-listening-overview-cell"
            style={{ animationDelay: `${i * 0.12}s` }}
          />
        ))}
        <rect x="136" y="118" width="148" height="28" rx="14" fill="#17222a" stroke="#ffb020" strokeWidth="2" />
        <text x="210" y="137" textAnchor="middle" fill="#f1f7fb" fontSize={14} fontWeight={700}>Audio: once</text>
      </svg>
      <figcaption className="sr-only">
        Animatsiya: soat 30 daqiqani koʼrsatadi, 40 ta katakcha javoblar bilan birma-bir toʼladi, audio faqat bir marta eshitiladi.
      </figcaption>
    </figure>
  )
}
