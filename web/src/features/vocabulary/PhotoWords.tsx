/**
 * Suratdan so'zlar (sinov) — menyu yoki yo'l belgisi rasmidan so'z topish.
 *
 * Oqim: rasm (kamera yoki galereya) -> brauzerda kichraytirish (JPEG) ->
 * serverda lokal OCR -> o'quvchi so'zlarni tanlaydi/tuzatadi (1-3 ta) ->
 * mavjud `POST /api/progress/vocabulary` orqali `source: 'photo'` bilan saqlash.
 *
 * Funksiya faqat `GET /api/progress/photo-words/status` `enabled` bo'lsa ko'rinadi.
 */

import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { api } from '../../api/client.ts'
import { IconPicture } from '../../components/icons.tsx'
import { Button, ErrorBox, FIELD_CLASS, Loading } from '../../components/ui.tsx'
import { cn } from '../../lib/cn.ts'
import {
  PHOTO_WORD_LIMIT,
  addManualWord,
  prepareWordsForSave,
  scaleToFit,
  toggleWord,
} from './photo-words.ts'

/** Base64 uzunligi chegarasi (backend: 5 MB rasm ~ 6.7 MB base64). */
const MAX_BASE64_LENGTH = 6_600_000
const JPEG_QUALITY = 0.85

function messageOf(error: unknown): string {
  if (error instanceof TypeError) return "Tarmoq xatosi. Internetni tekshirib, qayta urinib ko'ring."
  return error instanceof Error ? error.message : "Xatolik yuz berdi. Qayta urinib ko'ring."
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error("Rasmni ochib bo'lmadi. Boshqa rasm tanlang."))
    img.src = src
  })
}

/** Rasmni kichraytirib, JPEG base64 (data: prefikssiz) qaytaradi. Diskka yozilmaydi. */
async function imageFileToJpegBase64(file: File): Promise<string> {
  const url = URL.createObjectURL(file)
  try {
    const img = await loadImage(url)
    const { width, height } = scaleToFit(img.naturalWidth, img.naturalHeight)
    if (width === 0 || height === 0) throw new Error("Rasmni ochib bo'lmadi. Boshqa rasm tanlang.")
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error("Brauzer rasmni qayta ishlay olmadi.")
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(img, 0, 0, width, height)
    const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY)
    const base64 = dataUrl.slice(dataUrl.indexOf(',') + 1)
    if (base64.length > MAX_BASE64_LENGTH) throw new Error("Rasm juda katta. Kichikroq rasm tanlang.")
    return base64
  } finally {
    URL.revokeObjectURL(url)
  }
}

type Phase = 'idle' | 'review'

