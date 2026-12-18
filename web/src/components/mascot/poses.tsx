import type { ReactNode } from 'react'

/**
 * Extra Selfi poses, beyond MOODS in Mascot.tsx. Each one draws the whole figure (body, face,
 * mouth, arms and props) in Mascot's viewBox (-12 -8 152 136), reusing its colours, stroke widths
 * and proportions. The shadow and outfit layers stay with Mascot.
 */
export const EXTRA_MOODS = [
  'curious', 'nervous', 'laughing', 'encouraging', 'fist_pump', 'sorry',
  'surprised_happy', 'listening_hard', 'yawning', 'nightcap', 'trophy', 'shy',
] as const
export type ExtraMood = typeof EXTRA_MOODS[number]

const BODY = '#58cc5a'
const BODY_DARK = '#3fa443'
const BELLY = '#d7f7c8'
const LEAF = '#2f9d3a'
const LEAF_LIGHT = '#4cbb4f'
const INK = '#1b2b20'
const CHEEK = '#ff8fa3'
const GOLD = '#ffc800'
const ORANGE = '#ff9600'
const BLUE = '#1cb0f6'
const RED = '#ff4b4b'
const PURPLE = '#ce82ff'
const DROP = '#7ad7ff'

const LINE = { stroke: INK, strokeWidth: 4, strokeLinecap: 'round' as const, fill: 'none' }
const ARM = { stroke: BODY_DARK, strokeWidth: 10, strokeLinecap: 'round' as const, fill: 'none' }
const LEFT_DOWN = 'M22 84q-12 4-12 16'
const SPARKLE = 'M10 20l3 7 7 3-7 3-3 7-3-7-7-3 7-3z'
const HEART = 'M0 3C0-1 5-3 7 1 9-3 14-1 14 3c0 5-7 9-7 9S0 8 0 3z'
const TEAR = 'M6 0c-3 4-4 6-4 8a4 4 0 0 0 8 0c0-2-1-4-4-8z'

function Brows({ paths }: { paths: string[] }) {
  return <g stroke={INK} strokeWidth="3.5" strokeLinecap="round" fill="none">
    {paths.map(d => <path key={d} d={d} />)}
  </g>
}

function OpenEyes({ rx = 10, ry = 12, dx = 0, dy = 0, pupil = 6, brows }: {
  rx?: number; ry?: number; dx?: number; dy?: number; pupil?: number; brows?: string[]
}) {
  return <g>
    <g className="mascot-blink">
      {[46, 74].map(cx => <g key={cx}>
        <ellipse cx={cx} cy="60" rx={rx} ry={ry} fill="#fff" />
        <circle cx={cx + dx} cy={61 + dy} r={pupil} fill={INK} />
        <circle cx={cx + 2 + dx} cy={58 + dy} r="2.2" fill="#fff" />
      </g>)}
    </g>
    {brows && <Brows paths={brows} />}
  </g>
}

type Pose = {
  /** Degrees, rotated around the bottom of the body. */
  tilt?: number
  blush?: boolean
  eyes: ReactNode
  mouth: ReactNode
  arms: ReactNode
  /** Drawn in front of the body. */
  prop?: ReactNode
}

