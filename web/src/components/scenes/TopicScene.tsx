import type { ReactNode } from 'react'
import { topicFamily, type TopicFamily } from './topic-family.ts'
import './topic-scenes.css'

const GREEN = '#58cc5a'
const BLUE = '#1cb0f6'
const GOLD = '#ffc800'
const ORANGE = '#ff9600'
const RED = '#ff4b4b'
const PURPLE = '#ce82ff'
const INK = 'currentColor'
const HAND = '#3c3c3c'
const PAPER = '#ffffff'

function Tag({ x, y, w, fill, label, className = '' }: { x: number; y: number; w: number; fill: string; label: string; className?: string }) {
  return <g className={className}>
    <rect x={x} y={y} width={w} height="22" rx="7" fill={fill} />
    <rect x={x} y={y + 18} width={w} height="4" rx="2" fill="#000" opacity=".18" />
    <text x={x + w / 2} y={y + 15} textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff">{label}</text>
  </g>
}

function Person({ x, fill, className = '' }: { x: number; fill: string; className?: string }) {
  return <g className={className}><circle cx={x} cy="40" r="11" fill={fill} /><path d={`M${x - 16} 82q0-28 16-28t16 28z`} fill={fill} /></g>
}

const SCENES: Record<TopicFamily, ReactNode> = {
  present: <g>
    <circle cx="80" cy="50" r="36" fill={PAPER} stroke={BLUE} strokeWidth="6" />
    {[0, 90, 180, 270].map(a => <rect key={a} x="78" y="18" width="4" height="8" rx="2" fill={HAND} transform={`rotate(${a} 80 50)`} />)}
    <rect x="78" y="30" width="4" height="22" rx="2" fill={HAND} className="ts-spin-slow" />
    <rect x="78" y="22" width="3" height="30" rx="1.5" fill={RED} className="ts-spin" />
    <circle cx="80" cy="50" r="4" fill={HAND} />
  </g>,
  tenses: <g>
    <path d="M14 60h132" stroke={INK} strokeWidth="5" strokeLinecap="round" />
    {[30, 80, 130].map((x, i) => <g key={x}><circle cx={x} cy="60" r="8" fill={[PURPLE, GREEN, BLUE][i]} /><text x={x} y="88" textAnchor="middle" fontSize="11" fontWeight="800" fill={INK}>{['past', 'now', 'future'][i]}</text></g>)}
    <path d="M0 0l8-14h-16z" fill={RED} className="ts-slide-x" transform="translate(30 52)" />
  </g>,
  past: <g>
    <path d="M118 52a38 38 0 1 1-12-28" stroke={PURPLE} strokeWidth="8" fill="none" strokeLinecap="round" className="ts-rewind" />
    <path d="M100 12l12 14-18 4z" fill={PURPLE} />
    <text x="80" y="58" textAnchor="middle" fontSize="18" fontWeight="900" fill={INK}>-ed</text>
  </g>,
  future: <g className="ts-launch">
    <path d="M80 10c16 12 20 32 14 52H66c-6-20-2-40 14-52z" fill={PAPER} stroke={BLUE} strokeWidth="4" />
    <circle cx="80" cy="36" r="8" fill={BLUE} />
    <path d="M66 50l-12 16 14-4zM94 50l12 16-14-4z" fill={RED} />
    <path d="M70 64q10 30 20 0z" fill={ORANGE} className="ts-flame" />
  </g>,
  passive: <g>
    <rect x="16" y="34" width="44" height="30" rx="8" fill={GREEN} className="ts-swap-a" />
    <rect x="100" y="34" width="44" height="30" rx="8" fill={BLUE} className="ts-swap-b" />
    <path d="M64 40h32l-8-8M96 58H64l8 8" stroke={INK} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
  </g>,
  comparison: <g>
    {[[20, 30, BLUE], [66, 50, GREEN], [112, 70, GOLD]].map(([x, h, c], i) =>
      <rect key={i} x={x as number} y={90 - (h as number)} width="30" height={h as number} rx="6" fill={c as string} className="ts-grow" style={{ animationDelay: `${i * 0.25}s` }} />)}
    <path d="M127 12l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z" fill={GOLD} className="ts-twinkle" />
  </g>,
  articles: <g>
    {['a', 'an', 'the'].map((word, i) => <g key={word} className="ts-flip" style={{ animationDelay: `${i * 0.4}s`, transformOrigin: `${30 + i * 50}px 50px` }}>
      <rect x={10 + i * 50} y="24" width="40" height="52" rx="8" fill={[GREEN, BLUE, PURPLE][i]} />
      <text x={30 + i * 50} y="57" textAnchor="middle" fontSize="16" fontWeight="900" fill="#fff">{word}</text>
    </g>)}
  </g>,
  pronouns: <g>
    <Person x={50} fill={BLUE} className="ts-swap-a" />
    <Person x={110} fill={PURPLE} className="ts-swap-b" />
    <text x="80" y="22" textAnchor="middle" fontSize="13" fontWeight="900" fill={INK} className="ts-twinkle">he ⇄ she</text>
  </g>,
  prepositions: <g>
    <path d="M50 46h60v40H50z" fill="#d9a066" stroke="#a8743f" strokeWidth="3" />
    <path d="M50 46l10-12h60l-10 12z" fill="#e8b47c" stroke="#a8743f" strokeWidth="3" />
    <circle cx="0" cy="0" r="9" fill={RED} className="ts-prep" />
  </g>,
  conditionals: <g>
    <path d="M16 70h44" stroke={INK} strokeWidth="6" strokeLinecap="round" />
    <path d="M60 70q20 0 30-30h40" stroke={GREEN} strokeWidth="6" fill="none" strokeLinecap="round" className="ts-dash" />
    <path d="M60 70q20 0 30 18h40" stroke={RED} strokeWidth="6" fill="none" strokeLinecap="round" className="ts-dash ts-delay" />
    <text x="34" y="60" textAnchor="middle" fontSize="13" fontWeight="900" fill={INK}>if</text>
    <circle cx="60" cy="70" r="7" fill={GOLD} className="ts-twinkle" />
  </g>,
  modals: <g>
    <rect x="62" y="8" width="36" height="84" rx="12" fill="#3d4a54" />
    {[RED, GOLD, GREEN].map((c, i) => <circle key={c} cx="80" cy={24 + i * 26} r="10" fill={c} className="ts-light" style={{ animationDelay: `${i * 0.7}s` }} />)}
    <text x="30" y="56" textAnchor="middle" fontSize="13" fontWeight="900" fill={INK}>can</text>
    <text x="130" y="56" textAnchor="middle" fontSize="13" fontWeight="900" fill={INK}>must</text>
  </g>,
  questions: <g>
    <text x="80" y="78" textAnchor="middle" fontSize="80" fontWeight="900" fill={BLUE} className="ts-bounce">?</text>
    <text x="34" y="44" textAnchor="middle" fontSize="13" fontWeight="900" fill={INK}>who</text>
    <text x="128" y="40" textAnchor="middle" fontSize="13" fontWeight="900" fill={INK}>why</text>
  </g>,
  plurals: <g>
    {[0, 1, 2, 3, 4].map(i => <g key={i} className="ts-pop" style={{ animationDelay: `${i * 0.3}s` }}>
      <circle cx={24 + i * 28} cy="56" r="12" fill={RED} /><path d={`M${24 + i * 28} 44q4-8 8-6`} stroke={GREEN} strokeWidth="3" fill="none" />
    </g>)}
    <text x="146" y="30" textAnchor="end" fontSize="18" fontWeight="900" fill={INK}>+s</text>
  </g>,
  reported: <g>
    <path d="M14 22h56a8 8 0 0 1 8 8v20a8 8 0 0 1-8 8H32l-10 10v-10h-8a8 8 0 0 1-8-8V30a8 8 0 0 1 8-8z" fill={BLUE} className="ts-pass-a" />
    <path d="M90 42h56a8 8 0 0 1 8 8v20a8 8 0 0 1-8 8h-8v10l-10-10H90a8 8 0 0 1-8-8V50a8 8 0 0 1 8-8z" fill={PURPLE} className="ts-pass-b" />
    <text x="42" y="44" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff">"I am"</text>
    <text x="118" y="64" textAnchor="middle" fontSize="12" fontWeight="900" fill="#fff">he was</text>
  </g>,
  relatives: <g>
    {[0, 1, 2].map(i => <rect key={i} x={18 + i * 44} y="38" width="40" height="24" rx="12" fill="none" stroke={[BLUE, GOLD, GREEN][i]} strokeWidth="7" className="ts-link" style={{ animationDelay: `${i * 0.3}s` }} />)}
    <text x="80" y="88" textAnchor="middle" fontSize="12" fontWeight="900" fill={INK}>who · which · that</text>
  </g>,
  wordorder: <g>
    <Tag x={8} y={40} w={44} fill={BLUE} label="She" className="ts-slide-1" />
    <Tag x={58} y={40} w={44} fill={GREEN} label="reads" className="ts-slide-2" />
    <Tag x={108} y={40} w={44} fill={PURPLE} label="books" className="ts-slide-3" />
  </g>,
  partsofspeech: <g>
    <Tag x={8} y={22} w={66} fill={BLUE} label="noun" className="ts-pop" />
    <Tag x={86} y={22} w={66} fill={RED} label="verb" className="ts-pop ts-delay" />
    <Tag x={8} y={58} w={66} fill={GOLD} label="adjective" className="ts-pop ts-delay2" />
    <Tag x={86} y={58} w={66} fill={GREEN} label="adverb" className="ts-pop ts-delay3" />
  </g>,
  linking: <g>
    <path d="M20 34h40v10a8 8 0 1 0 0 12v10H20z" fill={BLUE} className="ts-join-a" />
    <path d="M100 34h40v32h-40V56a8 8 0 1 0 0-12z" fill={GOLD} className="ts-join-b" />
    <text x="80" y="90" textAnchor="middle" fontSize="12" fontWeight="900" fill={INK}>and · but · however</text>
  </g>,
  generic: <g>
    <path d="M80 30l-38-8v52l38 8z" fill={PAPER} stroke={GREEN} strokeWidth="4" strokeLinejoin="round" />
    <path d="M80 30l38-8v52l-38 8z" fill={PAPER} stroke={GREEN} strokeWidth="4" strokeLinejoin="round" />
    <path d="M130 14l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill={GOLD} className="ts-twinkle" />
  </g>,
}

/** Small animated illustration whose motion matches the grammar topic (clock, rocket, podium …). */
export function TopicScene({ topicId, size = 160, className = '' }: { topicId: string; size?: number; className?: string }) {
  const family = topicFamily(topicId)
  return <svg viewBox="0 0 160 100" width={size} height={size * 100 / 160} role="img" overflow="visible"
    aria-label="Mavzu illyustratsiyasi" className={`topic-scene ts-${family} ${className}`}>
    {SCENES[family]}
  </svg>
}
