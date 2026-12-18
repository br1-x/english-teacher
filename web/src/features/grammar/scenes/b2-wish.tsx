import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b2-wish">
      <svg viewBox="0 0 360 200" role="img" aria-label="Reality card: I am busy. Wish card: I wish I were free. Istak: hozirgi holatdan farqli xayol.">
        <rect x="20" y="50" width="130" height="100" rx="14" fill="#1f2c33" stroke="#ffb020" strokeWidth="2" />
        <text x="85" y="82" textAnchor="middle" fontSize="13" fill="#8aa0ab">REALITY</text>
        <text x="85" y="108" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">I am</text>
        <text x="85" y="130" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">busy</text>

        <path d="M155 100 L200 100" stroke="#8aa0ab" strokeWidth="3" strokeDasharray="6 6" className="gs-b2-wish-arrow" />
        <path d="M193 92 L203 100 L193 108" stroke="#8aa0ab" strokeWidth="3" fill="none" />

        <g className="gs-b2-wish-right">
          <rect x="210" y="50" width="130" height="100" rx="14" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" strokeDasharray="8 6" />
          <text x="275" y="82" textAnchor="middle" fontSize="13" fill="#8aa0ab">WISH</text>
          <text x="275" y="108" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">I were</text>
          <text x="275" y="130" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">free</text>
        </g>

        <text x="180" y="184" textAnchor="middle" fontSize="15" fill="#58cc02">I wish / if only + past</text>
      </svg>
      <figcaption className="sr-only">Hozirgi haqiqat qattiq chizilgan, orzu esa punktir kartochkada. I wish va if only dan keyin o‘tgan zamon ishlatiladi.</figcaption>
    </figure>
  );
}
