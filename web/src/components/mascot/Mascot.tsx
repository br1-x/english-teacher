import type { ReactNode } from 'react'
import './mascot.css'
import './motion.css'
import { OutfitBack, OutfitFront, type Outfit } from './outfits.tsx'
import { EXTRA_MOODS, ExtraBody, type ExtraMood } from './poses.tsx'

const LEGACY_MOODS = [
  'happy', 'wave', 'thinking', 'celebrate', 'sad', 'sleep',
  'teach', 'point', 'read', 'write', 'listen', 'idea', 'confused', 'surprised',
  'clap', 'dance', 'proud', 'streak', 'love', 'cheer', 'oops', 'run', 'timer', 'search',
] as const
type LegacyMood = typeof LEGACY_MOODS[number]
export const MOODS = [...LEGACY_MOODS, ...EXTRA_MOODS] as const
export type MascotMood = typeof MOODS[number]
export type MascotAnimation = 'idle' | 'bounce' | 'wiggle' | 'jump' | 'float' | 'spin' | 'shake' | 'none'
/** Whole-figure motion from motion.css, without the `mascot-m-` prefix. */
export type MotionName = 'breathe' | 'tilt' | 'sway' | 'proud' | 'sink' | 'tremble' | 'celebrate'
  | 'double-bounce' | 'head-shake' | 'sleepy-nod' | 'shimmer' | 'talk' | 'lean-in' | 'pump' | 'recoil'
  | 'sparkle-pulse' | 'page-flip' | 'pencil-scribble' | 'arrive' | 'wave-out'

function isExtraMood(mood: MascotMood): mood is ExtraMood {
  return (EXTRA_MOODS as readonly string[]).includes(mood)
}

const DEFAULT_ANIMATION: Record<MascotMood, MascotAnimation> = {
  happy: 'idle', wave: 'idle', thinking: 'float', celebrate: 'jump', sad: 'float', sleep: 'float',
  teach: 'idle', point: 'bounce', read: 'idle', write: 'idle', listen: 'wiggle', idea: 'bounce',
  confused: 'wiggle', surprised: 'shake', clap: 'bounce', dance: 'wiggle', proud: 'bounce',
  streak: 'bounce', love: 'float', cheer: 'jump', oops: 'shake', run: 'bounce', timer: 'idle', search: 'idle',
  curious: 'wiggle', nervous: 'shake', laughing: 'bounce', encouraging: 'idle', fist_pump: 'bounce',
  sorry: 'float', surprised_happy: 'jump', listening_hard: 'idle', yawning: 'float', nightcap: 'float',
  trophy: 'jump', shy: 'wiggle',
}

const BODY = '#58cc5a'
const BODY_DARK = '#3fa443'
const BELLY = '#d7f7c8'
const LEAF = '#2f9d3a'
const INK = '#1b2b20'
const CHEEK = '#ff8fa3'
const GOLD = '#ffc800'
const ORANGE = '#ff9600'
const BLUE = '#1cb0f6'
const RED = '#ff4b4b'
const PURPLE = '#ce82ff'

type EyeStyle = 'open' | 'smile' | 'closed' | 'wide' | 'heart' | 'star' | 'determined'
type Look = { dx: number; dy: number }

const EYES: Record<LegacyMood, { style: EyeStyle; look?: Look; brows?: 'sad' | 'worried' | 'raised' | 'focus' }> = {
  happy: { style: 'smile' }, wave: { style: 'open' }, thinking: { style: 'open', look: { dx: 3, dy: -3 } },
  celebrate: { style: 'smile' }, sad: { style: 'open', look: { dx: 0, dy: 3 }, brows: 'sad' }, sleep: { style: 'closed' },
  teach: { style: 'open', look: { dx: 3, dy: -1 } }, point: { style: 'open', look: { dx: 4, dy: 0 } },
  read: { style: 'open', look: { dx: 0, dy: 4 } }, write: { style: 'open', look: { dx: 3, dy: 4 }, brows: 'focus' },
  listen: { style: 'smile' }, idea: { style: 'wide', look: { dx: 2, dy: -3 } },
  confused: { style: 'open', look: { dx: -2, dy: -1 }, brows: 'raised' }, surprised: { style: 'wide' },
  clap: { style: 'smile' }, dance: { style: 'smile' }, proud: { style: 'star' }, streak: { style: 'determined', brows: 'focus' },
  love: { style: 'heart' }, cheer: { style: 'star' }, oops: { style: 'open', look: { dx: -2, dy: 1 }, brows: 'worried' },
  run: { style: 'determined', look: { dx: 3, dy: 0 }, brows: 'focus' },
  timer: { style: 'open', look: { dx: 4, dy: -2 }, brows: 'focus' }, search: { style: 'wide', look: { dx: 4, dy: 2 } },
}

