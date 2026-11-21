/** The four main areas of the app; each has its own accent colour. */
export type Section = 'today' | 'learn' | 'practise' | 'profile'

export const SECTIONS: readonly Section[] = ['today', 'learn', 'practise', 'profile']

const within = (pathname: string, roots: readonly string[]) =>
  roots.some(root => pathname === root || pathname.startsWith(root + '/'))

export function sectionFor(pathname: string): Section {
  if (within(pathname, ['/learn', '/tutor', '/grammar', '/vocabulary'])) return 'learn'
  if (within(pathname, ['/practise', '/writing', '/listening', '/reading', '/grammar-test', '/game'])) return 'practise'
  if (within(pathname, ['/profile', '/league', '/mistakes', '/statistics', '/admin'])) return 'profile'
  return 'today'
}

/** Hub route of each section: the bottom-nav tab and the back target. */
export const SECTION_HOME: Record<Section, { path: string; label: string }> = {
  today: { path: '/today', label: 'Bugun' },
  learn: { path: '/learn', label: 'O‘rganish' },
  practise: { path: '/practise', label: 'Mashqlar' },
  profile: { path: '/profile', label: 'Profil' },
}

/** Accent as 0–1 RGB for the WebGL navbar (matches --color-brand-300 of each section in dark mode). */
export const SECTION_ACCENT_RGB: Record<Section, [number, number, number]> = {
  today: [0.459, 0.710, 0.545],
  learn: [0.663, 0.561, 0.886],
  practise: [0.455, 0.710, 0.878],
  profile: [0.886, 0.529, 0.608],
}

/** Status bar / browser chrome colour per section and theme (matches the tinted header). */
export const SECTION_BAR: Record<Section, { dark: string; light: string }> = {
  today: { dark: '#142019', light: '#eef2e8' },
  learn: { dark: '#19192a', light: '#f2eff8' },
  practise: { dark: '#121e27', light: '#ebf2f7' },
  profile: { dark: '#21171d', light: '#f8eef1' },
}
