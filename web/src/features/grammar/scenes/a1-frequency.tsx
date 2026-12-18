import './css/d1.css';

const scale = [
  { word: 'never', x: 30 },
  { word: 'sometimes', x: 100 },
  { word: 'often', x: 165 },
  { word: 'usually', x: 230 },
  { word: 'always', x: 290 },
];

export default function Scene() {
  return (
    <figure className="gscene gs-a1-frequency">
      <svg viewBox="0 0 320 200" role="img" aria-label="Frequency scale from never to always. A dot slides along it, showing how often I eat breakfast.">
        <text x="160" y="34" textAnchor="middle" fontSize="16" fill="#f1f7fb">I always eat breakfast.</text>
        <line x1="24" y1="96" x2="296" y2="96" stroke="#37464f" strokeWidth="4" strokeLinecap="round" />
        {scale.map((s) => (
          <g key={s.word}>
            <line x1={s.x} y1="88" x2={s.x} y2="104" stroke="#8aa0ab" strokeWidth="2" />
            <text x={s.x} y="130" textAnchor="middle" fontSize="15" fill="#8aa0ab">{s.word}</text>
          </g>
        ))}
        <circle className="gs-a1-frequency-dot" cx="30" cy="96" r="9" fill="#58cc02" />
        <text x="160" y="176" textAnchor="middle" fontSize="14" fill="#8aa0ab">gap oldidan: har doim → hech qachon</text>
      </svg>
      <figcaption className="sr-only">
        Takrorlanish ravishlari never dan always gacha bo‘lgan shkalada joylashadi; nuqta shu shkala bo‘ylab siljiydi.
      </figcaption>
    </figure>
  );
}
