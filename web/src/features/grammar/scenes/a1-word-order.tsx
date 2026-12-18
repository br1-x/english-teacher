import './css/d1.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a1-word-order">
      <svg viewBox="0 0 320 200" role="img" aria-label="Word order: subject I, verb play, object football appear in sequence. Gap tartibi: ega, kesim, to‘ldiruvchi.">
        <g className="gs-a1-word-order-show" style={{ animationDelay: '0s' }}>
          <rect x="10" y="60" width="84" height="52" rx="10" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <text x="52" y="92" textAnchor="middle" fontSize="18" fontWeight="700" fill="#f1f7fb">I</text>
        </g>
        <g className="gs-a1-word-order-show" style={{ animationDelay: '1.2s' }}>
          <rect x="118" y="60" width="84" height="52" rx="10" fill="#1f2c33" stroke="#ffb020" strokeWidth="2" />
          <text x="160" y="92" textAnchor="middle" fontSize="18" fontWeight="700" fill="#f1f7fb">play</text>
        </g>
        <g className="gs-a1-word-order-show" style={{ animationDelay: '2.4s' }}>
          <rect x="226" y="60" width="84" height="52" rx="10" fill="#1f2c33" stroke="#8aa0ab" strokeWidth="2" />
          <text x="268" y="92" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">football</text>
        </g>
        <g className="gs-a1-word-order-show" style={{ animationDelay: '3.6s' }}>
          <text x="52" y="144" textAnchor="middle" fontSize="18" fontWeight="700" fill="#58cc02">S</text>
          <text x="160" y="144" textAnchor="middle" fontSize="18" fontWeight="700" fill="#ffb020">V</text>
          <text x="268" y="144" textAnchor="middle" fontSize="18" fontWeight="700" fill="#8aa0ab">O</text>
        </g>
        <text x="160" y="180" textAnchor="middle" fontSize="15" fill="#8aa0ab">Ega · Kesim · To‘ldiruvchi</text>
      </svg>
      <figcaption className="sr-only">
        Ingliz tilida gap tartibi: ega (S), kesim (V), to‘ldiruvchi (O). I play football.
      </figcaption>
    </figure>
  );
}
