import { createElement } from 'react'
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import { Mascot, type MascotMood } from '../../components/mascot/Mascot.tsx'
import { shareImage } from '../../native.ts'
import { APP_LABEL, TELEGRAM_CHANNEL_LABEL } from '../../config/links.ts'
import { shareText } from './share-card.ts'

export interface BandCardInput {
  name: string
  /** Current (or just measured) IELTS band. */
  band: number
  /** Learner's goal band; the card shows "band → maqsad". */
  target: number | null
  /** Small heading above the numbers, e.g. "Mock test natijam". */
  title: string
  /** One short line under the numbers, e.g. "Listening 6.5 · Reading 7.0". */
  detail?: string
  /** A badge in the corner, e.g. "B2 ochildi". */
  badge?: string
  mood?: MascotMood
}

const W = 1080
const H = 1350
const FONT = 'Nunito, "Space Grotesk", system-ui, sans-serif'
const font = (weight: number, size: number) => `${weight} ${size}px ${FONT}`

/** Message shared next to the picture: the same "band → maqsad" sentence as the card. */
export function bandMessage(band: number, target: number | null) {
  return target && target > band
    ? `Mening IELTS bandʼim ${band.toFixed(1)} → maqsad ${target.toFixed(1)}! SelfENG bilan tayyorlanyapman.`
    : `Mening IELTS bandʼim ${band.toFixed(1)}! SelfENG bilan tayyorlanyapman.`
}

