import './css/guides.css'

export default function Scene() {
  return (
    <figure className="gscene gs-listening-section-2">
      <svg viewBox="0 0 320 180" role="img" aria-label="Following directions on a map to a labelled place. Xaritada yoʼnalish boʼyicha joyni topish">
        <rect x="16" y="14" width="288" height="152" rx="14" fill="#1f2c33" stroke="#37464f" strokeWidth="2" />
        <path d="M16 60H304M16 110H304M90 14V166M210 14V166" stroke="#2a3a42" strokeWidth="1" />
        <rect x="222" y="26" width="66" height="22" rx="6" fill="#17222a" stroke="#37464f" strokeWidth="1.5" />
        <text x="255" y="42" textAnchor="middle" fill="#8aa0ab" fontSize={14} fontWeight={700}>park</text>
        <path d="M40 130C90 130 90 60 150 60S230 40 280 70" fill="none" stroke="#8aa0ab" strokeWidth="3" strokeLinecap="round" className="gs-listening-section-2-route" />
        <circle cx="40" cy="130" r="6" fill="#f1f7fb" />
        <circle cx="150" cy="60" r="6" fill="#f1f7fb" />
        <circle cx="280" cy="70" r="6" fill="#58cc02" />
        <text x="40" y="156" textAnchor="middle" fill="#f1f7fb" fontSize={14} fontWeight={700}>start</text>
        <text x="150" y="44" textAnchor="middle" fill="#f1f7fb" fontSize={14} fontWeight={700}>cafe</text>
        <g className="gs-listening-section-2-pin" style={{ transform: 'translate(280px, 70px)' }}>
          <path d="M0 0C-7-9-10-15-10-22A10 10 0 1 1 10-22C10-15 7-9 0 0Z" fill="#ffb020" />
          <circle cx="0" cy="-22" r="3.5" fill="#1f2c33" />
        </g>
      </svg>
      <figcaption className="sr-only">
        Animatsiya: nuqta xarita boʼylab yoʼnalish boʼyicha harakatlanadi va manzilga yetib boradi.
      </figcaption>
    </figure>
  )
}
