import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b2-reduced-relatives">
      <svg viewBox="0 0 360 200" role="img" aria-label="The man who is standing there is my uncle becomes The man standing there is my uncle. Kesilgan nisbiy gap.">
        <g className="gs-b2-reduced-relatives-full">
          <rect x="14" y="60" width="332" height="60" rx="12" fill="#1f2c33" stroke="#37464f" />
          <text x="28" y="86" fontSize="16" fill="#f1f7fb">The man <tspan fill="#ffb020" fontWeight="700">who is</tspan></text>
          <text x="28" y="108" fontSize="16" fill="#f1f7fb">standing there is my uncle.</text>
        </g>
        <g className="gs-b2-reduced-relatives-short">
          <rect x="14" y="60" width="332" height="60" rx="12" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <text x="28" y="86" fontSize="16" fill="#f1f7fb">The man standing there</text>
          <text x="28" y="108" fontSize="16" fill="#f1f7fb">is my uncle.</text>
        </g>
        <text x="180" y="168" textAnchor="middle" fontSize="15" fill="#8aa0ab">who is ... removed, -ing stays</text>
      </svg>
      <figcaption className="sr-only">"who is" qismi olib tashlanadi va gap qisqaradi: the man standing there is my uncle.</figcaption>
    </figure>
  );
}
