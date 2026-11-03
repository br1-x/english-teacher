/**
 * Mikrofon signal darajasi ko'rsatkichi.
 *
 * Nega `useState` emas? Chastota 60 kadr/soniya — har kadrda React
 * holatini yangilash butun sahifani qayta chizardi. Shuning uchun
 * qiymatlar to'g'ridan-to'g'ri DOM elementlariga yoziladi
 * (`style.transform`), React esa faqat yozish boshlanishi/tugashini
 * biladi.
 *
 * Ko'rsatkichning ma'nosi: "mikrofon ishlayaptimi?" degan savolga
 * javob. Usiz o'quvchi jim turganda ham yozilyaptimi, yo'qmi —
 * bilmaydi va tugmani behuda bosib yuradi.
 */

import { useEffect, useRef } from 'react'

/** Chiziqlar soni — ko'z bilan o'qish uchun yetarli, shovqin qilmaydi. */
const BAR_COUNT = 18

export function LevelMeter({
  analyser,
  active,
}: {
  analyser: AnalyserNode | null
  active: boolean
}) {
  const bars = useRef<Array<HTMLSpanElement | null>>([])

  useEffect(() => {
    const elements = bars.current
    const reset = () => {
      for (const element of elements) {
        if (element != null) element.style.transform = 'scaleY(0.08)'
      }
    }

    if (analyser === null || !active) {
      reset()
      return
    }

    const data = new Uint8Array(analyser.fftSize)
    const perBar = Math.max(1, Math.floor(data.length / BAR_COUNT))
    let frame = 0

    const tick = () => {
      analyser.getByteTimeDomainData(data)

      for (let index = 0; index < BAR_COUNT; index += 1) {
        const element = elements[index]
        if (element === null || element === undefined) continue

        // Har bir chiziq o'z bo'lagining RMS'ini ko'rsatadi — shunda
        // ko'rsatkich to'lqin shakliga o'xshaydi, bitta tekis
        // ustunga emas.
        let sum = 0
        const start = index * perBar
        for (let offset = 0; offset < perBar; offset += 1) {
          // `?? 128` — `noUncheckedIndexedAccess` uchun; amalda
          // `Uint8Array` chegaradan tashqariga chiqmaydi.
          const value = ((data[start + offset] ?? 128) - 128) / 128
          sum += value * value
        }
        const rms = Math.sqrt(sum / perBar)
        // `* 4` — odatiy nutq uchun ko'lamni to'ldiradi.
        const height = Math.max(0.08, Math.min(1, rms * 4))
        element.style.transform = `scaleY(${height.toFixed(3)})`
      }

      frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      reset()
    }
  }, [analyser, active])

  return (
    <div
      className="flex h-8 items-center gap-1"
      role="meter"
      aria-label="Mikrofon signal darajasi"
    >
      {Array.from({ length: BAR_COUNT }, (_, index) => (
        <span
          key={index}
          ref={(element) => {
            bars.current[index] = element
          }}
          className="h-full w-1 origin-center rounded-full bg-brand-400/80"
          style={{ transform: 'scaleY(0.08)' }}
        />
      ))}
    </div>
  )
}
