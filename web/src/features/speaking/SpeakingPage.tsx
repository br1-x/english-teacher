/**
 * Speaking — jonli ovozli suhbat (`/ws/voice`).
 *
 * =============================================================================
 *  NEGA JONLI, NEGA YOZIB EMAS
 * =============================================================================
 * Speaking — yagona ko'nikma bo'lib, uni yozib mashq qilib bo'lmaydi.
 * Shu sababli bu sahifa matn maydoniga emas, MIKROFONGA qurilgan:
 * gapirasiz, AI eshitadi, ovoz bilan javob beradi. Yozish maydoni
 * faqat zaxira yo'l sifatida qoldirilgan (mikrofon yo'q yoki ruxsat
 * berilmagan kompyuterlar uchun).
 *
 * =============================================================================
 *  PART TUGMALARI
 * =============================================================================
 * IELTS Speaking uch qismdan iborat va har birining o'z talabi bor.
 * Tugmalar shu tuzilmani ochib beradi — o'quvchi "nima mashq
 * qilayapman?" degan savolga javobni darhol ko'radi va mos qismni
 * tanlaydi. Bu tugmalar shunchaki qulaylik emas, o'quv rejasining
 * bir qismi.
 *
 * TALKS: transkript ishonchliligi past bo'lsa (Whisper noto'g'ri
 * eshitgan bo'lishi mumkin) bu OSHKORA ko'rsatiladi. Aks holda
 * o'quvchi AI javobini o'qib, "men bunday demaganman" deb hayron
 * qolardi.
 */

import { useEffect, useRef, useState } from 'react'

import { IconAlertCircle, IconSpeaker, IconStop, IconWarning } from '../../components/icons.tsx'
import { Button, Chip, Panel, SectionTitle, FIELD_CLASS } from '../../components/ui.tsx'
import { cn } from '../../lib/cn.ts'
import { MessageText } from '../chat/MessageText.tsx'
import { QuizCard } from '../quiz/QuizCard.tsx'
import { LevelMeter } from './LevelMeter.tsx'
import { useVoiceSession, type VoiceStatus } from './useVoiceSession.ts'

/** Holat -> o'zbekcha izoh va rang. */
const STATUS_TEXT: Record<VoiceStatus, { label: string; hint: string; tone: string }> = {
  idle: {
    label: 'Tayyor emas',
    hint: 'Mikrofon tugmasini bosing — kanal ochiladi.',
    tone: 'text-mist-400',
  },
  connecting: {
    label: 'Ulanmoqda…',
    hint: 'Ovozli kanal ochilmoqda.',
    tone: 'text-mist-400',
  },
  ready: {
    label: 'Tayyor',
    hint: 'Mikrofon tugmasini bosib gapiring.',
    tone: 'text-ok-400',
  },
  recording: {
    label: 'Tinglayapman',
    hint: 'Gapirib bo\'lgach tugmani yana bosing.',
    tone: 'text-brand-200',
  },
  thinking: {
    label: 'O\'ylayapman…',
    hint: 'Javob tayyorlanmoqda.',
    tone: 'text-warn-400',
  },
  speaking: {
    label: 'Gapiryapman',
    hint: 'Xohlasangiz «To\'xtatish» bilan bo\'lib qo\'ying.',
    tone: 'text-accent-300',
  },
  error: {
    label: 'Xatolik',
    hint: 'Muammoni hal qilib, qaytadan urinib ko\'ring.',
    tone: 'text-danger-400',
  },
}

/**
 * IELTS Speaking qismlari uchun tayyor so'rovlar.
 *
 * Matn YOZILGAN so'rov sifatida yuboriladi, ya'ni o'quvchi darhol
 * boshlashi mumkin. Har biri haqiqiy imtihon tuzilishiga mos.
 */