const POSES: Record<ExtraMood, Pose> = {
  curious: {
    tilt: -10,
    eyes: <OpenEyes rx={10} ry={13} dx={2} dy={-3} brows={['M36 42q7-6 14-2', 'M70 46q7-4 14 2']} />,
    mouth: <path d="M52 80q8 4 14-2" {...LINE} />,
    arms: <g><path d={LEFT_DOWN} {...ARM} /><path d="M98 80q6-16-10-18" {...ARM} /></g>,
    prop: <text x="106" y="30" fontSize="22" fontWeight="900" fill={BLUE}>?</text>,
  },
  nervous: {
    eyes: <OpenEyes rx={9} ry={11} dx={-4} dy={2} brows={['M36 50l12-4', 'M84 50l-12-4']} />,
    mouth: <path d="M48 82l4-4 4 4 4-4 4 4 4-4 4 4" {...LINE} strokeWidth={3} />,
    arms: <g><path d="M22 84q-6 12 6 22" {...ARM} /><path d="M98 84q2 10-12 22" {...ARM} /></g>,
    prop: <path d="M106 26c3 5 5 8 5 11a5 5 0 0 1-10 0c0-3 2-6 5-11z" fill={DROP} stroke="#38a8d8" strokeWidth="1.5" />,
  },
  laughing: {
    tilt: 4,
    eyes: <g stroke={INK} strokeWidth="5.5" strokeLinecap="round" fill="none">
      <path d="M37 64q9-11 18 0" /><path d="M65 64q9-11 18 0" />
    </g>,
    mouth: <g>
      <path d="M45 74h30q-2 20-15 20t-15-20z" fill={INK} />
      <path d="M50 84q10 8 20 0q-2 6-10 6t-10-6z" fill={RED} />
    </g>,
    arms: <g><path d="M22 84q-14-4-16-18" {...ARM} /><path d="M98 92q-6 10-26 2" {...ARM} /></g>,
    prop: <g>
      <path d={TEAR} transform="translate(24 62)" fill={DROP} />
      <path d={TEAR} transform="translate(88 62)" fill={DROP} />
      <path d="M112 30l8-6M118 46h10M108 18l4-8" stroke={GOLD} strokeWidth="3" strokeLinecap="round" fill="none" />
    </g>,
  },
  encouraging: {
    eyes: <OpenEyes rx={10} ry={12} dx={1} brows={['M36 46q6-4 12-2', 'M72 44q6-2 12 2']} />,
    mouth: <path d="M48 76h24q-2 12-12 12t-12-12z" fill={INK} />,
    arms: <g>
      <path d={LEFT_DOWN} {...ARM} />
      <path d="M98 80q14-6 12-26" {...ARM} />
      <path d="M108 52q2-10 8-12" stroke={BODY_DARK} strokeWidth="6" strokeLinecap="round" fill="none" />
    </g>,
    prop: <path d={SPARKLE} transform="translate(6 0)" fill={GOLD} />,
  },
  fist_pump: {
    tilt: -3,
    eyes: <OpenEyes ry={10} dy={-2} brows={['M36 46l12 6', 'M84 46l-12 6']} />,
    mouth: <path d="M50 80h20" {...LINE} strokeWidth={4.5} />,
    arms: <g>
      <path d="M22 84q-10 8-6 22" {...ARM} />
      <path d="M98 84q14-10 12-34" {...ARM} />
      <circle cx="110" cy="49" r="7" fill={BODY_DARK} />
    </g>,
    prop: <path d="M120 26q6 6 6 14M126 36q4 4 4 10" stroke={GOLD} strokeWidth="3" strokeLinecap="round" fill="none" />,
  },
  sorry: {
    tilt: 10,
    eyes: <OpenEyes rx={9} ry={10} dx={-2} dy={4} brows={['M36 48q6 4 12 0', 'M72 48q6 4 12 0']} />,
    mouth: <path d="M52 82q4-3 8 0t8 0" {...LINE} strokeWidth={3.5} />,
    arms: <g><path d="M22 88q18 6 30-2" {...ARM} /><path d="M98 88q-18 6-30-2" {...ARM} /></g>,
  },
  surprised_happy: {
    eyes: <OpenEyes rx={11} ry={13} pupil={5} brows={['M36 42q8-6 16-2', 'M68 40q8-6 16 2']} />,
    mouth: <g>
      <ellipse cx="60" cy="80" rx="8" ry="7" fill={INK} />
      <ellipse cx="60" cy="85" rx="4" ry="2.5" fill={RED} />
    </g>,
    arms: <g><path d="M22 86q-8-8 12-18" {...ARM} /><path d="M98 86q8-8-12-18" {...ARM} /></g>,
    prop: <g>
      <path d={SPARKLE} transform="translate(-4 -6)" fill={GOLD} />
      <path d={SPARKLE} transform="translate(112 -2) scale(.7)" fill={ORANGE} />
    </g>,
  },
  listening_hard: {
    tilt: 12,
    eyes: <OpenEyes dx={2} dy={-3} brows={['M36 46q6-3 12 0', 'M72 44q6-2 12 2']} />,
    mouth: <path d="M55 82q5 2 10 0" {...LINE} />,
    arms: <g><path d={LEFT_DOWN} {...ARM} /><path d="M98 84q18-4 8-30" {...ARM} /></g>,
    prop: <path d="M118 36q5 8 0 16M124 30q9 14 0 28" stroke={BLUE} strokeWidth="3" strokeLinecap="round" fill="none" />,
  },
  yawning: {
    tilt: -6,
    blush: false,
    eyes: <g>
      <ellipse cx="46" cy="60" rx="10" ry="8" fill="#fff" />
      <ellipse cx="74" cy="60" rx="10" ry="8" fill="#fff" />
      <circle cx="46" cy="63" r="5" fill={INK} />
      <circle cx="74" cy="63" r="5" fill={INK} />
      <path d="M35 58q11-8 22 0M63 58q11-8 22 0" stroke={INK} strokeWidth="4" strokeLinecap="round" fill="none" />
    </g>,
    mouth: <g>
      <ellipse cx="60" cy="84" rx="7" ry="9" fill={INK} />
      <ellipse cx="60" cy="90" rx="4" ry="3" fill={RED} />
    </g>,
    arms: <g><path d="M22 86q18-2 30-6" {...ARM} /><path d="M98 84q14-10 8-40" {...ARM} /></g>,
    prop: <text x="104" y="22" fontSize="14" fontWeight="900" fill="#7aa3ff">z</text>,
  },
  nightcap: {
    tilt: -8,
    eyes: <g stroke={INK} strokeWidth="4" strokeLinecap="round" fill="none">
      <path d="M38 62q8 6 16 0" /><path d="M66 62q8 6 16 0" />
    </g>,
    mouth: <path d="M50 80q10 6 20 0" {...LINE} />,
    arms: <g><path d="M22 90q-6 10 14 14" {...ARM} /><path d="M98 90q6 10-14 14" {...ARM} /></g>,
    prop: <g>
      <path d="M26 44q2-26 34-26q34 0 36 26q-36-10-70 0z" fill={PURPLE} stroke="#9a5fd8" strokeWidth="2" strokeLinejoin="round" />
      <path d="M84 22q18-2 16 24" stroke={PURPLE} strokeWidth="9" strokeLinecap="round" fill="none" />
      <circle cx="101" cy="48" r="6" fill="#fff" />
      <path d="M110 62a9 9 0 1 0 10 13a8 8 0 0 1-10-13z" fill={GOLD} />
    </g>,
  },
  trophy: {
    eyes: <OpenEyes dx={2} dy={-3} brows={['M36 44q6-4 12-2', 'M72 42q6-2 12 2']} />,
    mouth: <path d="M46 76q14 16 28 0z" fill={INK} />,
    arms: <g><path d={LEFT_DOWN} {...ARM} /><path d="M98 80q14-8 12-34" {...ARM} /></g>,
    prop: <g>
      <path d="M98 8h24v12a12 12 0 0 1-24 0z" fill={GOLD} stroke="#e0a800" strokeWidth="2" strokeLinejoin="round" />
      <path d="M98 12h-4a5 5 0 0 0 4 10M122 12h4a5 5 0 0 1-4 10" stroke="#e0a800" strokeWidth="2.5" fill="none" />
      <path d={SPARKLE} transform="translate(105 6) scale(.5)" fill={ORANGE} />
      <rect x="107" y="30" width="6" height="8" fill="#e0a800" />
      <rect x="101" y="37" width="18" height="6" rx="2" fill="#b98900" />
    </g>,
  },
  shy: {
    tilt: 10,
    eyes: <OpenEyes rx={9} ry={10} dx={5} dy={3} brows={['M36 50q6-4 12 0', 'M72 50q6-4 12 0']} />,
    mouth: <path d="M55 82q5 3 10 0" {...LINE} strokeWidth={3.5} />,
    arms: <g><path d="M22 84q-6-30 24-32" {...ARM} /><path d="M98 86q10 10-6 20" {...ARM} /></g>,
    prop: <g fill={CHEEK}>
      <path d={HEART} transform="translate(100 26) scale(.9)" />
      <path d={HEART} transform="translate(110 14) scale(.6)" />
    </g>,
  },
}

