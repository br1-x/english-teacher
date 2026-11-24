import { shareImage } from '../../native.ts'
import { APP_LABEL, APP_URL, TELEGRAM_CHANNEL_LABEL } from '../../config/links.ts'
import { confetti, roundRect, selfiImage } from './band-card.ts'
import { shareText } from './share-card.ts'

export interface YearCardInput {
  name: string
  year: number
  /** Up to six headline numbers, e.g. { value: '340', label: 'soʼz oʼrganildi' }. */
  tiles: { value: string; label: string; color: string }[]
  /** One line of best bands, e.g. "Reading 6.5 · Writing 6.0". */
  bands: string | null
}

const W = 1080
const H = 1350
const FONT = 'Nunito, "Space Grotesk", system-ui, sans-serif'
const font = (weight: number, size: number) => `${weight} ${size}px ${FONT}`

export function yearMessage(input: Pick<YearCardInput, 'year' | 'tiles'>) {
  const highlights = input.tiles.slice(0, 3).map(tile => `${tile.value} ${tile.label}`).join(', ')
  return `Mening ${input.year}-yilim SelfENG bilan: ${highlights}! 🎉`
}

/** Telegram without a picture: the message and the app link in the share dialog. */
export function telegramYearUrl(input: Pick<YearCardInput, 'year' | 'tiles'>) {
  return `https://t.me/share/url?url=${encodeURIComponent(APP_URL)}&text=${encodeURIComponent(yearMessage(input))}`
}

/** Portrait 1080×1350 "2026 yilingiz" card: Selfi, six stat tiles, best bands and branding. */
export async function renderYearCard(input: YearCardInput): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Rasm chizib boʼlmadi.')
  try { await document.fonts?.ready } catch { /* System fonts are fine. */ }

  const background = ctx.createLinearGradient(0, 0, W, H)
  background.addColorStop(0, '#1b0f3a')
  background.addColorStop(0.5, '#23124f')
  background.addColorStop(1, '#0b2a14')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, W, H)
  const halo = ctx.createRadialGradient(W / 2, 300, 30, W / 2, 300, 420)
  halo.addColorStop(0, 'rgba(206,130,255,0.45)')
  halo.addColorStop(1, 'rgba(206,130,255,0)')
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, W, H)
  confetti(ctx, input.year + input.tiles.length)

  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.font = font(900, 48)
  ctx.fillStyle = '#58cc02'
  ctx.fillText('Self', 64, 92)
  ctx.fillStyle = '#ffffff'
  ctx.fillText('ENG', 64 + ctx.measureText('Self').width, 92)
  ctx.font = font(900, 34)
  const badge = String(input.year)
  const badgeWidth = ctx.measureText(badge).width + 56
  roundRect(ctx, W - 64 - badgeWidth, 62, badgeWidth, 62, 31)
  ctx.fillStyle = '#ffc800'
  ctx.fill()
  ctx.fillStyle = '#3d2c00'
  ctx.textAlign = 'center'
  ctx.fillText(badge, W - 64 - badgeWidth / 2, 94)

  const selfi = await selfiImage('celebrate', 300)
  if (selfi) ctx.drawImage(selfi, W / 2 - 150, 150, 300, Math.round(300 * 136 / 152))
  ctx.fillStyle = '#ffffff'
  ctx.font = font(900, 84)
  ctx.fillText(`${input.year} yilingiz`, W / 2, 490)
  ctx.font = font(700, 36)
  ctx.globalAlpha = 0.75
  ctx.fillText('SelfENG bilan oʼtgan yil natijalari', W / 2, 552)
  ctx.globalAlpha = 1

  const cols = 2, tileW = 440, tileH = 150, gapX = 40, gapY = 28
  const startX = (W - cols * tileW - gapX) / 2
  input.tiles.slice(0, 6).forEach((tile, index) => {
    const x = startX + (index % cols) * (tileW + gapX)
    const y = 610 + Math.floor(index / cols) * (tileH + gapY)
    roundRect(ctx, x, y + 8, tileW, tileH, 36)
    ctx.fillStyle = 'rgba(0,0,0,0.28)'
    ctx.fill()
    roundRect(ctx, x, y, tileW, tileH, 36)
    ctx.fillStyle = 'rgba(255,255,255,0.09)'
    ctx.fill()
    ctx.fillStyle = tile.color
    ctx.fillRect(x + 32, y + 34, 10, tileH - 68)
    ctx.textAlign = 'left'
    ctx.fillStyle = '#ffffff'
    ctx.font = font(900, 64)
    ctx.fillText(tile.value, x + 66, y + 62)
    ctx.font = font(700, 30)
    ctx.globalAlpha = 0.78
    ctx.fillText(tile.label.slice(0, 22), x + 66, y + 112)
    ctx.globalAlpha = 1
  })

  ctx.textAlign = 'center'
  if (input.bands) {
    ctx.font = font(800, 34)
    ctx.fillStyle = '#ffc800'
    ctx.fillText(`Eng yaxshi bandlar: ${input.bands}`.slice(0, 60), W / 2, 1150)
  }

  ctx.fillStyle = 'rgba(255,255,255,0.1)'
  ctx.fillRect(0, H - 170, W, 170)
  ctx.textAlign = 'left'
  ctx.fillStyle = '#ffffff'
  ctx.font = font(800, 38)
  ctx.fillText(input.name.slice(0, 24), 64, H - 116)
  ctx.textAlign = 'right'
  ctx.fillStyle = '#ffc800'
  ctx.fillText(TELEGRAM_CHANNEL_LABEL, W - 64, H - 116)
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffffff'
  ctx.globalAlpha = 0.8
  ctx.font = font(700, 30)
  ctx.fillText(`Ilovani yuklab oling: ${APP_LABEL}`, W / 2, H - 50)
  ctx.globalAlpha = 1

  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Rasm tayyorlanmadi.')), 'image/png'))
}

export async function shareYearCard(input: YearCardInput): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const blob = await renderYearCard(input)
  return await shareImage(blob, shareText(yearMessage(input)), `selfeng-${input.year}.png`)
}
