import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b1-past-perfect">
      <svg viewBox="0 0 360 200" role="img" aria-label="Earlier event 'had left' appears first, then 'arrived', with an arrow from earlier to later">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="180" y="36" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">When I arrived, she had left.</text>
        <line x1="30" y1="120" x2="330" y2="120" stroke="#8aa0ab" strokeWidth="3" />
        <g className="gs-b1-past-perfect-ea">
        <circle cx="110" cy="120" r="10" fill="#ffb020" />
        <text x="110" y="92" textAnchor="middle" fontSize="16" fontWeight="700" fill="#ffb020">had left</text>
        <text x="110" y="152" textAnchor="middle" fontSize="15" fill="#8aa0ab">1-chi</text>
        </g>
        <g className="gs-b1-past-perfect-eb">
        <circle cx="260" cy="120" r="10" fill="#58cc02" />
        <text x="260" y="92" textAnchor="middle" fontSize="16" fontWeight="700" fill="#58cc02">arrived</text>
        <text x="260" y="152" textAnchor="middle" fontSize="15" fill="#8aa0ab">2-chi</text>
        </g>
        <path className="gs-b1-past-perfect-arr" d="M124 120 L244 120" stroke="#8aa0ab" strokeWidth="3" strokeDasharray="120" />
        <polygon className="gs-b1-past-perfect-tip" points="244,114 256,120 244,126" fill="#8aa0ab" />
        <text x="180" y="182" textAnchor="middle" fontSize="15" fill="#8aa0ab">had + V3 = oldingi harakat</text>
      </svg>
      <figcaption className="sr-only">Past Perfect oldin sodir bo‘lgan o‘tmish harakatni bildiradi: had left, keyin arrived.</figcaption>
    </figure>
  );
}
