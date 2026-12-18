import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-c1-nonfinite">
      <svg viewBox="0 0 360 200" role="img" aria-label="A long clause When he had finished the work, he left shrinks to Having finished the work, he left, then to Tired, he left with no verb. Fe'lsiz ibora.">
        <rect x="14" y="60" width="332" height="66" rx="12" fill="#1f2c33" stroke="#37464f" className="gs-c1-nonfinite-r1" />
        <text x="28" y="88" fontSize="15" fill="#f1f7fb">When he had finished the work,</text>
        <text x="28" y="112" fontSize="15" fill="#f1f7fb">he left.</text>
        <text x="28" y="146" fontSize="13" fill="#8aa0ab" className="gs-c1-nonfinite-r1">full clause: subject + verb</text>

        <rect x="14" y="60" width="332" height="66" rx="12" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" className="gs-c1-nonfinite-r2" />
        <text x="28" y="88" fontSize="16" fill="#58cc02" className="gs-c1-nonfinite-r2">Having finished the work,</text>
        <text x="28" y="112" fontSize="16" fill="#f1f7fb" className="gs-c1-nonfinite-r2">he left.</text>
        <text x="28" y="146" fontSize="13" fill="#8aa0ab" className="gs-c1-nonfinite-r2">-ing participle clause</text>

        <rect x="14" y="60" width="332" height="66" rx="12" fill="#1f2c33" stroke="#ffb020" strokeWidth="2" className="gs-c1-nonfinite-r3" />
        <text x="28" y="88" fontSize="18" fontWeight="700" fill="#ffb020" className="gs-c1-nonfinite-r3">Tired, he left.</text>
        <text x="28" y="146" fontSize="13" fill="#8aa0ab" className="gs-c1-nonfinite-r3">no verb: adjective phrase</text>

        <text x="180" y="184" textAnchor="middle" fontSize="15" fill="#8aa0ab">the subject is shared, so the verb is dropped</text>
      </svg>
      <figcaption className="sr-only">Uzun gap qisqarib, fe‘lsiz iboraga aylanadi: Tired, he left. Ega umumiy bo‘lsa, fe‘l tushib qoladi.</figcaption>
    </figure>
  );
}
