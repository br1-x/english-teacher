import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b2-reported-advanced">
      <svg viewBox="0 0 360 200" role="img" aria-label="A quote bubble I'm sorry turns into reporting verbs: admit, deny, suggest, warn, each lighting in turn. Xabar beruvchi fe'llar.">
        <rect x="20" y="18" width="150" height="44" rx="14" fill="#1f2c33" stroke="#37464f" />
        <text x="95" y="45" textAnchor="middle" fontSize="15" fill="#f1f7fb">"I'm sorry."</text>
        <path d="M180 40 L205 40" stroke="#8aa0ab" strokeWidth="3" />
        <path d="M198 33 L208 40 L198 47" stroke="#8aa0ab" strokeWidth="3" fill="none" />
        <rect x="214" y="18" width="126" height="44" rx="14" fill="#1f2c33" stroke="#37464f" />
        <text x="277" y="45" textAnchor="middle" fontSize="14" fill="#f1f7fb">He apologised.</text>

        <rect x="20" y="92" width="150" height="38" rx="19" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" className="gs-b2-reported-advanced-p1" />
        <text x="95" y="117" textAnchor="middle" fontSize="16" fontWeight="700" fill="#58cc02">admitted + -ing</text>
        <rect x="190" y="92" width="150" height="38" rx="19" fill="#1f2c33" stroke="#ffb020" strokeWidth="2" className="gs-b2-reported-advanced-p2" />
        <text x="265" y="117" textAnchor="middle" fontSize="16" fontWeight="700" fill="#ffb020">denied + -ing</text>
        <rect x="20" y="144" width="150" height="38" rx="19" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" className="gs-b2-reported-advanced-p3" />
        <text x="95" y="169" textAnchor="middle" fontSize="15" fontWeight="700" fill="#58cc02">suggested + -ing</text>
        <rect x="190" y="144" width="150" height="38" rx="19" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" className="gs-b2-reported-advanced-p4" />
        <text x="265" y="169" textAnchor="middle" fontSize="15" fontWeight="700" fill="#58cc02">warned + to</text>
      </svg>
      <figcaption className="sr-only">Iqtibor qo‘shimcha xabar beruvchi fe‘llarga aylanadi: admit, deny, suggest, warn. Har biri o‘z konstruksiyasi bilan ishlatiladi.</figcaption>
    </figure>
  );
}
