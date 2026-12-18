import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b2-advanced-passive">
      <svg viewBox="0 0 360 200" role="img" aria-label="A parcel moves along a belt and is stamped DONE. The report is being written; it had been checked. Passive: is being done, had been done.">
        <text x="180" y="32" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">is being done → had been done</text>
        <rect x="20" y="120" width="320" height="22" rx="6" fill="#37464f" />
        <g className="gs-b2-advanced-passive-box">
          <rect x="40" y="70" width="90" height="50" rx="6" fill="#ffb020" />
          <text x="85" y="101" textAnchor="middle" fontSize="15" fontWeight="700" fill="#131f24">report</text>
        </g>
        <g className="gs-b2-advanced-passive-stamp">
          <rect x="262" y="72" width="78" height="40" rx="6" fill="none" stroke="#58cc02" strokeWidth="3" />
          <text x="301" y="99" textAnchor="middle" fontSize="16" fontWeight="700" fill="#58cc02">DONE</text>
        </g>
        <text x="180" y="170" textAnchor="middle" fontSize="15" fill="#8aa0ab">the report is being written, then it had been checked</text>
      </svg>
      <figcaption className="sr-only">Hisobot konveyer bo‘ylab yuradi va oxirida BAJARILDI muhri bosiladi. Passiv: is being done, had been done.</figcaption>
    </figure>
  );
}
