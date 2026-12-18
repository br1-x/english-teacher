import './css/d2.css';

export default function Scene() {
  return (
    <figure className="gscene gs-b1-indefinite-pronouns">
      <svg viewBox="0 0 360 200" role="img" aria-label="Nine rooms: one lit for someone, all lit for everywhere, none lit for nobody">
        <rect x="2" y="2" width="356" height="196" rx="16" fill="#1f2c33" stroke="#37464f" />
        <rect x="40" y="38" width="80" height="34" rx="6" fill="#37464f" />
        <rect x="136" y="38" width="80" height="34" rx="6" fill="#37464f" />
        <rect x="232" y="38" width="80" height="34" rx="6" fill="#37464f" />
        <rect x="40" y="82" width="80" height="34" rx="6" fill="#37464f" />
        <rect x="136" y="82" width="80" height="34" rx="6" fill="#37464f" />
        <rect x="232" y="82" width="80" height="34" rx="6" fill="#37464f" />
        <rect x="40" y="126" width="80" height="34" rx="6" fill="#37464f" />
        <rect x="136" y="126" width="80" height="34" rx="6" fill="#37464f" />
        <rect x="232" y="126" width="80" height="34" rx="6" fill="#37464f" />
        <rect className="gs-b1-indefinite-pronouns-one" x="136" y="82" width="80" height="34" rx="6" fill="#58cc02" />
        <rect className="gs-b1-indefinite-pronouns-all" x="40" y="38" width="272" height="122" rx="8" fill="#ffb020" opacity="0.35" />
        <text className="gs-b1-indefinite-pronouns-c1" x="180" y="24" textAnchor="middle" fontSize="15" fontWeight="700" fill="#58cc02">someone (kimdir)</text>
        <text className="gs-b1-indefinite-pronouns-c2" x="180" y="24" textAnchor="middle" fontSize="15" fontWeight="700" fill="#ffb020">everywhere (hamma joyda)</text>
        <text className="gs-b1-indefinite-pronouns-c3" x="180" y="24" textAnchor="middle" fontSize="15" fontWeight="700" fill="#8aa0ab">nobody (hech kim)</text>
        <text x="180" y="190" textAnchor="middle" fontSize="14" fill="#8aa0ab">some-, any-, no-, every- + body/thing/where</text>
      </svg>
      <figcaption className="sr-only">Noaniq olmoshlar: someone (kimdir), everywhere (hamma joyda), nobody (hech kim).</figcaption>
    </figure>
  );
}
