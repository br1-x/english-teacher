import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b2-causative">
      <svg viewBox="0 0 360 200" role="img" aria-label="I give a repair task to a mechanic, and my car comes back repaired. Have something done: men boshqa birovga ish qildirish.">
        <circle cx="50" cy="60" r="16" fill="#f1f7fb" />
        <rect x="32" y="82" width="36" height="46" rx="10" fill="#8aa0ab" />
        <text x="50" y="150" textAnchor="middle" fontSize="15" fill="#f1f7fb">I</text>

        <circle cx="200" cy="60" r="16" fill="#f1f7fb" />
        <rect x="182" y="82" width="36" height="46" rx="10" fill="#ffb020" />
        <text x="200" y="150" textAnchor="middle" fontSize="15" fill="#f1f7fb">mechanic</text>

        <rect x="110" y="30" width="80" height="34" rx="8" fill="#1f2c33" stroke="#ffb020" strokeWidth="2" className="gs-b2-causative-task" />
        <text x="150" y="52" textAnchor="middle" fontSize="13" fontWeight="700" fill="#ffb020" className="gs-b2-causative-task">repair</text>

        <g className="gs-b2-causative-result">
          <rect x="262" y="30" width="86" height="92" rx="12" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <text x="305" y="70" textAnchor="middle" fontSize="14" fontWeight="700" fill="#58cc02">car</text>
          <text x="305" y="92" textAnchor="middle" fontSize="14" fontWeight="700" fill="#58cc02">repaired</text>
        </g>

        <text x="180" y="186" textAnchor="middle" fontSize="15" fill="#8aa0ab">I had my car repaired</text>
      </svg>
      <figcaption className="sr-only">Men ishni ustaga beraman, mashina tuzatilgan holda qaytadi. Have/get something done: boshqa odamga ish qildirish.</figcaption>
    </figure>
  );
}
