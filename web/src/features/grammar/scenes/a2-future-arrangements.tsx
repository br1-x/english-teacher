import './css/d1.css';

const cells: [number, number, number][] = [
  [1, 34, 96], [2, 62, 96], [3, 90, 96], [4, 118, 96], [5, 146, 96], [6, 174, 96],
  [7, 34, 124], [8, 62, 124], [9, 90, 124], [10, 118, 124], [11, 146, 124], [12, 174, 124],
  [13, 34, 152], [14, 62, 152], [15, 90, 152], [16, 118, 152], [17, 146, 152], [18, 174, 152],
];

export default function Scene() {
  return (
    <figure className="gscene gs-a2-future-arrangements">
      <svg viewBox="0 0 320 200" role="img" aria-label="A calendar with a planned day highlighted. We are meeting on Friday at 5 o’clock: a fixed arrangement for the future.">
        <rect x="16" y="40" width="190" height="144" rx="10" fill="#1f2c33" stroke="#37464f" />
        <text x="111" y="62" textAnchor="middle" fontSize="14" fill="#8aa0ab">Hafta</text>
        <circle className="gs-a2-future-arrangements-pulse" cx="118" cy="124" r="14" fill="#58cc02" fillOpacity="0.25" stroke="#58cc02" strokeWidth="2" />
        {cells.map(([n, x, y]) => (
          <text key={n} x={x} y={y + 5} textAnchor="middle" fontSize="14" fill={n === 10 ? '#58cc02' : '#8aa0ab'}>{n}</text>
        ))}
        <g className="gs-a2-future-arrangements-show" style={{ animationDelay: '0.8s' }}>
          <text x="222" y="92" fontSize="15" fill="#f1f7fb">We are meeting</text>
        </g>
        <g className="gs-a2-future-arrangements-show" style={{ animationDelay: '1.6s' }}>
          <text x="222" y="116" fontSize="15" fontWeight="700" fill="#58cc02">on Friday</text>
        </g>
        <g className="gs-a2-future-arrangements-show" style={{ animationDelay: '2.4s' }}>
          <text x="222" y="140" fontSize="15" fill="#f1f7fb">at 5 o’clock.</text>
        </g>
        <text x="160" y="194" textAnchor="middle" fontSize="14" fill="#8aa0ab">Present Continuous: aniq reja</text>
      </svg>
      <figcaption className="sr-only">
        Present Continuous kelajakdagi oldindan belgilangan rejalarni bildiradi: We are meeting on Friday at 5 o’clock.
      </figcaption>
    </figure>
  );
}
