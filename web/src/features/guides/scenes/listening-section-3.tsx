import './css/guides.css'

export default function Scene() {
  return (
    <figure className="gscene gs-listening-section-3">
      <svg viewBox="0 0 320 180" role="img" aria-label="Two speakers change their opinion during a discussion. Suhbatda fikr oʼzgaradi">
        <rect x="16" y="12" width="288" height="158" rx="14" fill="#1f2c33" stroke="#37464f" strokeWidth="2" />
        <circle cx="40" cy="60" r="18" fill="#17222a" stroke="#37464f" strokeWidth="2" />
        <text x="40" y="66" textAnchor="middle" fill="#f1f7fb" fontSize={16} fontWeight={800}>A</text>
        <circle cx="280" cy="108" r="18" fill="#17222a" stroke="#37464f" strokeWidth="2" />
        <text x="280" y="114" textAnchor="middle" fill="#f1f7fb" fontSize={16} fontWeight={800}>B</text>
        <g className="gs-listening-section-3-a">
          <rect x="66" y="36" width="130" height="34" rx="12" fill="#17222a" stroke="#58cc02" strokeWidth="2" />
          <text x="131" y="58" textAnchor="middle" fill="#f1f7fb" fontSize={14} fontWeight={700}>I agree</text>
        </g>
        <g className="gs-listening-section-3-b">
          <rect x="100" y="84" width="150" height="34" rx="12" fill="#17222a" stroke="#ffb020" strokeWidth="2" />
          <text x="175" y="106" textAnchor="middle" fill="#f1f7fb" fontSize={14} fontWeight={700}>Not sure now</text>
        </g>
        <path d="M40 140H280" stroke="#17222a" strokeWidth="8" strokeLinecap="round" />
        <path d="M40 140H280" stroke="#37464f" strokeWidth="1" />
        <text x="40" y="134" fill="#ffb020" fontSize={14} fontWeight={700}>No</text>
        <text x="280" y="134" textAnchor="end" fill="#58cc02" fontSize={14} fontWeight={700}>Yes</text>
        <circle className="gs-listening-section-3-marker" cx="40" cy="140" r="9" fill="#58cc02" style={{ transform: 'translate(220px, 0px)' }} />
      </svg>
      <figcaption className="sr-only">
        Animatsiya: ikki spiker fikrini aytadi, keyin fikri oʼzgaradi va belgi rozilikdan norozilik tomonidan rozilik tomoniga siljiydi.
      </figcaption>
    </figure>
  )
}