const PARTS: Array<{ label: string; prompt: string }> = [
  {
    label: 'Part 1 — tanish mavzu',
    prompt:
      "IELTS Speaking Part 1 mashqini boshla. Menga 4-5 ta qisqa savol ber " +
      '(kunlik mavzular: uy, ish, sevimli mashg\'ulot), bittadan so\'rab, ' +
      "har javobimdan keyin qisqa fikr bildir.",
  },
  {
    label: 'Part 2 — cue card',
    prompt:
      "IELTS Speaking Part 2 topshirig'ini ber: cue card bilan, 1 daqiqa " +
      'tayyorlanish va 2 daqiqa gapirish. Men gapirib bo\'lgach, javobimni ' +
      'to\'rt mezon bo\'yicha baholab, yaxshilash yo\'llarini ayt.',
  },
  {
    label: 'Part 3 — muhokama',
    prompt:
      'IELTS Speaking Part 3 mashqini boshla: mavhum savollar bilan ' +
      "chuqur muhokama. Har javobimdan keyin qarshi savol ber — menga " +
      'fikrimni kengaytirishga to\'g\'ri kelsin.',
  },
  {
    label: 'Talaffuzni tekshir',
    prompt:
      "Mening talaffuzimni tekshir. Men bir necha gap aytaman, sen " +
      "qaysi tovushlar noto'g'ri ekanini va ularni qanday tuzatishni " +
      'aytasan.',
  },
]

