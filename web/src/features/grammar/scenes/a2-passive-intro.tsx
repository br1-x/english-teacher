import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a2-passive-intro">
      <svg viewBox="0 0 360 200" role="img" aria-label="Someone makes a cake, then the cake moves to the subject place: The cake is made">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="180" y="30" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">The cake is made</text>
        <line x1="265" y1="105" x2="150" y2="105" stroke="#8aa0ab" strokeWidth="2" strokeDasharray="5 5" />
        <polygon points="152,100 144,105 152,110" fill="#8aa0ab" />
        <g className="gs-a2-passive-intro-cake">
        <rect x="30" y="80" width="100" height="50" rx="10" fill="#58cc02" />
        <text x="80" y="111" textAnchor="middle" fontSize="18" fontWeight="700" fill="#0f1a1e">cake</text>
        </g>
        <text x="80" y="156" textAnchor="middle" fontSize="16" fill="#58cc02">is made</text>
        <circle cx="290" cy="90" r="16" fill="#8aa0ab" />
        <line x1="290" y1="106" x2="290" y2="134" stroke="#8aa0ab" strokeWidth="4" strokeLinecap="round" />
        <line x1="290" y1="116" x2="272" y2="128" stroke="#8aa0ab" strokeWidth="4" strokeLinecap="round" />
        <line x1="290" y1="116" x2="308" y2="128" stroke="#8aa0ab" strokeWidth="4" strokeLinecap="round" />
        <text x="290" y="182" textAnchor="middle" fontSize="15" fill="#8aa0ab">someone</text>
      </svg>
      <figcaption className="sr-only">Passive gapda ega harakatni qabul qiladi: The cake is made (tort tayyorlanadi).</figcaption>
    </figure>
  );
}
