import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a2-gerund-infinitive">
      <svg viewBox="0 0 360 200" role="img" aria-label="Two cards: enjoy + swimming (-ing) and want + to swim (to), lit alternately">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <rect className="gs-a2-gerund-infinitive-ca" x="20" y="22" width="320" height="72" rx="14" fill="#1f2c33" strokeWidth="2" />
        <text x="36" y="46" fontSize="14" fill="#8aa0ab">-ing (gerund)</text>
        <text x="36" y="80" fontSize="22" fontWeight="700" fill="#f1f7fb">enjoy swimming</text>
        <rect className="gs-a2-gerund-infinitive-cb" x="20" y="108" width="320" height="72" rx="14" fill="#1f2c33" strokeWidth="2" />
        <text x="36" y="132" fontSize="14" fill="#8aa0ab">to (infinitive)</text>
        <text x="36" y="166" fontSize="22" fontWeight="700" fill="#f1f7fb">want to swim</text>
      </svg>
      <figcaption className="sr-only">Ba’zi fe’llardan keyin -ing (enjoy swimming), ba’zilaridan keyin to (want to swim) keladi.</figcaption>
    </figure>
  );
}
