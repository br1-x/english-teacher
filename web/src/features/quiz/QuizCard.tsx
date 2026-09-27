/**
 * Test kartochkasi — suhbat ichida chiziladigan interaktiv mashq.
 *
 * Kartochka IKKI marta baholaydi va bu ataylab shunday:
 *
 *   1. `grade.ts` bilan DARHOL (mahalliy) — o'quvchi 3 soniya
 *      kutmasligi kerak, natija shu zahoti ko'rinadi.
 *   2. `POST /api/progress/tests` bilan SERVERDA — natija bazaga yoziladi
 *      va ko'nikma statistikasi yangilanadi.
 *
 * Ikkalasi bir xil qoidalarga bo'ysunadi (CLAUDE.md invarianti), shuning
 * uchun ekrandagi ball bilan bazadagi ball bir xil chiqadi. Saqlash
 * muvaffaqiyatsiz bo'lsa ham mahalliy natija KO'RSATILADI — javobni
 * yo'qotish o'quvchi uchun eng yomon variant.
 */

import { useRef, useState } from 'react'

import { api, type SavedTestResult } from '../../api/client.ts'
import type { QuizQuestion, TestPayload } from '../../api/stream.ts'
import { IconRefresh, IconSparkle } from '../../components/icons.tsx'
import { Button, Panel } from '../../components/ui.tsx'
import { checkAnswer } from './grade.ts'
import { AnswerMark, QuestionView, formatAnswer } from './QuestionView.tsx'

/** Bitta savolning bahosi. */
interface Detail {
  question: QuizQuestion
  given: unknown
  isCorrect: boolean
}

export interface QuizCardProps {
  payload: TestPayload
  /** Natija shu suhbatga bog'lanadi (statistikada ko'rinadi). */
  conversationId?: number | null
  /**
   * "Xatolarni tahlil qil" bosilganda chaqiriladi.
   *
   * Matn qaytariladi, karta o'zi yubormaydi: xabar muhitini (composer)
   * kartochka emas, sahifa boshqaradi. `undefined` bo'lsa tugma
   * ko'rsatilmaydi (masalan, dars ichidagi eslab qolish blokida).
   */
  onAskAboutMistakes?: (prompt: string) => void
  /** Baholash tugagach (natija saqlanishidan QAT'I NAZAR). */
  onGraded?: (summary: { correct: number; total: number; percent: number }) => void
}

