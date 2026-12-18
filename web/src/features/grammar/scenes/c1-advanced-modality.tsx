import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-c1-advanced-modality">
      <svg viewBox="0 0 360 200" role="img" aria-label="A certainty gauge: a needle swings from might (weak) to must (strong). Modal ehtimollik darajasi.">
        <path d="M50 170 A 130 130 0 0 1 310 170" fill="none" stroke="#37464f" strokeWidth="8" strokeLinecap="round" />
        <text x="44" y="192" textAnchor="middle" fontSize="15" fill="#8aa0ab">might</text>
        <text x="180" y="70" textAnchor="middle" fontSize="15" fill="#8aa0ab">should</text>
        <text x="316" y="192" textAnchor="middle" fontSize="15" fontWeight="700" fill="#58cc02">must</text>
        <text x="120" y="92" textAnchor="middle" fontSize="14" fill="#8aa0ab">could</text>
        <text x="244" y="92" textAnchor="middle" fontSize="14" fill="#8aa0ab">will</text>

        <g className="gs-c1-advanced-modality-needle">
          <line x1="180" y1="170" x2="180" y2="62" stroke="#ffb020" strokeWidth="4" strokeLinecap="round" />
        </g>
        <circle cx="180" cy="170" r="9" fill="#ffb020" />
        <text x="180" y="196" textAnchor="middle" fontSize="14" fill="#f1f7fb">certainty</text>
      </svg>
      <figcaption className="sr-only">Ignali ehtimol darajasi: might kuchsiz, must kuchli. Modal fe‘llar ehtimollik darajasini ko‘rsatadi.</figcaption>
    </figure>
  );
}
