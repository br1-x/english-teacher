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

/** Status bar / browser chrome colour per section and theme (matches the tinted header). */
export const SECTION_BAR: Record<Section, { dark: string; light: string }> = {
  today: { dark: '#131f24', light: '#ffffff' },
  learn: { dark: '#181a2b', light: '#ffffff' },
  practise: { dark: '#112029', light: '#ffffff' },
  profile: { dark: '#22181e', light: '#ffffff' },
}
