import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-c1-advanced-comparison">
      <svg viewBox="0 0 360 200" role="img" aria-label="Two bars rise together: the more you practise, the better you get. The more ... the more. Qanchalik ko‘p, shunchalik yaxshi.">
        <rect x="70" y="50" width="70" height="120" rx="8" fill="#37464f" className="gs-c1-advanced-comparison-b1" />
        <text x="105" y="36" textAnchor="middle" fontSize="15" fill="#8aa0ab">practise</text>
        <rect x="220" y="20" width="70" height="150" rx="8" fill="#58cc02" className="gs-c1-advanced-comparison-b2" />
        <text x="255" y="10" textAnchor="middle" fontSize="15" fontWeight="700" fill="#58cc02">better</text>
        <line x1="30" y1="170" x2="330" y2="170" stroke="#37464f" strokeWidth="2" />
        <text x="180" y="192" textAnchor="middle" fontSize="15" fill="#f1f7fb">the more you practise, the better</text>
      </svg>
      <figcaption className="sr-only">Ikki ustun birga ko‘tariladi: qancha ko‘p mashq qilsangiz, shuncha yaxshi bo‘lasiz. The more ..., the more ... tuzilmasi.</figcaption>
    </figure>
  );
}
