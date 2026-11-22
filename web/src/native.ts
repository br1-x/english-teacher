import { Capacitor } from '@capacitor/core'
import comboSound from './assets/sounds/combo.wav'
import correctSound from './assets/sounds/correct.wav'
import levelupSound from './assets/sounds/levelup.wav'
import wrongSound from './assets/sounds/wrong.wav'
import { apiUrl, authFetch } from './api/auth-fetch.ts'
import { SECTION_BAR, SECTIONS, type Section } from './app/sections.ts'

export const isNative = Capacitor.isNativePlatform()

type Listener = (online: boolean) => void
const listeners = new Set<Listener>()
// Only real server answers decide connectivity: navigator.onLine and the Network plugin
// misreport on some Android WebViews (VPN, proxy, cold start), so they merely trigger a probe.
let reachable = true
let probeTimer: ReturnType<typeof setTimeout> | undefined
let probing: Promise<void> | null = null

function emit() {
  listeners.forEach(fn => fn(reachable))
}

export function isOnline() {
  return reachable
}

export function onConnectivity(fn: Listener) {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

function setReachable(value: boolean) {
  if (!value) scheduleProbe()
  if (reachable === value) return
  reachable = value
  if (value) clearTimeout(probeTimer)
  emit()
}

/** authFetch reports whether the backend answered, so a dead server also shows the banner. */
export function reportServerReachable(value: boolean) {
  setReachable(value)
}

/** Asks the backend directly; safe to call often, concurrent calls share one request. */
export function probeConnectivity(): Promise<void> {
  probing ??= (async () => {
    try {
      const response = await fetch(apiUrl('/api/live'), { cache: 'no-store', credentials: 'omit' })
      setReachable(response.status < 502)
    } catch {
      setReachable(false)
    } finally {
      probing = null
    }
  })()
  return probing
}

function scheduleProbe() {
  clearTimeout(probeTimer)
  probeTimer = setTimeout(() => { void probeConnectivity() }, 8000)
}

async function initNative() {
  const [{ App }, { StatusBar, Style }, { SplashScreen }, { Network }] = await Promise.all([
    import('@capacitor/app'),
    import('@capacitor/status-bar'),
    import('@capacitor/splash-screen'),
    import('@capacitor/network'),
  ])

  await App.addListener('appUrlOpen', ({ url }) => { openDeepLink(url) })
  const launch = await App.getLaunchUrl()
  if (launch?.url) openDeepLink(launch.url)
  await App.addListener('resume', () => { void refreshSmartReminder(); void probeConnectivity() })

  const { LocalNotifications } = await import('@capacitor/local-notifications')
  await LocalNotifications.addListener('localNotificationActionPerformed', action => {
    const route = (action.notification.extra as { route?: string } | undefined)?.route
    openDeepLink(route ?? '/today')
  })

  await App.addListener('backButton', ({ canGoBack }) => {
    const path = window.location.pathname
    const isRoot = ['/', '/today', '/login', '/register'].includes(path)
    if (canGoBack && !isRoot) window.history.back()
    else void App.exitApp()
  })

  const paintStatusBar = async () => {
    const root = document.documentElement
    const dark = root.dataset.theme === 'dark'
    const section = (SECTIONS as readonly string[]).includes(root.dataset.section ?? '') ? root.dataset.section as Section : 'today'
    try {
      await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light })
      await StatusBar.setBackgroundColor({ color: SECTION_BAR[section][dark ? 'dark' : 'light'] })
    } catch { /* not supported on this device */ }
  }
  await paintStatusBar()
  window.addEventListener('selfeng-theme-change', () => { void paintStatusBar() })
  window.addEventListener('selfeng-section-change', () => { void paintStatusBar() })

  await Network.addListener('networkStatusChange', () => { void probeConnectivity() })

  await SplashScreen.hide({ fadeOutDuration: 250 })
  void refreshSmartReminder()
}

function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => { /* offline support is optional */ })
  })
}

const SPLASH_MIN_MS = 3300

/** Fades out the animated launch splash from index.html once its intro has played. */
export function hideBootSplash() {
  const splash = document.getElementById('boot-splash')
  if (!splash) return
  if (document.documentElement.dataset.launch !== 'app') { splash.remove(); return }
  const shownAt = (window as Window & { __bootSplashAt?: number }).__bootSplashAt ?? 0
  window.setTimeout(() => {
    splash.classList.add('bs-out')
    window.setTimeout(() => splash.remove(), 450)
  }, Math.max(0, SPLASH_MIN_MS - (Date.now() - shownAt)))
}

