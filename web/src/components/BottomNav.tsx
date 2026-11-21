import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { IconTarget, IconTutor, IconWriting, IconPerson } from './icons.tsx'
import { useHaptics } from '../hooks/useHaptics.ts'
import { sectionFor, type Section } from '../app/sections.ts'

const TABS = [
  { path: '/today',    label: 'Bugun',     Icon: IconTarget },
  { path: '/learn',    label: 'Oʼrganish', Icon: IconTutor },
  { path: '/practise', label: 'Mashqlar',  Icon: IconWriting },
  { path: '/profile',  label: 'Profil',    Icon: IconPerson },
]

const TAB_INDEX: Record<Section, number> = { today: 0, learn: 1, practise: 2, profile: 3 }

export function BottomNav() {
  const location = useLocation()
  const navigate  = useNavigate()
  const section = sectionFor(location.pathname)
  const activeIdx = TAB_INDEX[section]
  const haptics = useHaptics()

  useEffect(() => {
    let sx = 0, sy = 0
    const onStart = (e: TouchEvent) => {
      sx = e.touches[0]!.clientX; sy = e.touches[0]!.clientY
      // Highlighting text, sliders and fields use horizontal drags of their own.
      if ((e.target as Element | null)?.closest?.('.markable-text, input, textarea, [data-no-swipe]')) sx = -1
    }
    const onEnd   = (e: TouchEvent) => {
      if (sx < 32 || sx > window.innerWidth - 32) return
      const dx = e.changedTouches[0]!.clientX - sx
      const dy = e.changedTouches[0]!.clientY - sy
      if (Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx) * 0.55) return
      if (dx < 0 && activeIdx < TABS.length - 1) navigate(TABS[activeIdx + 1]!.path)
      if (dx > 0 && activeIdx > 0)               navigate(TABS[activeIdx - 1]!.path)
    }
    window.addEventListener('touchstart', onStart, { passive: true })
    window.addEventListener('touchend',   onEnd,   { passive: true })
    return () => { window.removeEventListener('touchstart', onStart); window.removeEventListener('touchend', onEnd) }
  }, [activeIdx, navigate])

  return (
    <nav aria-label="Asosiy boʼlimlar"
      className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-[var(--surface-border)] bg-ink-950 lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}>
      <ul className="mx-auto grid max-w-lg grid-cols-4 gap-1 px-2 py-1.5">
        {TABS.map(({ path, label, Icon }, index) => {
          const active = index === activeIdx
          return <li key={path}>
            <button type="button" aria-current={active ? 'page' : undefined}
              onClick={() => { if (!active) { haptics.tap(); navigate(path) } }}
              className={`flex w-full flex-col items-center gap-0.5 rounded-2xl border-2 py-1.5 transition-colors ${active
                ? 'border-brand-400 bg-brand-400/12'
                : 'border-transparent hover:bg-mist-50/5'}`}>
              <Icon key={active ? 'on' : 'off'} className={`size-7 ${active ? 'motion-safe:animate-[tab-bounce_.45s_ease-out]' : 'opacity-80 saturate-50'}`} />
              <span className={`text-[11px] leading-tight ${active ? 'font-black text-brand-300' : 'font-bold text-mist-500'}`}>{label}</span>
            </button>
          </li>
        })}
      </ul>
    </nav>
  )
}
