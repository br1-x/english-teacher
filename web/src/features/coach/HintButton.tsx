/**
 * "Yordam" tugmasi — tiqilib qolgan savol uchun yo'l ko'rsatish.
 *
 * Bu TO'G'RI JAVOBNI KO'RSATMAYDI. Backend javob kalitini promptga
 * qo'shmasdan oldin o'chiradi (`services/coaching.strip_answer_key`),
 * ya'ni model uni bilmaydi ham — bu "aytmang" deb yozishdan ko'ra
 * kuchliroq kafolat.
 *
 * Nega alohida komponent? Yordam HOLATI har bir savol uchun alohida:
 * bittasiga yordam so'ralsa, qolganlari yopiq qolishi kerak. Uni
 * `QuizCard` ichida saqlash 7 ta savol uchun 7 ta holat maydonini
 * yuritishni anglatardi.
 *
 * So'rov HOLATSIZ (stateless): yordamlar suhbat tarixiga yozilmaydi,
 * shuning uchun repetitor konteksti tokenlar bilan to'lib ketmaydi.
 */

import { useState } from 'react'

import { api } from '../../api/client.ts'
import type { QuizQuestion } from '../../api/stream.ts'
import { IconLightbulb, IconSpinner } from '../../components/icons.tsx'
import { cn } from '../../lib/cn.ts'
import { MessageText } from '../chat/MessageText.tsx'

export interface HintContext {
  mode: 'reading' | 'listening'
  /** Reading matni — model undan paragrafni topib ko'rsatadi. */
  passage?: string | null
  passageTitle?: string | null
  /** Listening uchun Section 1–4. */
  section?: number | null
}

export function HintButton({
  context,
  question,
  userAnswer,
}: {
  context: HintContext
  question: QuizQuestion
  /** O'quvchi hozir tanlagan javob (bo'lmasa `null`). */
  userAnswer?: unknown
}) {
  const [hint, setHint] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function toggle() {
    // Bitta tugma ikki vazifani bajaradi: olib keladi va yopadi.
    if (hint !== null) {
      setHint(null)
      return
    }
    if (loading) return

    setLoading(true)
    setError(null)
    try {
      const response = await api.coach.hint({
        mode: context.mode,
        question,
        passage: context.passage ?? null,
        passage_title: context.passageTitle ?? null,
        user_answer: userAnswer ?? null,
        section: context.section ?? null,
        stage: 'during',
      })
      setHint(response.hint)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mt-2">
      <button
        type="button"
        onClick={() => void toggle()}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-lg px-2 py-1 text-xs transition',
          hint === null
            ? 'text-mist-500 hover:bg-mist-50/5 hover:text-warn-400'
            : 'bg-warn-500/10 text-warn-400',
        )}
      >
        {loading ? (
          <IconSpinner className="size-3.5 animate-spin" />
        ) : (
          <IconLightbulb className="size-3.5" />
        )}
        {loading ? 'O\'ylanmoqda…' : hint === null ? 'Yordam' : 'Yopish'}
      </button>

      {error !== null && (
        <p className="mt-1.5 rounded-lg bg-danger-500/10 px-3 py-2 text-xs text-danger-400">
          {error}
        </p>
      )}

      {hint !== null && (
        <div className="animate-fade mt-2 rounded-xl border border-warn-400/25 bg-warn-500/5 px-3 py-2.5">
          <p className="mb-1 text-xs font-medium tracking-wide text-warn-400 uppercase">
            Yo'l ko'rsatish
          </p>
          <MessageText text={hint} />
        </div>
      )}
    </div>
  )
}