/** Selfi as a standalone SVG image (the React mascot drawn once, without animation CSS). */
export async function selfiImage(mood: MascotMood, size: number): Promise<HTMLImageElement | null> {
  const host = document.createElement('div')
  const root = createRoot(host)
  try {
    flushSync(() => root.render(createElement(Mascot, { mood, size, animate: 'none' })))
    const svg = host.querySelector('svg')
    if (!svg) return null
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    svg.setAttribute('width', String(size))
    svg.setAttribute('height', String(Math.round(size * 136 / 152)))
    const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.outerHTML)}`
    const image = new Image()
    image.decoding = 'async'
    await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error('svg')); image.src = url })
    return image
  } catch {
    return null
  } finally {
    root.unmount()
  }
}

export function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

/** Seeded confetti so the same result always draws the same picture. */
export function confetti(ctx: CanvasRenderingContext2D, seed: number) {
  const colors = ['#ffc800', '#ff9600', '#1cb0f6', '#ce82ff', '#ff4b4b', '#89e219']
  let value = seed * 9301 + 49297
  const next = () => { value = (value * 9301 + 49297) % 233280; return value / 233280 }
  for (let i = 0; i < 34; i++) {
    const x = next() * W
    const y = 150 + next() * 520
    if (Math.abs(x - W / 2) < 230 && y > 230 && y < 640) continue
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(next() * Math.PI)
    ctx.globalAlpha = 0.55 + next() * 0.35
    ctx.fillStyle = colors[i % colors.length]!
    if (i % 3 === 0) { ctx.beginPath(); ctx.arc(0, 0, 7 + next() * 6, 0, Math.PI * 2); ctx.fill() }
    else ctx.fillRect(-12, -5, 24, 10)
    ctx.restore()
  }
}

function pill(ctx: CanvasRenderingContext2D, cx: number, cy: number, value: string, label: string, filled: boolean) {
  const w = 320, h = 220, x = cx - w / 2, y = cy - h / 2
  roundRect(ctx, x, y + 14, w, h, 48)
  ctx.fillStyle = filled ? '#2c8a00' : 'rgba(0,0,0,0.25)'
  ctx.fill()
  roundRect(ctx, x, y, w, h, 48)
  ctx.fillStyle = filled ? '#58cc02' : 'rgba(255,255,255,0.08)'
  ctx.fill()
  if (!filled) { ctx.lineWidth = 6; ctx.strokeStyle = '#ffc800'; ctx.setLineDash([18, 12]); ctx.stroke(); ctx.setLineDash([]) }
  ctx.fillStyle = filled ? '#ffffff' : '#ffc800'
  ctx.font = font(900, 132)
  ctx.fillText(value, cx, cy + 6)
  ctx.font = font(800, 34)
  ctx.fillStyle = '#ffffff'
  ctx.globalAlpha = 0.85
  ctx.fillText(label, cx, y + h + 50)
  ctx.globalAlpha = 1
}

/** Portrait 1080×1350 PNG: Selfi, "band → maqsad", SelfENG branding and the channel watermark. */
export async function renderBandCard(input: BandCardInput): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Rasm chizib boʼlmadi.')
  try { await document.fonts?.ready } catch { /* System fonts are fine. */ }

  const background = ctx.createLinearGradient(0, 0, 0, H)
  background.addColorStop(0, '#0b2a14')
  background.addColorStop(0.55, '#123d1f')
  background.addColorStop(1, '#0a1d10')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, W, H)
  const halo = ctx.createRadialGradient(W / 2, 420, 30, W / 2, 420, 440)
  halo.addColorStop(0, 'rgba(137,226,25,0.45)')
  halo.addColorStop(1, 'rgba(137,226,25,0)')
  ctx.fillStyle = halo
  ctx.fillRect(0, 0, W, H)
  confetti(ctx, Math.round(input.band * 10) + (input.target ?? 0) * 3)

  // Faint diagonal channel watermark across the card.
  ctx.save()
  ctx.translate(W / 2, H / 2)
  ctx.rotate(-Math.PI / 7)
  ctx.font = font(900, 64)
  ctx.textAlign = 'center'
  ctx.fillStyle = 'rgba(255,255,255,0.03)'
  for (let row = -4; row <= 4; row += 2) ctx.fillText(`${TELEGRAM_CHANNEL_LABEL}      ${TELEGRAM_CHANNEL_LABEL}`, 0, row * 200)
  ctx.restore()

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  // Brand row.
  ctx.font = font(900, 48)
  ctx.fillStyle = '#58cc02'
  ctx.textAlign = 'left'
  ctx.fillText('Self', 64, 92)
  const selfWidth = ctx.measureText('Self').width
  ctx.fillStyle = '#ffffff'
  ctx.fillText('ENG', 64 + selfWidth, 92)
  if (input.badge) {
    ctx.font = font(800, 32)
    const width = ctx.measureText(input.badge).width + 56
    roundRect(ctx, W - 64 - width, 62, width, 62, 31)
    ctx.fillStyle = '#ffc800'
    ctx.fill()
    ctx.fillStyle = '#3d2c00'
    ctx.textAlign = 'center'
    ctx.fillText(input.badge, W - 64 - width / 2, 94)
  }
  ctx.textAlign = 'center'

  const selfi = await selfiImage(input.mood ?? 'cheer', 400)
  if (selfi) ctx.drawImage(selfi, W / 2 - 200, 190, 400, Math.round(400 * 136 / 152))

  ctx.fillStyle = '#ffffff'
  ctx.font = font(700, 38)
  ctx.globalAlpha = 0.8
  ctx.fillText(input.title.slice(0, 40), W / 2, 670)
  ctx.globalAlpha = 1
  ctx.font = font(900, 64)
  ctx.fillText('Mening IELTS bandʼim', W / 2, 740)

  const hasGoal = input.target !== null && input.target > 0
  if (hasGoal) {
    pill(ctx, W / 2 - 230, 895, input.band.toFixed(1), 'hozir', true)
    pill(ctx, W / 2 + 230, 895, input.target!.toFixed(1), 'maqsad', false)
    // Arrow between the two numbers.
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 12
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.beginPath()
    ctx.moveTo(W / 2 - 40, 895); ctx.lineTo(W / 2 + 40, 895)
    ctx.moveTo(W / 2 + 12, 865); ctx.lineTo(W / 2 + 42, 895); ctx.lineTo(W / 2 + 12, 925)
    ctx.stroke()
  } else {
    pill(ctx, W / 2, 895, input.band.toFixed(1), 'band', true)
  }

  if (input.detail) {
    ctx.font = font(700, 34)
    ctx.fillStyle = '#d7f7c8'
    ctx.fillText(input.detail.slice(0, 56), W / 2, 1128)
  }

  // Footer: name, channel, download link (Instagram drops the share text).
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

/** Render and hand the card to the native share sheet, Web Share or a download. */
export async function shareBandCard(input: BandCardInput): Promise<'shared' | 'downloaded' | 'cancelled'> {
  const blob = await renderBandCard(input)
  return await shareImage(blob, shareText(bandMessage(input.band, input.target)), 'selfeng-band.png')
}
