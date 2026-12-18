import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a2-quantifiers">
      <svg viewBox="0 0 360 200" role="img" aria-label="Many and few with countable apples; much and little with uncountable water">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="90" y="34" textAnchor="middle" fontSize="15" fill="#8aa0ab">countable</text>
        <text x="270" y="34" textAnchor="middle" fontSize="15" fill="#8aa0ab">uncountable</text>
        <line x1="180" y1="48" x2="180" y2="150" stroke="#37464f" strokeWidth="2" strokeDasharray="5 5" />
        <circle className="gs-a2-quantifiers-a1" cx="52" cy="72" r="11" fill="#58cc02" />
        <circle className="gs-a2-quantifiers-a2" cx="78" cy="72" r="11" fill="#58cc02" />
        <circle className="gs-a2-quantifiers-a3" cx="104" cy="72" r="11" fill="#58cc02" />
        <circle className="gs-a2-quantifiers-a4" cx="65" cy="98" r="11" fill="#58cc02" />
        <circle className="gs-a2-quantifiers-a5" cx="91" cy="98" r="11" fill="#58cc02" />
        <text x="90" y="140" textAnchor="middle" fontSize="17" fontWeight="700" fill="#f1f7fb">many apples</text>
        <text x="90" y="162" textAnchor="middle" fontSize="15" fill="#8aa0ab">few: ozgina</text>
        <rect x="222" y="58" width="92" height="96" rx="8" fill="none" stroke="#8aa0ab" strokeWidth="3" />
        <rect className="gs-a2-quantifiers-water" x="226" y="62" width="84" height="88" rx="4" fill="#3c9be0" opacity="0.7" />
        <text x="268" y="140" textAnchor="middle" fontSize="17" fontWeight="700" fill="#f1f7fb">much water</text>
        <text x="268" y="162" textAnchor="middle" fontSize="15" fill="#8aa0ab">little: ozgina</text>
        <text x="180" y="188" textAnchor="middle" fontSize="14" fill="#8aa0ab">many / few + sanaladigan, much / little + sanalmaydigan</text>
      </svg>
      <figcaption className="sr-only">Sanaladigan narsalar bilan many/few, sanalmaydigan narsalar bilan much/little ishlatiladi.</figcaption>
    </figure>
  );
}
