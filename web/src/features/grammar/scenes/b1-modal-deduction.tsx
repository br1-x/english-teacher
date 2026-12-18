import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b1-modal-deduction">
      <svg viewBox="0 0 360 200" role="img" aria-label="A confidence gauge: can't on the left, might in the middle, must on the right, with the needle moving across">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <path d="M80 140 A100 100 0 0 1 130 53" fill="none" stroke="#ffb020" strokeWidth="14" />
        <path d="M130 53 A100 100 0 0 1 230 53" fill="none" stroke="#8aa0ab" strokeWidth="14" />
        <path d="M230 53 A100 100 0 0 1 280 140" fill="none" stroke="#58cc02" strokeWidth="14" />
        <text x="66" y="122" textAnchor="middle" fontSize="16" fontWeight="700" fill="#ffb020">can’t</text>
        <text x="180" y="30" textAnchor="middle" fontSize="16" fontWeight="700" fill="#8aa0ab">might</text>
        <text x="294" y="122" textAnchor="middle" fontSize="16" fontWeight="700" fill="#58cc02">must</text>
        <g className="gs-b1-modal-deduction-needle">
        <line x1="180" y1="140" x2="180" y2="62" stroke="#f1f7fb" strokeWidth="4" strokeLinecap="round" />
        </g>
        <circle cx="180" cy="140" r="7" fill="#f1f7fb" />
        <text className="gs-b1-modal-deduction-c1" x="180" y="186" textAnchor="middle" fontSize="16" fontWeight="700" fill="#ffb020">It can’t be true.</text>
        <text className="gs-b1-modal-deduction-c2" x="180" y="186" textAnchor="middle" fontSize="16" fontWeight="700" fill="#8aa0ab">It might be true.</text>
        <text className="gs-b1-modal-deduction-c3" x="180" y="186" textAnchor="middle" fontSize="16" fontWeight="700" fill="#58cc02">It must be true.</text>
      </svg>
      <figcaption className="sr-only">Must, might, can’t gapiruvchining taxmin darajasini bildiradi.</figcaption>
    </figure>
  );
}
