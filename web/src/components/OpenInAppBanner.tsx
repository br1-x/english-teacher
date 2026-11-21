import { useLocation } from 'react-router-dom'
import { APK_URL } from '../config/links.ts'
import { isNative } from '../native.ts'

const DUEL_PATH = /^\/game\/duel\/[^/]+/

function pendingDuelPath(pathname: string) {
  if (DUEL_PATH.test(pathname)) return pathname
  try {
    const saved = sessionStorage.getItem('selfeng-after-login')
    if (saved && DUEL_PATH.test(saved)) return saved
  } catch { /* private mode */ }
  return null
}

/** Android browsers (incl. Telegram's) get a button that opens the duel in the installed app. */
export function OpenInAppBanner() {
  const { pathname } = useLocation()
  if (isNative || typeof navigator === 'undefined' || !/Android/i.test(navigator.userAgent)) return null
  const path = pendingDuelPath(pathname)
  if (!path) return null
  // Chrome and most Android browsers open the app if installed, otherwise download the APK.
  const intent = `intent:/${path}#Intent;scheme=selfeng;package=uz.selfeng.app;S.browser_fallback_url=${encodeURIComponent(APK_URL)};end`
  return (
    <div className="sticky top-0 z-[61] flex items-center justify-between gap-3 bg-brand-500 px-4 py-2.5 text-sm text-white shadow-md"
      style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 0.625rem)' }}>
      <span className="min-w-0 font-medium">Duelni SelfENG ilovasida oching</span>
      <span className="flex shrink-0 gap-2">
        <a href={intent} className="rounded-lg bg-white px-3 py-1.5 font-semibold text-brand-700">Ilovada ochish</a>
        <a href={APK_URL} className="rounded-lg border border-white/50 px-3 py-1.5 font-semibold">APK</a>
      </span>
    </div>
  )
}
