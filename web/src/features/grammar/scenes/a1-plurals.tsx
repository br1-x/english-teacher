import './css/d1.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a1-plurals">
      <svg viewBox="0 0 320 200" role="img" aria-label="Stacking blocks: one cat, then two cats with a plus s tag, then the plural cats.">
        <g className="gs-a1-plurals-show" style={{ animationDelay: '0s' }}>
          <rect x="24" y="36" width="96" height="38" rx="8" fill="#1f2c33" stroke="#37464f" />
          <text x="72" y="60" textAnchor="middle" dominantBaseline="middle" fontSize="18" fill="#f1f7fb">cat</text>
          <text x="136" y="60" dominantBaseline="middle" fontSize="15" fill="#8aa0ab">1 ta</text>
        </g>
        <g className="gs-a1-plurals-show" style={{ animationDelay: '1.5s' }}>
          <rect x="24" y="92" width="96" height="38" rx="8" fill="#1f2c33" stroke="#37464f" />
          <text x="72" y="116" textAnchor="middle" dominantBaseline="middle" fontSize="18" fill="#f1f7fb">cat</text>
          <rect x="140" y="92" width="96" height="38" rx="8" fill="#1f2c33" stroke="#37464f" />
          <text x="188" y="116" textAnchor="middle" dominantBaseline="middle" fontSize="18" fill="#f1f7fb">cat</text>
        </g>
        <g className="gs-a1-plurals-show" style={{ animationDelay: '2.5s' }}>
          <rect x="250" y="96" width="56" height="30" rx="15" fill="#1f2c33" stroke="#ffb020" strokeWidth="2" />
          <text x="278" y="112" textAnchor="middle" dominantBaseline="middle" fontSize="16" fontWeight="700" fill="#ffb020">+s</text>
        </g>
        <g className="gs-a1-plurals-show" style={{ animationDelay: '3.5s' }}>
          <rect x="24" y="148" width="212" height="38" rx="8" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <text x="130" y="167" textAnchor="middle" dominantBaseline="middle" fontSize="18" fontWeight="700" fill="#58cc02">cats</text>
        </g>
      </svg>
      <figcaption className="sr-only">
        Birlik otga -s qo‘shilsa ko‘plik bo‘ladi: bitta cat, ikkita cat va cats.
      </figcaption>
    </figure>
  );
}
