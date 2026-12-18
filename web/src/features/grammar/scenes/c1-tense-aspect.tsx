import './css/d3.css';

export default function Scene() {
  return (
    <figure className="gscene gs-c1-tense-aspect">
      <svg viewBox="0 0 360 200" role="img" aria-label="Top: I wrote the letter, a single dot. Bottom: I have been writing, a bar that grows. Zamon va aspekt ma'nosi.">
        <text x="20" y="34" fontSize="14" fill="#8aa0ab">I wrote the letter</text>
        <line x1="20" y1="70" x2="340" y2="70" stroke="#37464f" strokeWidth="2" />
        <circle cx="200" cy="70" r="9" fill="#58cc02" className="gs-c1-tense-aspect-dot" />
        <text x="200" y="98" textAnchor="middle" fontSize="13" fill="#58cc02">finished point</text>

        <text x="20" y="130" fontSize="14" fill="#8aa0ab">I have been writing</text>
        <rect x="20" y="144" width="320" height="18" rx="9" fill="#ffb020" className="gs-c1-tense-aspect-bar" />
        <text x="180" y="186" textAnchor="middle" fontSize="13" fill="#8aa0ab">action in progress, still going</text>
      </svg>
      <figcaption className="sr-only">Yuqorida bitta nuqta: tugallangan harakat. Pastda cho‘ziluvchi yo‘l: davom etayotgan harakat. Zamon nuqta, aspekt davomiylik.</figcaption>
    </figure>
  );
}
