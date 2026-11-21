import * as native from '../../native.ts'
import { APP_LABEL, APP_URL, TELEGRAM_CHANNEL_LABEL } from '../../config/links.ts'
import { shareText } from './share-card.ts'

export interface CertificateInput {
  name: string
  /** "B2 daraja" or "5-daraja". */
  title: string
  subtitle: string
  /** ISO date. */
  date: string
  kind: 'xp' | 'cefr'
}

const WIDTH = 1600
const HEIGHT = 1130
const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']

export function certificateDate(iso: string) {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number)
  if (!year || !month || !day) return iso
  return `${day}-${MONTHS[month - 1]}, ${year}`
}

/** Landscape certificate PNG with the learner's name, level, date and the channel watermark. */
export async function renderCertificate(input: CertificateInput): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH
  canvas.height = HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Rasm chizib boʼlmadi.')
  try { await document.fonts?.ready } catch { /* System fonts are fine. */ }
  const font = (weight: number, size: number, family = 'Nunito, "Space Grotesk", system-ui, sans-serif') => `${weight} ${size}px ${family}`
  const gold = input.kind === 'cefr' ? '#facc15' : '#a78bfa'

  const background = ctx.createLinearGradient(0, 0, WIDTH, HEIGHT)
  background.addColorStop(0, '#0d1712')
  background.addColorStop(1, '#1d3a2a')
  ctx.fillStyle = background
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  const glow = ctx.createRadialGradient(WIDTH / 2, 470, 40, WIDTH / 2, 470, 620)
  glow.addColorStop(0, `${gold}40`)
  glow.addColorStop(1, `${gold}00`)
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, WIDTH, HEIGHT)

  ctx.strokeStyle = gold
  ctx.lineWidth = 6
  ctx.strokeRect(40, 40, WIDTH - 80, HEIGHT - 80)
  ctx.globalAlpha = 0.4
  ctx.lineWidth = 2
  ctx.strokeRect(64, 64, WIDTH - 128, HEIGHT - 128)
  ctx.globalAlpha = 1

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#ffffff'
  ctx.font = font(800, 44)
  ctx.fillText('SelfENG', WIDTH / 2, 160)
  ctx.font = font(700, 30)
  ctx.globalAlpha = 0.7
  ctx.fillText('SERTIFIKAT', WIDTH / 2, 222)
  ctx.globalAlpha = 1

  ctx.font = font(600, 36)
  ctx.globalAlpha = 0.8
  ctx.fillText('Ushbu sertifikat', WIDTH / 2, 330)
  ctx.globalAlpha = 1
  ctx.font = font(900, 92)
  ctx.fillText(input.name.slice(0, 32), WIDTH / 2, 430)
  ctx.font = font(600, 36)
  ctx.globalAlpha = 0.8
  ctx.fillText('ga quyidagi natija uchun beriladi:', WIDTH / 2, 520)
  ctx.globalAlpha = 1

  ctx.fillStyle = gold
  ctx.font = font(900, 150)
  ctx.fillText(input.title, WIDTH / 2, 670)
  ctx.fillStyle = '#ffffff'
  ctx.font = font(700, 40)
  ctx.globalAlpha = 0.85
  ctx.fillText(input.subtitle, WIDTH / 2, 790)
  ctx.globalAlpha = 1

  ctx.strokeStyle = 'rgba(255,255,255,0.25)'
  ctx.lineWidth = 2
  ctx.beginPath(); ctx.moveTo(240, 900); ctx.lineTo(WIDTH - 240, 900); ctx.stroke()
  ctx.font = font(700, 32)
  ctx.textAlign = 'left'
  ctx.fillText(certificateDate(input.date), 240, 960)
  ctx.textAlign = 'right'
  ctx.fillStyle = gold
  ctx.fillText(TELEGRAM_CHANNEL_LABEL, WIDTH - 240, 960)
  // Instagram drops the share text, so the download link must be part of the picture.
  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffffff'
  ctx.font = font(700, 30)
  ctx.globalAlpha = 0.8
  ctx.fillText(`Ilovani yuklab oling: ${APP_LABEL}`, WIDTH / 2, 1020)
  ctx.globalAlpha = 1

  return await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Rasm tayyorlanmadi.')), 'image/png'))
}

type ShareImage = (blob: Blob, text: string, fileName?: string) => Promise<'shared' | 'downloaded' | 'cancelled'>

export type ShareTarget = 'instagram' | 'telegram'

function certificateMessage(input: CertificateInput) {
  return shareText(`SelfENG'da yangi natija: ${input.title}! 🎓`)
}

/** Telegram without a picture: always carries the text and the app link. */
export function telegramLinkShareUrl(input: CertificateInput) {
  const text = `SelfENG'da yangi natija: ${input.title}! 🎓 Ingliz tilini men bilan oʼrganing:`
  return `https://t.me/share/url?url=${encodeURIComponent(APP_URL)}&text=${encodeURIComponent(text)}`
}

/**
 * Instagram: stories ignore share text and third-party apps cannot add a link sticker,
 * so the app link goes to the clipboard for the learner to paste into the Link sticker.
 * Telegram: the picture with the message and link as its caption.
 */
export async function shareCertificateTo(target: ShareTarget, input: CertificateInput): Promise<{ result: 'shared' | 'downloaded' | 'cancelled'; copied: boolean }> {
  const blob = await renderCertificate(input)
  const copied = target === 'instagram' ? await native.copyText(APP_URL) : false
  const text = target === 'instagram' ? APP_URL : certificateMessage(input)
  if (target === 'telegram' && !native.isNative) {
    const file = new File([blob], 'selfeng-sertifikat.png', { type: 'image/png' })
    if (!navigator.canShare?.({ files: [file] })) {
      await native.openExternal(telegramLinkShareUrl(input))
      return { result: 'shared', copied }
    }
  }
  const result = await native.shareImage(blob, text, 'selfeng-sertifikat.png')
  return { result, copied }
}

export async function shareCertificate(input: CertificateInput): Promise<'shared' | 'downloaded'> {
  const blob = await renderCertificate(input)
  const text = shareText(`SelfENG'da yangi natija: ${input.title}! 🎓`)
  const nativeShare = (native as unknown as { shareImage?: ShareImage }).shareImage
  if (nativeShare) return (await nativeShare(blob, text, 'selfeng-sertifikat.png')) === 'downloaded' ? 'downloaded' : 'shared'
  const file = new File([blob], 'selfeng-sertifikat.png', { type: 'image/png' })
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], text }); return 'shared' }
    catch (caught) { if (caught instanceof DOMException && caught.name === 'AbortError') return 'shared' }
  }
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = 'selfeng-sertifikat.png'
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
  return 'downloaded'
}
