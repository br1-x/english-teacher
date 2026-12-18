import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b1-verb-patterns">
      <svg viewBox="0 0 360 200" role="img" aria-label="Verb cards fall down a chute into the -ing bin or the to bin">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="180" y="22" textAnchor="middle" fontSize="15" fill="#8aa0ab">enjoy + -ing  •  want + to</text>
        <path d="M180 66 L180 92 L88 146" fill="none" stroke="#37464f" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M180 92 L272 146" fill="none" stroke="#37464f" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="18" y="150" width="136" height="36" rx="8" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
        <text x="86" y="174" textAnchor="middle" fontSize="17" fontWeight="700" fill="#58cc02">-ing</text>
        <rect x="206" y="150" width="136" height="36" rx="8" fill="#1f2c33" stroke="#ffb020" strokeWidth="2" />
        <text x="274" y="174" textAnchor="middle" fontSize="17" fontWeight="700" fill="#ffb020">to</text>
        <g className="gs-b1-verb-patterns-c1">
        <rect x="140" y="40" width="80" height="28" rx="8" fill="#58cc02" />
        <text x="180" y="59" textAnchor="middle" fontSize="15" fontWeight="700" fill="#0f1a1e">enjoy</text>
        </g>
        <g className="gs-b1-verb-patterns-c2">
        <rect x="140" y="40" width="80" height="28" rx="8" fill="#ffb020" />
        <text x="180" y="59" textAnchor="middle" fontSize="15" fontWeight="700" fill="#0f1a1e">want</text>
        </g>
      </svg>
      <figcaption className="sr-only">Ba’zi fe’llardan keyin -ing, boshqalaridan keyin to infinitive keladi.</figcaption>
    </figure>
  );
}
