import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-c1-complex-noun-phrases">
      <svg viewBox="0 0 360 200" role="img" aria-label="Nested boxes: the head noun growth in the centre, with rapid and of urban populations around it. Murakkab ot ibora.">
        <rect x="20" y="40" width="320" height="120" rx="16" fill="none" stroke="#37464f" strokeWidth="2" />
        <text x="36" y="62" fontSize="13" fill="#8aa0ab">the ... of ...</text>

        <g className="gs-c1-complex-noun-phrases-mod1">
          <rect x="36" y="80" width="90" height="72" rx="10" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <text x="81" y="112" textAnchor="middle" fontSize="15" fill="#58cc02">the rapid</text>
          <text x="81" y="134" textAnchor="middle" fontSize="13" fill="#8aa0ab">modifier</text>
        </g>

        <rect x="136" y="80" width="88" height="72" rx="10" fill="#ffb020" />
        <text x="180" y="122" textAnchor="middle" fontSize="18" fontWeight="700" fill="#131f24">growth</text>

        <g className="gs-c1-complex-noun-phrases-mod2">
          <rect x="234" y="80" width="90" height="72" rx="10" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <text x="279" y="112" textAnchor="middle" fontSize="15" fill="#58cc02">of urban</text>
          <text x="279" y="134" textAnchor="middle" fontSize="15" fill="#58cc02">populations</text>
        </g>

        <text x="180" y="184" textAnchor="middle" fontSize="15" fill="#8aa0ab">head noun in the centre, modifiers around it</text>
      </svg>
      <figcaption className="sr-only">Markaziy ot (growth) avval chiqadi, sifatlovchi va of-qismlari uning atrofida kengayadi.</figcaption>
    </figure>
  );
}
