import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b1-second-conditional">
      <svg viewBox="0 0 360 200" role="img" aria-label="Dashed thought bubble with an imagined house, and the real flat below: If I were rich, I would buy a house">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="180" y="18" textAnchor="middle" fontSize="15" fontWeight="700" fill="#f1f7fb">If I were rich…</text>
        <g className="gs-b1-second-conditional-bub">
        <ellipse cx="180" cy="72" rx="140" ry="46" fill="none" stroke="#58cc02" strokeWidth="2.5" strokeDasharray="8 6" />
        <text x="180" y="54" textAnchor="middle" fontSize="15" fill="#f1f7fb">I would buy a house</text>
        <polyline points="160,92 180,76 200,92 200,110 160,110 160,92" fill="none" stroke="#58cc02" strokeWidth="3" strokeLinejoin="round" />
        </g>
        <rect x="40" y="144" width="280" height="40" rx="10" fill="#37464f" />
        <text x="180" y="170" textAnchor="middle" fontSize="15" fontWeight="700" fill="#f1f7fb">Hozir: kvartirada yashayman</text>
      </svg>
      <figcaption className="sr-only">Second conditional xayoliy holatni bildiradi: If I were rich, I would buy a house.</figcaption>
    </figure>
  );
}
