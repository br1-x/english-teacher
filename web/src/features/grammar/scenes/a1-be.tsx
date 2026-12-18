import './css/d1.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a1-be">
      <svg viewBox="0 0 320 200" role="img" aria-label="To be rows: I goes with am, he she it goes with is, we you they goes with are. To be: am, is, are.">
        <text x="160" y="28" textAnchor="middle" fontSize="15" fill="#8aa0ab">To be: am · is · are</text>
        <g className="gs-a1-be-show" style={{ animationDelay: '0s' }}>
          <text x="80" y="66" textAnchor="middle" fontSize="18" fill="#f1f7fb">I</text>
          <line x1="144" y1="60" x2="190" y2="60" stroke="#37464f" strokeWidth="2" />
          <text x="236" y="68" textAnchor="middle" fontSize="22" fontWeight="700" fill="#58cc02">am</text>
        </g>
        <g className="gs-a1-be-show" style={{ animationDelay: '2s' }}>
          <text x="80" y="118" textAnchor="middle" fontSize="17" fill="#f1f7fb">he · she · it</text>
          <line x1="144" y1="112" x2="190" y2="112" stroke="#37464f" strokeWidth="2" />
          <text x="236" y="120" textAnchor="middle" fontSize="22" fontWeight="700" fill="#58cc02">is</text>
        </g>
        <g className="gs-a1-be-show" style={{ animationDelay: '4s' }}>
          <text x="80" y="170" textAnchor="middle" fontSize="17" fill="#f1f7fb">we · you · they</text>
          <line x1="144" y1="164" x2="190" y2="164" stroke="#37464f" strokeWidth="2" />
          <text x="236" y="172" textAnchor="middle" fontSize="22" fontWeight="700" fill="#58cc02">are</text>
        </g>
      </svg>
      <figcaption className="sr-only">
        I bilan am, he, she, it bilan is, we, you, they bilan are ishlatiladi: to be fe’lining uch shakli.
      </figcaption>
    </figure>
  );
}
