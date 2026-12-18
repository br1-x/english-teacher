import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-c1-hedging">
      <svg viewBox="0 0 360 200" role="img" aria-label="A dart moves from the bullseye proves to the wide ring may suggest. Hedging: a softer claim. Ehtiyotkor akademik fikr.">
        <circle cx="180" cy="104" r="84" fill="none" stroke="#37464f" strokeWidth="2" strokeDasharray="6 6" />
        <circle cx="180" cy="104" r="52" fill="none" stroke="#37464f" strokeWidth="2" />
        <circle cx="180" cy="104" r="20" fill="#ffb020" opacity="0.3" />
        <text x="180" y="110" textAnchor="middle" fontSize="13" fontWeight="700" fill="#ffb020">proves</text>
        <text x="180" y="28" textAnchor="middle" fontSize="14" fill="#8aa0ab">may suggest, seems, tends to</text>

        <g className="gs-c1-hedging-dart">
          <circle cx="180" cy="104" r="8" fill="#58cc02" />
        </g>
        <text x="180" y="196" textAnchor="middle" fontSize="15" fill="#8aa0ab">softer claim: may / might / seems</text>
      </svg>
      <figcaption className="sr-only">Nuqta markazdan tashqi halqaga siljiydi: aniq da‘vo o‘rniga ehtiyotkor ibora (may suggest). Bu hedging deyiladi.</figcaption>
    </figure>
  );
}
