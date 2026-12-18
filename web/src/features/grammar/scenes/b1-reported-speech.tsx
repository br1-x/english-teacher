import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b1-reported-speech">
      <svg viewBox="0 0 360 200" role="img" aria-label="A speech bubble with 'I am tired' passes to 'He said he was tired' with the tense moved back">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="180" y="34" textAnchor="middle" fontSize="15" fill="#8aa0ab">Zamon bir pog‘ona orqaga suriladi</text>
        <rect x="20" y="70" width="130" height="60" rx="14" fill="#37464f" />
        <text x="85" y="106" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">I <tspan fill="#ffb020">am</tspan> tired</text>
        <path d="M160 100 H200" stroke="#8aa0ab" strokeWidth="3" />
        <polygon points="198,94 208,100 198,106" fill="#8aa0ab" />
        <circle className="gs-b1-reported-speech-dot" cx="166" cy="100" r="5" fill="#ffb020" />
        <rect x="210" y="70" width="130" height="60" rx="14" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
        <text x="275" y="97" textAnchor="middle" fontSize="15" fontWeight="700" fill="#f1f7fb">He said he</text>
        <text x="275" y="118" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">was <tspan fill="#ffb020">tired</tspan></text>
        <text x="180" y="172" textAnchor="middle" fontSize="15" fill="#8aa0ab">am → was, is → was, will → would</text>
      </svg>
      <figcaption className="sr-only">Darak gapga o‘tganda zamon bir pog‘ona orqaga suriladi: am → was.</figcaption>
    </figure>
  );
}
