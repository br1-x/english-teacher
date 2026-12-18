import './css/d1.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a1-prepositions-time">
      <svg viewBox="0 0 320 200" role="img" aria-label="Time prepositions: at a clock time, on a day, in a long month. Each row appears in turn.">
        <g className="gs-a1-prepositions-time-show" style={{ animationDelay: '0s' }}>
          <rect x="14" y="40" width="46" height="30" rx="15" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <text x="37" y="55" textAnchor="middle" dominantBaseline="middle" fontSize="17" fontWeight="700" fill="#58cc02">at</text>
          <circle cx="92" cy="55" r="12" fill="none" stroke="#f1f7fb" strokeWidth="2" />
          <line x1="92" y1="55" x2="92" y2="47" stroke="#f1f7fb" strokeWidth="2" />
          <line x1="92" y1="55" x2="98" y2="58" stroke="#f1f7fb" strokeWidth="2" />
          <text x="116" y="60" fontSize="16" fill="#f1f7fb">5 o’clock</text>
        </g>
        <g className="gs-a1-prepositions-time-show" style={{ animationDelay: '1.8s' }}>
          <rect x="14" y="110" width="46" height="30" rx="15" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <text x="37" y="125" textAnchor="middle" dominantBaseline="middle" fontSize="17" fontWeight="700" fill="#58cc02">on</text>
          <rect x="78" y="110" width="30" height="28" rx="4" fill="#1f2c33" stroke="#ffb020" strokeWidth="2" />
          <text x="116" y="130" fontSize="16" fill="#f1f7fb">Monday</text>
        </g>
        <g className="gs-a1-prepositions-time-show" style={{ animationDelay: '3.6s' }}>
          <rect x="14" y="160" width="46" height="30" rx="15" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <text x="37" y="175" textAnchor="middle" dominantBaseline="middle" fontSize="17" fontWeight="700" fill="#58cc02">in</text>
          <rect x="78" y="160" width="228" height="30" rx="6" fill="#58cc02" fillOpacity="0.25" stroke="#58cc02" strokeWidth="2" />
          <text x="192" y="175" textAnchor="middle" dominantBaseline="middle" fontSize="16" fill="#f1f7fb">May</text>
        </g>
      </svg>
      <figcaption className="sr-only">
        Vaqt predloglari: at 5 o’clock (aniq soat), on Monday (kun), in May (oy).
      </figcaption>
    </figure>
  );
}
