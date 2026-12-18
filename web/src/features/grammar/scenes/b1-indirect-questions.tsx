import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b1-indirect-questions">
      <svg viewBox="0 0 360 200" role="img" aria-label="Tiles move: 'is' slides to the end inside a polite wrapper: Could you tell me where the station is?">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <rect x="20" y="40" width="320" height="52" rx="14" fill="#1f2c33" stroke="#8aa0ab" strokeWidth="2" />
        <text x="36" y="72" fontSize="15" fill="#8aa0ab">Could you tell me</text>
        <g>
        <rect x="40" y="104" width="70" height="30" rx="8" fill="#37464f" />
        <text x="75" y="124" textAnchor="middle" fontSize="15" fontWeight="700" fill="#f1f7fb">where</text>
        </g>
        <g className="gs-b1-indirect-questions-st">
        <rect x="120" y="104" width="120" height="30" rx="8" fill="#37464f" />
        <text x="180" y="124" textAnchor="middle" fontSize="15" fontWeight="700" fill="#f1f7fb">the station</text>
        </g>
        <g className="gs-b1-indirect-questions-is">
        <rect x="250" y="104" width="40" height="30" rx="8" fill="#58cc02" />
        <text x="270" y="124" textAnchor="middle" fontSize="15" fontWeight="700" fill="#0f1a1e">is</text>
        </g>
        <text x="180" y="166" textAnchor="middle" fontSize="15" fill="#8aa0ab">So‘roq gapga aylanganda fe’l ega orqasiga o‘tadi</text>
        <text x="180" y="188" textAnchor="middle" fontSize="14" fill="#8aa0ab">where is the station → where the station is</text>
      </svg>
      <figcaption className="sr-only">Indirect question odatiy so‘roq bo‘lib, so‘z tartibi darak gapdagidek bo‘ladi.</figcaption>
    </figure>
  );
}
