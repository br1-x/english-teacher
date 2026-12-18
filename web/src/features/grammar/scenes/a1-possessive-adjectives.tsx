import './css/d1.css';

const tags = ['my', 'your', 'his', 'her', 'its', 'our', 'their'];

export default function Scene() {
  return (
    <figure className="gscene gs-a1-possessive-adjectives">
      <svg viewBox="0 0 320 200" role="img" aria-label="A book with a possessive tag: my, your, his, her, its, our, their take turns before the noun book.">
        <rect x="100" y="96" width="120" height="80" rx="8" fill="#1f2c33" stroke="#37464f" />
        <text x="160" y="142" textAnchor="middle" fontSize="20" fontWeight="700" fill="#f1f7fb">book</text>
        {tags.map((tag, i) => (
          <g
            key={tag}
            className={i === 0 ? 'gs-a1-possessive-adjectives-tag' : 'gs-a1-possessive-adjectives-tag gs-a1-possessive-adjectives-alt'}
            style={{ animationDelay: `${i}s` }}
          >
            <rect x="110" y="50" width="100" height="32" rx="16" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
            <text x="160" y="72" textAnchor="middle" fontSize="18" fontWeight="700" fill="#58cc02">{tag}</text>
          </g>
        ))}
        <text x="160" y="186" textAnchor="middle" fontSize="15" fill="#8aa0ab">egalik sifati + ot</text>
      </svg>
      <figcaption className="sr-only">
        Egalik sifatlari ot oldidan keladi: my book, your book, his book, her book, its book, our book, their book.
      </figcaption>
    </figure>
  );
}
