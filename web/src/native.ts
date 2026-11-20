import { Capacitor } from '@capacitor/core'

export const isNative = Capacitor.isNativePlatform()

type Listener = (online: boolean) => void
const listeners = new Set<Listener>()
let online = typeof navigator === 'undefined' ? true : navigator.onLine
let serverReachable = true

function emit() {
  const value = online && serverReachable
  listeners.forEach(fn => fn(value))
}

export function isOnline() {
  return online && serverReachable
}

export function onConnectivity(fn: Listener) {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

/** authFetch reports whether the backend answered, so a dead server also shows the banner. */
export function reportServerReachable(reachable: boolean) {
  if (serverReachable === reachable) return
  serverReachable = reachable
  emit()
}

function setOnline(value: boolean) {
  if (online === value) return
  online = value
  if (value) serverReachable = true
  emit()
}

async function initNative() {
  const [{ App }, { StatusBar, Style }, { SplashScreen }, { Network }] = await Promise.all([
    import('@capacitor/app'),
    import('@capacitor/status-bar'),
    import('@capacitor/splash-screen'),
    import('@capacitor/network'),
  ])

  await App.addListener('backButton', ({ canGoBack }) => {
    const path = window.location.pathname
    const isRoot = ['/', '/today', '/login', '/register'].includes(path)
    if (canGoBack && !isRoot) window.history.back()
    else void App.exitApp()
  })

  const paintStatusBar = async () => {
    const dark = document.documentElement.dataset.theme === 'dark'
    try {
      await StatusBar.setStyle({ style: dark ? Style.Dark : Style.Light })
      await StatusBar.setBackgroundColor({ color: dark ? '#121b17' : '#f5f5ef' })
    } catch { /* not supported on this device */ }
  }
  await paintStatusBar()
  window.addEventListener('selfeng-theme-change', () => { void paintStatusBar() })

  const status = await Network.getStatus()
  setOnline(status.connected)
  await Network.addListener('networkStatusChange', s => setOnline(s.connected))

  await SplashScreen.hide({ fadeOutDuration: 250 })
}

function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => { /* offline support is optional */ })
  })
}

export function bootPlatform() {
  window.addEventListener('online', () => setOnline(true))
  window.addEventListener('offline', () => setOnline(false))
  if (isNative) void initNative().catch(() => { /* plugins missing in a stale build */ })
  else registerServiceWorker()
}