export function QuizCard({
  payload,
  conversationId,
  onAskAboutMistakes,
  onGraded,
}: QuizCardProps) {
  const questions = payload.questions

  // Javoblar `String(q.id)` kaliti bilan saqlanadi: model `id` ni ba'zan
  // son, ba'zan satr beradi, JSON'da esa kalit HAR DOIM satr bo'ladi.
  // Backend ham xuddi shunday qidiradi (`crud.save_test_result`).
  const [answers, setAnswers] = useState<Record<string, unknown>>({})
  const [details, setDetails] = useState<Detail[] | null>(null)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [saved, setSaved] = useState<SavedTestResult | null>(null)

  // Sarflangan vaqt — kartochka chizilgan paytdan boshlab.
  const startedAt = useRef(Date.now())

  const submitted = details !== null

  function setAnswer(questionId: QuizQuestion['id'], value: unknown) {
    setAnswers((previous) => ({ ...previous, [String(questionId)]: value }))
  }

  /** Javob "bo'sh"mi — bo'sh javoblar hisobga olinmaydi. */
  function isAnswered(value: unknown): boolean {
    if (value === null || value === undefined) return false
    if (typeof value === 'string') return value.trim().length > 0
    if (typeof value === 'object') {
      return Object.keys(value as Record<string, unknown>).length > 0
    }
    return true
  }

  const answeredCount = questions.filter((question) =>
    isAnswered(answers[String(question.id)]),
  ).length

  async function handleCheck() {
    if (answeredCount === 0 || submitted) return

    const graded: Detail[] = questions.map((question) => {
      const given = answers[String(question.id)] ?? null
      return { question, given, isCorrect: checkAnswer(question.kind, given, question.answer) }
    })

    const correct = graded.filter((detail) => detail.isCorrect).length
    const total = graded.length
    const percent = total > 0 ? Math.round((correct / total) * 1000) / 10 : 0

    setDetails(graded)
    setSaveError(null)
    onGraded?.({ correct, total, percent })

    // --- Serverga saqlash ---
    setSaving(true)
    try {
      const result = await api.progress.saveTest({
        payload,
        user_answers: answers,
        conversation_id: conversationId ?? null,
        duration_seconds: Math.round((Date.now() - startedAt.current) / 1000),
      })
      setSaved(result)
    } catch (caught) {
      // Xato KO'RSATILADI, lekin natijani bekor qilmaydi: o'quvchi
      // javoblarini allaqachon ko'rgan va ularni yashirish yordam bermaydi.
      setSaveError(caught instanceof Error ? caught.message : String(caught))
    } finally {
      setSaving(false)
    }
  }

  function handleRetry() {
    setAnswers({})
    setDetails(null)
    setSaved(null)
    setSaveError(null)
    startedAt.current = Date.now()
  }

  function handleExplain() {
    if (onAskAboutMistakes === undefined || details === null) return
    const wrong = details.filter((detail) => !detail.isCorrect)
    if (wrong.length === 0) return

    const list = wrong
      .map(
        (detail) =>
          `- "${detail.question.prompt}" → men "${formatAnswer(detail.given)}" dedim, ` +
          `to'g'risi "${formatAnswer(detail.question.answer)}"`,
      )
      .join('\n')

    onAskAboutMistakes(
      `Testda ${wrong.length} ta xato qildim:\n${list}\n\n` +
        `Shu xatolarni tahlil qilib, qaysi mavzularni takrorlashim kerakligini ayt.`,
    )
  }

  const correctCount = details?.filter((detail) => detail.isCorrect).length ?? 0
  const total = details?.length ?? questions.length
  const percent = total > 0 ? Math.round((correctCount / total) * 1000) / 10 : 0
  const passed = percent >= 75

  return (
    <Panel raised className="overflow-hidden">
      {/* --- Sarlavha --- */}
      <div className="flex flex-wrap items-center gap-2 border-b border-white/10 bg-brand-500/10 px-4 py-3">
        <span className="text-base">📝</span>
        <h3 className="text-sm font-semibold text-mist-50">
          {payload.title ?? 'Test'}
        </h3>
        {payload.skill !== undefined && payload.skill !== '' && (
          <span className="rounded-full bg-white/5 px-2 py-0.5 text-xs text-mist-400">
            {payload.skill}
          </span>
        )}
        {payload.difficulty !== undefined && payload.difficulty !== '' && (
          <span className="rounded-full bg-accent-500/20 px-2 py-0.5 text-xs text-accent-300">
            {payload.difficulty}
          </span>
        )}
        <span className="ml-auto text-xs text-mist-500">
          {questions.length} ta savol
        </span>
      </div>

      {/* --- Savollar --- */}
      <div className="space-y-5 p-4">
        {questions.map((question, index) => {
          const detail = details?.find(
            (candidate) => String(candidate.question.id) === String(question.id),
          )

          return (
            <div
              key={String(question.id)}
              className={`rounded-xl p-2 transition ${
                detail === undefined
                  ? ''
                  : detail.isCorrect
                    ? 'bg-ok-500/5'
                    : 'bg-danger-500/5'
              }`}
            >
              <div className="mb-2.5 flex items-start gap-2.5">
                <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-md bg-white/5 text-xs font-medium text-mist-400">
                  {index + 1}
                </span>
                <p className="flex-1 text-sm leading-relaxed text-mist-100">
                  {question.prompt}
                </p>
              </div>

              <div className="ml-7">
                <QuestionView
                  question={question}
                  value={answers[String(question.id)]}
                  onChange={(value) => setAnswer(question.id, value)}
                  disabled={submitted}
                />
              </div>

              {detail !== undefined && (
                <div
                  className={`mt-2 ml-7 rounded-xl border px-3 py-2 text-xs ${
                    detail.isCorrect
                      ? 'border-ok-400/25 bg-ok-500/10'
                      : 'border-danger-400/25 bg-danger-500/10'
                  }`}
                >
                  <AnswerMark correct={detail.isCorrect} />
                  {!detail.isCorrect && (
                    <p className="mt-1 text-mist-400">
                      To'g'ri javob:{' '}
                      <span className="font-medium text-ok-400">
                        {formatAnswer(detail.question.answer)}
                      </span>
                    </p>
                  )}
                  {detail.question.explanation_uz !== undefined &&
                    detail.question.explanation_uz !== '' && (
                      <p className="mt-1 leading-relaxed text-mist-400">
                        {detail.question.explanation_uz}
                      </p>
                    )}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* --- Natija --- */}
      {submitted && (
        <div
          className={`border-t border-white/10 px-4 py-3 ${
            passed ? 'bg-ok-500/10' : 'bg-warn-500/10'
          }`}
        >
          <div className="flex items-center gap-3">
            <span className="text-2xl">
              {percent >= 90 ? '🏆' : passed ? '👍' : '💪'}
            </span>
            <div className="min-w-0">
              <p
                className={`text-sm font-semibold ${
                  passed ? 'text-ok-400' : 'text-warn-400'
                }`}
              >
                {correctCount} / {total} to'g'ri · {percent}%
              </p>
              <p className="text-xs text-mist-500">
                {saving && 'Natija saqlanmoqda…'}
                {!saving && saveError !== null && `Saqlanmadi: ${saveError}`}
                {!saving &&
                  saveError === null &&
                  saved !== null &&
                  `Taxminiy band: ${saved.band_estimate ?? '—'} · ${saved.message}`}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* --- Amallar --- */}
      <div className="flex flex-wrap items-center gap-2 border-t border-white/10 px-4 py-3">
        {!submitted ? (
          <>
            <Button onClick={() => void handleCheck()} disabled={answeredCount === 0}>
              Tekshirish
            </Button>
            <span className="text-xs text-mist-600">
              {answeredCount}/{questions.length} javob berildi
            </span>
          </>
        ) : (
          <>
            <Button variant="outline" onClick={handleRetry}>
              <IconRefresh className="size-4" />
              Qaytadan
            </Button>
            {onAskAboutMistakes !== undefined && correctCount < total && (
              <Button variant="ghost" onClick={handleExplain}>
                <IconSparkle className="size-4" />
                Xatolarni tahlil qil
              </Button>
            )}
          </>
        )}
      </div>
    </Panel>
  )
}
