import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b2-past-perfect-continuous">
      <svg viewBox="0 0 360 200" role="img" aria-label="A flow of time dots ends at the bus arrival in the past: I had been waiting for 2 hours before the bus came">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="180" y="40" textAnchor="middle" fontSize="15" fontWeight="700" fill="#f1f7fb">I had been waiting for 2 hours</text>
        <clipPath id="gs-b2-past-perfect-continuous-clip"><rect x="20" y="110" width="250" height="40" /></clipPath>
        <rect x="20" y="110" width="250" height="40" rx="6" fill="#17242a" />
        <g clipPath="url(#gs-b2-past-perfect-continuous-clip)">
        <g className="gs-b2-past-perfect-continuous-flow">
        <circle cx="30" cy="130" r="5" fill="#58cc02" />
        <circle cx="60" cy="130" r="5" fill="#58cc02" />
        <circle cx="90" cy="130" r="5" fill="#58cc02" />
        <circle cx="120" cy="130" r="5" fill="#58cc02" />
        <circle cx="150" cy="130" r="5" fill="#58cc02" />
        <circle cx="180" cy="130" r="5" fill="#58cc02" />
        <circle cx="210" cy="130" r="5" fill="#58cc02" />
        <circle cx="240" cy="130" r="5" fill="#58cc02" />
        <circle cx="270" cy="130" r="5" fill="#58cc02" />
        <circle cx="-30" cy="130" r="5" fill="#58cc02" />
        </g>
        </g>
        <line x1="20" y1="150" x2="340" y2="150" stroke="#8aa0ab" strokeWidth="2" />
        <line x1="270" y1="88" x2="270" y2="150" stroke="#ffb020" strokeWidth="3" />
        <text x="270" y="82" textAnchor="middle" fontSize="15" fontWeight="700" fill="#ffb020">bus came</text>
        <text x="24" y="174" fontSize="14" fill="#8aa0ab">2 soat oldin</text>
        <text x="180" y="190" textAnchor="middle" fontSize="14" fill="#8aa0ab">had been + V-ing: davomiylik, o‘tmishda tugagan</text>
      </svg>
      <figcaption className="sr-only">Past Perfect Continuous o‘tmishdagi ikki voqea orasida davom etgan harakatni bildiradi.</figcaption>
    </figure>
  );
}
