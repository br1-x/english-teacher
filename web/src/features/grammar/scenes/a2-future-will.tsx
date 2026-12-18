import './css/d1.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a2-future-will">
      <svg viewBox="0 0 320 200" role="img" aria-label="A light bulb turns on at the moment of decision: I will help you! Negative: I won’t be late.">
        <text x="20" y="30" fontSize="14" fill="#8aa0ab">lahzali qaror</text>
        <circle className="gs-a2-future-will-bulb" cx="90" cy="92" r="32" fill="#ffb020" stroke="#37464f" strokeWidth="2" />
        <rect x="76" y="124" width="28" height="14" rx="3" fill="#37464f" />
        <g className="gs-a2-future-will-show" style={{ animationDelay: '0.8s' }}>
          <text x="150" y="88" fontSize="17" fontWeight="700" fill="#58cc02">I will help you!</text>
        </g>
        <g className="gs-a2-future-will-show" style={{ animationDelay: '2.8s' }}>
          <text x="150" y="124" fontSize="17" fontWeight="700" fill="#ffb020">I won’t be late.</text>
        </g>
        <text x="160" y="180" textAnchor="middle" fontSize="14" fill="#8aa0ab">will = qaror · won’t = will not</text>
      </svg>
      <figcaption className="sr-only">
        Will shu lahzada qilingan qaror yoki va’dani bildiradi: I will help you! Won’t — inkor shakli.
      </figcaption>
    </figure>
  );
}
