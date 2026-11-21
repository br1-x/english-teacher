import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client.ts'
import { IconFlame } from './icons.tsx'

interface Stats { streak: number; xp: number; level: number }

/** Duolingo-style header chips: streak flame and XP gem; refresh after progress events. */
export function StatChips() {
  const [stats, setStats] = useState<Stats | null>(null)
  useEffect(() => {
    let alive = true
    const load = () => {
      Promise.all([api.achievements.summary(), api.xp.summary()])
        .then(([activity, xp]) => { if (alive) setStats({ streak: activity.streak_days, xp: xp.total_xp, level: xp.level }) })
        .catch(() => { /* offline: chips stay hidden */ })
    }
    load()
    window.addEventListener('selfeng-progress', load)
    return () => { alive = false; window.removeEventListener('selfeng-progress', load) }
  }, [])
  if (!stats) return null
  const chip = 'flex items-center gap-0.5 rounded-xl px-1.5 py-1 text-xs font-black transition hover:bg-mist-50/5 sm:gap-1 sm:px-2 sm:text-sm'
  return (
    <div className="flex shrink-0 items-center sm:gap-1">
      <Link to="/profile" className={`${chip} ${stats.streak > 0 ? 'text-[#ff9600]' : 'text-mist-500'}`}
        aria-label={`${stats.streak} kunlik streak`} title="Streak">
        <IconFlame className={`size-5 sm:size-6 ${stats.streak > 0 ? '' : 'grayscale opacity-60'}`} />
        {stats.streak}
      </Link>
      <Link to="/league" className={`${chip} text-[#1cb0f6]`} aria-label={`${stats.xp} XP, ${stats.level}-daraja`} title="XP">
        <svg viewBox="0 0 24 24" className="size-5 sm:size-6" aria-hidden="true">
          <path d="M12 2 21 7.5v9L12 22l-9-5.5v-9Z" fill="#1cb0f6" />
          <path d="M12 2 21 7.5 12 12 3 7.5Z" fill="#84d8ff" />
          <path d="M12 12v10l9-5.5v-9Z" fill="#1899d6" />
          <text x="12" y="15.5" textAnchor="middle" fontSize="7.5" fontWeight="900" fill="#fff">XP</text>
        </svg>
        {stats.xp}
      </Link>
    </div>
  )
}
