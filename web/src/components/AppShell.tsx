/**
 * Ilova qobig'i — chap menyu + o'ng tomondagi kontent.
 *
 * Tuzilishi:
 *
 *     ┌──────────┬──────────────────────────────┐
 *     │          │  sarlavha (sticky)           │
 *     │  menyu   ├──────────────────────────────┤
 *     │          │  <Outlet />  (aylanadigan)   │
 *     └──────────┴──────────────────────────────┘
 *
 * Kengliklar `lg` chegarasida almashadi: kattaroq ekranda menyu doim
 * turadi, kichigida esa ustki paneldagi tugma bilan ochiladigan
 * tortmaga aylanadi (telefonda doimiy 18rem menyu kontentga joy
 * qoldirmasdi).
 */

import { useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'

import { findNavItem } from '../app/nav.ts'
import { IconClose, IconMenu } from './icons.tsx'
import { Sidebar } from './Sidebar.tsx'

function cn(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(' ')
}

export function AppShell() {
  const location = useLocation()
  const [drawerOpen, setDrawerOpen] = useState(false)

  const current = findNavItem(location.pathname)

  // Sahifa almashganda tortma yopilsin — aks holda mobil foydalanuvchi
  // havolani bosib, ochiq menyu ostida qolib ketardi.
  useEffect(() => {
    setDrawerOpen(false)
  }, [location.pathname])

  // Tortma ochiq turganda `Esc` bilan yopish (klaviatura odobi).
  useEffect(() => {
    if (!drawerOpen) return
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setDrawerOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [drawerOpen])

  return (
    <div className="relative z-10 flex min-h-screen">
      {/* --- Doimiy menyu (katta ekran) --- */}
      <aside
        className="panel sticky top-0 hidden h-screen w-72 shrink-0
          border-y-0 border-l-0 lg:block"
      >
        <Sidebar />
      </aside>

      {/* --- Tortma (kichik ekran) --- */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Menyuni yopish"
            onClick={() => setDrawerOpen(false)}
            className="absolute inset-0 cursor-default bg-black/60 backdrop-blur-sm"
          />
          <aside className="panel animate-rise absolute inset-y-0 left-0 w-72 border-y-0 border-l-0 shadow-2xl">
            <button
              type="button"
              onClick={() => setDrawerOpen(false)}
              aria-label="Menyuni yopish"
              className="absolute top-4 right-3 rounded-lg p-1.5 text-mist-500
                transition hover:bg-white/5 hover:text-mist-100"
            >
              <IconClose className="size-5" />
            </button>
            <Sidebar onNavigate={() => setDrawerOpen(false)} />
          </aside>
        </div>
      )}

      {/* --- Kontent --- */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header
          className="panel sticky top-0 z-30 flex items-center gap-3
            border-x-0 border-t-0 px-4 py-3 lg:px-8"
        >
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Menyuni ochish"
            className="rounded-lg p-2 text-mist-400 transition
              hover:bg-white/5 hover:text-mist-100 lg:hidden"
          >
            <IconMenu className="size-5" />
          </button>

          <div className="min-w-0 flex-1">
            <h1 className="truncate text-base font-semibold tracking-tight text-mist-50">
              {current?.label ?? 'Easy Vocabulary'}
            </h1>
            {current !== undefined && (
              <p className="truncate text-xs text-mist-500">{current.hint}</p>
            )}
          </div>
        </header>

        <main
          className={cn(
            'flex-1 px-4 py-6 lg:px-8 lg:py-8',
            // Kontent juda keng ekranda cho'zilib ketmasin — o'qish uchun
            // qulay kenglikda to'xtaydi.
            'mx-auto w-full max-w-6xl',
          )}
        >
          <Outlet />
        </main>
      </div>
    </div>
  )
}