function Heart({ x, y, s = 1, fill = RED }: { x: number; y: number; s?: number; fill?: string }) {
  return <path transform={`translate(${x} ${y}) scale(${s})`} fill={fill}
    d="M0 3C0-1 5-3 7 1 9-3 14-1 14 3c0 5-7 9-7 9S0 8 0 3z" />
}

function Star({ x, y, r, fill = GOLD }: { x: number; y: number; r: number; fill?: string }) {
  const points = Array.from({ length: 10 }, (_, i) => {
    const angle = Math.PI / 5 * i - Math.PI / 2
    const radius = i % 2 ? r * 0.45 : r
    return `${(x + Math.cos(angle) * radius).toFixed(1)},${(y + Math.sin(angle) * radius).toFixed(1)}`
  }).join(' ')
  return <polygon points={points} fill={fill} />
}

function Eyes({ mood }: { mood: LegacyMood }) {
  const { style, look = { dx: 1, dy: 0 }, brows } = EYES[mood]
  const browPaths = {
    sad: ['M35 49l13-5', 'M85 49l-13-5'],
    worried: ['M36 46l12 4', 'M84 46l-12 4'],
    raised: ['M36 46q6-6 12-2', 'M72 50h12'],
    focus: ['M36 47l12 3', 'M84 47l-12 3'],
  }
  const browEl = brows && <g stroke={INK} strokeWidth="3.5" strokeLinecap="round" fill="none">{browPaths[brows].map(d => <path key={d} d={d} />)}</g>
  if (style === 'closed') return <g stroke={INK} strokeWidth="4" strokeLinecap="round" fill="none">
    <path d="M38 62q8 6 16 0" /><path d="M66 62q8 6 16 0" />
  </g>
  if (style === 'smile') return <g stroke={INK} strokeWidth="4.5" strokeLinecap="round" fill="none">
    <path d="M37 64q9-11 18 0" /><path d="M65 64q9-11 18 0" />
  </g>
  if (style === 'heart') return <g className="mascot-pulse"><Heart x={37} y={53} s={1.3} /><Heart x={65} y={53} s={1.3} /></g>
  if (style === 'star') return <g className="mascot-pulse"><Star x={46} y={60} r={10} /><Star x={74} y={60} r={10} /></g>
  const wide = style === 'wide'
  const pupil = wide ? 4.5 : 6
  return <g>
    <g className="mascot-blink">
      <ellipse cx="46" cy="60" rx={wide ? 11.5 : 10} ry={wide ? 14 : style === 'determined' ? 9 : 12} fill="#fff" />
      <ellipse cx="74" cy="60" rx={wide ? 11.5 : 10} ry={wide ? 14 : style === 'determined' ? 9 : 12} fill="#fff" />
      <circle cx={46 + look.dx} cy={61 + look.dy} r={pupil} fill={INK} />
      <circle cx={74 + look.dx} cy={61 + look.dy} r={pupil} fill={INK} />
      <circle cx={48 + look.dx} cy={58 + look.dy} r="2.2" fill="#fff" />
      <circle cx={76 + look.dx} cy={58 + look.dy} r="2.2" fill="#fff" />
    </g>
    {browEl}
  </g>
}

