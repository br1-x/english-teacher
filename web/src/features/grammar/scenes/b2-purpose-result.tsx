import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b2-purpose-result">
      <svg viewBox="0 0 360 200" role="img" aria-label="An arrow aims at a target (purpose: so that), then dominoes fall one after another (result: so ... that). Maqsad va natija.">
        <circle cx="300" cy="50" r="26" fill="none" stroke="#37464f" strokeWidth="6" />
        <circle cx="300" cy="50" r="12" fill="#ffb020" />
        <path d="M30 56 Q 160 20 280 50" stroke="#ffb020" strokeWidth="3" fill="none" strokeDasharray="200" className="gs-b2-purpose-result-arrow" />
        <text x="150" y="30" textAnchor="middle" fontSize="14" fill="#ffb020">purpose: so that</text>

        <rect x="36" y="110" width="12" height="50" rx="2" fill="#58cc02" className="gs-b2-purpose-result-dom" style={{ animationDelay: '0s' }} />
        <rect x="76" y="110" width="12" height="50" rx="2" fill="#58cc02" className="gs-b2-purpose-result-dom" style={{ animationDelay: '0.2s' }} />
        <rect x="116" y="110" width="12" height="50" rx="2" fill="#58cc02" className="gs-b2-purpose-result-dom" style={{ animationDelay: '0.4s' }} />
        <rect x="156" y="110" width="12" height="50" rx="2" fill="#58cc02" className="gs-b2-purpose-result-dom" style={{ animationDelay: '0.6s' }} />
        <rect x="196" y="110" width="12" height="50" rx="2" fill="#58cc02" className="gs-b2-purpose-result-dom" style={{ animationDelay: '0.8s' }} />
        <rect x="236" y="110" width="12" height="50" rx="2" fill="#58cc02" className="gs-b2-purpose-result-dom" style={{ animationDelay: '1s' }} />

        <text x="180" y="186" textAnchor="middle" fontSize="15" fill="#8aa0ab">result: so ... that, such ... that</text>
      </svg>
      <figcaption className="sr-only">Strelka nishonga qaratilgan (maqsad: so that), keyin domino toshlari ketma-ket yiqiladi (natija: so ... that).</figcaption>
    </figure>
  );
}
