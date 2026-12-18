import './css/d1.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a2-future-going-to">
      <svg viewBox="0 0 320 200" role="img" aria-label="A ball rolls along a planned path from now toward the goal. Be going to means a plan made before.">
        <text x="160" y="32" textAnchor="middle" fontSize="15" fill="#f1f7fb">I am going to play football.</text>
        <line x1="40" y1="150" x2="280" y2="70" stroke="#37464f" strokeWidth="3" strokeDasharray="6 6" />
        <circle cx="40" cy="150" r="8" fill="#8aa0ab" />
        <text x="40" y="172" textAnchor="middle" fontSize="14" fill="#8aa0ab">hozir</text>
        <circle cx="280" cy="70" r="14" fill="none" stroke="#ffb020" strokeWidth="3" />
        <circle cx="280" cy="70" r="5" fill="#ffb020" />
        <text x="280" y="50" textAnchor="middle" fontSize="14" fill="#ffb020">reja</text>
        <circle className="gs-a2-future-going-to-ball" cx="40" cy="150" r="9" fill="#58cc02" />
        <text x="160" y="196" textAnchor="middle" fontSize="14" fill="#8aa0ab">be going to — oldindan rejalashtirilgan</text>
      </svg>
      <figcaption className="sr-only">
        Be going to oldindan qilingan reja yoki niyatni bildiradi: I am going to play football.
      </figcaption>
    </figure>
  );
}
