/**
 * Pure platform detection for the install UI. No DOM or React imports, so it can run under node --test.
 *
 * - native: running inside the Capacitor app (never show install prompts there)
 * - installed: already running as an installed app (display-mode standalone or iOS navigator.standalone)
 * - ios: iPhone, iPod or iPad (iPadOS reports itself as Macintosh, detected via touch points)
 * - android: Android browser (Chrome, Edge, Samsung Internet and others)
 * - desktop: everything else; only shows the install button when beforeinstallprompt fired
 */

export type InstallPlatform = 'native' | 'installed' | 'ios' | 'android' | 'desktop'

export interface PlatformSignals {
  userAgent: string
  /** navigator.maxTouchPoints, used to tell iPadOS (Macintosh UA) from a real Mac. */
  maxTouchPoints?: number
  /** iOS Safari only: navigator.standalone === true when launched from the home screen. */
  iosStandalone?: boolean
  /** matchMedia('(display-mode: standalone)').matches */
  displayStandalone?: boolean
  /** Capacitor.isNativePlatform() */
  native?: boolean
}

export function isIosUserAgent(userAgent: string, maxTouchPoints = 0): boolean {
  if (/iPhone|iPad|iPod/i.test(userAgent)) return true
  // iPadOS 13+ requests the desktop site by default and reports "Macintosh".
  return /Macintosh/i.test(userAgent) && maxTouchPoints > 1
}

export function isAndroidUserAgent(userAgent: string): boolean {
  return /Android/i.test(userAgent)
}

export function detectInstallPlatform(signals: PlatformSignals): InstallPlatform {
  if (signals.native) return 'native'
  if (signals.displayStandalone || signals.iosStandalone) return 'installed'
  if (isIosUserAgent(signals.userAgent, signals.maxTouchPoints ?? 0)) return 'ios'
  if (isAndroidUserAgent(signals.userAgent)) return 'android'
  return 'desktop'
}
