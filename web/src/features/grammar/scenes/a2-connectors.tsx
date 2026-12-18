import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a2-connectors">
      <svg viewBox="0 0 360 200" role="img" aria-label="Two clauses joined by a connector that changes: and, but, because, so, although">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="180" y="40" textAnchor="middle" fontSize="15" fill="#8aa0ab">Bog‘lovchi (connector)</text>
        <rect x="20" y="78" width="120" height="50" rx="12" fill="#37464f" />
        <text x="80" y="109" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">I am tired</text>
        <rect x="220" y="78" width="120" height="50" rx="12" fill="#37464f" />
        <text x="280" y="109" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">I go to bed</text>
        <rect x="144" y="90" width="72" height="26" rx="13" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
        <text className="gs-a2-connectors-c1" x="180" y="108" textAnchor="middle" fontSize="18" fontWeight="700" fill="#58cc02">and</text>
        <text className="gs-a2-connectors-c2" x="180" y="108" textAnchor="middle" fontSize="18" fontWeight="700" fill="#58cc02">but</text>
        <text className="gs-a2-connectors-c3" x="180" y="108" textAnchor="middle" fontSize="18" fontWeight="700" fill="#58cc02">because</text>
        <text className="gs-a2-connectors-c4" x="180" y="108" textAnchor="middle" fontSize="18" fontWeight="700" fill="#58cc02">so</text>
        <text className="gs-a2-connectors-c5" x="180" y="108" textAnchor="middle" fontSize="18" fontWeight="700" fill="#58cc02">although</text>
        <text x="180" y="170" textAnchor="middle" fontSize="15" fill="#8aa0ab">Ma’noga qarab bog‘lovchi tanlang</text>
      </svg>
      <figcaption className="sr-only">Bog‘lovchilar ikki gapni ma’noga qarab bog‘laydi: and, but, because, so, although.</figcaption>
    </figure>
  );
}