export function PhotoWords({ onAdded }: { onAdded: () => void }) {
  const [enabled, setEnabled] = useState(false)
  const [open, setOpen] = useState(false)
  const [phase, setPhase] = useState<Phase>('idle')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [detected, setDetected] = useState<string[]>([])
  const [selected, setSelected] = useState<string[]>([])
  const [manual, setManual] = useState('')
  const [savedCount, setSavedCount] = useState<number | null>(null)
  const cameraRef = useRef<HTMLInputElement>(null)
  const galleryRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let alive = true
    api.progress
      .photoWordsStatus()
      .then((status) => { if (alive) setEnabled(status.enabled) })
      .catch(() => { /* Funksiya ko'rinmaydi; bankning qolgan qismi ishlayveradi. */ })
    return () => { alive = false }
  }, [])

  if (!enabled) return null

  function reset() {
    setPhase('idle')
    setDetected([])
    setSelected([])
    setManual('')
    setNotice(null)
  }

  function close() {
    reset()
    setOpen(false)
  }

  async function handleFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = '' // Bir xil rasmni qayta tanlash mumkin bo'lishi uchun.
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setNotice('Bu fayl rasm emas. JPG yoki PNG tanlang.')
      return
    }
    setNotice(null)
    setSavedCount(null)
    setBusy(true)
    try {
      const image_base64 = await imageFileToJpegBase64(file)
      const result = await api.progress.photoWords({ image_base64, mime: 'image/jpeg' })
      setDetected(result.words)
      setSelected([])
      setPhase('review')
      if (!result.ocr_available) {
        setNotice("Serverda rasmdan matn o'qish (OCR) hozir yoqilmagan. So'zni qo'lda kiriting.")
      } else if (result.words.length === 0) {
        setNotice("Rasmda so'z topilmadi. Aniqroq rasm oling yoki so'zni qo'lda kiriting.")
      }
    } catch (error) {
      setNotice(messageOf(error))
    } finally {
      setBusy(false)
    }
  }

  function addManual() {
    const result = addManualWord(selected, manual)
    setSelected(result.selected)
    setNotice(result.error)
    if (result.error === null) setManual('')
  }

  async function save() {
    const { words, invalid } = prepareWordsForSave(selected)
    if (invalid.length > 0) {
      setNotice(`Bu so'zlarni tuzating: ${invalid.join(', ')}`)
      return
    }
    if (words.length === 0) return
    setBusy(true)
    setNotice(null)
    const saved: string[] = []
    try {
      for (const word of words) {
        await api.progress.addVocabulary({ word, source: 'photo' })
        saved.push(word)
      }
      setSavedCount(saved.length)
      reset()
      onAdded()
    } catch (error) {
      // Qisman saqlangan bo'lsa, qolgan so'zlar tanlovda qoladi.
      setSelected(words.filter((word) => !saved.includes(word)))
      if (saved.length > 0) onAdded()
      setNotice(
        saved.length > 0
          ? `${saved.length} ta so'z saqlandi. Qolganini qayta saqlang: ${messageOf(error)}`
          : messageOf(error),
      )
    } finally {
      setBusy(false)
    }
  }

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        {savedCount !== null && (
          <span className="text-xs text-brand-300">
            {savedCount} ta so'z saqlandi. Takrorlash navbatida ko'rinadi.
          </span>
        )}
        <Button variant="outline" onClick={() => setOpen(true)}>
          <IconPicture className="size-4" />
          Suratdan so'zlar
        </Button>
      </div>
    )
  }

  return (
    <div className="w-full space-y-4 rounded-2xl border border-line/10 bg-ink-950/20 p-4">
      {savedCount !== null && (
        <p className="text-xs text-brand-300">
          {savedCount} ta so'z saqlandi. Takrorlash navbatida ko'rinadi.
        </p>
      )}

      <div className="space-y-1">
        <p className="text-sm font-semibold text-mist-100">Suratdan so'zlar (sinov)</p>
        <p className="text-xs text-mist-500">
          Ingliz tilidagi menyu yoki yo'l belgisini suratga oling. Rasm faqat shu serverda
          qayta ishlanadi va saqlanmaydi. Bir martada 1–3 ta so'z saqlanadi.
        </p>
      </div>

      {phase === 'idle' && !busy && (
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => cameraRef.current?.click()}>Kameradan olish</Button>
          <Button variant="secondary" onClick={() => galleryRef.current?.click()}>
            Galereyadan tanlash
          </Button>
          <input
            ref={cameraRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={handleFile}
          />
          <input
            ref={galleryRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleFile}
          />
        </div>
      )}

      {busy && <Loading label={phase === 'review' ? 'Saqlanmoqda…' : "Rasm o'qilmoqda…"} />}

      {notice && <ErrorBox message={notice} />}

      {phase === 'review' && !busy && (
        <div className="space-y-4">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-mist-500">
              Topilgan so'zlar: 1 dan {PHOTO_WORD_LIMIT} tagacha tanlang
            </p>
            {detected.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {detected.map((word) => {
                  const isSelected = selected.includes(word)
                  return (
                    <button
                      key={word}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => {
                        if (!isSelected && selected.length >= PHOTO_WORD_LIMIT) {
                          setNotice(`Eng ko'pi bilan ${PHOTO_WORD_LIMIT} ta so'z tanlang.`)
                          return
                        }
                        setSelected((prev) => toggleWord(prev, word))
                      }}
                      className={cn(
                        'rounded-full border px-3 py-1 text-sm transition',
                        isSelected
                          ? 'border-brand-400/60 bg-brand-500/20 text-mist-100'
                          : 'border-line/10 text-mist-300 hover:border-brand-400/40',
                      )}
                    >
                      {word}
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {selected.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-mist-500">
                Tanlanganlar (xato bo'lsa tuzating)
              </p>
              {selected.map((word, index) => (
                <input
                  key={index}
                  value={word}
                  maxLength={120}
                  aria-label={`Tanlangan so'z ${index + 1}`}
                  onChange={(event) => {
                    const value = event.target.value
                    setSelected((prev) => prev.map((item, i) => (i === index ? value : item)))
                  }}
                  className={FIELD_CLASS}
                />
              ))}
            </div>
          )}

          <div className="space-y-2">
            <div className="flex flex-wrap gap-2">
              <input
                value={manual}
                maxLength={120}
                placeholder="Qo'lda kiriting, masalan: pizza"
                onChange={(event) => setManual(event.target.value)}
                onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addManual() } }}
                className={cn(FIELD_CLASS, 'max-w-64')}
              />
              <Button variant="outline" onClick={addManual} disabled={manual.trim() === ''}>
                Qo'shish
              </Button>
            </div>
            <p className="text-xs text-mist-500">
              Qo'lda kiritish rasmdagi matnni almashtirmaydi. U faqat OCR so'zni topa olmagan
              holatda yordam beradi.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button onClick={save} disabled={selected.length === 0}>
              Bankka saqlash ({selected.length})
            </Button>
            <Button variant="ghost" onClick={reset}>Boshqa rasm</Button>
          </div>
        </div>
      )}

      <Button variant="ghost" onClick={close}>Yopish</Button>
    </div>
  )
}
