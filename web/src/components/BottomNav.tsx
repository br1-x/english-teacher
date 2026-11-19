import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import type { ComponentType, SVGProps } from 'react'
import { IconTarget, IconTutor, IconWriting, IconPerson } from './icons.tsx'

type TabId = 'today' | 'learn' | 'practise' | 'profile'
interface Tab { id: TabId; path: string; Icon: ComponentType<SVGProps<SVGSVGElement>>; label: string }

const TABS: Tab[] = [
  { id: 'today',    path: '/today',    Icon: IconTarget,  label: 'Bugun'           },
  { id: 'learn',    path: '/learn',    Icon: IconTutor,   label: 'O‘rganish'  },
  { id: 'practise', path: '/practise', Icon: IconWriting, label: 'Mashqlar'        },
  { id: 'profile',  path: '/profile',  Icon: IconPerson,  label: 'Profil'          },
]

function resolveTab(pathname: string): TabId {
  if (pathname === '/learn' || pathname.startsWith('/learn/') ||
      ['/grammar', '/vocabulary', '/tutor'].some(p => pathname === p || pathname.startsWith(p + '/')))
    return 'learn'
  if (pathname === '/practise' || pathname.startsWith('/practise/') ||
      ['/writing', '/listening', '/reading'].some(p => pathname === p || pathname.startsWith(p + '/')))
    return 'practise'
  if (pathname === '/statistics' || pathname.startsWith('/statistics/') ||
      pathname === '/profile' || pathname.startsWith('/profile/'))
    return 'profile'
  return 'today'
}

export function BottomNav() {
  const location = useLocation()
  const navigate  = useNavigate()
  const active    = resolveTab(location.pathname)
  const activeIdx = TABS.findIndex(t => t.id === active)

  const barRef  = useRef<HTMLDivElement>(null)
  const pillRef = useRef<HTMLSpanElement>(null)
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([])

  // Direct DOM like original nb-10 — no setState, no re-render on hover
  function movePill(idx: number) {
    const bar  = barRef.current
    const btn  = btnRefs.current[idx]
    const pill = pillRef.current
    if (!bar || !btn || !pill) return
    const b = bar.getBoundingClientRect()
    const r = btn.getBoundingClientRect()
    pill.style.transform = `translateX(${r.left - b.left}px)`
    pill.style.width     = `${r.width}px`
    pill.style.opacity   = '1'
  }

  useLayoutEffect(() => { movePill(activeIdx) }, [activeIdx])

  // Swipe (exclude Android back-gesture 32px edges)
  useEffect(() => {
    let sx = 0, sy = 0
    const onStart = (e: TouchEvent) => { sx = e.touches[0]!.clientX; sy = e.touches[0]!.clientY }
    const onEnd   = (e: TouchEvent) => {
      if (sx < 32 || sx > window.innerWidth - 32) return
      const dx = e.changedTouches[0]!.clientX - sx
      const dy = e.changedTouches[0]!.clientY - sy
      if (Math.abs(dx) < 60 || Math.abs(dy) > Math.abs(dx) * 0.55) return
      const i = TABS.findIndex(t => t.id === active)
      if (dx < 0 && i < TABS.length - 1) navigate(TABS[i + 1]!.path)
      if (dx > 0 && i > 0)               navigate(TABS[i - 1]!.path)
    }
    window.addEventListener('touchstart', onStart, { passive: true })
    window.addEventListener('touchend',   onEnd,   { passive: true })
    return () => { window.removeEventListener('touchstart', onStart); window.removeEventListener('touchend', onEnd) }
  }, [active, navigate])

  return (
    <nav
      className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center lg:hidden"
      style={{ paddingBottom: 'env(safe-area-inset-bottom,0px)' }}
      aria-label="Asosiy navigatsiya"
    >
      <div
        ref={barRef}
        className="pointer-events-auto relative mx-3 mb-2.5 flex items-center gap-1 rounded-full"
        style={{
          padding: '8px',
          background: 'rgba(10,10,20,0.62)',
          border: '1px solid rgba(255,255,255,0.14)',
          boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.08),0 20px 44px -22px rgba(0,0,0,0.6)',
          backdropFilter: 'blur(28px) saturate(160%)',
          WebkitBackdropFilter: 'blur(28px) saturate(160%)',
        }}
        onPointerLeave={() => movePill(activeIdx)}
      >
        {/* nb-10 sliding pill */}
        <span
          ref={pillRef}
          aria-hidden="true"
          className="pointer-events-none absolute z-0 rounded-full"
          style={{
            top: '8px', bottom: '8px', left: 0, width: 0, opacity: 0,
            willChange: 'transform',
            background: 'rgba(255,255,255,0.18)',
            border: '1px solid rgba(255,255,255,0.35)',
            boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.55)',
            transition: 'transform .5s cubic-bezier(.34,1.56,.5,1),width .5s cubic-bezier(.34,1.56,.5,1),opacity .2s',
          }}
        />

        {TABS.map(({ id, path, Icon, label }, i) => {
          const on = active === id
          return (
            <button
              key={id}
              ref={el => { btnRefs.current[i] = el }}
              type="button"
              onClick={() => navigate(path)}
              onPointerEnter={() => movePill(i)}
              aria-label={label}
              aria-current={on ? 'page' : undefined}
              className="relative z-10 flex h-12 flex-col items-center justify-center gap-0.5 whitespace-nowrap rounded-full px-[18px]"
            >
              <Icon
                className="size-[21px]"
                style={{
                  color: on ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.4)',
                  strokeWidth: 1.9,
                  transition: 'color .2s',
                }}
              />
              <span
                className="text-[10.5px] font-semibold leading-none tracking-tight"
                style={{ color: on ? '#fff' : 'rgba(255,255,255,0.4)', transition: 'color .2s' }}
              >
                {label}
              </span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}
