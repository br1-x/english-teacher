import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-c1-agreement">
      <svg viewBox="0 0 360 200" role="img" aria-label="The list of books is: list is the head noun, so the verb is singular. The books on the list are: books is plural. Ega va fe'l moslashuvi.">
        <g className="gs-c1-agreement-ra">
          <rect x="16" y="30" width="328" height="70" rx="12" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <text x="30" y="60" fontSize="16" fill="#f1f7fb">The <tspan fill="#58cc02" fontWeight="700">list</tspan> of books <tspan fill="#58cc02" fontWeight="700">is</tspan></text>
          <text x="30" y="86" fontSize="14" fill="#8aa0ab">head noun "list" = singular verb</text>
        </g>
        <g className="gs-c1-agreement-rb">
          <rect x="16" y="30" width="328" height="70" rx="12" fill="#1f2c33" stroke="#ffb020" strokeWidth="2" />
          <text x="30" y="60" fontSize="16" fill="#f1f7fb">The <tspan fill="#ffb020" fontWeight="700">books</tspan> on the list <tspan fill="#ffb020" fontWeight="700">are</tspan></text>
          <text x="30" y="86" fontSize="14" fill="#8aa0ab">head noun "books" = plural verb</text>
        </g>
        <text x="180" y="150" textAnchor="middle" fontSize="15" fill="#8aa0ab">ignore words between the subject and the verb</text>
        <text x="180" y="176" textAnchor="middle" fontSize="15" fill="#8aa0ab">the head noun decides the verb form</text>
      </svg>
      <figcaption className="sr-only">Ega va fe‘l orasidagi so‘zlar e‘tiborga olinmaydi: asosiy ot fe‘l shaklini belgilaydi. The list is, the books are.</figcaption>
    </figure>
  );
}
