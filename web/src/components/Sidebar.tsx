import { NavLink } from 'react-router-dom'
import type { ComponentType, SVGProps } from 'react'
import { Brand } from './Brand.tsx'
import {
  IconBook, IconChart, IconClock, IconGoal, IconGrammar, IconListening, IconNotebook, IconPerson,
  IconQuiz, IconReading, IconSwords, IconTarget, IconTutor, IconVocabulary, IconWriting,
  IconMic, IconPicture, IconFlame, IconEye, IconSpeaker, IconSparkle, IconLightbulb,
} from './icons.tsx'
import { useAsync } from '../hooks/useAsync.ts'
import { api } from '../api/client.ts'
import { LEARN_ITEMS } from '../features/learn/LearnHubPage.tsx'
import { PRACTISE_ITEMS } from '../features/practise/PractiseHubPage.tsx'

type SideItem = { path: string; label: string; short?: string }

// Duolingo-style colour icons; every hub path needs one here (the sidebar falls back to Target).
const ICONS: Record<string, ComponentType<SVGProps<SVGSVGElement>>> = {
  '/today': IconTarget,
  '/grammar': IconGrammar, '/tutor': IconTutor, '/vocabulary': IconVocabulary, '/grammar/handbook': IconBook,
  '/learn/listening': IconListening, '/learn/reading': IconReading, '/learn/writing': IconWriting,
  '/practise/mock': IconGoal, '/game': IconClock, '/game/duels': IconSwords, '/grammar-test': IconQuiz,
  '/listening': IconListening, '/reading': IconReading, '/writing': IconWriting, '/mistakes': IconNotebook,
  '/practise/speaking': IconMic, '/practise/speaking/mock': IconMic, '/practise/speaking/shadowing': IconListening,
  '/practise/speaking/picture': IconPicture, '/game/pictures': IconPicture, '/practise/reading-tests': IconBook,
  '/practise/reading-weekly': IconFlame, '/practise/question-types': IconQuiz, '/practise/skimming': IconEye,
  '/practise/reading-challenges': IconSwords, '/practise/dictation': IconSpeaker, '/practise/paraphrase': IconSparkle,
  '/practise/collocations': IconLightbulb,
  '/statistics': IconChart, '/profile': IconPerson,
}

// Same groups and order as the bottom tabs and their hub pages, so desktop shows every section.
const GROUPS: { title?: string; items: SideItem[] }[] = [
  { items: [{ path: '/today', label: 'Bugun' }] },
  {
    title: 'Oʼrganish',
    items: LEARN_ITEMS.map(item => ({ ...item, label: item.path.startsWith('/learn/') ? `${item.label} qoʼllanma` : item.label })),
  },
  { title: 'Mashqlar', items: PRACTISE_ITEMS },
  {
    title: 'Natijalar',
    items: [
      { path: '/statistics', label: 'Statistika' },
      { path: '/profile', label: 'Profil' },
    ],
  },
]

// These paths are prefixes of other items (/grammar/handbook, /game/duels), so they match exactly.
const EXACT = new Set(['/grammar', '/game', '/practise/speaking'])

const linkClass = ({ isActive }: { isActive: boolean }) =>
  `flex items-center gap-3 rounded-xl border-2 px-2.5 py-0.5 text-[12.5px] font-extrabold uppercase tracking-wide transition ${isActive
    ? 'border-brand-400 bg-brand-400/12 text-brand-300'
    : 'border-transparent text-mist-400 hover:bg-mist-50/5 hover:text-mist-50'}`

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const meState = useAsync(() => api.auth.me(), [])
  const isAdmin = meState.state.kind === 'ready' && Boolean(meState.state.data.is_admin)
  return (
    <div className="flex h-full flex-col">
      <NavLink to="/today" onClick={onNavigate} className="flex items-center gap-3 px-5 pb-2 pt-4">
        <Brand tagline />
      </NavLink>
      <nav className="flex-1 overflow-y-auto px-3 pb-4" aria-label="Asosiy menyu">
        {GROUPS.map((group, index) => (
          <div key={group.title ?? index}>
            {group.title && <p className="eyebrow px-2.5 pb-0.5 pt-2.5 text-mist-600">{group.title}</p>}
            <ul className="space-y-0.5">
              {group.items.map(item => {
                const Icon = ICONS[item.path] ?? IconTarget
                return <li key={item.path}>
                  <NavLink to={item.path} end={EXACT.has(item.path)} onClick={onNavigate} title={item.short} className={linkClass}>
                    {({ isActive }) => <>
                      <Icon className={`size-6 shrink-0 transition ${isActive ? 'scale-110' : 'saturate-[.85]'}`} />
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    </>}
                  </NavLink>
                </li>
              })}
            </ul>
          </div>
        ))}
        {isAdmin && (
          <NavLink to="/admin" onClick={onNavigate}
            className={({ isActive }) => `mt-3 flex items-center rounded-xl px-2.5 py-1.5 text-[12px] transition ${isActive ? 'bg-brand-500/10 font-semibold text-brand-200' : 'text-mist-500 hover:bg-mist-50/5 hover:text-mist-300'}`}>
            Admin
          </NavLink>
        )}
      </nav>
    </div>
  )
}
