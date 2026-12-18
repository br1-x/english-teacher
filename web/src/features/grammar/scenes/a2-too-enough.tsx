import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a2-too-enough">
      <svg viewBox="0 0 360 200" role="img" aria-label="Too big: bar overflows the box; big enough: bar fits exactly">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="30" y="50" fontSize="16" fontWeight="700" fill="#ffb020">too big</text>
        <rect x="30" y="60" width="260" height="26" rx="6" fill="none" stroke="#8aa0ab" strokeWidth="2" strokeDasharray="5 4" />
        <rect className="gs-a2-too-enough-b1" x="30" y="60" width="300" height="26" rx="6" fill="#ffb020" />
        <text x="30" y="120" fontSize="16" fontWeight="700" fill="#58cc02">big enough</text>
        <rect x="30" y="130" width="260" height="26" rx="6" fill="none" stroke="#8aa0ab" strokeWidth="2" strokeDasharray="5 4" />
        <rect className="gs-a2-too-enough-b2" x="30" y="130" width="260" height="26" rx="6" fill="#58cc02" />
        <text x="180" y="182" textAnchor="middle" fontSize="15" fill="#8aa0ab">too + sifat = ortiqcha  |  sifat + enough = yetarli</text>
      </svg>
      <figcaption className="sr-only">Too ortiqcha (noqulay) degani, enough esa yetarli degan ma’noni bildiradi.</figcaption>
    </figure>
  );
}
