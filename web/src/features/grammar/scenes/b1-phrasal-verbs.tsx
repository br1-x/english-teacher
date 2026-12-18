import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b1-phrasal-verbs">
      <svg viewBox="0 0 360 200" role="img" aria-label="Verb and particle snap together: give up. In turn the light off the particle moves to the end">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="180" y="28" textAnchor="middle" fontSize="15" fill="#8aa0ab">Phrasal verb = fe’l + zarracha</text>
        <rect x="60" y="44" width="90" height="36" rx="8" fill="#37464f" />
        <text x="105" y="68" textAnchor="middle" fontSize="18" fontWeight="700" fill="#f1f7fb">give</text>
        <g className="gs-b1-phrasal-verbs-up">
        <rect x="150" y="44" width="60" height="36" rx="8" fill="#58cc02" />
        <text x="180" y="68" textAnchor="middle" fontSize="18" fontWeight="700" fill="#0f1a1e">up</text>
        </g>
        <text x="180" y="100" textAnchor="middle" fontSize="15" fill="#8aa0ab">give up = voz kechmoq</text>
        <rect x="30" y="120" width="70" height="34" rx="8" fill="#37464f" />
        <text x="65" y="143" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">turn</text>
        <rect x="110" y="120" width="100" height="34" rx="8" fill="#37464f" />
        <text x="160" y="143" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">the light</text>
        <g className="gs-b1-phrasal-verbs-off">
        <rect x="220" y="120" width="60" height="34" rx="8" fill="#58cc02" />
        <text x="250" y="143" textAnchor="middle" fontSize="16" fontWeight="700" fill="#0f1a1e">off</text>
        </g>
        <text x="180" y="184" textAnchor="middle" fontSize="15" fill="#8aa0ab">turn the light off = turn it off</text>
      </svg>
      <figcaption className="sr-only">Phrasal verb fe’l va zarrachadan iborat; ba’zilarida ob’ekt ikki qismning orasiga kiradi.</figcaption>
    </figure>
  );
}
