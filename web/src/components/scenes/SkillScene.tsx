import './skill-scenes.css'

export type Skill = 'listening' | 'reading' | 'writing'

/** Animated, asset-free illustration of an IELTS skill for guide lessons. */
export function SkillScene({ skill, size = 180, className = '' }: { skill: Skill; size?: number; className?: string }) {
  return (
    <svg viewBox="0 0 200 140" width={size} height={size * 0.7} role="img" aria-label={`${skill} illustration`}
      className={`skill-scene skill-${skill} ${className}`}>
      <rect x="6" y="10" width="188" height="122" rx="24" className="skill-bg" />
      {skill === 'listening' && <Listening />}
      {skill === 'reading' && <Reading />}
      {skill === 'writing' && <Writing />}
    </svg>
  )
}

function Listening() {
  return <g>
    <path d="M62 86V70a38 38 0 0 1 76 0v16" fill="none" stroke="#6b7f96" strokeWidth="9" strokeLinecap="round" />
    <rect x="50" y="78" width="22" height="36" rx="10" fill="#1cb0f6" />
    <rect x="128" y="78" width="22" height="36" rx="10" fill="#1cb0f6" />
    <g className="skill-wave" fill="none" stroke="#1cb0f6" strokeWidth="4" strokeLinecap="round">
      <path d="M92 96v6M100 88v22M108 92v14" />
    </g>
    <g className="skill-note skill-note-1" fill="#ce82ff"><path d="M30 46v-18l12-3v18" stroke="#ce82ff" strokeWidth="3" fill="none" /><circle cx="28" cy="47" r="5" /><circle cx="40" cy="44" r="5" /></g>
    <g className="skill-note skill-note-2" fill="#ffc800"><path d="M164 40v-16" stroke="#ffc800" strokeWidth="3" /><circle cx="162" cy="41" r="5" /></g>
  </g>
}

function Reading() {
  return <g>
    <path d="M100 42 46 32v76l54 12z" fill="#fff" stroke="#1cb0f6" strokeWidth="4" strokeLinejoin="round" />
    <path d="M100 42l54-10v76l-54 12z" fill="#f1fbff" stroke="#1cb0f6" strokeWidth="4" strokeLinejoin="round" />
    <g stroke="#a6d8f0" strokeWidth="3" strokeLinecap="round">
      <path d="M56 48l34 6M56 62l34 6M56 76l34 6M56 90l24 4" />
      <path d="M110 54l34-6M110 68l34-6M110 82l34-6M110 96l24-4" />
    </g>
    <path d="M110 68l34-6" stroke="#ffc800" strokeWidth="6" strokeLinecap="round" opacity=".8" className="skill-highlight" />
    <g className="skill-magnifier">
      <circle cx="128" cy="66" r="15" fill="#e8f7ff" fillOpacity=".5" stroke="#3c4d5c" strokeWidth="5" />
      <path d="M139 77l14 14" stroke="#3c4d5c" strokeWidth="8" strokeLinecap="round" />
    </g>
  </g>
}

function Writing() {
  return <g>
    <rect x="40" y="28" width="86" height="96" rx="8" fill="#fff" stroke="#c9d3cc" strokeWidth="3" />
    <g stroke="#c9d3cc" strokeWidth="2.5" strokeLinecap="round"><path d="M52 46h62M52 58h62M52 70h48" /></g>
    <path d="M52 84q8-8 16 0t16 0t16 0" fill="none" stroke="#1cb0f6" strokeWidth="3" strokeLinecap="round" className="skill-ink" />
    <g className="skill-bars">
      <rect x="140" y="92" width="10" height="24" rx="3" fill="#58cc5a" />
      <rect x="154" y="78" width="10" height="38" rx="3" fill="#ffc800" />
      <rect x="168" y="62" width="10" height="54" rx="3" fill="#ff9600" />
    </g>
    <g className="skill-pen">
      <path d="M104 104l30-42" stroke="#ffc800" strokeWidth="9" strokeLinecap="round" />
      <path d="M104 104l-3 8 7-4z" fill="#1b2b20" />
    </g>
  </g>
}
