import './css/d1.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a2-past-contrast">
      <svg viewBox="0 0 320 200" role="img" aria-label="Contrast: Past Simple is one point in time, I woke up. Past Continuous is a long period, I was sleeping.">
        <rect x="10" y="30" width="146" height="150" rx="12" fill="#1f2c33" stroke="#37464f" />
        <rect x="164" y="30" width="146" height="150" rx="12" fill="#1f2c33" stroke="#37464f" />
        <text x="83" y="56" textAnchor="middle" fontSize="15" fontWeight="700" fill="#ffb020">Past Simple</text>
        <text x="237" y="56" textAnchor="middle" fontSize="15" fontWeight="700" fill="#58cc02">Past Continuous</text>

        <line x1="26" y1="120" x2="140" y2="120" stroke="#37464f" strokeWidth="3" strokeLinecap="round" />
        <circle className="gs-a2-past-contrast-pop" cx="83" cy="120" r="10" fill="#ffb020" style={{ animationDelay: '0s' }} />
        <text x="83" y="150" textAnchor="middle" fontSize="15" fill="#f1f7fb">I woke up</text>

        <line x1="178" y1="120" x2="290" y2="120" stroke="#37464f" strokeWidth="3" strokeLinecap="round" />
        <rect
          className="gs-a2-past-contrast-bar"
          x="178"
          y="112"
          width="112"
          height="16"
          rx="8"
          fill="#58cc02"
          fillOpacity="0.4"
          stroke="#58cc02"
        />
        <text x="237" y="150" textAnchor="middle" fontSize="15" fill="#f1f7fb">I was sleeping</text>

        <text x="160" y="194" textAnchor="middle" fontSize="14" fill="#8aa0ab">bitta nuqta · davomiylik</text>
      </svg>
      <figcaption className="sr-only">
        Past Simple o‘tgan vaqtdagi bitta nuqtadagi voqea (I woke up); Past Continuous esa davomiylikni (I was sleeping).
      </figcaption>
    </figure>
  );
}
