import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b2-tense-review">
      <svg viewBox="0 0 360 200" role="img" aria-label="Three rows light up in turn: I walked (past), I walk (present), I will walk (future). Zamonlarni aralash ishlatish.">
        <rect x="20" y="16" width="320" height="50" rx="12" fill="#1f2c33" stroke="#37464f" />
        <rect x="20" y="16" width="320" height="50" rx="12" fill="none" stroke="#58cc02" strokeWidth="3" className="gs-b2-tense-review-h1" />
        <text x="36" y="38" fontSize="13" fill="#8aa0ab">PAST</text>
        <text x="36" y="58" fontSize="18" fontWeight="700" fill="#f1f7fb">I walked</text>

        <rect x="20" y="76" width="320" height="50" rx="12" fill="#1f2c33" stroke="#37464f" />
        <rect x="20" y="76" width="320" height="50" rx="12" fill="none" stroke="#58cc02" strokeWidth="3" className="gs-b2-tense-review-h2" />
        <text x="36" y="98" fontSize="13" fill="#8aa0ab">PRESENT</text>
        <text x="36" y="118" fontSize="18" fontWeight="700" fill="#f1f7fb">I walk</text>

        <rect x="20" y="136" width="320" height="50" rx="12" fill="#1f2c33" stroke="#37464f" />
        <rect x="20" y="136" width="320" height="50" rx="12" fill="none" stroke="#58cc02" strokeWidth="3" className="gs-b2-tense-review-h3" />
        <text x="36" y="158" fontSize="13" fill="#8aa0ab">FUTURE</text>
        <text x="36" y="178" fontSize="18" fontWeight="700" fill="#f1f7fb">I will walk</text>
      </svg>
      <figcaption className="sr-only">Uchta qator navbat bilan yoritiladi: o‘tgan, hozirgi va kelasi zamon. Bitta gapda zamonlar aralash ishlatilishi mumkin.</figcaption>
    </figure>
  );
}
