import { authFetch } from '../../api/auth-fetch.ts'
/**
 * Matnni ovozga aylantirish (TTS) — ikki qatlamli kesh bilan.
 *
 *   1. `Map<matn, blobUrl>` — shu sahifa ochiq turganida. Bir xil matn
 *      qayta bosilsa, tarmoqqa umuman chiqmaydi.
 *   2. Serverdagi `data/tts_cache/` — matn hash'i bo'yicha MP3. Sahifa
 *      yangilangandan keyin ham ishlaydi (`X-TTS-Cache: hit`).
 *
 * Bu yerdagi kesh MAJBURIY, "optimallashtirish" emas: `edge-tts` Microsoft
 * bulutiga murojaat qiladi, ya'ni har bosish tarmoqqa chiqadi va internet
 * bo'lmasa umuman ishlamaydi. Bir marta olingan ovoz qayta ishlatilsa,
 * uzilish sezilmaydi.
 *
 * Blob URL'lar `revokeObjectURL` bilan bo'shatilishi SHART — aks holda
 * ular sahifa yopilgunicha xotirada qoladi (har biri ~100 KB MP3).
 */

import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Matn tilini aniqlash (oddiy evristika).
 *
 * To'liq til aniqlash modeli keraksiz: o'quvchi matni o'zbekcha
 * so'zlar bilan yozilgan bo'lsa "uz", aks holda "en". Belgilar soni
 * ikki va undan ko'p bo'lsa o'zbekcha deb hisoblaymiz — bitta tasodifiy
 * mos kelish (masalan "kerak") butun matnni o'zbekcha qilib qo'ymasin.
 */
export function detectLanguage(text: string): 'en' | 'uz' {
  const sample = text.toLowerCase().slice(0, 400)
  const markers = [
    "o'",
    "g'",
    'ʻ',
    ' ning ',
    ' uchun ',
    ' bilan ',
    ' haqida ',
    " bo'ladi",
    ' kerak ',
    ' mumkin ',
    ' emas ',
    ' shunday ',
    ' quyidagi ',
    ' demak ',
    " ya'ni ",
    ' masalan ',
    ' javob ',
    ' savol ',
    " e'tibor ",
  ]
  return markers.filter((marker) => sample.includes(marker)).length >= 2 ? 'uz' : 'en'
}

/**
 * Markdown belgilarini olib tashlaydi — ovoz ularni o'qib yubormasligi
 * uchun ("yulduzcha yulduzcha" kabi).
 */
export function stripForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]+?)`/g, '$1')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/^\s*[-•*]\s+/gm, '')
    .replace(/^\s*\d+[.)]\s+/gm, '')
    // Bloklar matn sifatida saqlanmaydi, lekin matn ichida qolib ketgan
    // bo'lsa ham ovozga tushmasin.
    .replace(/\[\[\/?[A-Z]+\]\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

export interface UseTtsResult {
  completedKey: string | null
  /** Hozir o'qilayotgan matn kaliti (`null` — hech narsa o'qilmayapti). */
  speakingKey: string | null
  /** Ovoz yuklanmoqda (bosilgandan to birinchi tovushgacha). */
  loadingKey: string | null
  /** Oxirgi xato (toast sifatida ko'rsatish uchun). */
  error: string | null
  /**
   * Matnni o'qiydi. Aynan shu kalit qayta bosilsa — to'xtatadi
   * (bitta tugma ham "o'qish", ham "to'xtatish" bo'ladi).
   */
  speak: (text: string, key: string, rate?: string) => Promise<void>
  stop: () => void
}

export function useTts(): UseTtsResult {
  const [completedKey, setCompletedKey] = useState<string | null>(null)
  const cache = useRef(new Map<string, string>())
  const audio = useRef<HTMLAudioElement | null>(null)
  const [speakingKey, setSpeakingKey] = useState<string | null>(null)
  const [loadingKey, setLoadingKey] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const stop = useCallback(() => {
    if (audio.current !== null) {
      audio.current.pause()
      audio.current = null
    }
    setSpeakingKey(null)
  }, [])

  // Sahifa yopilganda blob URL'larni bo'shatamiz.
  useEffect(() => {
    const urls = cache.current
    return () => {
      audio.current?.pause()
      audio.current = null
      for (const url of urls.values()) URL.revokeObjectURL(url)
      urls.clear()
    }
  }, [])

  const speak = useCallback(
    async (text: string, key: string, rate?: string) => {
      const clean = stripForSpeech(text)
      if (clean === '') return

      // Aynan shu tugma qayta bosildi -> to'xtatish.
      if (speakingKey === key) {
        stop()
        return
      }

      stop()
      setError(null)
      setCompletedKey(null)

      // Speed is part of the cache key: the same sentence at another rate is another recording.
      const cacheKey = rate ? `${rate}|${clean}` : clean
      const cached = cache.current.get(cacheKey)
      if (cached !== undefined) {
        play(cached, key)
        return
      }

      setLoadingKey(key)
      try {
        const response = await authFetch('/api/voice/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: clean, lang: detectLanguage(clean), ...(rate ? { rate } : {}) }),
        })
        if (!response.ok) {
          throw new Error(`${response.status} ${response.statusText}`)
        }

        const blob = await response.blob()
        const url = URL.createObjectURL(blob)
        cache.current.set(cacheKey, url)
        play(url, key)
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : String(caught))
      } finally {
        setLoadingKey(null)
      }
    },
    [speakingKey, stop],
  )

  function play(url: string, key: string) {
    const element = new Audio(url)
    element.addEventListener('ended', () => {
      if (audio.current === element) setCompletedKey(key)
      // Faqat hali ham shu element o'qilayotgan bo'lsa holatni tozalaymiz:
      // foydalanuvchi boshqa tugmani bosgan bo'lsa, u allaqachon
      // almashgan bo'ladi.
      setSpeakingKey((current) => (current === key ? null : current))
      if (audio.current === element) audio.current = null
    })
    element.addEventListener('error', () => {
      setError("Ovozni ijro etib bo'lmadi.")
      setSpeakingKey(null)
    })

    audio.current = element
    setSpeakingKey(key)
    void element.play().catch((caught: unknown) => {
      // Brauzer avtomatik ijroni bloklashi mumkin (foydalanuvchi
      // harakati bo'lmasa) — bu jim yutilmasligi kerak.
      setError(caught instanceof Error ? caught.message : String(caught))
      setSpeakingKey(null)
    })
  }

  return { completedKey, speakingKey, loadingKey, error, speak, stop }
}
