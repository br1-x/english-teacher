import './css/d1.css';

const dots = [
  [56, 96],
  [84, 96],
  [112, 96],
  [70, 122],
  [100, 122],
];

export default function Scene() {
  return (
    <figure className="gscene gs-a1-some-any">
      <svg viewBox="0 0 320 200" role="img" aria-label="Some fills a jar in positive sentences, any with a question mark in negatives and questions.">
        <rect x="30" y="50" width="110" height="96" rx="14" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
        <rect x="180" y="50" width="110" height="96" rx="14" fill="#1f2c33" stroke="#ffb020" strokeWidth="2" />
        {dots.map(([cx, cy], i) => (
          <circle
            key={`${cx}-${cy}`}
            className="gs-a1-some-any-pop"
            cx={cx}
            cy={cy}
            r="9"
            fill="#58cc02"
            style={{ animationDelay: `${(i * 0.3).toFixed(1)}s` }}
          />
        ))}
        <text x="235" y="104" textAnchor="middle" dominantBaseline="middle" fontSize="28" fontWeight="700" fill="#ffb020">?</text>
        <text x="85" y="166" textAnchor="middle" fontSize="18" fontWeight="700" fill="#58cc02">some</text>
        <text x="235" y="166" textAnchor="middle" fontSize="18" fontWeight="700" fill="#ffb020">any</text>
        <text x="160" y="190" textAnchor="middle" fontSize="14" fill="#8aa0ab">some: darak · any: inkor/savol</text>
      </svg>
      <figcaption className="sr-only">
        Some darak gapda, any inkor va savol gapda ishlatiladi: I have some milk, I don’t have any milk.
      </figcaption>
    </figure>
  );
}
