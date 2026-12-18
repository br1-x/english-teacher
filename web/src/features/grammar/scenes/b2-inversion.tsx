import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b2-inversion">
      <svg viewBox="0 0 360 200" role="img" aria-label="I have never seen becomes Never have I seen. Words swap places after a negative word. So'z tartibi almashadi.">
        <text x="180" y="34" textAnchor="middle" fontSize="15" fill="#8aa0ab">I have never seen → Never have I seen</text>

        <g className="gs-b2-inversion-never">
          <rect x="20" y="70" width="70" height="44" rx="10" fill="#1f2c33" stroke="#58cc02" strokeWidth="2" />
          <text x="55" y="98" textAnchor="middle" fontSize="15" fontWeight="700" fill="#58cc02">Never</text>
        </g>

        <rect x="100" y="70" width="70" height="44" rx="10" fill="#1f2c33" stroke="#37464f" />
        <text x="135" y="98" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">have</text>

        <g className="gs-b2-inversion-i">
          <rect x="180" y="70" width="70" height="44" rx="10" fill="#1f2c33" stroke="#ffb020" strokeWidth="2" />
          <text x="215" y="98" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">I</text>
        </g>

        <rect x="260" y="70" width="70" height="44" rx="10" fill="#1f2c33" stroke="#37464f" />
        <text x="295" y="98" textAnchor="middle" fontSize="16" fontWeight="700" fill="#f1f7fb">seen</text>

        <text x="180" y="150" textAnchor="middle" fontSize="15" fill="#8aa0ab">auxiliary and subject swap after a negative word</text>
      </svg>
      <figcaption className="sr-only">Inkor so‘zi gap boshiga chiqadi va yordamchi fe‘l bilan ega o‘rin almashadi: Never have I seen.</figcaption>
    </figure>
  );
}
