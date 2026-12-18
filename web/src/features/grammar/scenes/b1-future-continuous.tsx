import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b1-future-continuous">
      <svg viewBox="0 0 360 200" role="img" aria-label="A train passes the 9 PM marker while I am working: a future action in progress at a time">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="180" y="30" textAnchor="middle" fontSize="15" fontWeight="700" fill="#f1f7fb">At 9 PM tomorrow I will be working.</text>
        <line x1="20" y1="130" x2="340" y2="130" stroke="#8aa0ab" strokeWidth="4" strokeLinecap="round" />
        <line x1="250" y1="58" x2="250" y2="128" stroke="#ffb020" strokeWidth="2" strokeDasharray="5 4" />
        <text x="250" y="54" textAnchor="middle" fontSize="15" fontWeight="700" fill="#ffb020">9 PM</text>
        <g className="gs-b1-future-continuous-train">
        <rect x="20" y="96" width="84" height="32" rx="8" fill="#37464f" stroke="#58cc02" strokeWidth="2" />
        <text x="62" y="118" textAnchor="middle" fontSize="15" fontWeight="700" fill="#f1f7fb">working</text>
        <circle cx="40" cy="132" r="5" fill="#8aa0ab" />
        <circle cx="84" cy="132" r="5" fill="#8aa0ab" />
        </g>
        <text x="180" y="172" textAnchor="middle" fontSize="15" fill="#8aa0ab">Kelajakda shu vaqtda davom etadigan ish</text>
      </svg>
      <figcaption className="sr-only">Future Continuous kelajakdagi aniq vaqtda davom etayotgan ishni bildiradi.</figcaption>
    </figure>
  );
}
