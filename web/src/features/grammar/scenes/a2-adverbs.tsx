import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a2-adverbs">
      <svg viewBox="0 0 360 200" role="img" aria-label="Adjective before a noun (a quick car); adverb -ly added to a verb (He runs quickly)">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="180" y="30" textAnchor="middle" fontSize="15" fill="#8aa0ab">Sifat: ot oldida (a quick car)</text>
        <text x="180" y="56" textAnchor="middle" fontSize="18" fontWeight="700" fill="#f1f7fb">a quick car</text>
        <line x1="30" y1="72" x2="330" y2="72" stroke="#37464f" strokeWidth="2" strokeDasharray="5 5" />
        <text x="180" y="94" textAnchor="middle" fontSize="15" fill="#8aa0ab">Ravish: fe’lga qo‘shiladi</text>
        <text x="28" y="142" fontSize="20" fontWeight="700" fill="#f1f7fb">He runs</text>
        <rect x="120" y="116" width="84" height="36" rx="8" fill="#37464f" />
        <text x="162" y="140" textAnchor="middle" fontSize="17" fontWeight="700" fill="#f1f7fb">quick</text>
        <g className="gs-a2-adverbs-ly">
        <rect x="208" y="116" width="58" height="36" rx="8" fill="#58cc02" />
        <text x="237" y="140" textAnchor="middle" fontSize="17" fontWeight="700" fill="#0f1a1e">-ly</text>
        </g>
        <text className="gs-a2-adverbs-res" x="180" y="182" textAnchor="middle" fontSize="18" fontWeight="700" fill="#58cc02">runs quickly</text>
      </svg>
      <figcaption className="sr-only">Sifat ‘quick’ ga -ly qo‘shilib ravish ‘quickly’ hosil bo‘ladi va fe’lni tasvirlaydi.</figcaption>
    </figure>
  );
}
