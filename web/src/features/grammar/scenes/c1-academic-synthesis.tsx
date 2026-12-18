import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-c1-academic-synthesis">
      <svg viewBox="0 0 360 200" role="img" aria-label="Four building blocks drop into one paragraph: topic sentence, evidence, hedge, linking word. Akademik paragraf yig‘ilishi.">
        <rect x="16" y="14" width="328" height="34" rx="10" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" className="gs-c1-academic-synthesis-c1" />
        <text x="30" y="36" fontSize="14" fill="#58cc02" className="gs-c1-academic-synthesis-c1">topic sentence (claim)</text>

        <rect x="16" y="56" width="328" height="34" rx="10" fill="#1f2c33" stroke="#37464f" className="gs-c1-academic-synthesis-c2" />
        <text x="30" y="78" fontSize="14" fill="#f1f7fb" className="gs-c1-academic-synthesis-c2">evidence (data, example)</text>

        <rect x="16" y="98" width="328" height="34" rx="10" fill="#1f2c33" stroke="#ffb020" strokeWidth="2" className="gs-c1-academic-synthesis-c3" />
        <text x="30" y="120" fontSize="14" fill="#ffb020" className="gs-c1-academic-synthesis-c3">hedge (may, seems, tends to)</text>

        <rect x="16" y="140" width="328" height="34" rx="10" fill="#1f2c33" stroke="#37464f" className="gs-c1-academic-synthesis-c4" />
        <text x="30" y="162" fontSize="14" fill="#f1f7fb" className="gs-c1-academic-synthesis-c4">link (however, therefore)</text>
      </svg>
      <figcaption className="sr-only">Gap, dalil, ehtiyotkor ibora va bog‘lovchi bir paragrafga yig‘iladi. Bu akademik yozuvda grammatikani birlashtirish.</figcaption>
    </figure>
  );
}
