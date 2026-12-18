import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-c1-nominalisation">
      <svg viewBox="0 0 360 200" role="img" aria-label="The verb decide turns into the noun decision. Verbs become nouns in academic writing. Fe'l ot bo‘ladi.">
        <g className="gs-c1-nominalisation-verb">
          <rect x="40" y="70" width="280" height="56" rx="28" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <text x="180" y="105" textAnchor="middle" fontSize="22" fontWeight="700" fill="#58cc02">decide</text>
          <text x="180" y="150" textAnchor="middle" fontSize="15" fill="#8aa0ab">verb: they decide</text>
        </g>
        <g className="gs-c1-nominalisation-noun">
          <rect x="40" y="70" width="280" height="56" rx="8" fill="#1f2c33" stroke="#ffb020" strokeWidth="2" />
          <text x="180" y="105" textAnchor="middle" fontSize="22" fontWeight="700" fill="#ffb020">decision</text>
          <text x="180" y="150" textAnchor="middle" fontSize="15" fill="#8aa0ab">noun: the decision was made</text>
        </g>
        <text x="180" y="40" textAnchor="middle" fontSize="15" fill="#8aa0ab">-ion, -ment, -ness turn a verb into a noun</text>
      </svg>
      <figcaption className="sr-only">Fe‘l (decide) ot (decision) shaklga o‘tadi. Akademik matnda ot shakli ko‘p ishlatiladi.</figcaption>
    </figure>
  );
}
