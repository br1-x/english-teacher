import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b1-future-perfect">
      <svg viewBox="0 0 360 200" role="img" aria-label="A glass fills up to the full line by 6 PM, then a check mark appears: finished by a deadline">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="180" y="24" textAnchor="middle" fontSize="15" fontWeight="700" fill="#f1f7fb">By 6 PM, I will have finished.</text>
        <rect x="60" y="44" width="90" height="120" rx="10" fill="none" stroke="#8aa0ab" strokeWidth="3" />
        <rect className="gs-b1-future-perfect-fill" x="64" y="48" width="82" height="112" rx="5" fill="#58cc02" opacity="0.8" />
        <line x1="160" y1="48" x2="330" y2="48" stroke="#ffb020" strokeWidth="2" strokeDasharray="6 4" />
        <text x="330" y="42" textAnchor="end" fontSize="15" fontWeight="700" fill="#ffb020">6 PM</text>
        <g className="gs-b1-future-perfect-check">
        <circle cx="250" cy="110" r="22" fill="#58cc02" />
        <polyline points="240,110 248,119 262,101" fill="none" stroke="#0f1a1e" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        </g>
        <text x="250" y="160" textAnchor="middle" fontSize="15" fill="#8aa0ab">tugatilgan ish</text>
        <text x="105" y="182" textAnchor="middle" fontSize="15" fill="#8aa0ab">bajarilish</text>
      </svg>
      <figcaption className="sr-only">Future Perfect kelajakdagi belgilangan vaqtgacha tugallanadigan ishni bildiradi.</figcaption>
    </figure>
  );
}
