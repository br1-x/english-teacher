import './css/d1.css';

const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export default function Scene() {
  return (
    <figure className="gscene gs-a1-present-simple">
      <svg viewBox="0 0 320 200" role="img" aria-label="A habit repeated every day of the week: I work every day. Dots fill in one by one.">
        <text x="160" y="46" textAnchor="middle" fontSize="18" fontWeight="700" fill="#f1f7fb">I work every day.</text>
        {days.map((d, i) => (
          <g key={i}>
            <circle
              className="gs-a1-present-simple-dot"
              cx={30 + i * 42}
              cy="110"
              r="12"
              fill="#58cc02"
              stroke="#37464f"
              strokeWidth="2"
              style={{ animationDelay: `${(i * 0.4).toFixed(1)}s` }}
            />
            <text x={30 + i * 42} y="146" textAnchor="middle" fontSize="14" fill="#8aa0ab">{d}</text>
          </g>
        ))}
        <text x="160" y="186" textAnchor="middle" fontSize="15" fill="#8aa0ab">odat va takrorlanish</text>
      </svg>
      <figcaption className="sr-only">
        Present Simple takroriy odatni bildiradi: har kuni (every day) work harakati nuqtalarda takrorlanadi.
      </figcaption>
    </figure>
  );
}
