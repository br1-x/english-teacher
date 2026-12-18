import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-c1-punctuation">
      <svg viewBox="0 0 360 200" role="img" aria-label="A sentence with a comma, a semicolon and a full stop, each pause highlighted in turn. Tinish belgilari va pauza.">
        <rect x="14" y="30" width="332" height="100" rx="12" fill="#1f2c33" stroke="#37464f" />
        <text x="26" y="66" fontSize="17" fill="#f1f7fb">I came early</text>
        <text x="124" y="66" fontSize="22" fontWeight="700" fill="#ffb020" className="gs-c1-punctuation-sep1">,</text>
        <text x="140" y="66" fontSize="17" fill="#f1f7fb">she left</text>
        <text x="214" y="66" fontSize="22" fontWeight="700" fill="#58cc02" className="gs-c1-punctuation-sep2">;</text>
        <text x="26" y="106" fontSize="17" fill="#f1f7fb">we talked</text>
        <text x="132" y="106" fontSize="22" fontWeight="700" fill="#58cc02" className="gs-c1-punctuation-sep3">.</text>

        <text x="26" y="150" fontSize="14" fill="#ffb020">, comma: short pause</text>
        <text x="26" y="172" fontSize="14" fill="#58cc02">; semicolon: linked clauses</text>
      </svg>
      <figcaption className="sr-only">Vergul qisqa pauza, nuqtali vergul ikki bog‘liq gapni ajratadi, nuqta fikrni yakunlaydi.</figcaption>
    </figure>
  );
}
