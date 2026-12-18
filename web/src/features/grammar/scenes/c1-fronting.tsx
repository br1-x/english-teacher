import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-c1-fronting">
      <svg viewBox="0 0 360 200" role="img" aria-label="He admires hard work becomes Hard work he admires. The object jumps to the front for emphasis. Urg‘u uchun boshiga chiqish.">
        <text x="180" y="34" textAnchor="middle" fontSize="15" fill="#8aa0ab">He admires hard work → Hard work he admires</text>

        <g className="gs-c1-fronting-hw">
          <rect x="20" y="70" width="100" height="44" rx="10" fill="#1f2c33" stroke="#ffb020" strokeWidth="2" />
          <text x="70" y="98" textAnchor="middle" fontSize="15" fontWeight="700" fill="#ffb020">hard work</text>
        </g>

        <g className="gs-c1-fronting-he">
          <rect x="130" y="70" width="100" height="44" rx="10" fill="#1f2c33" stroke="#37464f" />
          <text x="180" y="98" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">he</text>
        </g>

        <g className="gs-c1-fronting-adm">
          <rect x="240" y="70" width="100" height="44" rx="10" fill="#1f2c33" stroke="#37464f" />
          <text x="290" y="98" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">admires</text>
        </g>

        <text x="180" y="150" textAnchor="middle" fontSize="15" fill="#8aa0ab">object or adverbial moved first for emphasis</text>
      </svg>
      <figcaption className="sr-only">Ob‘ekt urg‘u uchun gap boshiga ko‘chiriladi: Hard work he admires. Bu tuzilma ohangni kuchaytiradi.</figcaption>
    </figure>
  );
}
