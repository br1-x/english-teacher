import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b1-passive-modals">
      <svg viewBox="0 0 360 200" role="img" aria-label="A parcel with a modal verb changing around it: The work can / must / should be done">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text className="gs-b1-passive-modals-m1" x="180" y="46" textAnchor="middle" fontSize="18" fontWeight="700" fill="#f1f7fb">The work can be done.</text>
        <text className="gs-b1-passive-modals-m2" x="180" y="46" textAnchor="middle" fontSize="18" fontWeight="700" fill="#f1f7fb">The work must be done.</text>
        <text className="gs-b1-passive-modals-m3" x="180" y="46" textAnchor="middle" fontSize="18" fontWeight="700" fill="#f1f7fb">The work should be done.</text>
        <rect x="110" y="78" width="140" height="70" rx="10" fill="#37464f" />
        <rect x="172" y="78" width="16" height="70" fill="#ffb020" />
        <text x="180" y="170" textAnchor="middle" fontSize="15" fill="#8aa0ab">modal + be + V3 (passive)</text>
      </svg>
      <figcaption className="sr-only">Modal + be + V3: can, must, should modal fe’llari passive bilan ishlatiladi.</figcaption>
    </figure>
  );
}
