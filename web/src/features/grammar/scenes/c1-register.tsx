import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-c1-register">
      <svg viewBox="0 0 360 200" role="img" aria-label="A slider moves from informal to formal. Informal: Hey, got it? Formal: I have received your message. Register: rasmiy va norasmiy uslub.">
        <text x="40" y="26" fontSize="14" fill="#58cc02" fontWeight="700">informal</text>
        <text x="320" y="26" textAnchor="end" fontSize="14" fill="#ffb020" fontWeight="700">formal</text>
        <rect x="40" y="46" width="280" height="14" rx="7" fill="#37464f" />
        <g className="gs-c1-register-knob">
          <circle cx="310" cy="53" r="14" fill="#ffb020" />
        </g>

        <g className="gs-c1-register-inf">
          <rect x="16" y="82" width="328" height="60" rx="12" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <text x="180" y="108" textAnchor="middle" fontSize="16" fill="#58cc02">Hey, got it? Thanks a bunch!</text>
          <text x="180" y="130" textAnchor="middle" fontSize="13" fill="#8aa0ab">short, casual, contractions</text>
        </g>

        <g className="gs-c1-register-for">
          <rect x="16" y="82" width="328" height="60" rx="12" fill="#1f2c33" stroke="#ffb020" strokeWidth="2" />
          <text x="180" y="108" textAnchor="middle" fontSize="16" fill="#ffb020">I have received your message.</text>
          <text x="180" y="130" textAnchor="middle" fontSize="13" fill="#8aa0ab">full forms, passive, precise verbs</text>
        </g>

        <text x="180" y="176" textAnchor="middle" fontSize="15" fill="#8aa0ab">grammar choices change with the audience</text>
      </svg>
      <figcaption className="sr-only">Uslub norasmiydan rasmiyga o‘tadi: Hey, got it? dan I have received your message. Grammatika tanlovi auditoriyaga bog‘liq.</figcaption>
    </figure>
  );
}