function Mouth({ mood }: { mood: MascotMood }) {
  const line = { stroke: INK, strokeWidth: 4, strokeLinecap: 'round' as const, fill: 'none' }
  switch (mood) {
    case 'celebrate': case 'cheer': case 'clap': case 'dance':
      return <g><path d="M48 76q12 16 24 0z" fill={INK} stroke={INK} strokeWidth="2" strokeLinejoin="round" /><path d="M54 84q6 4 12 0" fill={RED} /></g>
    case 'surprised': return <ellipse cx="60" cy="81" rx="6" ry="7.5" fill={INK} />
    case 'idea': return <ellipse cx="60" cy="80" rx="5" ry="4.5" fill={INK} />
    case 'thinking': case 'write': return <path d="M54 80h12" {...line} />
    case 'read': return <path d="M54 79q6 4 12 0" {...line} />
    case 'sad': return <path d="M50 83q10-8 20 0" {...line} />
    case 'sleep': return <ellipse cx="60" cy="80" rx="4" ry="3" fill={INK} />
    case 'confused': case 'oops': return <path d="M49 80q4-4 8 0t8 0 8 0" {...line} />
    case 'streak': case 'run': return <path d="M49 77q11 9 22 0" {...line} strokeWidth={4.5} />
    case 'proud': case 'love': return <path d="M48 76q12 13 24 0" {...line} strokeWidth={4.5} />
    default: return <path d="M50 77q10 9 20 0" {...line} />
  }
}

const ARM = { stroke: BODY_DARK, strokeWidth: 10, strokeLinecap: 'round' as const, fill: 'none' }
const LEFT_DOWN = 'M22 84q-12 4-12 16'
const RIGHT_DOWN = 'M98 84q12 4 12 16'

function Arms({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'wave': return <g><path d={LEFT_DOWN} {...ARM} /><path className="mascot-wave" d="M98 80q14-8 14-26" {...ARM} /></g>
    case 'celebrate': case 'cheer': return <g><path d="M22 78q-14-8-14-26" {...ARM} /><path d="M98 78q14-8 14-26" {...ARM} /></g>
    case 'thinking': return <g><path d={LEFT_DOWN} {...ARM} /><path d="M98 84q8 10-6 6" {...ARM} /></g>
    case 'sad': case 'sleep': return <g><path d="M22 88q-8 8-6 18" {...ARM} /><path d="M98 88q8 8 6 18" {...ARM} /></g>
    case 'teach': return <g><path d={LEFT_DOWN} {...ARM} /><path className="mascot-wave" d="M98 80q12-4 18-16" {...ARM} /></g>
    case 'point': return <g><path d={LEFT_DOWN} {...ARM} /><path className="mascot-nudge" d="M98 80h22" {...ARM} /></g>
    case 'read': return <g><path d="M22 84q-4 12 10 14" {...ARM} /><path d="M98 84q4 12-10 14" {...ARM} /></g>
    case 'write': return <g><path d={LEFT_DOWN} {...ARM} /><path className="mascot-scribble" d="M98 86q10 8 4 18" {...ARM} /></g>
    case 'listen': return <g><path d="M22 78q-10-8-4-22" {...ARM} /><path d="M98 78q10-8 4-22" {...ARM} /></g>
    case 'idea': return <g><path d={LEFT_DOWN} {...ARM} /><path d="M98 78q12-10 10-28" {...ARM} /></g>
    case 'confused': return <g><path d={LEFT_DOWN} {...ARM} /><path d="M98 78q12-12 0-30" {...ARM} /></g>
    case 'surprised': return <g><path d="M22 80q-16-2-18-16" {...ARM} /><path d="M98 80q16-2 18-16" {...ARM} /></g>
    case 'clap': return <g className="mascot-clap"><path d="M22 88q4 14 32 10" {...ARM} /><path d="M98 88q-4 14-32 10" {...ARM} /></g>
    case 'dance': return <g><path d="M22 80q-14-6-12-24" {...ARM} /><path d={RIGHT_DOWN} {...ARM} /></g>
    case 'proud': return <g><path d={LEFT_DOWN} {...ARM} /><path d="M98 78q14-8 12-30" {...ARM} /></g>
    case 'streak': return <g><path d="M22 84q-14-2-10-18" {...ARM} /><path d="M98 84q14-2 10-18" {...ARM} /></g>
    case 'love': return <g><path d="M22 84q4 14 30 4" {...ARM} /><path d="M98 84q-4 14-30 4" {...ARM} /></g>
    case 'oops': return <g><path d={LEFT_DOWN} {...ARM} /><path d="M98 80q10-14-6-30" {...ARM} /></g>
    case 'timer': return <g><path d={LEFT_DOWN} {...ARM} /><path d="M98 80q12-6 14-22" {...ARM} /></g>
    case 'search': return <g><path d={LEFT_DOWN} {...ARM} /><path className="mascot-sweep" d="M98 82q14 2 18 12" {...ARM} /></g>
    case 'run': return <g className="mascot-swing"><path d="M22 84q-14-4-10-18" {...ARM} /><path d="M98 84q14 8 8 20" {...ARM} /></g>
    default: return <g><path d={LEFT_DOWN} {...ARM} /><path d={RIGHT_DOWN} {...ARM} /></g>
  }
}

