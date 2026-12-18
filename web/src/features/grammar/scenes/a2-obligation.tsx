import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a2-obligation">
      <svg viewBox="0 0 360 200" role="img" aria-label="Balance scale: must is heavy, have to is outside rule, should is light advice">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <line x1="180" y1="50" x2="180" y2="150" stroke="#8aa0ab" strokeWidth="5" strokeLinecap="round" />
        <rect x="130" y="150" width="100" height="12" rx="4" fill="#8aa0ab" />
        <g className="gs-a2-obligation-beam">
        <line x1="70" y1="62" x2="290" y2="62" stroke="#f1f7fb" strokeWidth="5" strokeLinecap="round" />
        <line x1="70" y1="62" x2="60" y2="96" stroke="#8aa0ab" strokeWidth="2" />
        <line x1="70" y1="62" x2="92" y2="96" stroke="#8aa0ab" strokeWidth="2" />
        <rect x="28" y="96" width="84" height="34" rx="8" fill="#ffb020" />
        <text x="70" y="119" textAnchor="middle" fontSize="17" fontWeight="700" fill="#0f1a1e">must</text>
        <line x1="290" y1="62" x2="270" y2="96" stroke="#8aa0ab" strokeWidth="2" />
        <line x1="290" y1="62" x2="310" y2="96" stroke="#8aa0ab" strokeWidth="2" />
        <rect x="262" y="96" width="92" height="34" rx="8" fill="#58cc02" />
        <text x="308" y="119" textAnchor="middle" fontSize="17" fontWeight="700" fill="#0f1a1e">should</text>
        </g>
        <text x="180" y="180" textAnchor="middle" fontSize="15" fill="#8aa0ab">have to = tashqi qoida (majburiyat)</text>
      </svg>
      <figcaption className="sr-only">Must qat’iy majburiyat, have to tashqi qoida, should esa maslahat.</figcaption>
    </figure>
  );
}
