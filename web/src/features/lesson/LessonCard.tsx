/**
 * Dars kartochkasi — "Dars o'tadigan joy".
 *
 * Model yangi qoida yoki so'zni tushuntirayotganda `[[LESSON]]` bloki
 * yuboradi va shu kartochka ochiladi. Tuzilishi ataylab PEDAGOGIK
 * tartibda, tasodifiy emas:
 *
 *     hook        — "nega bu muhim?" (diqqatni jalb qiladi)
 *     rule        — qoidaning o'zi (o'zbekcha)
 *     examples    — tirik misollar (inglizcha + tarjima)
 *     recall      — DARHOL tekshirish (faol eslash)
 *     mnemonic    — eslab qolish hiylasi
 *     pitfall     — odatiy xato
 *
 * =============================================================================
 *  ESLASH BO'LIMI O'TKAZIB YUBORILMAYDI
 * =============================================================================
 * `mnemonic` va `pitfall` javob berilmaguncha YASHIRIN turadi. Bu
 * qulaylik uchun emas — butun g'oya shunda: o'quvchi qoidani o'qib,
 * "tushundim" deb o'ylaydi, lekin uni ishlatib ko'rmaguncha bilmaydi.
 * Mnemonika darhol ko'rinsa, u o'qish bilan cheklanib qoladi va dars
 * oddiy ma'ruzaga aylanadi.
 *
 * `recall` bo'lmasa hech narsa qulflanmaydi — dars baribir to'liq
 * ko'rsatiladi (kontent hech qachon yashirilmaydi).
 */

import { useState } from 'react'

import type { LessonPayload } from '../../api/stream.ts'
import { IconSparkle, IconWarning } from '../../components/icons.tsx'
import { Panel } from '../../components/ui.tsx'
import { QuizCard } from '../quiz/QuizCard.tsx'
import { useTts } from '../tts/useTts.ts'

/** Kichik bo'lim sarlavhasi. */
function Label({ children }: { children: string }) {
  return (
    <p className="text-xs font-medium tracking-wide text-mist-500 uppercase">
      {children}
    </p>
  )
}

export function LessonCard({
  payload,
  conversationId,
  onAskAboutMistakes,
}: {
  payload: LessonPayload
  conversationId?: number | null
  onAskAboutMistakes?: (prompt: string) => void
}) {
  const recall = payload.recall ?? null
  const [recallDone, setRecallDone] = useState(false)
  const tts = useTts()

  // Qulf faqat eslash savollari BOR bo'lganda ishlaydi.
  const locked = recall !== null && recall.questions.length > 0 && !recallDone
  const examples = payload.examples ?? []

  return (
    <Panel raised className="overflow-hidden">
      {/* --- Sarlavha --- */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line/10 bg-accent-500/10 px-4 py-3">
        <span className="grid size-7 place-items-center rounded-lg bg-accent-500/20 text-accent-300">
          <IconSparkle className="size-4" />
        </span>
        <h3 className="text-sm font-semibold text-mist-50">
          {payload.topic !== undefined && payload.topic !== ''
            ? payload.topic
            : "Dars"}
        </h3>
        {payload.skill !== undefined && payload.skill !== '' && (
          <span className="rounded-full bg-mist-50/5 px-2 py-0.5 text-xs text-mist-400">
            {payload.skill}
          </span>
        )}
      </div>

      <div className="space-y-4 p-4">
        {/* --- Hook: nega bu muhim --- */}
        {payload.hook_uz !== undefined && payload.hook_uz !== '' && (
          <p className="rounded-xl bg-brand-500/10 px-3 py-2.5 text-sm leading-relaxed text-brand-100">
            {payload.hook_uz}
          </p>
        )}

        {/* --- Qoida --- */}
        <div>
          <Label>Qoida</Label>
          <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-line text-mist-100">
            {payload.rule_uz}
          </p>
        </div>

        {/* --- Misollar --- */}
        {examples.length > 0 && (
          <div>
            <Label>Misollar</Label>
            <ul className="mt-1.5 space-y-2">
              {examples.map((example, index) => (
                <li
                  key={`${index}-${example.en}`}
                  className="rounded-xl bg-ink-950/25 px-3 py-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm text-mist-100">{example.en}</p>
                    <button
                      type="button"
                      onClick={() => void tts.speak(example.en, `ex-${index}`)}
                      className="shrink-0 rounded-lg px-2 py-0.5 text-xs text-mist-500
                        transition hover:bg-mist-50/5 hover:text-accent-300"
                      title="Tinglash"
                    >
                      {tts.loadingKey === `ex-${index}`
                        ? '…'
                        : tts.speakingKey === `ex-${index}`
                          ? '⏹'
                          : '🔊'}
                    </button>
                  </div>
                  {example.uz !== undefined && example.uz !== '' && (
                    <p className="mt-1 text-xs text-mist-500">{example.uz}</p>
                  )}
                  {example.note_uz !== undefined && example.note_uz !== '' && (
                    <p className="mt-1 text-xs text-mist-600">{example.note_uz}</p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* --- Eslab qolish (faol tekshiruv) --- */}
        {recall !== null && recall.questions.length > 0 && (
          <div className="rounded-xl border border-brand-400/25 bg-brand-500/5 p-3">
            <Label>{recall.title ?? 'Tekshirib ko\'ramiz'}</Label>
            <p className="mt-1 mb-3 text-xs text-mist-500">
              Javob berilgach eslab qolish hiylasi ochiladi.
            </p>
            <QuizCard
              payload={{
                type: 'quiz',
                title: recall.title ?? 'Eslab qolish',
                skill: payload.skill,
                questions: recall.questions,
              }}
              conversationId={conversationId}
              onAskAboutMistakes={onAskAboutMistakes}
              onGraded={() => setRecallDone(true)}
            />
          </div>
        )}

        {/* --- Mnemonika va xato --- */}
        {locked ? (
          <div className="rounded-xl border border-dashed border-line/10 px-3 py-4 text-center">
            <p className="text-sm text-mist-500">
              🔒 Eslab qolish hiylasi va odatiy xato javobdan keyin ochiladi.
            </p>
          </div>
        ) : (
          <>
            {payload.mnemonic_uz !== undefined && payload.mnemonic_uz !== '' && (
              <div className="rounded-xl bg-violet-500/10 px-3 py-2.5">
                <p className="flex items-center gap-2 text-xs font-medium tracking-wide text-violet-300 uppercase">
                  <IconSparkle className="size-3.5" />
                  Eslab qolish
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-mist-100">
                  {payload.mnemonic_uz}
                </p>
              </div>
            )}

            {payload.pitfall_uz !== undefined && payload.pitfall_uz !== '' && (
              <div className="rounded-xl bg-warn-500/10 px-3 py-2.5">
                <p className="flex items-center gap-2 text-xs font-medium tracking-wide text-warn-400 uppercase">
                  <IconWarning className="size-3.5" />
                  Odatiy xato
                </p>
                <p className="mt-1.5 text-sm leading-relaxed text-mist-100">
                  {payload.pitfall_uz}
                </p>
              </div>
            )}
          </>
        )}

        {tts.error !== null && (
          <p className="text-xs text-danger-400">Ovoz xatosi: {tts.error}</p>
        )}
      </div>
    </Panel>
  )
}