/** Behind the body: headphones band, flames, speed lines. */
function Back({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'listen': return <path d="M22 60q0-46 38-46t38 46" stroke="#6b7f96" strokeWidth="7" fill="none" strokeLinecap="round" />
    case 'run': return <g stroke="#9fb4a6" strokeWidth="4" strokeLinecap="round" className="mascot-speed">
      <path d="M-6 54h14" /><path d="M-10 70h16" /><path d="M-6 86h12" />
    </g>
    default: return null
  }
}

/** In front of the body: props held or floating around. */
function Front({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'thinking': return <g fill="#9fb4a6"><circle cx="106" cy="30" r="4" /><circle cx="116" cy="16" r="6" /></g>
    case 'sleep': return <g fontWeight="900" fill="#7aa3ff"><text x="94" y="30" fontSize="18" className="mascot-zzz">z</text><text x="106" y="14" fontSize="12" className="mascot-zzz mascot-delay">z</text></g>
    case 'celebrate': return <g className="mascot-sparkle"><path d="M10 20l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill={GOLD} /><path d="M108 6l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill={ORANGE} /></g>
    case 'teach': return <g>
      <rect x="106" y="22" width="34" height="26" rx="3" fill="#2b5f3a" stroke="#8b5a2b" strokeWidth="3" />
      <path d="M111 31h16M111 39h22" stroke="#e8fff0" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M115 64l-6-20" stroke="#8b5a2b" strokeWidth="3" strokeLinecap="round" className="mascot-wave" />
    </g>
    case 'point': return <g fill={GOLD} className="mascot-nudge"><path d="M128 74l10 6-10 6z" /></g>
    case 'read': return <g>
      <path d="M60 84l-26-6v26l26 6z" fill="#fff" stroke={BLUE} strokeWidth="3" strokeLinejoin="round" />
      <path d="M60 84l26-6v26l-26 6z" fill="#f1fbff" stroke={BLUE} strokeWidth="3" strokeLinejoin="round" />
      <path d="M39 87l15 3M39 94l15 3M66 90l15-3M66 97l15-3" stroke="#a6d8f0" strokeWidth="2" strokeLinecap="round" />
    </g>
    case 'write': return <g>
      <rect x="84" y="100" width="34" height="22" rx="3" fill="#fff" stroke="#c9d3cc" strokeWidth="2" transform="rotate(-6 100 110)" />
      <path d="M89 112q6-5 10 0t10 0" stroke={BLUE} strokeWidth="2" fill="none" strokeLinecap="round" />
      <g className="mascot-scribble"><path d="M102 106l16-22" stroke={GOLD} strokeWidth="6" strokeLinecap="round" /><path d="M102 106l-2 5 4-2z" fill={INK} /></g>
    </g>
    case 'listen': return <g>
      <rect x="10" y="52" width="14" height="24" rx="6" fill="#6b7f96" /><rect x="96" y="52" width="14" height="24" rx="6" fill="#6b7f96" />
      <rect x="13" y="56" width="8" height="16" rx="4" fill={BLUE} /><rect x="99" y="56" width="8" height="16" rx="4" fill={BLUE} />
      <g fill={PURPLE} className="mascot-notes"><path d="M118 30v-14l10-3v14" stroke={PURPLE} strokeWidth="2.5" fill="none" /><circle cx="116" cy="31" r="4" /><circle cx="126" cy="28" r="4" /></g>
    </g>
    case 'idea': return <g className="mascot-glow">
      <circle cx="112" cy="20" r="14" fill={GOLD} opacity=".25" />
      <path d="M112 8a10 10 0 0 0-6 18v4h12v-4a10 10 0 0 0-6-18z" fill={GOLD} stroke="#e0a800" strokeWidth="2" />
      <rect x="106" y="31" width="12" height="5" rx="2" fill="#9aa4a0" />
      <path d="M112 0v-4M126 8l3-3M98 8l-3-3" stroke={GOLD} strokeWidth="3" strokeLinecap="round" />
    </g>
    case 'confused': return <text x="102" y="30" fontSize="30" fontWeight="900" fill={PURPLE} className="mascot-wobble">?</text>
    case 'surprised': return <text x="104" y="32" fontSize="30" fontWeight="900" fill={RED} className="mascot-pop">!</text>
    case 'clap': return <g stroke={GOLD} strokeWidth="3" strokeLinecap="round" className="mascot-sparkle"><path d="M50 112l-6 6M60 114v8M70 112l6 6" /></g>
    case 'dance': return <g fill={PURPLE} className="mascot-notes">
      <path d="M108 30v-14l10-3v14" stroke={PURPLE} strokeWidth="2.5" fill="none" /><circle cx="106" cy="31" r="4" /><circle cx="116" cy="28" r="4" />
      <path d="M4 40v-12" stroke={BLUE} strokeWidth="2.5" /><circle cx="2" cy="41" r="4" fill={BLUE} />
    </g>
    case 'proud': return <g className="mascot-shine">
      <path d="M100 18h22v6a11 11 0 0 1-22 0z" fill={GOLD} stroke="#e0a800" strokeWidth="2" />
      <path d="M100 20h-5a5 5 0 0 0 5 8M122 20h5a5 5 0 0 1-5 8" stroke="#e0a800" strokeWidth="2.5" fill="none" />
      <rect x="107" y="34" width="8" height="6" fill="#e0a800" /><rect x="102" y="40" width="18" height="5" rx="2" fill="#b98900" />
    </g>
    case 'love': return <g className="mascot-rise"><Heart x={98} y={14} s={1.1} /><Heart x={6} y={28} s={0.8} fill="#ff8fa3" /></g>
    case 'cheer': return <g className="mascot-confetti">
      <rect x="4" y="10" width="6" height="10" rx="1" fill={BLUE} transform="rotate(20 7 15)" />
      <rect x="110" y="6" width="6" height="10" rx="1" fill={RED} transform="rotate(-25 113 11)" />
      <rect x="22" y="0" width="5" height="9" rx="1" fill={GOLD} transform="rotate(-15 24 4)" />
      <rect x="92" y="0" width="5" height="9" rx="1" fill={PURPLE} transform="rotate(30 94 4)" />
      <circle cx="122" cy="30" r="3" fill={ORANGE} /><circle cx="0" cy="34" r="3" fill="#58cc5a" />
    </g>
    case 'streak': return <g className="mascot-flicker">
      <path d="M118 8c8 12 18 18 18 34 0 14-9 22-18 22s-18-8-18-22c0-10 6-14 10-22 1 6 4 8 8 8-2-8-2-14 0-20z" fill={ORANGE} />
      <path d="M118 30c5 6 10 10 10 18 0 7-4 11-10 11s-10-4-10-11c0-8 6-12 10-18z" fill={GOLD} />
    </g>
    case 'timer': return <g>
      <rect x="114" y="22" width="8" height="6" rx="2" fill="#9aa4a0" />
      <circle cx="118" cy="44" r="17" fill="#fff" stroke={RED} strokeWidth="4" />
      <path d="M118 31v3M131 44h-3M118 57v-3M105 44h3" stroke="#c9d3cc" strokeWidth="2" strokeLinecap="round" />
      <path d="M118 44v-10" stroke={INK} strokeWidth="3" strokeLinecap="round" className="mascot-tick" />
      <circle cx="118" cy="44" r="2.5" fill={INK} />
    </g>
    case 'search': return <g className="mascot-sweep">
      <circle cx="122" cy="98" r="13" fill="#e8f7ff" fillOpacity=".55" stroke={BLUE} strokeWidth="5" />
      <path d="M131 107l10 10" stroke="#6b7f96" strokeWidth="7" strokeLinecap="round" />
      <path d="M116 94a7 7 0 0 1 7-4" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" fill="none" />
    </g>
    case 'oops': return <path d="M96 36c4 6 6 9 6 12a6 6 0 0 1-12 0c0-3 2-6 6-12z" fill="#7ad7ff" stroke="#38a8d8" strokeWidth="1.5" className="mascot-drip" />
    default: return null
  }
}

