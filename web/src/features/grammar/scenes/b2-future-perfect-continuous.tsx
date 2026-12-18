import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b2-future-perfect-continuous">
      <svg viewBox="0 0 360 200" role="img" aria-label="A bar grows along a timeline up to a future flag. Will have been working. Kelajakda davom etib boradigan ish.">
        <text x="180" y="40" textAnchor="middle" fontSize="18" fontWeight="700" fill="#f1f7fb">will have been working</text>
        <line x1="40" y1="122" x2="330" y2="122" stroke="#37464f" strokeWidth="2" />
        <rect x="40" y="98" width="280" height="18" rx="9" fill="#58cc02" className="gs-b2-future-perfect-continuous-bar" />
        <g className="gs-b2-future-perfect-continuous-flag">
          <line x1="322" y1="64" x2="322" y2="122" stroke="#ffb020" strokeWidth="3" />
          <polygon points="322,64 348,74 322,84" fill="#ffb020" />
        </g>
        <text x="40" y="156" fontSize="15" fill="#8aa0ab">now</text>
        <text x="322" y="156" textAnchor="middle" fontSize="15" fill="#ffb020">2030</text>
      </svg>
      <figcaption className="sr-only">Yashil chiziq vaqt chizig‘i bo‘ylab kelajakdagi bayroqqacha cho‘ziladi: ish hozirdan boshlanib, o‘sha paytgacha davom etadi.</figcaption>
    </figure>
  );
}
