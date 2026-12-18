import './css/d1.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a1-prepositions-place">
      <svg viewBox="0 0 320 200" role="img" aria-label="Place prepositions: in a box, on a table, at a point. Dots drop into each position in turn.">
        <rect x="10" y="30" width="88" height="150" rx="12" fill="#1f2c33" stroke="#37464f" />
        <rect x="116" y="30" width="88" height="150" rx="12" fill="#1f2c33" stroke="#37464f" />
        <rect x="222" y="30" width="88" height="150" rx="12" fill="#1f2c33" stroke="#37464f" />
        <text x="54" y="58" textAnchor="middle" fontSize="22" fontWeight="700" fill="#58cc02">in</text>
        <text x="160" y="58" textAnchor="middle" fontSize="22" fontWeight="700" fill="#58cc02">on</text>
        <text x="266" y="58" textAnchor="middle" fontSize="22" fontWeight="700" fill="#58cc02">at</text>

        <rect x="26" y="92" width="56" height="48" rx="4" fill="none" stroke="#8aa0ab" strokeWidth="2" />
        <circle className="gs-a1-prepositions-place-drop" cx="54" cy="116" r="8" fill="#ffb020" style={{ animationDelay: '0.6s' }} />

        <line x1="128" y1="130" x2="192" y2="130" stroke="#8aa0ab" strokeWidth="4" strokeLinecap="round" />
        <circle className="gs-a1-prepositions-place-drop" cx="160" cy="112" r="8" fill="#ffb020" style={{ animationDelay: '2s' }} />

        <circle cx="266" cy="120" r="16" fill="none" stroke="#8aa0ab" strokeWidth="2" strokeDasharray="4 4" />
        <circle className="gs-a1-prepositions-place-drop" cx="266" cy="120" r="7" fill="#ffb020" style={{ animationDelay: '3.4s' }} />

        <text x="54" y="166" textAnchor="middle" fontSize="14" fill="#f1f7fb">in the box</text>
        <text x="160" y="166" textAnchor="middle" fontSize="14" fill="#f1f7fb">on the desk</text>
        <text x="266" y="166" textAnchor="middle" fontSize="14" fill="#f1f7fb">at home</text>
        <text x="160" y="196" textAnchor="middle" fontSize="14" fill="#8aa0ab">ichida · ustida · aniq joyda</text>
      </svg>
      <figcaption className="sr-only">
        Joy predloglari: in — ichida, on — ustida, at — aniq bir nuqtada.
      </figcaption>
    </figure>
  );
}