export function bootPlatform() {
  if (isNative) {
    // The animated HTML splash is already painted underneath, so drop the static native one at once.
    void import('@capacitor/splash-screen').then(m => m.SplashScreen.hide({ fadeOutDuration: 200 })).catch(() => {})
  }
  window.addEventListener('online', () => { void probeConnectivity() })
  window.addEventListener('offline', () => { void probeConnectivity() })
  if (isNative) {
    void initNative()
      .catch(() => { /* plugins missing in a stale build */ })
      // launchAutoHide is off, so the splash must close even if a plugin call failed.
      .finally(() => { void import('@capacitor/splash-screen').then(m => m.SplashScreen.hide()).catch(() => {}) })
  }
  else registerServiceWorker()
}

/* ------------------------------------------------------------------ */
/* Deep links: selfeng://lesson, https://selfeng.duckdns.org/review … */

const DEEP_LINKS: Record<string, string> = {
  lesson: '/vocabulary', review: '/vocabulary?view=review', game: '/game', today: '/today',
}

type Navigate = (path: string) => void
let navigateInApp: Navigate | null = null
let pendingDeepLink: string | null = null

/** The router registers its navigate() so deep links change routes the React way. */
export function setDeepLinkNavigator(navigate: Navigate | null) {
  navigateInApp = navigate
  if (navigate && pendingDeepLink) {
    const target = pendingDeepLink
    pendingDeepLink = null
    navigate(target)
  }
}

/** Route for an incoming app URL: shortcut names (selfeng://review) or real paths (/game/duel/ID). */
export function deepLinkTarget(url: string): string | null {
  let path: string
  if (url.startsWith('/')) path = url
  else try {
    const parsed = new URL(url)
    path = parsed.protocol === 'https:' || parsed.protocol === 'http:'
      ? parsed.pathname + parsed.search
      : '/' + (parsed.host + parsed.pathname).replace(/^\/+|\/+$/g, '') + parsed.search
  } catch { return null }
  const exact = path.replace(/^\/+|\/+$/g, '')
  return DEEP_LINKS[exact] ?? (path.startsWith('/') ? path : '/today')
}

/** Maps an incoming app URL to an in-app route and navigates without a reload. */
export function openDeepLink(url: string) {
  const target = deepLinkTarget(url)
  if (!target || window.location.pathname + window.location.search === target) return
  if (navigateInApp) navigateInApp(target)
  else pendingDeepLink = target
}

/* ------------------------------------------------------------------ */
/* External links: Telegram opens its app, other sites a custom tab.   */

const APP_HANDLED_HOSTS = ['t.me', 'telegram.me', 'www.t.me']

/** Copies text; true when it reached the clipboard (async API first, then the legacy fallback). */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch { /* older WebViews refuse the async clipboard */ }
  try {
    const area = document.createElement('textarea')
    area.value = text
    area.setAttribute('readonly', '')
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    const ok = document.execCommand('copy')
    area.remove()
    return ok
  } catch { return false }
}

export async function openExternal(url: string) {
  if (!isNative) {
    window.open(url, '_blank', 'noopener,noreferrer')
    return
  }
  let host = ''
  try { host = new URL(url).hostname } catch { /* tg:// and other schemes */ }
  try {
    if (!host || APP_HANDLED_HOSTS.includes(host)) {
      // ACTION_VIEW lets the installed Telegram app claim t.me links; without it the browser opens.
      const { AppLauncher } = await import('@capacitor/app-launcher')
      await AppLauncher.openUrl({ url })
      return
    }
    const { Browser } = await import('@capacitor/browser')
    await Browser.open({ url, presentationStyle: 'popover', toolbarColor: '#121b17' })
  } catch {
    window.open(url, '_system')
  }
}

/* ------------------------------------------------------------------ */
/* Share an image (streak / achievement cards).                       */

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '')
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

export type ShareResult = 'shared' | 'downloaded' | 'cancelled'

export async function shareImage(blob: Blob, text: string, fileName = 'selfeng.png'): Promise<ShareResult> {
  if (isNative) {
    const [{ Filesystem, Directory }, { Share }] = await Promise.all([
      import('@capacitor/filesystem'), import('@capacitor/share'),
    ])
    const written = await Filesystem.writeFile({
      path: `share/${Date.now()}-${fileName}`, data: await blobToBase64(blob),
      directory: Directory.Cache, recursive: true,
    })
    try {
      await Share.share({ text, files: [written.uri], dialogTitle: 'Ulashish' })
      return 'shared'
    } catch (caught) {
      if (String(caught).toLowerCase().includes('cancel')) return 'cancelled'
      throw caught
    }
  }
  const file = new File([blob], fileName, { type: blob.type || 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text })
      return 'shared'
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === 'AbortError') return 'cancelled'
    }
  }
  const href = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = href
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(href), 2000)
  return 'downloaded'
}

