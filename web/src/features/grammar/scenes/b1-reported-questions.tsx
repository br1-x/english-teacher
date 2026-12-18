import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b1-reported-questions">
      <svg viewBox="0 0 360 200" role="img" aria-label="A question card flips into a reported statement: Where do you live? becomes She asked where I lived">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="180" y="34" textAnchor="middle" fontSize="15" fill="#8aa0ab">Savol → darak gap</text>
        <g className="gs-b1-reported-questions-qa">
        <rect x="20" y="60" width="320" height="56" rx="12" fill="#37464f" />
        <text x="180" y="94" textAnchor="middle" fontSize="19" fontWeight="700" fill="#ffb020">Where do you live?</text>
        </g>
        <g className="gs-b1-reported-questions-qb">
        <rect x="20" y="60" width="320" height="56" rx="12" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
        <text x="180" y="94" textAnchor="middle" fontSize="19" fontWeight="700" fill="#58cc02">She asked where I lived.</text>
        </g>
        <rect x="50" y="134" width="120" height="28" rx="14" fill="#1f2c33" stroke="#8aa0ab" />
        <text x="110" y="153" textAnchor="middle" fontSize="14" fill="#f1f7fb">asked + if/wh</text>
        <rect x="190" y="134" width="130" height="28" rx="14" fill="#1f2c33" stroke="#8aa0ab" />
        <text x="255" y="153" textAnchor="middle" fontSize="14" fill="#f1f7fb">told + to + V</text>
        <text x="180" y="186" textAnchor="middle" fontSize="15" fill="#8aa0ab">Buyruq: Close the door → He told me to close it.</text>
      </svg>
      <figcaption className="sr-only">Savol gapi darak gapga aylanadi: Where do you live? → She asked where I lived.</figcaption>
    </figure>
  );
}