export function SpeakingPage() {
  const voice = useVoiceSession({ mode: 'speaking' })
  const [draft, setDraft] = useState('')

  const bottomRef = useRef<HTMLDivElement | null>(null)
  const stick = useRef(true)

  useEffect(() => {
    function onScroll() {
      const distance =
        document.documentElement.scrollHeight - window.scrollY - window.innerHeight
      stick.current = distance < 140
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (stick.current) bottomRef.current?.scrollIntoView({ block: 'end' })
  }, [voice.turns])

  const state = STATUS_TEXT[voice.status]
  const recording = voice.status === 'recording'
  const busy = voice.status === 'thinking' || voice.status === 'speaking'

  function handleMic() {
    if (recording) {
      voice.stopRecording()
      return
    }
    void voice.startRecording()
  }

  function submitDraft() {
    const text = draft.trim()
    if (text === '') return
    setDraft('')
    voice.sendText(text)
  }

  return (
    <div className="animate-rise space-y-5">
      {/* --- Mikrofon paneli --- */}
      <Panel raised className="p-6">
        <div className="flex flex-wrap items-center gap-6">
          <button
            type="button"
            onClick={handleMic}
            aria-label={recording ? "Yozishni to'xtatish" : 'Gapirishni boshlash'}
            className={cn(
              'relative grid size-20 shrink-0 place-items-center rounded-full transition',
              recording
                ? 'bg-danger-500 text-white shadow-lg shadow-danger-900/40'
                : 'bg-brand-600 text-white hover:bg-brand-500',
            )}
          >
            {/* Yozish paytida pulsatsiya — "tirik" tuyuladi. */}
            {recording && (
              <span className="absolute inset-0 animate-ping rounded-full bg-danger-500/30" />
            )}
            {recording ? (
              <IconStop className="size-7" />
            ) : (
              <IconSpeaker className="size-7" />
            )}
          </button>

          <div className="min-w-0 flex-1 space-y-1.5">
            <p className={cn('text-sm font-semibold', state.tone)}>{state.label}</p>
            <p className="text-xs text-mist-500">{state.hint}</p>

            {recording && <LevelMeter analyser={voice.analyser} active={recording} />}

            {voice.conversationId !== null && !recording && (
              <p className="text-xs text-mist-600">
                Suhbat #{voice.conversationId} — tarixda saqlanadi.
              </p>
            )}
          </div>

          {busy && (
            <Button variant="outline" onClick={voice.interrupt}>
              <IconStop className="size-4" />
              To'xtatish
            </Button>
          )}
        </div>

        {voice.error !== null && (
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-danger-500/10 px-3 py-2.5">
            <IconWarning className="mt-0.5 size-4 shrink-0 text-danger-400" />
            <p className="min-w-0 flex-1 text-sm leading-relaxed text-danger-400">
              {voice.error}
            </p>
            <button
              type="button"
              onClick={voice.clearError}
              className="shrink-0 text-xs text-mist-500 transition hover:text-mist-200"
            >
              Yopish
            </button>
          </div>
        )}
      </Panel>

      {/* --- Suhbat --- */}
      {voice.turns.length === 0 ? (
        <Panel className="p-6">
          <SectionTitle
            title="Ovozli mashq"
            subtitle="IELTS Speaking qismlaridan birini tanlang yoki to'g'ridan-to'g'ri gapira boshlang."
          />
          <div className="mt-4 flex flex-wrap gap-2">
            {PARTS.map((part) => (
              <button
                key={part.label}
                type="button"
                onClick={() => voice.sendText(part.prompt)}
                className="rounded-xl border border-line/10 px-3 py-2 text-left text-sm
                  text-mist-300 transition hover:border-brand-400/40 hover:bg-mist-50/5"
              >
                {part.label}
              </button>
            ))}
          </div>
        </Panel>
      ) : (
        <div className="space-y-5">
          {voice.turns.map((turn) =>
            turn.role === 'user' ? (
              <div key={turn.id} className="flex justify-end">
                <div className="max-w-[85%] space-y-1">
                  <div className="rounded-2xl rounded-br-md bg-brand-600/90 px-4 py-2.5 text-sm leading-relaxed text-white shadow-lg shadow-brand-900/30">
                    {turn.text === '' ? (
                      <span className="flex items-center gap-2 text-white/70">
                        <span className="size-1.5 animate-shimmer rounded-full bg-white" />
                        Eshityapman…
                      </span>
                    ) : (
                      turn.text
                    )}
                  </div>
                  {turn.confidence !== null && turn.confidence < 0.6 && (
                    <p className="flex items-center justify-end gap-1.5 text-xs text-warn-400">
                      <IconAlertCircle className="size-3.5" />
                      Transkript ishonchsiz — AI boshqacha eshitgan bo'lishi mumkin.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div key={turn.id} className="flex gap-2.5">
                <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-brand-500/15 text-brand-200">
                  <IconSpeaker className="size-4" />
                </span>
                <div className="min-w-0 flex-1 space-y-3">
                  {turn.text.trim() !== '' && <MessageText text={turn.text} />}

                  {turn.test !== null && (
                    <QuizCard
                      payload={turn.test}
                      conversationId={voice.conversationId}
                    />
                  )}

                  {turn.streaming && turn.text.trim() === '' && turn.test === null && (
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
                </div>
              </div>
            ),
          )}
        </div>
      )}

      <div ref={bottomRef} />

      {/* --- Yozish (zaxira yo'l) --- */}
      <Panel className="p-4">
        <div className="flex items-end gap-2">
          <textarea
            value={draft}
            rows={1}
            spellCheck={false}
            placeholder="Mikrofon ishlamasa — bu yerga yozing va Enter bosing."
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault()
                submitDraft()
              }
            }}
            className={cn(FIELD_CLASS, 'max-h-32 resize-none')}
          />
          <Button onClick={submitDraft} disabled={draft.trim() === ''}>
            Yuborish
          </Button>
        </div>
        <p className="mt-2 flex items-center gap-1.5 text-xs text-mist-600">
          <IconAlertCircle className="size-3.5" />
          Ovozli rejim internet talab qiladi (nutq sintezi bulutda ishlaydi).
        </p>
      </Panel>

      {voice.turns.length > 0 && (
        <div className="flex justify-center">
          <Chip tone="neutral">
            Suhbat davomida AI javobini «To'xtatish» bilan bo'lishingiz mumkin —
            bu barge-in deb ataladi.
          </Chip>
        </div>
      )}
    </div>
  )
}