/** Selfi, SelfENG's original mascot: a sprout bud with a leaf on top. Pure SVG, no assets. */
export function Mascot({ mood, size = 96, className = '', animate, motion, outfit = null }: {
  mood: MascotMood; size?: number; className?: string; animate?: MascotAnimation
  /** Optional whole-figure motion from motion.css, applied on an inner group so it can stack with `animate`. */
  motion?: MotionName
  /** A shop outfit drawn over Selfi; none by default. */
  outfit?: Outfit | null
}) {
  // The listening mood already wears headphones.
  const wear = outfit === 'headphones' && mood === 'listen' ? null : outfit
  const anim = animate ?? DEFAULT_ANIMATION[mood] ?? 'idle'
  const figure = isExtraMood(mood) ? <>
    {wear && <OutfitBack outfit={wear} />}
    <ExtraBody mood={mood} />
    {wear && <OutfitFront outfit={wear} />}
  </> : <LegacyFigure mood={mood} wear={wear} />
  return (
    <svg viewBox="-12 -8 152 136" width={size} height={size * 136 / 152} role="img" overflow="visible"
      aria-label={`SelfENG maskoti Selfi (${mood})`} className={`mascot mascot--${mood} ${className}`}>
      <ellipse cx="60" cy="122" rx="30" ry="5" fill="#000" opacity=".12" className="mascot-shadow" />
      <g className={`mascot-body mascot-anim-${anim}`}>
        {motion ? <g className={`mascot-m-${motion}`}>{figure}</g> : figure}
      </g>
    </svg>
  )
}

