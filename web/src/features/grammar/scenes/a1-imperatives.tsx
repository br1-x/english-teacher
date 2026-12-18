import './css/d1.css';

const bubbles = [
  { text: 'Sit down!', y: 26, stroke: '#58cc02', delay: '0s' },
  { text: 'Don’t run!', y: 78, stroke: '#ffb020', delay: '1.8s' },
  { text: 'Let’s go!', y: 130, stroke: '#58cc02', delay: '3.6s' },
];

export default function Scene() {
  return (
    <figure className="gscene gs-a1-imperatives">
      <svg viewBox="0 0 320 200" role="img" aria-label="Commands in turn: Sit down!, Don’t run!, Let’s go! Commands start with the verb and have no subject.">
        {bubbles.map((b) => (
          <g key={b.text} className="gs-a1-imperatives-show" style={{ animationDelay: b.delay }}>
            <rect x="20" y={b.y} width="280" height="40" rx="20" fill="#1f2c33" stroke={b.stroke} strokeWidth="2" />
            <text x="160" y={b.y + 20} textAnchor="middle" dominantBaseline="middle" fontSize="19" fontWeight="700" fill="#f1f7fb">{b.text}</text>
          </g>
        ))}
        <text x="160" y="190" textAnchor="middle" fontSize="14" fill="#8aa0ab">fe’l bilan boshlanadi, ega yo‘q</text>
      </svg>
      <figcaption className="sr-only">
        Buyruq gaplari fe’l bilan boshlanadi va ega yo‘q: Sit down! (buyruq), Don’t run! (taqiq), Let’s go! (taklif).
      </figcaption>
    </figure>
  );
}
