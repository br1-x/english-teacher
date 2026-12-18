import './css/d1.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a2-comparatives">
      <svg viewBox="0 0 320 200" role="img" aria-label="Two bars: a short bar and a taller bar that grows. Comparative: tall becomes taller than.">
        <text x="160" y="30" textAnchor="middle" fontSize="18" fontWeight="700" fill="#f1f7fb">tall → taller than</text>
        <line x1="24" y1="170" x2="296" y2="170" stroke="#37464f" strokeWidth="3" strokeLinecap="round" />
        <rect x="60" y="120" width="70" height="50" rx="6" fill="#37464f" />
        <text x="95" y="190" textAnchor="middle" fontSize="15" fill="#8aa0ab">short</text>
        <rect className="gs-a2-comparatives-grow" x="190" y="70" width="70" height="100" rx="6" fill="#58cc02" />
        <text x="225" y="190" textAnchor="middle" fontSize="15" fontWeight="700" fill="#58cc02">taller</text>
      </svg>
      <figcaption className="sr-only">
        Comparative sifat -er qo‘shiladi va than bilan solishtiriladi: taller than (balandroq). Ikkinchi ustun birinchisidan baland.
      </figcaption>
    </figure>
  );
}
