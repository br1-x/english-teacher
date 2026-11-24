export type Theme = 'light' | 'dark'

/** Paints a resolved theme; the learner's mode and schedule live in features/settings/reader-settings.ts. */
export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', theme === 'dark' ? '#121b17' : '#f5f5ef')
  window.dispatchEvent(new Event('selfeng-theme-change'))
}
