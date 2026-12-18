import './css/d1.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a1-present-continuous">
      <svg viewBox="0 0 320 200" role="img" aria-label="An action in progress: She is reading now. A reading pill moves back and forth across the now marker on the timeline.">
        <text x="160" y="36" textAnchor="middle" fontSize="18" fontWeight="700" fill="#f1f7fb">She is reading now.</text>
        <line x1="24" y1="122" x2="296" y2="122" stroke="#37464f" strokeWidth="3" strokeLinecap="round" />
        <line x1="160" y1="86" x2="160" y2="130" stroke="#ffb020" strokeWidth="2" strokeDasharray="4 4" />
        <text x="160" y="80" textAnchor="middle" fontSize="14" fill="#ffb020">now</text>
        <g className="gs-a1-present-continuous-move">
          <rect x="100" y="98" width="120" height="40" rx="20" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <text x="160" y="118" textAnchor="middle" dominantBaseline="middle" fontSize="17" fill="#f1f7fb">reading</text>
        </g>
        <text x="160" y="186" textAnchor="middle" fontSize="14" fill="#8aa0ab">is + V-ing — hozir davom etmoqda</text>
      </svg>
      <figcaption className="sr-only">
        Present Continuous hozir davom etayotgan harakatni bildiradi: she is reading now.
      </figcaption>
    </figure>
  );
}
