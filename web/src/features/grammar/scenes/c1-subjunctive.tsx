import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-c1-subjunctive">
      <svg viewBox="0 0 360 200" role="img" aria-label="A switch slides from real (if he is here) to unreal (if he were here). Subjunctive: were for unreal situations. Subjunktiv: xayoliy vaziyat.">
        <text x="40" y="30" fontSize="14" fill="#58cc02" fontWeight="700">real</text>
        <text x="320" y="30" textAnchor="end" fontSize="14" fill="#ffb020" fontWeight="700">unreal</text>
        <rect x="40" y="80" width="280" height="22" rx="11" fill="#37464f" />
        <g className="gs-c1-subjunctive-knob">
          <circle cx="300" cy="91" r="18" fill="#ffb020" />
        </g>
        <text x="60" y="140" fontSize="16" fill="#58cc02">if he is here</text>
        <text x="300" y="140" textAnchor="end" fontSize="16" fill="#ffb020">if he were here</text>
        <text x="180" y="180" textAnchor="middle" fontSize="15" fill="#8aa0ab">unreal: were for every subject</text>
      </svg>
      <figcaption className="sr-only">Tugmacha haqiqatdan xayoliy holatga suriladi: if he is here va if he were here. Xayoliy holatda were ishlatiladi.</figcaption>
    </figure>
  );
}
