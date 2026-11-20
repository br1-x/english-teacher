import { useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { LiquidNavbar } from './ui/liquid-glass-navbar.tsx'
import { IconTarget, IconTutor, IconWriting, IconPerson } from './icons.tsx'
import { useHaptics } from '../hooks/useHaptics.ts'

const TABS = [
  { path: '/today',    label: 'Bugun',    icon: <IconTarget   className="size-[20px]" />, fx: 'glow'  as const },
  { path: '/learn',    label: 'Oʼrganish', icon: <IconTutor   className="size-[20px]" />, fx: 'spin'  as const },
  { path: '/practise', label: 'Mashqlar', icon: <IconWriting  className="size-[20px]" />, fx: 'wave'  as const },
  { path: '/profile',  label: 'Profil',   icon: <IconPerson   className="size-[20px]" />, fx: 'pop'   as const },
]

function resolveIdx(pathname: string): number {
  if (pathname === '/learn' || pathname.startsWith('/learn/') ||
      ['/grammar', '/vocabulary', '/tutor'].some(p => pathname === p || pathname.startsWith(p + '/')))
    return 1
  if (pathname === '/practise' || pathname.startsWith('/practise/') ||
      ['/writing', '/listening', '/reading', '/grammar-test', '/mistakes', '/game'].some(p => pathname === p || pathname.startsWith(p + '/')))
    return 2
  if (pathname === '/statistics' || pathname === '/profile' || pathname.startsWith('/profile/'))
    return 3
  return 0
}

export function BottomNav() {
  const location = useLocation()
  const navigate  = useNavigate()
  const activeIdx = resolveIdx(location.pathname)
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
    <div
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom, 0px)' }}
    >
      <div className="pointer-events-auto mb-3 inline-flex">
        <LiquidNavbar
          items={TABS}
          active={activeIdx}
          onChange={(i) => { haptics.tap(); navigate(TABS[i]!.path) }}
          tone="dark"
          sound={false}
        />
      </div>
    </div>
  )
}
