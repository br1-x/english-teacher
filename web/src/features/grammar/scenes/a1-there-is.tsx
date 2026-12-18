import './css/d1.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a1-there-is">
      <svg viewBox="0 0 320 200" role="img" aria-label="There is one cat in the room, then there are three cats. Singular uses is, plural uses are.">
        <rect x="16" y="60" width="288" height="110" rx="10" fill="#1f2c33" stroke="#37464f" />
        <g className="gs-a1-there-is-slota">
          <text x="160" y="44" textAnchor="middle" fontSize="18" fontWeight="700" fill="#f1f7fb">There is a cat.</text>
          <circle cx="160" cy="118" r="16" fill="#58cc02" />
        </g>
        <g className="gs-a1-there-is-slotb">
          <text x="160" y="44" textAnchor="middle" fontSize="18" fontWeight="700" fill="#f1f7fb">There are three cats.</text>
          <circle cx="100" cy="118" r="14" fill="#ffb020" />
          <circle cx="160" cy="118" r="14" fill="#ffb020" />
          <circle cx="220" cy="118" r="14" fill="#ffb020" />
        </g>
        <text x="160" y="190" textAnchor="middle" fontSize="14" fill="#8aa0ab">bitta: There is · ko‘p: There are</text>
      </svg>
      <figcaption className="sr-only">
        There is bitta narsa borligini, There are esa ko‘p narsa borligini bildiradi.
      </figcaption>
    </figure>
  );
}
