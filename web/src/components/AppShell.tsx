import { Suspense, useEffect, useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router-dom'
import { findNavItem } from '../app/nav.ts'
import { SECTION_BAR, SECTION_HOME, sectionFor } from '../app/sections.ts'
import { useLessonMode } from '../app/lesson-mode.ts'
import { IconArrowLeft, IconEye } from './icons.tsx'
import { StatChips } from './StatChips.tsx'
import { BottomNav } from './BottomNav.tsx'
import { Sidebar } from './Sidebar.tsx'
import { FeedbackHost } from './feedback.tsx'
import { Loading } from './ui.tsx'
import { MilestoneWatcher } from './MilestoneWatcher.tsx'

function backRoute(pathname: string): { path: string; label: string } | null {
  const guide = pathname.match(/^\/learn\/(listening|reading|writing)(\/[^/]+)?\/?$/)
  if (guide) return guide[2]
    ? { path: `/learn/${guide[1]}`, label: ({ listening: 'Listening', reading: 'Reading', writing: 'Writing' } as Record<string, string>)[guide[1]!]! }
    : { path: '/learn', label: 'O‘rganish' }
  if (pathname.startsWith('/grammar/handbook/')) return { path: '/grammar/handbook', label: 'Qoidalar kitobi' }
  if (pathname === '/grammar/handbook') return { path: '/grammar', label: 'Grammar' }
  if (['/grammar', '/vocabulary', '/tutor'].some(p => pathname === p || pathname.startsWith(p + '/')))
    return { path: '/learn', label: 'O‘rganish' }
  if (pathname === '/writing/topics') return { path: '/writing', label: 'Writing' }
  if (pathname.startsWith('/practise/question-types/')) return { path: '/practise/question-types', label: 'Savol turlari' }
  if (pathname.startsWith('/practise/reading-challenge/')) return { path: '/practise/reading-challenges', label: 'Chaqiruvlar' }
  if (['/writing', '/listening', '/reading', '/grammar-test', '/game', '/practise/mock', '/practise/speaking', '/practise/reading-tests',
    '/practise/question-types', '/practise/skimming', '/practise/reading-weekly', '/practise/reading-challenges',
    '/practise/dictation', '/practise/paraphrase', '/practise/collocations'].some(p => pathname === p || pathname.startsWith(p + '/')))
    return { path: '/practise', label: 'Mashqlar' }
  if (['/league', '/mistakes', '/statistics', '/admin', '/profile/certificates', '/profile/year'].some(p => pathname === p || pathname.startsWith(p + '/')))
    return { path: '/profile', label: 'Profil' }
  return null
}

export function AppShell() {
  const location = useLocation()
  const navigate = useNavigate()
  const [focused, setFocused] = useState(false)
  const lesson = useLessonMode()
  // A running lesson hides the menus like focus mode does, so the lesson fills the screen.
  const bare = focused || lesson
  const current = findNavItem(location.pathname)
  const today = location.pathname === '/today'
  const back = backRoute(location.pathname)
  const pageTitle = current?.label ??
    (location.pathname === '/learn' ? 'O‘rganish' :
     location.pathname === '/practise' ? 'Mashqlar' :
     location.pathname === '/league' ? 'Haftalik liga' :
     location.pathname === '/mistakes' ? 'Xatolar daftari' :
     location.pathname === '/game' ? '60 soniya' :
     location.pathname === '/game/pictures' ? 'Rasm va soʼz' :
     location.pathname === '/practise/speaking' ? 'Speaking' :
     location.pathname === '/practise/speaking/mock' ? 'Speaking mock' :
     location.pathname === '/practise/speaking/shadowing' ? 'Shadowing' :
     location.pathname === '/practise/speaking/picture' ? 'Rasmni tasvirlash' :
     location.pathname === '/profile/year' ? 'Yil yakuni' :
     location.pathname.startsWith('/practise/reading-tests') ? 'Reading testlar' :
     location.pathname.startsWith('/practise/question-types') ? 'Savol turlari' :
     location.pathname === '/practise/skimming' ? 'Skimming' :
     location.pathname === '/practise/reading-weekly' ? 'Haftalik chempionat' :
     location.pathname.startsWith('/practise/reading-challenge') ? 'Doʼstga chaqiruv' :
     location.pathname === '/practise/dictation' ? 'Diktant' :
     location.pathname === '/practise/paraphrase' ? 'Parafraz zanjiri' :
     location.pathname === '/practise/collocations' ? 'Kollokatsiya' : 'SelfENG')

  useEffect(() => { setFocused(false) }, [location.pathname])

  const section = sectionFor(location.pathname)
  useEffect(() => {
    const root = document.documentElement
    const paint = () => {
      const color = SECTION_BAR[section][root.dataset.theme === 'light' ? 'light' : 'dark']
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color)
    }
    root.dataset.section = section
    paint()
    window.dispatchEvent(new Event('selfeng-section-change'))
    window.addEventListener('selfeng-theme-change', paint)
    return () => window.removeEventListener('selfeng-theme-change', paint)
  }, [section])

  return (
    <>
      <div className="flex min-h-screen">
        <a href="#main-content" className="sr-only z-50 rounded-xl bg-brand-600 p-3 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Kontentga o‘tish</a>
        {!bare && <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 border-r-2 border-[var(--surface-border)] bg-ink-950 lg:block"><Sidebar /></aside>}
        <div className="min-w-0 flex-1">
          <header style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }} className="section-header sticky top-0 z-30 box-content flex h-16 items-center gap-3 px-5 backdrop-blur-md lg:h-20 lg:px-10">
            {!focused && back && (
              <button
                type="button"
                onClick={() => navigate(back.path)}
                aria-label={back.label + 'ga qaytish'}
                className="flex items-center gap-1.5 rounded-xl py-1.5 pl-1 pr-2.5 text-mist-400 transition hover:text-mist-100 lg:hidden"
              >
                <IconArrowLeft className="size-4 shrink-0" />
                <span className="text-xs font-bold">{back.label}</span>
              </button>
            )}
            <div className="min-w-0 flex-1">
              <p className="eyebrow hidden text-brand-300 sm:block">{today ? 'Har kuni bir qadam oldinga' : SECTION_HOME[section].label}</p>
              <h1 className="flex items-center gap-2 truncate text-base font-extrabold text-mist-100 sm:mt-1">
                <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-brand-400 shadow-[0_0_0_3px_color-mix(in_srgb,var(--color-brand-400)_22%,transparent)] sm:hidden" />
                <span className="truncate">{pageTitle}</span>
              </h1>
            </div>
            {!today && (
              <button
                type="button"
                onClick={() => setFocused(!focused)}
                aria-pressed={focused}
                aria-label={focused ? 'Menyuni ko‘rsatish' : 'Diqqat rejimi'}
                className="flex items-center gap-2 rounded-xl border-2 border-[var(--surface-border)] px-2.5 py-1.5 text-xs font-bold text-mist-400 shadow-[0_2px_0_var(--surface-edge)] active:translate-y-0.5 active:shadow-none"
                title="Menyuni yashirish yoki ko‘rsatish"
              >
                <IconEye className="size-4" />
                <span className="hidden sm:inline">{focused ? 'Menyuni ko‘rsatish' : 'Diqqat rejimi'}</span>
              </button>
            )}
            <StatChips />
          </header>
          <main id="main-content" tabIndex={-1} className={`mx-auto w-full max-w-[1440px] px-5 outline-none lg:px-10 ${lesson ? 'pt-3 pb-6 lg:pt-5' : 'pt-7 pb-28 lg:pt-9 lg:pb-9'}`}>
            <div key={location.pathname} className="animate-rise motion-reduce:animate-none"><Suspense fallback={<Loading />}><Outlet /></Suspense></div>
          </main>
          <footer className="mx-5 mb-20 hidden flex-wrap justify-between gap-2 border-t border-line/10 py-5 text-[10px] text-mist-600 lg:mb-0 lg:mx-10 lg:flex">
            <span>SelfENG · IELTS uchun shaxsiy maydon</span>
            <span>Kichik qadamlar. Katta o‘zgarishlar.</span>
          </footer>
        </div>
      </div>
      {!bare && <BottomNav />}
      <FeedbackHost />
      <MilestoneWatcher />
    </>
  )
}
