import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b2-participle-clauses">
      <svg viewBox="0 0 360 200" role="img" aria-label="Two sentences merge: She finished work. She went home. Becomes: Having finished work, she went home. Ikki gap bitta ko‘makchi ibora bo‘ladi.">
        <g className="gs-b2-participle-clauses-full">
          <rect x="16" y="40" width="328" height="44" rx="12" fill="#1f2c33" stroke="#37464f" />
          <text x="30" y="68" fontSize="16" fill="#f1f7fb">She finished work. She went home.</text>
          <text x="180" y="130" textAnchor="middle" fontSize="15" fill="#8aa0ab">two full sentences</text>
        </g>
        <g className="gs-b2-participle-clauses-merged">
          <rect x="16" y="40" width="328" height="44" rx="12" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <text x="30" y="68" fontSize="16" fill="#58cc02">Having finished work,</text>
          <text x="30" y="110" fontSize="16" fill="#f1f7fb">she went home.</text>
          <text x="180" y="150" textAnchor="middle" fontSize="15" fill="#8aa0ab">one subject, participle clause</text>
        </g>
      </svg>
      <figcaption className="sr-only">Ikki alohida gap bitta qisqa ibora bo‘lib birlashadi: Having finished work, she went home.</figcaption>
    </figure>
  );
}
