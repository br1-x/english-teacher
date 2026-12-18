import './css/guides.css'

const tiles = [1, 2, 3, 4, 5]

export default function Scene() {
  return (
    <figure className="gscene gs-reading-mistakes">
      <svg viewBox="0 0 320 180" role="img" aria-label="Spending too long on one question while the rest wait. Bitta savolda qotib qolish">
        <rect x="12" y="8" width="296" height="164" rx="14" fill="#1f2c33" stroke="#37464f" strokeWidth="2" />
        <circle cx="160" cy="66" r="36" fill="#17222a" stroke="#37464f" strokeWidth="2" />
        <line x1="160" y1="66" x2="160" y2="40" stroke="#ffb020" strokeWidth="3" strokeLinecap="round" className="gs-reading-mistakes-hand" style={{ transform: 'rotate(300deg)' }} />
        <circle cx="160" cy="66" r="4" fill="#f1f7fb" />
        <text x="160" y="118" textAnchor="middle" fill="#ffb020" fontSize={14} fontWeight={700}>stuck here</text>
        {tiles.map((n, i) => {
          const x = 20 + i * 60
          const done = n === 1
          const stuck = n === 2
          return (
            <g key={n}>
              <rect
                x={x}
                y="136"
                width="52"
                height="32"
                rx="8"
                fill={done ? '#58cc02' : '#17222a'}
                stroke={stuck ? '#ffb020' : '#37464f'}
                strokeWidth="2"
                className={stuck ? 'gs-reading-mistakes-stuck' : undefined}
              />
              <text x={x + 26} y="157" textAnchor="middle" fill={done ? '#0b1a10' : '#8aa0ab'} fontSize={14} fontWeight={800}>{n}</text>
            </g>
          )
        })}
      </svg>
      <figcaption className="sr-only">
        Animatsiya: kompas yoki soat strelkasi bitta savolda toʼxtab qoladi, qolgan savollar javobsiz kutadi.
      </figcaption>
    </figure>
  )
}
