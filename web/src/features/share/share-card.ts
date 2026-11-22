import * as native from '../../native.ts'
import { APP_LABEL, APP_URL, TELEGRAM_CHANNEL_LABEL, TELEGRAM_CHANNEL_URL } from '../../config/links.ts'

export interface ShareCardInput {
  /** Big symbol at the top, e.g. 🔥 or 🏆. */
  emoji: string
  /** The headline number or phrase, e.g. "21 kun". */
  headline: string
  title: string
  subtitle: string
  name: string
  accent?: 'fire' | 'gold' | 'green'
}

const SIZE = 1080
const PALETTES = {
  fire: ['#2a1206', '#7c2d12', '#f97316'],
  gold: ['#1f1604', '#78530f', '#facc15'],
  green: ['#06190f', '#1f5537', '#4ade80'],
} as const

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = []
  let line = ''
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word
    if (ctx.measureText(next).width > maxWidth && line) { lines.push(line); line = word } else line = next
  }
  if (line) lines.push(line)
  return lines.slice(0, 3)
}

/** Draw a square 1080×1080 PNG card. */
export async function renderShareCard(input: ShareCardInput): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Rasm chizib boʼlmadi.')
  const [dark, mid, glow] = PALETTES[input.accent ?? 'green']
  try { await document.fonts?.ready } catch { /* System fonts are fine. */ }
  const font = (weight: number, size: number) => `${weight} ${size}px Nunito, "Space Grotesk", system-ui, sans-serif`

  const background = ctx.createLinearGradient(0, 0, SIZE, SIZE)
  background.addColorStop(0, dark)
  background.addColorStop(1, mid)
  ctx.fillStyle = background
  ctx.fillRect(0, 0, SIZE, SIZE)
  const halo = ctx.createRadialGradient(SIZE / 2, 360, 20, SIZE / 2, 360, 420)
  halo.addColorStop(0, `${glow}66`)
  halo.addColorStop(1, `${glow}00`)
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, SIZE, SIZE)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#ffffff'
  ctx.font = font(800, 40)
  ctx.globalAlpha = 0.85
  ctx.fillText('SelfENG', SIZE / 2, 110)
  ctx.globalAlpha = 1
  const appleFont = document.documentElement.dataset.emoji !== 'system'
  if (appleFont) try { await document.fonts?.load('200px SelfEmoji', input.emoji) } catch { /* system emoji then */ }
  ctx.font = `200px ${appleFont ? 'SelfEmoji, ' : ''}"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`
  ctx.fillText(input.emoji, SIZE / 2, 340)
  ctx.font = font(900, 132)
  ctx.fillStyle = glow
  ctx.fillText(input.headline, SIZE / 2, 560)
  ctx.fillStyle = '#ffffff'
  ctx.font = font(800, 58)
  wrap(ctx, input.title, SIZE - 160).forEach((line, index) => ctx.fillText(line, SIZE / 2, 680 + index * 66))
  ctx.font = font(600, 38)
  ctx.globalAlpha = 0.75
  wrap(ctx, input.subtitle, SIZE - 200).forEach((line, index) => ctx.fillText(line, SIZE / 2, 800 + index * 48))
  ctx.globalAlpha = 1

  ctx.fillStyle = 'rgba(255,255,255,0.12)'
  ctx.fillRect(0, SIZE - 150, SIZE, 150)
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'left'
  ctx.font = font(700, 36)
  ctx.fillText(input.name.slice(0, 28), 60, SIZE - 102)
  ctx.textAlign = 'right'
  ctx.font = font(800, 36)
  ctx.fillText(TELEGRAM_CHANNEL_LABEL, SIZE - 60, SIZE - 102)
  // Instagram drops the share text, so the download link must be part of the picture.
  ctx.textAlign = 'center'
  ctx.font = font(700, 30)
  ctx.globalAlpha = 0.85
  ctx.fillText(`Ilovani yuklab oling: ${APP_LABEL}`, SIZE / 2, SIZE - 44)
  ctx.globalAlpha = 1

  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Rasm tayyorlanmadi.')), 'image/png'))
}

type ShareImage = (blob: Blob, text: string) => Promise<'shared' | 'downloaded' | 'cancelled'>

/** Share text that always carries the channel link. */
export function shareText(message: string) {
  return `${message}\n\nSelfENG bilan ingliz tilini o‘rganing:\n📲 Ilova: ${APP_URL}\n📢 Kanal: ${TELEGRAM_CHANNEL_URL}`
}

/** Native share sheet in the APK; Web Share or a download in the browser. */
export async function shareCard(input: ShareCardInput, message: string): Promise<'shared' | 'downloaded'> {
  const blob = await renderShareCard(input)
  const text = shareText(message)
  const nativeShare = (native as unknown as { shareImage?: ShareImage }).shareImage
  if (nativeShare) return (await nativeShare(blob, text)) === 'downloaded' ? 'downloaded' : 'shared'
  const file = new File([blob], 'selfeng.png', { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text })
      return 'shared'
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === 'AbortError') return 'shared'
    }
  }
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'selfeng.png'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
  return 'downloaded'
}