/* ------------------------------------------------------------------ */
/* Sound effects with a persisted on/off switch.                      */

export type SoundName = 'correct' | 'wrong' | 'levelup' | 'combo'
const SOUND_URLS: Record<SoundName, string> = {
  correct: correctSound, wrong: wrongSound, levelup: levelupSound, combo: comboSound,
}
const SOUND_KEY = 'selfeng-sound'
const SOUND_EVENT = 'selfeng-sound-change'
const soundCache = new Map<SoundName, HTMLAudioElement>()

export function isSoundEnabled() {
  try { return localStorage.getItem(SOUND_KEY) !== 'off' } catch { return true }
}

export function setSoundEnabled(enabled: boolean) {
  try { localStorage.setItem(SOUND_KEY, enabled ? 'on' : 'off') } catch { /* session-only */ }
  window.dispatchEvent(new Event(SOUND_EVENT))
}

export function onSoundSettingChange(fn: (enabled: boolean) => void) {
  const handler = () => fn(isSoundEnabled())
  window.addEventListener(SOUND_EVENT, handler)
  return () => window.removeEventListener(SOUND_EVENT, handler)
}

// Safari/iOS: an ambient session mixes with other audio and obeys the ring/silent switch.
const audioSession = (navigator as Navigator & { audioSession?: { type: string } }).audioSession
if (audioSession) { try { audioSession.type = 'ambient' } catch { /* unsupported */ } }

export function playSound(name: SoundName) {
  if (!isSoundEnabled() || document.hidden) return
  let audio = soundCache.get(name)
  if (!audio) {
    audio = new Audio(SOUND_URLS[name])
    audio.preload = 'auto'
    audio.volume = 0.55
    soundCache.set(name, audio)
  }
  const instance = audio.paused ? audio : (audio.cloneNode() as HTMLAudioElement)
  instance.currentTime = 0
  void instance.play().catch(() => { /* autoplay policy or no output device */ })
}

/* ------------------------------------------------------------------ */
/* Smart daily reminder: same time the learner chose, live content.   */

const REMINDER_ID = 1001

interface ReminderStats { streak_days: number; vocabulary_due_today: number }

export function reminderText(stats: ReminderStats) {
  const due = stats.vocabulary_due_today
  const streak = stats.streak_days
  if (streak >= 2 && due > 0) {
    return { title: `🔥 Seriya ${streak} kun — uzmang!`, body: `${due} ta soʼz takrorlashni kutyapti. 5 daqiqa yetarli.` }
  }
  if (streak >= 2) {
    return { title: `🔥 Seriya ${streak} kun — uzmang!`, body: 'Bugungi kichik darsni bajaring va seriyani saqlang.' }
  }
  if (due > 0) {
    return { title: 'SelfENG — takrorlash vaqti 📚', body: `${due} ta soʼz takrorlashni kutyapti.` }
  }
  return { title: 'SelfENG — oʼqish vaqti 📚', body: 'Bugungi darsni bajaring va yangi seriyani boshlang!' }
}

/** Re-schedules the learner's reminder (if enabled) with current streak and due-review counts. */
export async function refreshSmartReminder() {
  if (!isNative) return
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    const pending = await LocalNotifications.getPending()
    const current = pending.notifications.find(n => n.id === REMINDER_ID) as
      | { schedule?: { on?: { hour?: number; minute?: number } }; title?: string; body?: string }
      | undefined
    const on = current?.schedule?.on
    if (!current || on?.hour === undefined) return
    const response = await authFetch('/api/progress/summary')
    if (!response.ok) return
    const stats = await response.json() as ReminderStats
    const { title, body } = reminderText(stats)
    if (current.title === title && current.body === body) return
    await LocalNotifications.cancel({ notifications: [{ id: REMINDER_ID }] })
    await LocalNotifications.schedule({
      notifications: [{
        id: REMINDER_ID, title, body,
        smallIcon: 'ic_stat_selfeng',
        schedule: { on: { hour: on.hour, minute: on.minute ?? 0 }, allowWhileIdle: true },
        extra: { route: stats.vocabulary_due_today > 0 ? '/vocabulary' : '/today' },
      }],
    })
  } catch { /* offline or permission revoked: keep the existing reminder */ }
}
