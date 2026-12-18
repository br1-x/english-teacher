import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b2-concession">
      <svg viewBox="0 0 360 200" role="img" aria-label="A seesaw: despite the rain on one side, we went out on the other side and it tips. Yomg‘ir bo‘lsa ham, biz chiqdik.">
        <polygon points="180,120 166,170 194,170" fill="#37464f" />
        <g className="gs-b2-concession-beam">
          <rect x="30" y="112" width="300" height="8" rx="4" fill="#8aa0ab" />
          <rect x="44" y="68" width="110" height="44" rx="10" fill="#1f2c33" stroke="#8aa0ab" strokeWidth="2" />
          <text x="99" y="88" textAnchor="middle" fontSize="13" fill="#8aa0ab">despite</text>
          <text x="99" y="106" textAnchor="middle" fontSize="14" fontWeight="700" fill="#f1f7fb">the rain</text>
          <rect x="206" y="68" width="110" height="44" rx="10" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <text x="261" y="88" textAnchor="middle" fontSize="13" fill="#58cc02">main clause</text>
          <text x="261" y="106" textAnchor="middle" fontSize="14" fontWeight="700" fill="#f1f7fb">we went out</text>
        </g>
        <text x="180" y="30" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">Despite the rain, we went out.</text>
        <text x="180" y="190" textAnchor="middle" fontSize="15" fill="#8aa0ab">though / despite / whereas</text>
      </svg>
      <figcaption className="sr-only">Chayqalish qarshilik, asosiy gap esa og‘irroq: yomg‘ir bo‘lsa ham biz chiqdik. Despite, though, whereas bog‘lovchilari.</figcaption>
    </figure>
  );
}