/** The whole figure for an extra pose, in Mascot's coordinate space. */
function Figure({ pose }: { pose: Pose }) {
  const { tilt = 0, blush = true, eyes, mouth, arms, prop } = pose
  return <g transform={tilt ? `rotate(${tilt} 60 110)` : undefined}>
    <path d="M60 14c-4-12-18-16-26-10 8 2 14 8 18 14z" fill={LEAF} />
    <path d="M62 16c6-14 22-16 30-8-10 1-18 6-24 13z" fill={LEAF_LIGHT} />
    <path d="M60 22c-28 0-42 20-42 46 0 28 18 46 42 46s42-18 42-46c0-26-14-46-42-46z" fill={BODY} />
    <path d="M60 114c24 0 42-18 42-46 0-4-.4-8-1.2-11.6C98 86 82 104 60 104S22 86 19.2 56.4C18.4 60 18 64 18 68c0 28 18 46 42 46z" fill={BODY_DARK} />
    <ellipse cx="60" cy="92" rx="22" ry="15" fill={BELLY} />
    <ellipse cx="40" cy="36" rx="9" ry="5" fill="#fff" opacity=".35" transform="rotate(-30 40 36)" />
    {eyes}
    {blush && <g fill={CHEEK} opacity=".7"><ellipse cx="34" cy="74" rx="6" ry="4" /><ellipse cx="86" cy="74" rx="6" ry="4" /></g>}
    {mouth}
    {arms}
    {prop}
  </g>
}

/** Inner SVG group for an extra Selfi pose; render inside Mascot's body group. */
export function ExtraBody({ mood }: { mood: ExtraMood }) {
  return <Figure pose={POSES[mood]} />
}
