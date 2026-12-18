import './css/d1.css';

const words = ['who', 'what', 'where', 'when', 'why', 'how'];

export default function Scene() {
  return (
    <figure className="gscene gs-a1-question-words">
      <svg viewBox="0 0 320 200" role="img" aria-label="Six question words pop in one by one: who, what, where, when, why, how.">
        <text x="160" y="30" textAnchor="middle" fontSize="16" fill="#8aa0ab">Savol so‘zlari</text>
        {words.map((w, i) => {
          const col = i % 3;
          const row = Math.floor(i / 3);
          const x = 12 + col * 102;
          const y = 50 + row * 66;
          return (
            <g
              key={w}
              className="gs-a1-question-words-pop"
              style={{ animationDelay: `${(i * 0.4).toFixed(1)}s` }}
            >
              <rect x={x} y={y} width="92" height="44" rx="22" fill="#1f2c33" stroke={i % 2 === 0 ? '#58cc02' : '#ffb020'} strokeWidth="2" />
              <text x={x + 46} y={y + 22} textAnchor="middle" dominantBaseline="middle" fontSize="18" fontWeight="700" fill="#f1f7fb">{w}</text>
            </g>
          );
        })}
        <text x="160" y="188" textAnchor="middle" fontSize="14" fill="#8aa0ab">Savol so‘zi gap boshiga qo‘yiladi</text>
      </svg>
      <figcaption className="sr-only">
        Savol so‘zlari: who (kim), what (nima), where (qayerda), when (qachon), why (nega), how (qanday).
      </figcaption>
    </figure>
  );
}
