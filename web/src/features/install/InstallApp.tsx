import { useEffect, useState } from 'react'
import { Capacitor } from '@capacitor/core'
import { detectInstallPlatform, type InstallPlatform } from './platform.ts'

/** Chromium-only event; not in lib.dom. */
interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

function readPlatform(): InstallPlatform {
  try {
    const nav = window.navigator as Navigator & { standalone?: boolean }
    return detectInstallPlatform({
      userAgent: nav.userAgent,
      maxTouchPoints: nav.maxTouchPoints,
      iosStandalone: nav.standalone === true,
      displayStandalone: window.matchMedia('(display-mode: standalone)').matches,
      native: Capacitor.isNativePlatform(),
    })
  } catch {
    return 'desktop'
  }
}

const BUTTON_CLASS = 'inline-flex min-h-11 w-full items-center justify-center rounded-2xl bg-brand-500 px-5 py-3 text-sm font-bold text-white shadow-[0_4px_0_var(--color-brand-700)] transition hover:brightness-110 active:translate-y-0.5'

const IOS_STEPS = [
  'Safari’da “Ulashish” tugmasini bosing',
  '“Bosh ekranga qo‘shish” ni tanlang',
  '“Qo‘shish” ni bosing',
]

/**
 * Install entry point for the browser and home-screen app.
 * Renders nothing inside the Capacitor app, when already installed, or when no install path applies.
 */
export function InstallButton({ className = '' }: { className?: string }) {
  const [platform, setPlatform] = useState<InstallPlatform>(readPlatform)
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null)
  const [installed, setInstalled] = useState(false)

  useEffect(() => {
    try {
      const onBeforeInstall = (event: Event) => {
        event.preventDefault()
        setPromptEvent(event as BeforeInstallPromptEvent)
      }
      const onInstalled = () => {
        setInstalled(true)
        setPromptEvent(null)
      }
      window.addEventListener('beforeinstallprompt', onBeforeInstall)
      window.addEventListener('appinstalled', onInstalled)
      return () => {
        window.removeEventListener('beforeinstallprompt', onBeforeInstall)
        window.removeEventListener('appinstalled', onInstalled)
      }
    } catch {
      return undefined
    }
  }, [])

  // Re-check when the app is opened from the home screen after install.
  useEffect(() => {
    try {
      const query = window.matchMedia('(display-mode: standalone)')
      const onChange = () => setPlatform(readPlatform())
      query.addEventListener('change', onChange)
      return () => query.removeEventListener('change', onChange)
    } catch {
      return undefined
    }
  }, [])

  if (platform === 'native' || platform === 'installed' || installed) return null

  async function install() {
    const event = promptEvent
    if (!event) return
    try {
      setPromptEvent(null)
      await event.prompt()
      await event.userChoice
    } catch {
      // The browser may refuse a second prompt; the button simply stays hidden.
    }
  }

  if (platform === 'ios') {
    return (
      <section className={`rounded-3xl border border-line/10 bg-ink-900 p-5 shadow-xl ${className}`} aria-labelledby="ios-install-title">
        <h2 id="ios-install-title" className="text-base font-bold text-mist-50">iPhone yoki iPad’ga o‘rnating</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-mist-300">
          {IOS_STEPS.map(step => <li key={step}>{step}</li>)}
        </ol>
      </section>
    )
  }

  if (!promptEvent) return null

  return (
    <div className={className}>
      <button type="button" onClick={() => void install()} className={BUTTON_CLASS}>
        Ilovani o‘rnatish
      </button>
    </div>
  )
}
