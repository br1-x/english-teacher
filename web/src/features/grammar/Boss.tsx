import './boss.css'

/** The end-of-level Boss: a grumpy grammar monster that Selfi beats with correct answers. Pure SVG. */
export type BossMood = 'idle' | 'hit' | 'attack' | 'defeated' | 'laugh'

export const BOSSES: Record<string, { name: string; body: string; dark: string; title: string }> = {
  A1: { name: 'Xatoboy', body: '#a368f0', dark: '#7a43c7', title: 'Poydevor qoʼriqchisi' },
  A2: { name: 'Chalkashvoy', body: '#ff8a3d', dark: '#d1641c', title: 'Kundalik muloqot qoʼriqchisi' },
  B1: { name: 'Zamon Devi', body: '#3fb4e8', dark: '#1d86b8', title: 'Mustaqil fikr qoʼriqchisi' },
  B2: { name: 'Murakkab Dev', body: '#ef5a6f', dark: '#b93549', title: 'Murakkab tuzilmalar qoʼriqchisi' },
  C1: { name: 'Grammatika Qiroli', body: '#4f5bd5', dark: '#333c9e', title: 'Eng oliy qoʼriqchi' },
}

export function bossFor(level: string) { return BOSSES[level] ?? BOSSES.A1! }

/** `level` is the level the Boss guards (the test's source level). */
export function BossCharacter({ level, mood = 'idle', size = 120, className = '' }: {
  level: string; mood?: BossMood; size?: number; className?: string
}) {
  const boss = bossFor(level)
  const down = mood === 'defeated'
  return <svg viewBox="0 0 120 120" width={size} height={size} role="img" overflow="visible"
    aria-label={`${boss.name}${down ? ' (yengildi)' : ''}`} className={`boss boss--${mood} ${className}`}>
    <ellipse cx="60" cy="112" rx="34" ry="5" fill="#000" opacity=".14" />
    <g className="boss-body">
      {/* horns */}
      <path d="M30 34L20 8l22 18z" fill="#fff4d6" stroke="#d8c08a" strokeWidth="2" strokeLinejoin="round" />
      <path d="M90 34l10-26-22 18z" fill="#fff4d6" stroke="#d8c08a" strokeWidth="2" strokeLinejoin="round" />
      {/* spiky body */}
      <path d="M60 18c8 0 12 6 18 6s10-2 14 4 0 10 4 16 10 8 8 18-8 10-8 18 2 14-6 18-14 0-20 4-10 6-14 6-8-6-14-6-14 2-20-4 2-10-6-18-10-8-8-18 8-10 8-16-6-10 4-16 10 2 14-4 10-6 18-6z"
        fill={boss.body} stroke={boss.dark} strokeWidth="3" strokeLinejoin="round" />
      <ellipse cx="60" cy="82" rx="22" ry="14" fill="#fff" opacity=".18" />
      {/* eyes */}
      {down ? <g stroke="#1b1530" strokeWidth="4" strokeLinecap="round">
        <path d="M38 48l10 10M48 48l-10 10" /><path d="M72 48l10 10M82 48l-10 10" />
      </g> : <g>
        <ellipse cx="44" cy="54" rx="9" ry={mood === 'hit' ? 4 : 10} fill="#fff" />
        <ellipse cx="76" cy="54" rx="9" ry={mood === 'hit' ? 4 : 10} fill="#fff" />
        <circle cx={mood === 'attack' ? 41 : 45} cy="56" r="4.5" fill="#1b1530" />
        <circle cx={mood === 'attack' ? 73 : 77} cy="56" r="4.5" fill="#1b1530" />
        <path d={mood === 'laugh' ? 'M33 40q10 2 18 8M87 40q-10 2-18 8' : 'M33 42l18 6M87 42l-18 6'} stroke="#1b1530" strokeWidth="4.5" strokeLinecap="round" fill="none" />
      </g>}
      {/* mouth */}
      {down
        ? <path d="M46 84q14-8 28 0" stroke="#1b1530" strokeWidth="4" fill="none" strokeLinecap="round" />
        : mood === 'hit'
          ? <ellipse cx="60" cy="82" rx="8" ry="9" fill="#1b1530" />
          : <g>
            <path d="M42 76q18 18 36 0z" fill="#1b1530" stroke="#1b1530" strokeWidth="2" strokeLinejoin="round" />
            <path d="M47 77l3 6 3-6M67 77l3 6 3-6" fill="#fff" />
          </g>}
      {/* the red pen it marks mistakes with */}
      {!down && <g className="boss-pen">
        <path d="M100 70l14-22" stroke="#ff4b4b" strokeWidth="7" strokeLinecap="round" />
        <path d="M100 70l-3 6 6-2z" fill="#1b1530" />
      </g>}
      {down && <g className="boss-stars" fill="#ffc800">
        <path d="M28 20l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" /><path d="M92 16l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" />
      </g>}
    </g>
  </svg>
}

/** Small Boss face for the grammar path checkpoint node. */
export function BossFace({ level, className = 'size-9' }: { level: string; className?: string }) {
  const boss = bossFor(level)
  return <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <path d="M9 13L5 3l9 6zM31 13l4-10-9 6z" fill="#fff4d6" />
    <circle cx="20" cy="22" r="15" fill={boss.body} stroke={boss.dark} strokeWidth="2" />
    <ellipse cx="14" cy="20" rx="3.6" ry="4" fill="#fff" /><ellipse cx="26" cy="20" rx="3.6" ry="4" fill="#fff" />
    <circle cx="14.6" cy="21" r="1.9" fill="#1b1530" /><circle cx="26.6" cy="21" r="1.9" fill="#1b1530" />
    <path d="M9 14l7 3M31 14l-7 3" stroke="#1b1530" strokeWidth="2" strokeLinecap="round" />
    <path d="M13 28q7 6 14 0z" fill="#1b1530" />
  </svg>
}
