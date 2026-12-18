import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a2-present-perfect">
      <svg viewBox="0 0 360 200" role="img" aria-label="Timeline: a past experience (Paris) connected by an arc to now">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="180" y="34" textAnchor="middle" fontSize="18" fontWeight="700" fill="#f1f7fb">I have visited Paris.</text>
        <line x1="30" y1="130" x2="330" y2="130" stroke="#8aa0ab" strokeWidth="3" />
        <text x="34" y="160" fontSize="15" fill="#8aa0ab">past</text>
        <line x1="300" y1="108" x2="300" y2="130" stroke="#58cc02" strokeWidth="4" />
        <text x="300" y="100" textAnchor="middle" fontSize="15" fontWeight="700" fill="#58cc02">now</text>
        <circle cx="110" cy="130" r="7" fill="#ffb020" />
        <text x="110" y="156" textAnchor="middle" fontSize="15" fill="#ffb020">Paris</text>
        <path className="gs-a2-present-perfect-arc" d="M110 124 Q205 50 296 124" fill="none" stroke="#58cc02" strokeWidth="3" strokeDasharray="260" />
        <text x="180" y="186" textAnchor="middle" fontSize="15" fill="#8aa0ab">have + V3: tajriba, hozirgacha ta’sir</text>
      </svg>
      <figcaption className="sr-only">O‘tmishda sodir bo‘lgan, lekin hozirgi natijaga ta’sir qiladigan harakat: have + V3.</figcaption>
    </figure>
  );
}
