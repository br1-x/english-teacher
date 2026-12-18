import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a2-perfect-markers">
      <svg viewBox="0 0 360 200" role="img" aria-label="Markers ever, never, just, already, yet, for, since light up one by one">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="180" y="26" textAnchor="middle" fontSize="15" fill="#8aa0ab">Present Perfect markerlari</text>
        <g className="gs-a2-perfect-markers-p1"><rect x="15" y="40" width="72" height="30" rx="15" fill="#1f2c33" stroke="#8aa0ab" /><text x="51" y="60" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">ever</text></g>
        <g className="gs-a2-perfect-markers-p2"><rect x="95" y="40" width="72" height="30" rx="15" fill="#1f2c33" stroke="#8aa0ab" /><text x="131" y="60" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">never</text></g>
        <g className="gs-a2-perfect-markers-p3"><rect x="175" y="40" width="72" height="30" rx="15" fill="#1f2c33" stroke="#8aa0ab" /><text x="211" y="60" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">just</text></g>
        <g className="gs-a2-perfect-markers-p4"><rect x="255" y="40" width="72" height="30" rx="15" fill="#1f2c33" stroke="#8aa0ab" /><text x="291" y="60" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">already</text></g>
        <g className="gs-a2-perfect-markers-p5"><rect x="15" y="84" width="72" height="30" rx="15" fill="#1f2c33" stroke="#8aa0ab" /><text x="51" y="104" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">yet</text></g>
        <g className="gs-a2-perfect-markers-p6"><rect x="95" y="84" width="72" height="30" rx="15" fill="#1f2c33" stroke="#8aa0ab" /><text x="131" y="104" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">for</text></g>
        <g className="gs-a2-perfect-markers-p7"><rect x="175" y="84" width="72" height="30" rx="15" fill="#1f2c33" stroke="#8aa0ab" /><text x="211" y="104" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">since</text></g>
        <line x1="30" y1="150" x2="330" y2="150" stroke="#8aa0ab" strokeWidth="3" />
        <rect x="200" y="146" width="120" height="8" rx="4" fill="#58cc02" />
        <text x="180" y="180" textAnchor="middle" fontSize="15" fill="#8aa0ab">for = davomiylik  |  since = boshlanish</text>
      </svg>
      <figcaption className="sr-only">Ever, never, just, already, yet, for, since so‘zlari present perfect bilan ishlatiladi.</figcaption>
    </figure>
  );
}
