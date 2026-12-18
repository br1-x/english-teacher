import './css/d1.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a2-past-questions">
      <svg viewBox="0 0 320 200" role="img" aria-label="Past simple sentence chips: She went home. She didn’t go home. Did she go home? Did and didn’t are highlighted.">
        <text x="160" y="28" textAnchor="middle" fontSize="14" fill="#8aa0ab">darak · inkor · savol</text>

        <rect x="20" y="46" width="60" height="34" rx="10" fill="#1f2c33" stroke="#37464f" />
        <text x="50" y="63" textAnchor="middle" dominantBaseline="middle" fontSize="16" fill="#f1f7fb">She</text>
        <rect x="88" y="46" width="66" height="34" rx="10" fill="#1f2c33" stroke="#37464f" />
        <text x="121" y="63" textAnchor="middle" dominantBaseline="middle" fontSize="16" fill="#f1f7fb">went</text>
        <rect x="162" y="46" width="78" height="34" rx="10" fill="#1f2c33" stroke="#37464f" />
        <text x="201" y="63" textAnchor="middle" dominantBaseline="middle" fontSize="16" fill="#f1f7fb">home.</text>

        <g className="gs-a2-past-questions-show" style={{ animationDelay: '1.6s' }}>
          <rect x="20" y="100" width="60" height="34" rx="10" fill="#1f2c33" stroke="#37464f" />
          <text x="50" y="117" textAnchor="middle" dominantBaseline="middle" fontSize="16" fill="#f1f7fb">She</text>
          <rect x="88" y="100" width="82" height="34" rx="10" fill="#1f2c33" stroke="#ffb020" strokeWidth="2" />
          <text x="129" y="117" textAnchor="middle" dominantBaseline="middle" fontSize="16" fontWeight="700" fill="#ffb020">didn’t</text>
          <rect x="178" y="100" width="54" height="34" rx="10" fill="#1f2c33" stroke="#37464f" />
          <text x="205" y="117" textAnchor="middle" dominantBaseline="middle" fontSize="16" fill="#f1f7fb">go</text>
          <rect x="240" y="100" width="66" height="34" rx="10" fill="#1f2c33" stroke="#37464f" />
          <text x="273" y="117" textAnchor="middle" dominantBaseline="middle" fontSize="16" fill="#f1f7fb">home.</text>
        </g>

        <g className="gs-a2-past-questions-show" style={{ animationDelay: '3.2s' }}>
          <rect x="20" y="154" width="66" height="34" rx="10" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <text x="53" y="171" textAnchor="middle" dominantBaseline="middle" fontSize="16" fontWeight="700" fill="#58cc02">Did</text>
          <rect x="94" y="154" width="60" height="34" rx="10" fill="#1f2c33" stroke="#37464f" />
          <text x="124" y="171" textAnchor="middle" dominantBaseline="middle" fontSize="16" fill="#f1f7fb">she</text>
          <rect x="160" y="154" width="54" height="34" rx="10" fill="#1f2c33" stroke="#37464f" />
          <text x="187" y="171" textAnchor="middle" dominantBaseline="middle" fontSize="16" fill="#f1f7fb">go</text>
          <rect x="220" y="154" width="86" height="34" rx="10" fill="#1f2c33" stroke="#37464f" />
          <text x="263" y="171" textAnchor="middle" dominantBaseline="middle" fontSize="16" fill="#f1f7fb">home?</text>
        </g>
      </svg>
      <figcaption className="sr-only">
        Past Simple inkor va savolda did ishlatiladi, fe’l asosiy shaklida keladi: She didn’t go home, Did she go home?
      </figcaption>
    </figure>
  );
}
