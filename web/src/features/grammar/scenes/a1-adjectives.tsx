import './css/d1.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a1-adjectives">
      <svg viewBox="0 0 320 200" role="img" aria-label="Adjective before the noun: a red car. After be: the car is red. Words appear in turn.">
        <text x="20" y="36" fontSize="14" fill="#8aa0ab">sifat + ot</text>
        <g className="gs-a1-adjectives-show" style={{ animationDelay: '0s' }}>
          <text x="20" y="72" fontSize="20" fill="#8aa0ab">a</text>
        </g>
        <g className="gs-a1-adjectives-show" style={{ animationDelay: '0.8s' }}>
          <text x="50" y="72" fontSize="20" fontWeight="700" fill="#ffb020">red</text>
        </g>
        <g className="gs-a1-adjectives-show" style={{ animationDelay: '1.6s' }}>
          <text x="108" y="72" fontSize="20" fill="#f1f7fb">car</text>
        </g>
        <text x="20" y="116" fontSize="14" fill="#8aa0ab">be + sifat</text>
        <g className="gs-a1-adjectives-show" style={{ animationDelay: '3s' }}>
          <text x="20" y="152" fontSize="20" fill="#f1f7fb">The car is</text>
        </g>
        <g className="gs-a1-adjectives-show" style={{ animationDelay: '4.2s' }}>
          <text x="146" y="152" fontSize="20" fontWeight="700" fill="#ffb020">red</text>
        </g>
      </svg>
      <figcaption className="sr-only">
        Sifat otdan oldin keladi (a red car), ‘be’dan keyin esa gapning oxirida keladi (The car is red).
      </figcaption>
    </figure>
  );
}
