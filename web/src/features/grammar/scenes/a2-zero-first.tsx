import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a2-zero-first">
      <svg viewBox="0 0 360 200" role="img" aria-label="Top: zero conditional, a switch that always lights the lamp. Bottom: first conditional, a fork in the road to stay home">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="180" y="24" textAnchor="middle" fontSize="15" fontWeight="700" fill="#58cc02">Zero: If you heat ice, it melts.</text>
        <rect x="30" y="38" width="70" height="26" rx="8" fill="#37464f" />
        <text x="65" y="56" textAnchor="middle" fontSize="15" fill="#f1f7fb">heat</text>
        <path d="M106 51 H140" stroke="#8aa0ab" strokeWidth="2" />
        <polygon points="140,46 148,51 140,56" fill="#8aa0ab" />
        <rect x="150" y="38" width="90" height="26" rx="8" fill="#37464f" />
        <text x="195" y="56" textAnchor="middle" fontSize="15" fill="#58cc02">melts</text>
        <circle className="gs-a2-zero-first-dot" cx="36" cy="51" r="5" fill="#58cc02" />
        <line x1="20" y1="100" x2="340" y2="100" stroke="#37464f" strokeWidth="2" strokeDasharray="5 5" />
        <text x="20" y="120" fontSize="15" fontWeight="700" fill="#ffb020">First: If it rains, we’ll stay home.</text>
        <path d="M30 190 L110 162 L300 140" fill="none" stroke="#37464f" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M110 162 L300 188" fill="none" stroke="#37464f" strokeWidth="9" strokeLinecap="round" />
        <text x="306" y="136" textAnchor="end" fontSize="14" fill="#ffb020">home</text>
        <text x="306" y="186" textAnchor="end" fontSize="14" fill="#8aa0ab">go out</text>
        <circle className="gs-a2-zero-first-car" cx="30" cy="190" r="6" fill="#ffb020" />
      </svg>
      <figcaption className="sr-only">Zero conditional doimiy haqiqatni, first conditional real kelajak shartini bildiradi.</figcaption>
    </figure>
  );
}
