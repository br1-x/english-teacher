import type { Achievement } from '../../api/client.ts'
import { ShareButton } from '../share/ShareButton.tsx'

const RADIUS = 44
const LENGTH = 2 * Math.PI * RADIUS

/** Round medallion: gold when earned, grey with a progress ring while locked. */
function Medallion({ achievement, name }: { achievement: Achievement; name: string }) {
  const { unlocked, icon, title, description, progress, total } = achievement
  const ratio = total ? Math.min(1, progress / total) : 0
  return (
    <li className="flex flex-col items-center gap-2 text-center">
      <div className="relative size-24">
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r={RADIUS} fill="none" strokeWidth="7" stroke="rgb(127 127 127 / .2)" />
          {!unlocked && ratio > 0 && <circle cx="50" cy="50" r={RADIUS} fill="none" strokeWidth="7" strokeLinecap="round"
            stroke="#1cb0f6" strokeDasharray={LENGTH} strokeDashoffset={LENGTH * (1 - ratio)} />}
        </svg>
        <span className={`absolute inset-[10px] grid place-items-center rounded-full text-4xl ${unlocked
          ? 'bg-[radial-gradient(circle_at_35%_30%,#fff3b0,#ffc800_55%,#e0a800)] shadow-[0_5px_0_#b88a00]'
          : 'bg-ink-900 shadow-[0_5px_0_rgb(127_127_127_/_.25)]'}`}>
          <span aria-hidden="true" className={unlocked ? '' : 'opacity-35 grayscale'}>{icon}</span>
        </span>
        {!unlocked && <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-ink-950 px-2 py-0.5 text-[11px] font-black tabular-nums text-mist-400 ring-2 ring-[rgb(127_127_127_/_.25)]">{progress}/{total}</span>}
        {unlocked && <ShareButton className="absolute -right-1 -top-1 grid size-8 place-items-center rounded-full bg-ink-900 text-brand-300 shadow ring-2 ring-[rgb(127_127_127_/_.25)]"
          card={{ emoji: icon, headline: title, title: 'yutugʼi qoʼlga kiritildi', subtitle: description, name, accent: 'gold' }}
          message={`SelfENG’da “${title}” yutugʼini oldim: ${description}!`}>{' '}</ShareButton>}
      </div>
      <div>
        <p className={`text-sm font-black leading-tight ${unlocked ? 'text-mist-50' : 'text-mist-400'}`}>{title}</p>
        <p className="mt-0.5 text-[11px] font-semibold leading-snug text-mist-500">{description}</p>
      </div>
    </li>
  )
}

export function AchievementsSection({ achievements, name }: { achievements: Achievement[]; name: string }) {
  const unlocked = achievements.filter(a => a.unlocked).length
  const ordered = [...achievements].sort((a, b) => Number(b.unlocked) - Number(a.unlocked) || (b.progress / (b.total || 1)) - (a.progress / (a.total || 1)))
  return (
    <section className="space-y-4" aria-label="Yutuqlar">
      <div className="flex items-center justify-between">
        <h2 className="text-xl font-black text-mist-50">Yutuqlar</h2>
        <span className="play-chip">🏆 {unlocked}/{achievements.length}</span>
      </div>
      <ul className="grid grid-cols-2 gap-x-3 gap-y-6 min-[400px]:grid-cols-3 sm:grid-cols-4">
        {ordered.map(a => <Medallion key={a.id} achievement={a} name={name} />)}
      </ul>
    </section>
  )
}
