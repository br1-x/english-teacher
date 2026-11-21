import { useState } from 'react'
import { isNative } from '../native.ts'

const DISMISS_KEY = 'selfeng-ios-install-dismissed'
const WEEK_MS = 7 * 24 * 3600 * 1000

function shouldOffer() {
  if (isNative || typeof navigator === 'undefined') return false
  const ua = navigator.userAgent
  const iOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  // Only Safari can add to the Home Screen on older iOS; in-app browsers (Telegram, Instagram) cannot.
  const safari = /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS|Telegram|Instagram|FBAN|FBAV/.test(ua)
  const standalone = (navigator as Navigator & { standalone?: boolean }).standalone === true
    || window.matchMedia?.('(display-mode: standalone)').matches
  if (!iOS || !safari || standalone) return false
  try { return Date.now() - Number(localStorage.getItem(DISMISS_KEY) || 0) > WEEK_MS } catch { return true }
}

function ShareGlyph() {
  return <svg aria-hidden="true" viewBox="0 0 24 24" className="inline size-5 align-[-4px] text-sky-400" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 3v12M8 7l4-4 4 4" /><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
  </svg>
}

/** iOS Safari cannot install a web app from a button, so the banner teaches the two taps. */
export function InstallIosBanner() {
  const [visible, setVisible] = useState(shouldOffer)
  const [help, setHelp] = useState(false)
  if (!visible) return null
  const dismiss = () => {
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())) } catch { /* ask again next visit */ }
    setVisible(false)
  }
  return <>
    <div className="sticky top-0 z-[61] flex items-center gap-3 border-b-2 border-[var(--surface-border)] bg-ink-900 px-4 py-2.5"
      style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 0.625rem)' }}>
      <img src="/icons/apple-touch-icon.png" alt="" className="size-9 shrink-0 rounded-xl" />
      <div className="min-w-0 flex-1 leading-tight">
        <p className="text-sm font-bold text-mist-50">SelfENG ilovasi</p>
        <p className="text-xs text-mist-400">Bosh ekranga, toʼliq ekranli ilova sifatida</p>
      </div>
      <button type="button" onClick={() => setHelp(true)} className="rounded-xl bg-brand-500 px-3.5 py-2 text-sm font-bold text-white shadow-[0_3px_0_var(--color-brand-700)]">Oʼrnatish</button>
      <button type="button" onClick={dismiss} aria-label="Yopish" className="px-1 text-lg leading-none text-mist-500">×</button>
    </div>
    {help && <div role="dialog" aria-modal="true" aria-label="SelfENG ni oʼrnatish" className="animate-fade fixed inset-0 z-[80] flex items-end bg-black/60 p-3"
      onClick={() => setHelp(false)}>
      <div onClick={event => event.stopPropagation()} className="w-full space-y-4 rounded-3xl border-2 border-[var(--surface-border)] bg-ink-900 p-5"
        style={{ marginBottom: 'calc(env(safe-area-inset-bottom, 0px) + 3.5rem)' }}>
        <div className="flex items-center gap-3">
          <img src="/icons/apple-touch-icon.png" alt="" className="size-12 rounded-2xl" />
          <div><p className="text-base font-bold text-mist-50">SelfENG ni oʼrnating</p><p className="text-xs text-mist-400">Ikki qadam — ilova bosh ekranda toʼliq ekranda ochiladi</p></div>
        </div>
        <ol className="space-y-3 text-sm text-mist-200">
          <li className="flex gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-500/20 font-bold text-brand-200">1</span><span>Pastdagi <b>Ulashish</b> <ShareGlyph /> tugmasini bosing</span></li>
          <li className="flex gap-3"><span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-500/20 font-bold text-brand-200">2</span><span><b>«Bosh ekranga qoʼshish»</b> (Add to Home Screen) ni tanlang, keyin <b>Qoʼshish</b></span></li>
        </ol>
        <button type="button" onClick={() => setHelp(false)} className="w-full rounded-xl border-2 border-[var(--surface-border)] py-2.5 text-sm font-bold text-mist-200">Tushunarli</button>
      </div>
      <div aria-hidden="true" className="pointer-events-none fixed bottom-2 left-1/2 -translate-x-1/2 animate-bounce text-3xl text-white">↓</div>
    </div>}
  </>
}
