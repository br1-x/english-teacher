import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a2-reflexive-pronouns">
      <svg viewBox="0 0 360 200" role="img" aria-label="Arrow from a person back to the same person: She hurt herself">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="180" y="34" textAnchor="middle" fontSize="18" fontWeight="700" fill="#f1f7fb">She hurt herself.</text>
        <circle cx="90" cy="82" r="15" fill="#58cc02" />
        <line x1="90" y1="97" x2="90" y2="132" stroke="#f1f7fb" strokeWidth="4" strokeLinecap="round" />
        <line x1="90" y1="106" x2="72" y2="124" stroke="#f1f7fb" strokeWidth="4" strokeLinecap="round" />
        <line x1="90" y1="106" x2="110" y2="110" stroke="#f1f7fb" strokeWidth="4" strokeLinecap="round" />
        <line x1="90" y1="132" x2="78" y2="158" stroke="#f1f7fb" strokeWidth="4" strokeLinecap="round" />
        <line x1="90" y1="132" x2="102" y2="158" stroke="#f1f7fb" strokeWidth="4" strokeLinecap="round" />
        <text x="90" y="186" textAnchor="middle" fontSize="16" fill="#8aa0ab">She</text>
        <path className="gs-a2-reflexive-pronouns-arc" d="M110 110 C 190 130, 190 50, 106 72" fill="none" stroke="#ffb020" strokeWidth="4" strokeLinecap="round" strokeDasharray="200" />
        <polygon points="100,66 110,70 104,78" fill="#ffb020" />
        <text x="250" y="112" textAnchor="middle" fontSize="17" fontWeight="700" fill="#ffb020">hurt</text>
        <text x="250" y="136" textAnchor="middle" fontSize="17" fontWeight="700" fill="#ffb020">herself</text>
        <text x="250" y="180" textAnchor="middle" fontSize="15" fill="#8aa0ab">ega = to‘ldiruvchi</text>
      </svg>
      <figcaption className="sr-only">O‘zlik olmoshi ega va to‘ldiruvchi bir kishi bo‘lganda ishlatiladi: She hurt herself.</figcaption>
    </figure>
  );
}
