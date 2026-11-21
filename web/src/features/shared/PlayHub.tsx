import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { MascotBubble, type MascotMood } from '../../components/mascot/Mascot.tsx'
import './play.css'
import './hub.css'

export interface PlayHubItem {
  path: string
  label: string
  /** One line, shown on every screen size. */
  short: string
  /** Longer description for wider screens. */
  hint: string
  emoji: string
  /** Vivid card colour and its darker 3D edge. */
  color: string
  edge: string
  badge?: string
}

export function PlayHub({ eyebrow, title, mood, bubble, items }: {
  eyebrow: string
  title: string
  mood: MascotMood
  bubble: ReactNode
  items: PlayHubItem[]
}) {
  const [featured, ...rest] = items
  return (
    <div className="animate-rise space-y-6">
      <header className="space-y-4">
        <div>
          <p className="eyebrow text-brand-300">{eyebrow}</p>
          <h1 className="mt-1 text-3xl font-black text-mist-50">{title}</h1>
        </div>
        <MascotBubble mood={mood} size={76}>{bubble}</MascotBubble>
      </header>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3">
        {featured && <HubCard item={featured} featured />}
        {rest.map((item, index) => <HubCard key={item.path} item={item} delay={(index + 1) * 50} />)}
      </div>
    </div>
  )
}

function HubCard({ item, featured = false, delay = 0 }: { item: PlayHubItem; featured?: boolean; delay?: number }) {
  return (
    <Link to={item.path} className={`hub-card play-pop ${featured ? 'hub-featured col-span-2 lg:col-span-3' : ''}`}
      style={{ ['--hub' as string]: item.color, ['--hub-edge' as string]: item.edge, animationDelay: `${delay}ms` }}>
      <span className="hub-emoji" aria-hidden="true">{item.emoji}</span>
      <span className="min-w-0">
        <span className="flex flex-wrap items-center gap-2">
          <span className="hub-label">{item.label}</span>
          {item.badge && <span className="hub-badge">{item.badge}</span>}
        </span>
        <span className="hub-short">{item.short}</span>
        <span className="hub-hint">{item.hint}</span>
      </span>
    </Link>
  )
}
