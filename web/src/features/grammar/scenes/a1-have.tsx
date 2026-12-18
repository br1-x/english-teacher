import './css/d1.css';

const leftDots = [50, 84, 118];
const rightDots = [202, 236, 270];

export default function Scene() {
  return (
    <figure className="gscene gs-a1-have">
      <svg viewBox="0 0 320 200" role="img" aria-label="Two boxes: I, you, we, they have items; he, she, it has items. Items drop into the boxes.">
        <rect x="16" y="56" width="136" height="104" rx="10" fill="#1f2c33" stroke="#37464f" />
        <rect x="168" y="56" width="136" height="104" rx="10" fill="#1f2c33" stroke="#37464f" />
        <text x="84" y="84" textAnchor="middle" fontSize="20" fontWeight="700" fill="#58cc02">I have</text>
        <text x="84" y="106" textAnchor="middle" fontSize="14" fill="#8aa0ab">I/you/we/they</text>
        <text x="236" y="84" textAnchor="middle" fontSize="20" fontWeight="700" fill="#ffb020">She has</text>
        <text x="236" y="106" textAnchor="middle" fontSize="14" fill="#8aa0ab">he/she/it</text>
        {leftDots.map((cx, i) => (
          <circle key={cx} className="gs-a1-have-show" cx={cx} cy="140" r="9" fill="#ffb020" style={{ animationDelay: `${(0.6 + i * 0.6).toFixed(1)}s` }} />
        ))}
        {rightDots.map((cx, i) => (
          <circle key={cx} className="gs-a1-have-show" cx={cx} cy="140" r="9" fill="#ffb020" style={{ animationDelay: `${(3 + i * 0.6).toFixed(1)}s` }} />
        ))}
        <text x="160" y="186" textAnchor="middle" fontSize="14" fill="#8aa0ab">have got — xuddi have kabi</text>
      </svg>
      <figcaption className="sr-only">
        I, you, we, they bilan have; he, she, it bilan has ishlatiladi. Narsalar qutiga tushadi: egalikni bildiradi.
      </figcaption>
    </figure>
  );
}
