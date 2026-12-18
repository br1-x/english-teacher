import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a2-possessive-pronouns">
      <svg viewBox="0 0 360 200" role="img" aria-label="A book with a changing possessive pronoun: mine, yours, his, hers, ours, theirs">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="180" y="38" textAnchor="middle" fontSize="17" fill="#f1f7fb">This book is ...</text>
        <rect x="130" y="56" width="100" height="56" rx="8" fill="#37464f" />
        <text x="180" y="90" textAnchor="middle" fontSize="17" fontWeight="700" fill="#f1f7fb">book</text>
        <text className="gs-a2-possessive-pronouns-w1" x="180" y="150" textAnchor="middle" fontSize="26" fontWeight="700" fill="#58cc02">mine</text>
        <text className="gs-a2-possessive-pronouns-w2" x="180" y="150" textAnchor="middle" fontSize="26" fontWeight="700" fill="#58cc02">yours</text>
        <text className="gs-a2-possessive-pronouns-w3" x="180" y="150" textAnchor="middle" fontSize="26" fontWeight="700" fill="#58cc02">his</text>
        <text className="gs-a2-possessive-pronouns-w4" x="180" y="150" textAnchor="middle" fontSize="26" fontWeight="700" fill="#58cc02">hers</text>
        <text className="gs-a2-possessive-pronouns-w5" x="180" y="150" textAnchor="middle" fontSize="26" fontWeight="700" fill="#58cc02">ours</text>
        <text className="gs-a2-possessive-pronouns-w6" x="180" y="150" textAnchor="middle" fontSize="26" fontWeight="700" fill="#58cc02">theirs</text>
        <text x="180" y="184" textAnchor="middle" fontSize="15" fill="#8aa0ab">egalik olmosh: ot o‘rnida</text>
      </svg>
      <figcaption className="sr-only">Egalik olmoshlari ot o‘rniga keladi: this book is mine, yours, his, hers, ours, theirs.</figcaption>
    </figure>
  );
}
