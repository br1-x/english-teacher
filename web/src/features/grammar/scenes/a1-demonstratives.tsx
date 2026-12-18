import './css/d1.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a1-demonstratives">
      <svg viewBox="0 0 320 200" role="img" aria-label="This and these are near the speaker, that and those are far away. Pills light up in turn.">
        <text x="80" y="34" textAnchor="middle" fontSize="15" fill="#8aa0ab">yaqin</text>
        <text x="240" y="34" textAnchor="middle" fontSize="15" fill="#8aa0ab">uzoq</text>
        <line x1="160" y1="46" x2="160" y2="170" stroke="#37464f" strokeWidth="2" strokeDasharray="6 6" />
        <g className="gs-a1-demonstratives-show" style={{ animationDelay: '0s' }}>
          <rect x="20" y="56" width="120" height="36" rx="18" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <text x="80" y="74" textAnchor="middle" dominantBaseline="middle" fontSize="18" fill="#f1f7fb">this</text>
        </g>
        <g className="gs-a1-demonstratives-show" style={{ animationDelay: '1.2s' }}>
          <rect x="20" y="110" width="120" height="36" rx="18" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <text x="80" y="128" textAnchor="middle" dominantBaseline="middle" fontSize="18" fill="#f1f7fb">these</text>
        </g>
        <g className="gs-a1-demonstratives-show" style={{ animationDelay: '2.8s' }}>
          <rect x="180" y="56" width="120" height="36" rx="18" fill="#1f2c33" stroke="#ffb020" strokeWidth="2" />
          <text x="240" y="74" textAnchor="middle" dominantBaseline="middle" fontSize="18" fill="#f1f7fb">that</text>
        </g>
        <g className="gs-a1-demonstratives-show" style={{ animationDelay: '4s' }}>
          <rect x="180" y="110" width="120" height="36" rx="18" fill="#1f2c33" stroke="#ffb020" strokeWidth="2" />
          <text x="240" y="128" textAnchor="middle" dominantBaseline="middle" fontSize="18" fill="#f1f7fb">those</text>
        </g>
        <text x="160" y="184" textAnchor="middle" fontSize="14" fill="#8aa0ab">yaqin: this/these · uzoq: that/those</text>
      </svg>
      <figcaption className="sr-only">
        This va these yaqindagi, that va those uzoqdagi narsalar uchun ishlatiladi; these va those ko‘plik shakllari.
      </figcaption>
    </figure>
  );
}
