import './css/d1.css';

const bins = [
  { label: 'qanday', word: 'quickly', x: 8, stroke: '#58cc02', delay: '0s' },
  { label: 'qachon', word: 'yesterday', x: 114, stroke: '#ffb020', delay: '1.6s' },
  { label: 'qayerda', word: 'here', x: 220, stroke: '#8aa0ab', delay: '3.2s' },
];

export default function Scene() {
  return (
    <figure className="gscene gs-a1-adverbs-basic">
      <svg viewBox="0 0 320 200" role="img" aria-label="Adverb cards fall into three bins: quickly answers how, yesterday answers when, here answers where.">
        <text x="160" y="18" textAnchor="middle" fontSize="14" fill="#8aa0ab">qanday? · qachon? · qayerda?</text>
        {bins.map((b) => (
          <g key={b.label}>
            <rect x={b.x} y="124" width="92" height="52" rx="10" fill="#1f2c33" stroke="#37464f" />
            <text x={b.x + 46} y="156" textAnchor="middle" fontSize="15" fill="#8aa0ab">{b.label}</text>
          </g>
        ))}
        {bins.map((b) => (
          <g key={b.word}>
            <rect
              className="gs-a1-adverbs-basic-fall"
              x={b.x + 2}
              y="30"
              width="88"
              height="28"
              rx="14"
              fill="#1f2c33"
              stroke={b.stroke}
              strokeWidth="2"
              style={{ animationDelay: b.delay }}
            />
            <text
              className="gs-a1-adverbs-basic-fall"
              x={b.x + 46}
              y="49"
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="15"
              fill="#f1f7fb"
              style={{ animationDelay: b.delay }}
            >
              {b.word}
            </text>
          </g>
        ))}
      </svg>
      <figcaption className="sr-only">
        Ravishlar gapda qanday, qachon yoki qayerda ekanini bildiradi: quickly (qanday), yesterday (qachon), here (qayerda).
      </figcaption>
    </figure>
  );
}
