/**
 * Bitta suhbat qatori — foydalanuvchi yoki assistent.
 *
 * `TutorPage` dan AJRATILDI, chunki bir xil ko'rinish ikki joyda kerak
 * bo'ldi: repetitor suhbatida va Reading co-pilot panelida (matn ustida
 * so'rash). Ikkinchi nusxa yozilsa, javob kartochkalari (dars, test)
 * ikki xil ko'rinishga ega bo'lib qolardi.
 *
 * Assistent javobi BO'LAKLARDAN iborat va ular KELGAN TARTIBDA
 * chiziladi: matn, dars kartochkasi, yana matn, test. Shu sababli bu
 * yerda bitta matn maydoni emas, ro'yxat aylanadi.
 */

import type { ChatTurn } from './useChat.ts'
import { turnText } from './useChat.ts'
import { IconSparkle } from '../../components/icons.tsx'
import { LessonCard } from '../lesson/LessonCard.tsx'
import { QuizCard } from '../quiz/QuizCard.tsx'
import { useTts } from '../tts/useTts.ts'
import { MessageText } from './MessageText.tsx'

export function Turn({
  turn,
  conversationId,
  onAskAboutMistakes,
}: {
  turn: ChatTurn
  /** Test natijasi shu suhbatga bog'lanadi (statistikada ko'rinadi). */
  conversationId: number | null
  onAskAboutMistakes: (prompt: string) => void
}) {
  const tts = useTts()
  const text = turnText(turn)
  const isUser = turn.role === 'user'

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-md bg-brand-600/90 px-4 py-2.5 text-sm leading-relaxed whitespace-pre-line text-white shadow-lg shadow-brand-900/30">
          {text}
        </div>
      </div>
    )
  }

  const empty = turn.parts.length === 0

  return (
    <div className="flex gap-2.5">
      <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-brand-500/15 text-brand-200">
        <IconSparkle className="size-4" />
      </span>

      <div className="min-w-0 flex-1 space-y-3">
        {/* Bo'laklar KELGAN TARTIBDA — matn, dars, yana matn, test. */}
        {turn.parts.map((part, index) => {
          if (part.kind === 'text') {
            return <MessageText key={index} text={part.text} />
          }
          if (part.kind === 'lesson') {
            return (
              <LessonCard
                key={index}
                payload={part.payload}
                conversationId={conversationId}
                onAskAboutMistakes={onAskAboutMistakes}
              />
            )
          }
          return (
            <QuizCard
              key={index}
              payload={part.payload}
              conversationId={conversationId}
              onAskAboutMistakes={onAskAboutMistakes}
            />
          )
        })}

        {/* "Yozayapti" indikatori — faqat hali hech narsa kelmagan bo'lsa. */}
        {turn.streaming && empty && (
          <div className="flex items-center gap-2 py-1">
            <span className="size-2 animate-shimmer rounded-full bg-brand-400" />
            <span className="size-2 animate-shimmer rounded-full bg-brand-400 [animation-delay:200ms]" />
            <span className="size-2 animate-shimmer rounded-full bg-brand-400 [animation-delay:400ms]" />
          </div>
        )}

        {turn.error !== null && (
          <p className="rounded-xl bg-danger-500/10 px-3 py-2 text-sm text-danger-400">
            {turn.error}
          </p>
        )}

        {/* Ovoz bilan tinglash — faqat matn bo'lsa mantiqiy. */}
        {text.trim() !== '' && (
          <button
            type="button"
            onClick={() => void tts.speak(text, `turn-${turn.id}`)}
            className="rounded-lg px-2 py-1 text-xs text-mist-600 transition
              hover:bg-mist-50/5 hover:text-accent-300"
          >
            {tts.loadingKey === `turn-${turn.id}`
              ? 'Yuklanmoqda…'
              : tts.speakingKey === `turn-${turn.id}`
                ? '⏹ To‘xtatish'
                : '🔊 Tinglash'}
          </button>
        )}
      </div>
    </div>
  )
}
