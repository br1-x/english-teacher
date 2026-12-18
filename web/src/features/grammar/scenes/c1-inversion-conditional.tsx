import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-c1-inversion-conditional">
      <svg viewBox="0 0 360 200" role="img" aria-label="If I had known fades; had moves to the front: Had I known. Shart inversiyasi.">
        <text x="180" y="34" textAnchor="middle" fontSize="15" fill="#8aa0ab">If I had known → Had I known</text>

        <g className="gs-c1-inversion-conditional-if">
          <rect x="20" y="70" width="70" height="44" rx="10" fill="#1f2c33" stroke="#37464f" />
          <text x="55" y="98" textAnchor="middle" fontSize="16" fontWeight="700" fill="#8aa0ab">If</text>
        </g>

        <g className="gs-c1-inversion-conditional-had">
          <rect x="20" y="70" width="70" height="44" rx="10" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <text x="55" y="98" textAnchor="middle" fontSize="16" fontWeight="700" fill="#58cc02">Had</text>
        </g>

        <rect x="100" y="70" width="70" height="44" rx="10" fill="#1f2c33" stroke="#37464f" />
        <text x="135" y="98" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">I</text>

        <g className="gs-c1-inversion-conditional-known">
          <rect x="180" y="70" width="90" height="44" rx="10" fill="#1f2c33" stroke="#37464f" />
          <text x="225" y="98" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">known</text>
        </g>

        <text x="180" y="150" textAnchor="middle" fontSize="15" fill="#8aa0ab">had / were / should moved before the subject</text>
      </svg>
      <figcaption className="sr-only">If bo‘lmagan holda had gap boshiga chiqadi: Had I known. Were va should ham shunday ishlatiladi.</figcaption>
    </figure>
  );
}
