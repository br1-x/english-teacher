import './css/d1.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a2-past-continuous">
      <svg viewBox="0 0 320 200" role="img" aria-label="A long ongoing action bar, I was reading, is cut by a short event, the phone rang.">
        <text x="160" y="36" textAnchor="middle" fontSize="15" fill="#f1f7fb">I was reading when the phone rang.</text>
        <line x1="24" y1="120" x2="296" y2="120" stroke="#37464f" strokeWidth="3" strokeLinecap="round" />
        <rect
          className="gs-a2-past-continuous-bar"
          x="24"
          y="92"
          width="240"
          height="24"
          rx="12"
          fill="#58cc02"
          fillOpacity="0.35"
          stroke="#58cc02"
        />
        <text x="40" y="104" dominantBaseline="middle" fontSize="14" fill="#f1f7fb">was reading</text>
        <g className="gs-a2-past-continuous-show" style={{ animationDelay: '2.4s' }}>
          <line x1="200" y1="72" x2="200" y2="120" stroke="#ffb020" strokeWidth="2" />
          <rect x="172" y="56" width="58" height="28" rx="14" fill="#1f2c33" stroke="#ffb020" strokeWidth="2" />
          <text x="201" y="70" textAnchor="middle" dominantBaseline="middle" fontSize="14" fontWeight="700" fill="#ffb020">rang</text>
        </g>
        <text x="160" y="170" textAnchor="middle" fontSize="14" fill="#8aa0ab">uzun fon + qisqa voqea</text>
        <text x="160" y="190" textAnchor="middle" fontSize="14" fill="#8aa0ab">was/were + V-ing · V2</text>
      </svg>
      <figcaption className="sr-only">
        Past Continuous o‘tgan vaqtda davom etgan harakat; Past Simple qisqa voqeani bildiradi va uni to‘xtatadi.
      </figcaption>
    </figure>
  );
}
