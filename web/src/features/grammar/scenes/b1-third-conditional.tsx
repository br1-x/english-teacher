import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b1-third-conditional">
      <svg viewBox="0 0 360 200" role="img" aria-label="A cup crack appears and is undone: If I had been careful, I would not have broken it">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="180" y="20" textAnchor="middle" fontSize="14" fill="#f1f7fb">If I had been careful,</text>
        <path d="M118 62 L242 62 L226 150 L134 150 Z" fill="#17242a" stroke="#8aa0ab" strokeWidth="3" strokeLinejoin="round" />
        <path d="M242 78 Q274 94 242 124" fill="none" stroke="#8aa0ab" strokeWidth="6" />
        <polyline className="gs-b1-third-conditional-crack" points="166,62 176,88 164,104 180,128 170,150" fill="none" stroke="#ffb020" strokeWidth="3" strokeLinejoin="round" strokeDasharray="120" />
        <text x="180" y="186" textAnchor="middle" fontSize="15" fontWeight="700" fill="#58cc02">I would not have broken it.</text>
        <text className="gs-b1-third-conditional-lbl" x="180" y="186" textAnchor="middle" fontSize="15" fontWeight="700" fill="#ffb020">I had broken it.</text>
      </svg>
      <figcaption className="sr-only">Third conditional o‘tmishda bo‘lmagan voqea va uning xayoliy natijasini bildiradi.</figcaption>
    </figure>
  );
}
