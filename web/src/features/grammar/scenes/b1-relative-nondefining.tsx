import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b1-relative-nondefining">
      <svg viewBox="0 0 360 200" role="img" aria-label="A named brother with an optional info card that slides in and out: My brother, who lives in Tashkent">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="180" y="30" textAnchor="middle" fontSize="15" fontWeight="700" fill="#f1f7fb">My brother, who lives in Tashkent,</text>
        <rect x="30" y="62" width="130" height="66" rx="12" fill="#37464f" />
        <text x="95" y="101" textAnchor="middle" fontSize="17" fontWeight="700" fill="#f1f7fb">My brother</text>
        <g className="gs-b1-relative-nondefining-info">
        <line x1="160" y1="95" x2="200" y2="95" stroke="#8aa0ab" strokeWidth="2" strokeDasharray="4 4" />
        <rect x="200" y="62" width="140" height="66" rx="12" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" strokeDasharray="6 4" />
        <text x="270" y="90" textAnchor="middle" fontSize="15" fill="#f1f7fb">who lives</text>
        <text x="270" y="112" textAnchor="middle" fontSize="15" fill="#f1f7fb">in Tashkent</text>
        </g>
        <text x="180" y="160" textAnchor="middle" fontSize="16" fontWeight="700" fill="#58cc02">is a doctor.</text>
        <text x="180" y="184" textAnchor="middle" fontSize="15" fill="#8aa0ab">Ortiqcha ma’lumot: vergul bilan ajratiladi</text>
      </svg>
      <figcaption className="sr-only">Non-defining relative clause qo‘shimcha ma’lumot beradi va vergul bilan ajratiladi.</figcaption>
    </figure>
  );
}
