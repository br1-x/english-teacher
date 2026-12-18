import './css/guides.css'

const tiles = [
  { x: 20, y: 22, w: 140, label: 'T / F / NG', delay: '0s' },
  { x: 170, y: 22, w: 130, label: 'Multiple choice', delay: '1.75s' },
  { x: 20, y: 98, w: 140, label: 'Headings', delay: '3.5s' },
  { x: 170, y: 98, w: 130, label: 'Gap fill', delay: '5.25s' },
]

export default function Scene() {
  return (
    <figure className="gscene gs-reading-question-types">
      <svg viewBox="0 0 320 180" role="img" aria-label="Four common Reading question types lighting up in turn. Reading savol turlari">
        <rect x="8" y="8" width="304" height="164" rx="14" fill="#1f2c33" stroke="#37464f" strokeWidth="2" />
        {tiles.map(tile => (
          <g key={tile.label}>
            <rect x={tile.x} y={tile.y} width={tile.w} height="64" rx="12" fill="#17222a" stroke="#37464f" strokeWidth="2" className="gs-reading-question-types-tile" style={{ animationDelay: tile.delay }} />
            <text x={tile.x + tile.w / 2} y={tile.y + 38} textAnchor="middle" fill="#f1f7fb" fontSize={14} fontWeight={700}>{tile.label}</text>
          </g>
        ))}
      </svg>
      <figcaption className="sr-only">
        Animatsiya: savol turlari (T/F/NG, multiple choice, headings, gap fill) ketma-ket yonadi.
      </figcaption>
    </figure>
  )
}
