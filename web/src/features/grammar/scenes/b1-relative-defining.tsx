import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b1-relative-defining">
      <svg viewBox="0 0 360 200" role="img" aria-label="A crowd where the defining clause picks out three specific people who glow">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="180" y="30" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">The man who lives here</text>
        <circle cx="45" cy="68" r="16" fill="#37464f" />
        <circle className="gs-b1-relative-defining-m" cx="105" cy="68" r="16" fill="#58cc02" />
        <circle cx="165" cy="68" r="16" fill="#37464f" />
        <circle cx="225" cy="68" r="16" fill="#37464f" />
        <circle cx="285" cy="68" r="16" fill="#37464f" />
        <circle cx="345" cy="68" r="16" fill="#37464f" />
        <circle cx="45" cy="118" r="16" fill="#37464f" />
        <circle className="gs-b1-relative-defining-m" cx="105" cy="118" r="16" fill="#58cc02" />
        <circle cx="165" cy="118" r="16" fill="#37464f" />
        <circle cx="225" cy="118" r="16" fill="#37464f" />
        <circle className="gs-b1-relative-defining-m" cx="285" cy="118" r="16" fill="#58cc02" />
        <circle cx="345" cy="118" r="16" fill="#37464f" />
        <text x="180" y="170" textAnchor="middle" fontSize="15" fill="#8aa0ab">who = aniq odamni ajratadi</text>
        <text x="180" y="190" textAnchor="middle" fontSize="14" fill="#8aa0ab">Vergul yo‘q: ma’lumot ajralmaydi</text>
      </svg>
      <figcaption className="sr-only">Defining relative clause aniq odamni yoki narsani ajratib beradi: The man who lives here.</figcaption>
    </figure>
  );
}
