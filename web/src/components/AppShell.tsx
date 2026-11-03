import { useEffect, useRef, useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { findNavItem } from '../app/nav.ts'
import { useTheme } from '../hooks/useTheme.ts'
import { IconClose, IconMenu, IconTarget, IconEye } from './icons.tsx'
import { Sidebar } from './Sidebar.tsx'

export function AppShell() {
  const location = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [focused, setFocused] = useState(false)
  const { theme, toggleTheme } = useTheme()
  const current = findNavItem(location.pathname)
  const drawer = useRef<HTMLElement | null>(null)
  const menuButton = useRef<HTMLButtonElement | null>(null)
  const today = location.pathname === '/today'

  useEffect(() => { setDrawerOpen(false); setFocused(false) }, [location.pathname])

  useEffect(() => {
    if (!drawerOpen) return
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    drawer.current?.querySelector<HTMLButtonElement>('button')?.focus()
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setDrawerOpen(false)
      if (event.key !== 'Tab') return
      const elements = drawer.current?.querySelectorAll<HTMLElement>('a[href], button, summary')
      if (!elements?.length) return
      const first = elements[0]
      const last = elements[elements.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', onKeyDown)
      menuButton.current?.focus()
    }
  }, [drawerOpen])

  return (
    <div className="flex min-h-screen">
      <a href="#main-content" className="sr-only z-50 rounded-xl bg-brand-600 p-3 text-white focus:not-sr-only focus:fixed focus:left-4 focus:top-4">Kontentga o‘tish</a>
      {!focused && <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 border-r border-line/10 bg-ink-900 lg:block"><Sidebar /></aside>}
      {drawerOpen && <div className="fixed inset-0 z-50 lg:hidden">
        <div className="absolute inset-0 bg-black/50" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
        <aside ref={drawer} role="dialog" aria-modal="true" aria-label="Asosiy menyu" className="absolute inset-y-0 left-0 w-72 overflow-y-auto bg-ink-900 shadow-xl">
          <button type="button" onClick={() => setDrawerOpen(false)} aria-label="Menyuni yopish" className="absolute right-2 top-2 rounded-lg p-2 text-mist-400"><IconClose className="size-4" /></button>
          <Sidebar />
        </aside>
      </div>}
      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex h-20 items-center gap-3 border-b border-line/10 bg-ink-950/95 px-5 backdrop-blur-md lg:px-10">
          {!focused && <button ref={menuButton} type="button" onClick={() => setDrawerOpen(true)} aria-label="Menyuni ochish" aria-expanded={drawerOpen} className="rounded-lg p-2 text-mist-400 lg:hidden"><IconMenu className="size-5" /></button>}
          <div className="min-w-0 flex-1"><p className="eyebrow hidden text-mist-600 sm:block">{today ? 'Har kuni bir qadam oldinga' : 'O‘rganish maydoni'}</p><h1 className="truncate text-sm font-semibold text-mist-100 sm:mt-1">{current?.label ?? 'Easy Vocabulary'}</h1></div>
          {!today && <button type="button" onClick={() => setFocused(!focused)} aria-pressed={focused} aria-label={focused ? 'Menyuni ko‘rsatish' : 'Diqqat rejimi'} className="flex items-center gap-2 rounded-full border border-line/15 px-3 py-2 text-xs text-mist-400" title="Menyuni yashirish yoki ko‘rsatish"><IconEye className="size-4" /><span className="hidden sm:inline">{focused ? 'Menyuni ko‘rsatish' : 'Diqqat rejimi'}</span></button>}
          <button type="button" onClick={toggleTheme} aria-label={theme === 'light' ? 'Qorong‘i rejimni yoqish' : 'Yorug‘ rejimni yoqish'} className="grid size-9 place-items-center rounded-full border border-line/15 text-mist-300">
            {theme === 'light' ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-[18px]" aria-hidden="true"><path d="M20.5 14a8.5 8.5 0 0 1-10.5-10.5A8.5 8.5 0 1 0 20.5 14Z" /></svg> : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-[18px]" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5" /></svg>}
          </button>
          <Link to="/today" aria-label="Bugungi reja" className="hidden size-9 place-items-center rounded-full bg-brand-500/10 text-brand-200 sm:grid"><IconTarget className="size-[18px]" /></Link>
        </header>
        <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1440px] px-5 py-7 outline-none lg:px-10 lg:py-9"><Outlet /></main>
        <footer className="mx-5 flex flex-wrap justify-between gap-2 border-t border-line/10 py-5 text-[10px] text-mist-600 lg:mx-10"><span>Easy Vocabulary · IELTS uchun shaxsiy maydon</span><span>Kichik qadamlar. Katta o‘zgarishlar.</span></footer>
      </div>
    </div>
  )
}
