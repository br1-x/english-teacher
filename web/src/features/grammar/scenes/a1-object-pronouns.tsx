import './css/d1.css';

const pairs: [string, string][] = [
  ['I', 'me'],
  ['you', 'you'],
  ['he', 'him'],
  ['she', 'her'],
  ['we', 'us'],
  ['they', 'them'],
];

export default function Scene() {
  return (
    <figure className="gscene gs-a1-object-pronouns">
      <svg viewBox="0 0 320 200" role="img" aria-label="Subject pronouns turn into object pronouns: I to me, he to him, they to them, shown row by row.">
        <text x="160" y="28" textAnchor="middle" fontSize="15" fill="#8aa0ab">Ega → Obyekt</text>
        {pairs.map(([subject, object], i) => (
          <g
            key={subject}
            className="gs-a1-object-pronouns-show"
            style={{ animationDelay: `${(i * 0.4).toFixed(1)}s` }}
          >
            <text x="96" y={62 + i * 26} textAnchor="end" fontSize="17" fill="#f1f7fb">{subject}</text>
            <text x="160" y={62 + i * 26} textAnchor="middle" fontSize="17" fill="#ffb020">→</text>
            <text x="224" y={62 + i * 26} textAnchor="start" fontSize="17" fontWeight="700" fill="#58cc02">{object}</text>
          </g>
        ))}
      </svg>
      <figcaption className="sr-only">
        Ega olmoshi gapda ob’ekt bo‘lganda o‘zgaradi: I → me, he → him, they → them.
      </figcaption>
    </figure>
  );
}
