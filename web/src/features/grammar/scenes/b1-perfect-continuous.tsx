import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b1-perfect-continuous">
      <svg viewBox="0 0 360 200" role="img" aria-label="Striped bar from the past to now, with stripes moving to show the action is still going on">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <clipPath id="gs-b1-perfect-continuous-clip"><rect x="30" y="80" width="300" height="44" rx="10" /></clipPath>
        <rect x="30" y="80" width="300" height="44" rx="10" fill="#17242a" stroke="#37464f" strokeWidth="2" />
        <g clipPath="url(#gs-b1-perfect-continuous-clip)">
        <g className="gs-b1-perfect-continuous-stripes">
        <line x1="-30" y1="70" x2="10" y2="134" stroke="#58cc02" strokeWidth="12" opacity="0.55" />
        <line x1="0" y1="70" x2="40" y2="134" stroke="#58cc02" strokeWidth="12" opacity="0.55" />
        <line x1="30" y1="70" x2="70" y2="134" stroke="#58cc02" strokeWidth="12" opacity="0.55" />
        <line x1="60" y1="70" x2="100" y2="134" stroke="#58cc02" strokeWidth="12" opacity="0.55" />
        <line x1="90" y1="70" x2="130" y2="134" stroke="#58cc02" strokeWidth="12" opacity="0.55" />
        <line x1="120" y1="70" x2="160" y2="134" stroke="#58cc02" strokeWidth="12" opacity="0.55" />
        <line x1="150" y1="70" x2="190" y2="134" stroke="#58cc02" strokeWidth="12" opacity="0.55" />
        <line x1="180" y1="70" x2="220" y2="134" stroke="#58cc02" strokeWidth="12" opacity="0.55" />
        <line x1="210" y1="70" x2="250" y2="134" stroke="#58cc02" strokeWidth="12" opacity="0.55" />
        <line x1="240" y1="70" x2="280" y2="134" stroke="#58cc02" strokeWidth="12" opacity="0.55" />
        <line x1="270" y1="70" x2="310" y2="134" stroke="#58cc02" strokeWidth="12" opacity="0.55" />
        <line x1="300" y1="70" x2="340" y2="134" stroke="#58cc02" strokeWidth="12" opacity="0.55" />
        </g>
        </g>
        <text x="180" y="56" textAnchor="middle" fontSize="17" fontWeight="700" fill="#f1f7fb">I have been waiting</text>
        <text x="30" y="146" fontSize="14" fill="#8aa0ab">2 soat oldin</text>
        <text x="330" y="146" textAnchor="end" fontSize="14" fontWeight="700" fill="#58cc02">hozir</text>
        <text x="180" y="180" textAnchor="middle" fontSize="15" fill="#8aa0ab">Davomiylik: boshlanib hali ham davom etmoqda</text>
      </svg>
      <figcaption className="sr-only">Present Perfect Continuous o‘tmishda boshlanib, hozir ham davom etayotgan harakatni bildiradi.</figcaption>
    </figure>
  );
}
