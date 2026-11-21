import type { ReactNode } from 'react'
import './mascot.css'

export type MascotMood = 'happy' | 'wave' | 'thinking' | 'celebrate' | 'sad' | 'sleep'

const BODY = '#58cc5a'
const BODY_DARK = '#3fa443'
const BELLY = '#d7f7c8'
const LEAF = '#2f9d3a'
const INK = '#1b2b20'
const CHEEK = '#ff8fa3'

function Eyes({ mood }: { mood: MascotMood }) {
  if (mood === 'sleep') return <g stroke={INK} strokeWidth="4" strokeLinecap="round" fill="none">
    <path d="M38 62q8 6 16 0" /><path d="M66 62q8 6 16 0" />
  </g>
  if (mood === 'celebrate' || mood === 'happy') return <g stroke={INK} strokeWidth="4.5" strokeLinecap="round" fill="none">
    <path d="M37 64q9-11 18 0" /><path d="M65 64q9-11 18 0" />
  </g>
  const look = mood === 'thinking' ? { dx: 3, dy: -3 } : mood === 'sad' ? { dx: 0, dy: 3 } : { dx: 1, dy: 0 }
  return <g className="mascot-blink">
    <ellipse cx="46" cy="60" rx="10" ry="12" fill="#fff" />
    <ellipse cx="74" cy="60" rx="10" ry="12" fill="#fff" />
    <circle cx={46 + look.dx} cy={61 + look.dy} r="6" fill={INK} />
    <circle cx={74 + look.dx} cy={61 + look.dy} r="6" fill={INK} />
    <circle cx={48 + look.dx} cy={58 + look.dy} r="2.2" fill="#fff" />
    <circle cx={76 + look.dx} cy={58 + look.dy} r="2.2" fill="#fff" />
    {mood === 'sad' && <g stroke={INK} strokeWidth="3.5" strokeLinecap="round"><path d="M35 49l13-5" /><path d="M85 49l-13-5" /></g>}
  </g>
}

function Mouth({ mood }: { mood: MascotMood }) {
  switch (mood) {
    case 'celebrate': return <path d="M48 76q12 16 24 0z" fill={INK} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
    case 'happy': case 'wave': return <path d="M50 77q10 9 20 0" stroke={INK} strokeWidth="4" strokeLinecap="round" fill="none" />
    case 'thinking': return <path d="M54 80h12" stroke={INK} strokeWidth="4" strokeLinecap="round" />
    case 'sad': return <path d="M50 83q10-8 20 0" stroke={INK} strokeWidth="4" strokeLinecap="round" fill="none" />
    case 'sleep': return <ellipse cx="60" cy="80" rx="4" ry="3" fill={INK} />
  }
}

function Arms({ mood }: { mood: MascotMood }) {
  const arm = { stroke: BODY_DARK, strokeWidth: 10, strokeLinecap: 'round' as const, fill: 'none' }
  switch (mood) {
    case 'wave': return <g><path d="M22 84q-12 4-12 16" {...arm} /><path className="mascot-wave" d="M98 80q14-8 14-26" {...arm} /></g>
    case 'celebrate': return <g><path d="M22 78q-14-8-14-26" {...arm} /><path d="M98 78q14-8 14-26" {...arm} /></g>
    case 'thinking': return <g><path d="M22 84q-12 4-12 16" {...arm} /><path d="M98 84q8 10-6 6" {...arm} /></g>
    case 'sad': return <g><path d="M22 88q-8 8-6 18" {...arm} /><path d="M98 88q8 8 6 18" {...arm} /></g>
    default: return <g><path d="M22 84q-12 4-12 16" {...arm} /><path d="M98 84q12 4 12 16" {...arm} /></g>
  }
}

/** Selfi, SelfENG's original mascot: a sprout bud with a leaf on top. Pure SVG, no assets. */
export function Mascot({ mood, size = 96, className = '' }: { mood: MascotMood; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 120 124" width={size} height={size * 124 / 120} role="img"
      aria-label={`SelfENG maskoti (${mood})`} className={`mascot mascot-${mood} ${className}`}>
      <ellipse cx="60" cy="118" rx="30" ry="5" fill="#000" opacity=".12" />
      <g className="mascot-body">
        <path d="M60 14c-4-12-18-16-26-10 8 2 14 8 18 14z" fill={LEAF} />
        <path d="M62 16c6-14 22-16 30-8-10 1-18 6-24 13z" fill="#4cbb4f" />
        <path d="M60 22c-28 0-42 20-42 46 0 28 18 46 42 46s42-18 42-46c0-26-14-46-42-46z" fill={BODY} />
        <path d="M60 114c24 0 42-18 42-46 0-4-.4-8-1.2-11.6C98 86 82 104 60 104S22 86 19.2 56.4C18.4 60 18 64 18 68c0 28 18 46 42 46z" fill={BODY_DARK} />
        <Arms mood={mood} />
        <ellipse cx="60" cy="92" rx="22" ry="15" fill={BELLY} />
        <ellipse cx="40" cy="36" rx="9" ry="5" fill="#fff" opacity=".35" transform="rotate(-30 40 36)" />
        <Eyes mood={mood} />
        {mood !== 'sad' && mood !== 'sleep' && <g fill={CHEEK} opacity=".7"><ellipse cx="34" cy="74" rx="6" ry="4" /><ellipse cx="86" cy="74" rx="6" ry="4" /></g>}
        <Mouth mood={mood} />
        {mood === 'thinking' && <g fill="#9fb4a6"><circle cx="104" cy="30" r="4" /><circle cx="112" cy="18" r="6" /></g>}
        {mood === 'sleep' && <text x="92" y="30" fontSize="18" fontWeight="900" fill="#7aa3ff" className="mascot-zzz">z</text>}
        {mood === 'celebrate' && <g className="mascot-sparkle"><path d="M14 20l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#ffc800" /><path d="M104 8l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" fill="#ff9600" /></g>}
      </g>
    </svg>
  )
}

/** Mascot with a speech bubble, for empty states, tips and lesson moments. */
export function MascotBubble({ mood = 'happy', size = 88, children, className = '', align = 'left' }: {
  mood?: MascotMood; size?: number; children: ReactNode; className?: string; align?: 'left' | 'center'
}) {
  return (
    <div className={`flex ${align === 'center' ? 'flex-col items-center text-center' : 'items-end'} gap-3 ${className}`}>
      <Mascot mood={mood} size={size} className="shrink-0" />
      <div className={`mascot-bubble relative min-w-0 rounded-2xl border-2 border-line/20 bg-ink-900 px-4 py-3 text-sm leading-relaxed text-mist-100 ${align === 'center' ? 'bubble-up' : 'bubble-left'}`}>
        {children}
      </div>
    </div>
  )
}
