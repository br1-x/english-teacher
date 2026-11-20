import { useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'

const readTheme = (): Theme => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', theme === 'dark' ? '#121b17' : '#f5f5ef')
  window.dispatchEvent(new Event('selfeng-theme-change'))
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(readTheme)

  useEffect(() => {
    const sync = () => setTheme(readTheme())
    window.addEventListener('selfeng-theme-change', sync)
    return () => window.removeEventListener('selfeng-theme-change', sync)
  }, [])

  function toggleTheme() {
    const next: Theme = theme === 'light' ? 'dark' : 'light'
    try { localStorage.setItem('ev-theme', next) } catch { /* works without storage */ }
    applyTheme(next)
    setTheme(next)
  }

  return { theme, toggleTheme }
}