/** The original Selfi figure for the legacy moods (everything in MOODS before the extra poses). */
function LegacyFigure({ mood, wear }: { mood: LegacyMood; wear: Outfit | null }) {
  const blush = !['sad', 'sleep', 'oops', 'surprised'].includes(mood)
  return <>
    <Back mood={mood} />
    {wear && <OutfitBack outfit={wear} />}
    <path d="M60 14c-4-12-18-16-26-10 8 2 14 8 18 14z" fill={LEAF} />
    <path d="M62 16c6-14 22-16 30-8-10 1-18 6-24 13z" fill="#4cbb4f" className={mood === 'dance' || mood === 'cheer' ? 'mascot-leaf' : undefined} />
    <path d="M60 22c-28 0-42 20-42 46 0 28 18 46 42 46s42-18 42-46c0-26-14-46-42-46z" fill={BODY} />
    <path d="M60 114c24 0 42-18 42-46 0-4-.4-8-1.2-11.6C98 86 82 104 60 104S22 86 19.2 56.4C18.4 60 18 64 18 68c0 28 18 46 42 46z" fill={BODY_DARK} />
    {mood !== 'read' && <ellipse cx="60" cy="92" rx="22" ry="15" fill={BELLY} />}
    <ellipse cx="40" cy="36" rx="9" ry="5" fill="#fff" opacity=".35" transform="rotate(-30 40 36)" />
    <Eyes mood={mood} />
    {blush && <g fill={CHEEK} opacity=".7"><ellipse cx="34" cy="74" rx="6" ry="4" /><ellipse cx="86" cy="74" rx="6" ry="4" /></g>}
    <Mouth mood={mood} />
    <Arms mood={mood} />
    <Front mood={mood} />
    {wear && <OutfitFront outfit={wear} />}
  </>
}

/** Mascot with a speech, thought or shout bubble, for empty states, tips and lesson moments. */
export function MascotBubble({ mood = 'happy', size = 88, children, className = '', align = 'left', variant = 'speech', animate, motion, outfit = null }: {
  mood?: MascotMood; size?: number; children: ReactNode; className?: string; align?: 'left' | 'center'
  variant?: 'speech' | 'thought' | 'shout'; animate?: MascotAnimation; motion?: MotionName; outfit?: Outfit | null
}) {
  return (
    <div className={`flex ${align === 'center' ? 'flex-col items-center text-center' : 'items-end'} gap-3 ${className}`}>
      <Mascot mood={mood} size={size} animate={animate} motion={motion} outfit={outfit} className="shrink-0" />
      <div className={`mascot-bubble bubble-${variant} relative min-w-0 rounded-2xl border-2 border-line/20 bg-ink-900 px-4 py-3 text-sm leading-relaxed text-mist-100 ${align === 'center' ? 'bubble-up' : 'bubble-left'}`}>
        {children}
      </div>
    </div>
  )
}
