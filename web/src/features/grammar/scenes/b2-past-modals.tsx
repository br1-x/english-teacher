import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b2-past-modals">
      <svg viewBox="0 0 360 200" role="img" aria-label="Arcs travel from now back to the past. Should have (regret) and might have (possibility). O‘tmishga qaytish: should have, might have.">
        <line x1="30" y1="150" x2="330" y2="150" stroke="#37464f" strokeWidth="2" />
        <circle cx="60" cy="150" r="6" fill="#8aa0ab" />
        <text x="60" y="176" textAnchor="middle" fontSize="14" fill="#8aa0ab">past</text>
        <circle cx="300" cy="150" r="7" fill="#58cc02" />
        <text x="300" y="176" textAnchor="middle" fontSize="14" fill="#58cc02">now</text>

        <path d="M300 146 Q 180 -10 60 146" stroke="#ffb020" strokeWidth="3" fill="none" className="gs-b2-past-modals-arc gs-b2-past-modals-arc1" />
        <text x="180" y="50" textAnchor="middle" fontSize="15" fontWeight="700" fill="#ffb020">should have (regret)</text>

        <path d="M300 146 Q 210 70 140 146" stroke="#58cc02" strokeWidth="3" strokeDasharray="5 6" fill="none" className="gs-b2-past-modals-arc gs-b2-past-modals-arc2" />
        <text x="222" y="104" textAnchor="middle" fontSize="15" fill="#58cc02">might have</text>
      </svg>
      <figcaption className="sr-only">Hozirdan o‘tmishga qaytuvchi yoylar: should have afsusni, might have ehtimolni bildiradi.</figcaption>
    </figure>
  );
}
