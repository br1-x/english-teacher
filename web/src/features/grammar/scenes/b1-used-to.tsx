import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b1-used-to">
      <svg viewBox="0 0 360 200" role="img" aria-label="Seven days in the past each lit as a habit, with a rewinding arrow: used to">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="180" y="40" textAnchor="middle" fontSize="22" fontWeight="700" fill="#58cc02">used to</text>
        <rect className="gs-b1-used-to-d" x="34" y="62" width="30" height="30" rx="6" fill="#37464f" data-i="0" />
        <rect className="gs-b1-used-to-d" x="76" y="62" width="30" height="30" rx="6" fill="#37464f" data-i="1" />
        <rect className="gs-b1-used-to-d" x="118" y="62" width="30" height="30" rx="6" fill="#37464f" data-i="2" />
        <rect className="gs-b1-used-to-d" x="160" y="62" width="30" height="30" rx="6" fill="#37464f" data-i="3" />
        <rect className="gs-b1-used-to-d" x="202" y="62" width="30" height="30" rx="6" fill="#37464f" data-i="4" />
        <rect className="gs-b1-used-to-d" x="244" y="62" width="30" height="30" rx="6" fill="#37464f" data-i="5" />
        <rect className="gs-b1-used-to-d" x="286" y="62" width="30" height="30" rx="6" fill="#37464f" data-i="6" />
        <text x="180" y="116" textAnchor="middle" fontSize="15" fill="#8aa0ab">har kuni (o‘tmishda)</text>
        <g className="gs-b1-used-to-rew">
        <path d="M322 150 A 14 14 0 1 0 336 164" fill="none" stroke="#8aa0ab" strokeWidth="3" strokeLinecap="round" />
        <polygon points="318,140 326,152 314,156" fill="#8aa0ab" />
        </g>
        <text x="180" y="170" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">I used to play football.</text>
        <text x="180" y="190" textAnchor="middle" fontSize="14" fill="#8aa0ab">Hozir yo‘q: would ham shu ma’noda</text>
      </svg>
      <figcaption className="sr-only">Used to o‘tmishdagi odatni bildiradi, hozir bu odat yo‘q.</figcaption>
    </figure>
  );
}
