import './css/d1.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a2-superlatives">
      <svg viewBox="0 0 320 200" role="img" aria-label="A podium: tall, taller, then the tallest bar in green. Bars grow in turn. Superlative: the tallest.">
        <text x="160" y="26" textAnchor="middle" fontSize="14" fill="#8aa0ab">tall → taller → the tallest</text>
        <line x1="20" y1="170" x2="300" y2="170" stroke="#37464f" strokeWidth="3" strokeLinecap="round" />
        <rect className="gs-a2-superlatives-grow" x="30" y="120" width="70" height="50" rx="6" fill="#37464f" style={{ animationDelay: '0s' }} />
        <rect className="gs-a2-superlatives-grow" x="125" y="90" width="70" height="80" rx="6" fill="#8aa0ab" style={{ animationDelay: '0.8s' }} />
        <rect className="gs-a2-superlatives-grow" x="220" y="60" width="70" height="110" rx="6" fill="#58cc02" style={{ animationDelay: '1.6s' }} />
        <text x="65" y="190" textAnchor="middle" fontSize="14" fill="#8aa0ab">tall</text>
        <text x="160" y="190" textAnchor="middle" fontSize="14" fill="#8aa0ab">taller</text>
        <g className="gs-a2-superlatives-show" style={{ animationDelay: '2.4s' }}>
          <text x="255" y="190" textAnchor="middle" fontSize="14" fontWeight="700" fill="#58cc02">the tallest</text>
        </g>
      </svg>
      <figcaption className="sr-only">
        Superlative sifat the + -est bilan keladi: the tallest (eng baland). Yashil ustun eng balandi.
      </figcaption>
    </figure>
  );
}
