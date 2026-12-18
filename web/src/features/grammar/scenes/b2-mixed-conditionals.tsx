import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b2-mixed-conditionals">
      <svg viewBox="0 0 360 220" role="img" aria-label="A past condition (had studied) curves into a present result (would be). Aralash shart: o‘tgan shart, hozirgi natija.">
        <text x="30" y="22" fontSize="14" fontWeight="700" fill="#8aa0ab">PAST</text>
        <line x1="30" y1="50" x2="330" y2="50" stroke="#37464f" strokeWidth="2" />
        <circle cx="90" cy="50" r="7" fill="#ffb020" />
        <text x="104" y="36" fontSize="15" fill="#ffb020">had studied</text>

        <text x="30" y="200" fontSize="14" fontWeight="700" fill="#8aa0ab">NOW</text>
        <line x1="30" y1="170" x2="330" y2="170" stroke="#37464f" strokeWidth="2" />
        <circle cx="280" cy="170" r="7" fill="#58cc02" />
        <text x="280" y="152" textAnchor="middle" fontSize="15" fill="#58cc02">would be</text>

        <path d="M90 50 C 90 110, 200 110, 280 170" stroke="#ffb020" strokeWidth="3" fill="none" className="gs-b2-mixed-conditionals-curve" />
      </svg>
      <figcaption className="sr-only">O‘tgan vaqtdagi shart hozirgi natijaga bog‘lanadi: agar o‘qiganimda, hozir shifokor bo‘lardim.</figcaption>
    </figure>
  );
}
