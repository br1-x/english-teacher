import './css/d1.css';

export default function Scene() {
  return (
    <figure className="gscene gs-a1-present-questions">
      <svg viewBox="0 0 320 200" role="img" aria-label="Present simple forms in turn: You like tea, You don’t like tea, Do you like tea?">
        <text x="160" y="32" textAnchor="middle" fontSize="14" fill="#8aa0ab">darak → inkor → savol</text>
        <text
          className="gs-a1-present-questions-slot"
          x="160"
          y="108"
          textAnchor="middle"
          fontSize="19"
          fontWeight="700"
          fill="#58cc02"
          style={{ animationDelay: '0s' }}
        >
          You like tea.
        </text>
        <text
          className="gs-a1-present-questions-slot gs-a1-present-questions-alt"
          x="160"
          y="108"
          textAnchor="middle"
          fontSize="19"
          fontWeight="700"
          fill="#ffb020"
          style={{ animationDelay: '2s' }}
        >
          You don’t like tea.
        </text>
        <text
          className="gs-a1-present-questions-slot gs-a1-present-questions-alt"
          x="160"
          y="108"
          textAnchor="middle"
          fontSize="19"
          fontWeight="700"
          fill="#58cc02"
          style={{ animationDelay: '4s' }}
        >
          Do you like tea?
        </text>
        <text x="160" y="184" textAnchor="middle" fontSize="14" fill="#8aa0ab">do / does + ega + fe’l?</text>
      </svg>
      <figcaption className="sr-only">
        Present Simple darak, inkor va savol gaplari: You like tea, You don’t like tea, Do you like tea?
      </figcaption>
    </figure>
  );
}
