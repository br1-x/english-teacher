import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b2-determiners">
      <svg viewBox="0 0 360 200" role="img" aria-label="Rows: all four lit, both of two lit, neither with a cross. Determinerlar: all, both, neither.">
        <g className="gs-b2-determiners-row1">
          <rect x="16" y="14" width="328" height="50" rx="12" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <circle cx="48" cy="39" r="11" fill="#58cc02" />
          <circle cx="88" cy="39" r="11" fill="#58cc02" />
          <circle cx="128" cy="39" r="11" fill="#58cc02" />
          <circle cx="168" cy="39" r="11" fill="#58cc02" />
          <text x="250" y="45" textAnchor="middle" fontSize="16" fontWeight="700" fill="#58cc02">all</text>
        </g>
        <g className="gs-b2-determiners-row2">
          <rect x="16" y="76" width="328" height="50" rx="12" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <circle cx="48" cy="101" r="11" fill="#58cc02" />
          <circle cx="88" cy="101" r="11" fill="#58cc02" />
          <text x="250" y="107" textAnchor="middle" fontSize="16" fontWeight="700" fill="#58cc02">both</text>
        </g>
        <g className="gs-b2-determiners-row3">
          <rect x="16" y="138" width="328" height="50" rx="12" fill="#1f2c33" stroke="#ffb020" strokeWidth="2" />
          <circle cx="48" cy="163" r="11" fill="none" stroke="#ffb020" strokeWidth="2" />
          <circle cx="88" cy="163" r="11" fill="none" stroke="#ffb020" strokeWidth="2" />
          <text x="250" y="169" textAnchor="middle" fontSize="16" fontWeight="700" fill="#ffb020">neither</text>
        </g>
      </svg>
      <figcaption className="sr-only">Qatorlar: all hammasi, both ikkovi, neither ikkovidan hech biri. Har bir determiner o‘z sanog‘ini bildiradi.</figcaption>
    </figure>
  );
}
