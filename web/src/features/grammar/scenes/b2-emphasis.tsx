import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b2-emphasis">
      <svg viewBox="0 0 360 200" role="img" aria-label="A cleft sentence: It was the bus that made me late. The spotlight falls on the emphasised part. Urg‘u: it was ... that.">
        <g className="gs-b2-emphasis-cleft">
          <path d="M26 92 L26 66 L120 66" fill="none" stroke="#8aa0ab" strokeWidth="2" />
          <path d="M248 66 L334 66 L334 92" fill="none" stroke="#8aa0ab" strokeWidth="2" />
          <text x="70" y="58" fontSize="14" fill="#8aa0ab">It was</text>
          <text x="290" y="58" textAnchor="middle" fontSize="14" fill="#8aa0ab">that made me late</text>
        </g>
        <rect x="26" y="100" width="88" height="44" rx="10" fill="#1f2c33" stroke="#37464f" />
        <text x="70" y="128" textAnchor="middle" fontSize="16" fill="#f1f7fb">It was</text>
        <rect x="124" y="92" width="112" height="60" rx="12" fill="#1f2c33" stroke="#ffb020" strokeWidth="3" />
        <rect x="124" y="92" width="112" height="60" rx="12" fill="#ffb020" className="gs-b2-emphasis-mid" opacity="0.25" />
        <text x="180" y="128" textAnchor="middle" fontSize="17" fontWeight="700" fill="#ffb020">the bus</text>
        <rect x="246" y="100" width="88" height="44" rx="10" fill="#1f2c33" stroke="#37464f" />
        <text x="290" y="128" textAnchor="middle" fontSize="16" fill="#f1f7fb">that...</text>
        <text x="180" y="184" textAnchor="middle" fontSize="15" fill="#8aa0ab">the bus made me late</text>
      </svg>
      <figcaption className="sr-only">Gapning asosiy qismi yorug‘lik ostiga olinadi: It was the bus that made me late. It was ... that urg‘u tuzilmasi.</figcaption>
    </figure>
  );
}
