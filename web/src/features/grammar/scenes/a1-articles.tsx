import './css/d1.css';

const rows: { article: string; noun: string; y: number; delay: string }[] = [
  { article: 'a', noun: 'dog', y: 60, delay: '0s' },
  { article: 'an', noun: 'apple', y: 110, delay: '1.5s' },
  { article: 'the', noun: 'sun', y: 160, delay: '3s' },
];

export default function Scene() {
  return (
    <figure className="gscene gs-a1-articles">
      <svg viewBox="0 0 320 200" role="img" aria-label="Articles: a dog, an apple, the sun. A and an come before a new noun, the before a known one.">
        {rows.map((row) => (
          <g key={row.noun} className="gs-a1-articles-show" style={{ animationDelay: row.delay }}>
            <rect x="16" y={row.y - 22} width="62" height="34" rx="17" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
            <text x="47" y={row.y + 1} textAnchor="middle" dominantBaseline="middle" fontSize="17" fontWeight="700" fill="#ffb020">{row.article}</text>
            <text x="96" y={row.y + 1} dominantBaseline="middle" fontSize="18" fill="#f1f7fb">{row.noun}</text>
          </g>
        ))}
        <text x="160" y="196" textAnchor="middle" fontSize="14" fill="#8aa0ab">a/an — birinchi marta · the — aniq</text>
      </svg>
      <figcaption className="sr-only">
        ‘a’ va ‘an’ birinchi marta tilga olinadigan ot oldida, ‘the’ esa aniq ot oldida keladi: a dog, an apple, the sun.
      </figcaption>
    </figure>
  );
}
