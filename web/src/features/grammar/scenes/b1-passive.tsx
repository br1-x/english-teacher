import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b1-passive">
      <svg viewBox="0 0 360 200" role="img" aria-label="A box goes through a machine while the tense changes: is made, was made, will be made">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="180" y="30" textAnchor="middle" fontSize="15" fill="#8aa0ab">Object + be + V3</text>
        <rect x="128" y="48" width="104" height="80" rx="12" fill="#37464f" />
        <circle className="gs-b1-passive-gear" cx="180" cy="88" r="20" fill="none" stroke="#8aa0ab" strokeWidth="7" strokeDasharray="8 6" />
        <g className="gs-b1-passive-obj">
        <rect x="18" y="72" width="54" height="36" rx="6" fill="#58cc02" />
        <text x="45" y="95" textAnchor="middle" fontSize="13" fontWeight="700" fill="#0f1a1e">box</text>
        </g>
        <text className="gs-b1-passive-t1" x="180" y="170" textAnchor="middle" fontSize="20" fontWeight="700" fill="#58cc02">The box is made.</text>
        <text className="gs-b1-passive-t2" x="180" y="170" textAnchor="middle" fontSize="20" fontWeight="700" fill="#58cc02">The box was made.</text>
        <text className="gs-b1-passive-t3" x="180" y="170" textAnchor="middle" fontSize="20" fontWeight="700" fill="#58cc02">The box will be made.</text>
      </svg>
      <figcaption className="sr-only">Passive gapda zamon be fe’li bilan o‘zgaradi: is, was, will be + V3.</figcaption>
    </figure>
  );
}
