import './css/d1.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a1-parts-of-speech">
      <svg viewBox="0 0 320 200" role="img" aria-label="Four word-class cards appear in turn: noun dog, verb run, adjective big, adverb quickly. So‘z turkumlari: ot, fe’l, sifat, ravish.">
        <g className="gs-a1-parts-of-speech-show" style={{ animationDelay: '0s' }}>
          <rect x="10" y="58" width="66" height="84" rx="10" fill="#1f2c33" stroke="#37464f" />
          <text x="43" y="84" textAnchor="middle" fontSize="14" fill="#8aa0ab">noun</text>
          <text x="43" y="120" textAnchor="middle" fontSize="16" fill="#f1f7fb">dog</text>
        </g>
        <g className="gs-a1-parts-of-speech-show" style={{ animationDelay: '1.2s' }}>
          <rect x="88" y="58" width="66" height="84" rx="10" fill="#1f2c33" stroke="#37464f" />
          <text x="121" y="84" textAnchor="middle" fontSize="14" fill="#8aa0ab">verb</text>
          <text x="121" y="120" textAnchor="middle" fontSize="16" fill="#58cc02">run</text>
        </g>
        <g className="gs-a1-parts-of-speech-show" style={{ animationDelay: '2.4s' }}>
          <rect x="166" y="58" width="66" height="84" rx="10" fill="#1f2c33" stroke="#37464f" />
          <text x="199" y="84" textAnchor="middle" fontSize="14" fill="#8aa0ab">adj.</text>
          <text x="199" y="120" textAnchor="middle" fontSize="16" fill="#ffb020">big</text>
        </g>
        <g className="gs-a1-parts-of-speech-show" style={{ animationDelay: '3.6s' }}>
          <rect x="244" y="58" width="66" height="84" rx="10" fill="#1f2c33" stroke="#37464f" />
          <text x="277" y="84" textAnchor="middle" fontSize="14" fill="#8aa0ab">adverb</text>
          <text x="277" y="120" textAnchor="middle" fontSize="15" fill="#f1f7fb">quickly</text>
        </g>
        <text x="160" y="170" textAnchor="middle" fontSize="15" fill="#8aa0ab">so‘z turkumlari</text>
      </svg>
      <figcaption className="sr-only">
        Har bir so‘z turkumi o‘z kartochkasida ketma-ket chiqadi: ot (dog), fe’l (run), sifat (big) va ravish (quickly).
      </figcaption>
    </figure>
  );
}
