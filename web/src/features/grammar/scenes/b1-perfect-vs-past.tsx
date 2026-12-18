import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b1-perfect-vs-past">
      <svg viewBox="0 0 360 200" role="img" aria-label="Past Simple: a closed event in 2019. Present Perfect: a line from the past to now">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <text x="24" y="34" fontSize="15" fontWeight="700" fill="#8aa0ab">Past Simple</text>
        <rect x="30" y="42" width="150" height="30" rx="6" fill="#37464f" />
        <text x="105" y="62" textAnchor="middle" fontSize="15" fill="#f1f7fb">I visited Paris</text>
        <text x="200" y="62" fontSize="15" fill="#8aa0ab">in 2019</text>
        <text x="24" y="104" fontSize="15" fontWeight="700" fill="#8aa0ab">Present Perfect</text>
        <line x1="30" y1="150" x2="330" y2="150" stroke="#8aa0ab" strokeWidth="2" />
        <rect className="gs-b1-perfect-vs-past-bar" x="60" y="130" width="260" height="8" rx="4" fill="#58cc02" />
        <text x="325" y="122" textAnchor="end" fontSize="14" fontWeight="700" fill="#58cc02">now</text>
        <text x="60" y="122" fontSize="14" fill="#8aa0ab">past</text>
        <text x="180" y="180" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">I have visited Paris.</text>
      </svg>
      <figcaption className="sr-only">Past Simple aniq o‘tmish vaqtni, Present Perfect hozirgacha ta’sir qiladigan o‘tmishni bildiradi.</figcaption>
    </figure>
  );
}
