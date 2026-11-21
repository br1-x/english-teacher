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

import { useEffect, useRef, useState } from 'react'

import { api, type SavedTestResult } from '../../api/client.ts'
import type { QuizQuestion, TestPayload } from '../../api/stream.ts'
import { IconRefresh, IconSparkle } from '../../components/icons.tsx'
import { Button, Panel } from '../../components/ui.tsx'
import { celebrate, notifyProgress } from '../../components/feedback.tsx'
import { useHaptics } from '../../hooks/useHaptics.ts'
import { HintButton, type HintContext } from '../coach/HintButton.tsx'
import { checkAnswer } from './grade.ts'
import { AnswerMark, QuestionView, formatAnswer } from './QuestionView.tsx'
import { Mascot } from '../../components/mascot/Mascot.tsx'
import '../shared/play.css'

/** Bitta savolning bahosi. */
interface Detail {
  question: QuizQuestion
  given: unknown
  isCorrect: boolean
}

/**
 * Savollarni guruhlarga bo'lib ko'rsatish (Cambridge listening).
 *
 * Nega bitta karta, to'rtta karta emas? Har bir karta o'z natijasini
 * `POST /api/progress/tests` ga yuboradi va bu `skill_stats` uchun
 * bitta "sessiya" hisoblanadi. To'rtta karta — to'rtta sessiya, ya'ni
 * moslashuvchan qiyinlik (3 ketma-ket ≥85%) bir testdayoq ishga
 * tushib ketardi. Savollar ketma-ketligi manbadagidek qoladi, faqat
 * orasiga sarlavha qo'shiladi.
 */
export interface QuizSection {
  title: string
  /** Savol ustida chiqadigan ko'rsatma ("Choose TWO letters, A-E"). */
  instruction?: string
  questions: QuizQuestion[]
}

export interface QuizCardProps {
  payload: TestPayload
  /**
   * Berilsa — savollar shu guruhlar bo'yicha chiziladi.
   * Berilmasa — `payload.questions` tekis ro'yxat bo'lib chiqadi.
   */
  sections?: QuizSection[]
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
  /**
   * Berilsa, har bir savol ostida "Yordam" tugmasi chiqadi
   * (`POST /api/coach/hint`). Repetitor suhbatida bu kerak emas —
   * u yerda o'quvchi shunchaki so'ray oladi, shuning uchun ixtiyoriy.
   */
  hintContext?: HintContext
}

/**
 * Bitta savol bloki — raqam, matn, javob maydoni va baho.
 *
 * Alohida komponent, chunki u ikki xil ro'yxatda ishlatiladi: tekis
 * (`payload.questions`) va guruhlangan (`sections`). Nusxa ko'chirilsa,
 * ikkalasidan biri albatta orqada qolardi.
 */
function QuestionBlock({
  question,
  label,
  value,
  detail,
  disabled,
  hintContext,
  onChange,
}: {
  question: QuizQuestion
  label: number | string
  value: unknown
  detail: Detail | undefined
  disabled: boolean
  hintContext: HintContext | undefined
  onChange: (value: unknown) => void
}) {
  return (
    <div
      className={`rounded-xl border border-line/10 p-4 sm:p-5 transition ${
        detail === undefined ? 'bg-ink-950/10' : detail.isCorrect ? 'bg-ok-500/5' : 'bg-danger-500/5'
      }`}
    >
      <div className="mb-2.5 flex items-start gap-2.5">
        <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg bg-brand-500/10 text-xs font-medium text-brand-200">
          {label}
        </span>
        <p className="flex-1 text-sm leading-relaxed text-mist-100">{question.prompt}</p>
      </div>

      <div className="ml-7">
        <QuestionView
          question={question}
          value={value}
          onChange={onChange}
          disabled={disabled}
        />

        {/* Yordam — javobdan OLDIN ham, keyin ham foydali: oldin
            yo'l ko'rsatadi, keyin xatoni tushuntiradi. */}
        {hintContext !== undefined && (
          <HintButton context={hintContext} question={question} userAnswer={value} />
        )}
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
}

export function QuizCard({
  payload,
  sections,
  conversationId,
  onAskAboutMistakes,
  onGraded,
  hintContext,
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
  const haptics = useHaptics()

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

    if (percent >= 60) {
      haptics.correct()
      celebrate(percent >= 90 ? 'complete' : 'correct')
    } else {
      haptics.wrong()
      celebrate('wrong')
    }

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
      notifyProgress()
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

  // Ctrl+Enter submits when at least one answer is given.
  useEffect(() => {
    function handle(e: KeyboardEvent) {
      if (!e.ctrlKey && !e.metaKey) return
      if (e.key !== 'Enter') return
      if (submitted || answeredCount === 0) return
      e.preventDefault()
      void handleCheck()
    }
    document.addEventListener('keydown', handle)
    return () => document.removeEventListener('keydown', handle)
    // handleCheck reads answers/submitted via closure; deps cover the conditions.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [submitted, answeredCount])

  const correctCount = details?.filter((detail) => detail.isCorrect).length ?? 0
  const total = details?.length ?? questions.length
  const percent = total > 0 ? Math.round((correctCount / total) * 1000) / 10 : 0
  const passed = percent >= 75

  return (
    <Panel raised className="overflow-hidden">
      {/* --- Sarlavha --- */}
      <div className="flex flex-wrap items-center gap-2 border-b border-line/10 bg-brand-500/10 px-4 py-3">
        <span className="text-base">📝</span>
        <h3 className="text-sm font-semibold text-mist-50">
          {payload.title ?? 'Test'}
        </h3>
        {payload.skill !== undefined && payload.skill !== '' && (
          <span className="rounded-full bg-mist-50/5 px-2 py-0.5 text-xs text-mist-400">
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
      <div className="p-4">
        {sections === undefined ? (
          <div className="space-y-5">
            {questions.map((question, index) => (
              <QuestionBlock
                key={String(question.id)}
                question={question}
                label={index + 1}
                value={answers[String(question.id)]}
                detail={details?.find(
                  (candidate) => String(candidate.question.id) === String(question.id),
                )}
                disabled={submitted}
                hintContext={hintContext}
                onChange={(value) => setAnswer(question.id, value)}
              />
            ))}
          </div>
        ) : (
          <div className="space-y-7">
            {sections.map((section, index) => (
              <section key={section.title} className="space-y-4">
                <header
                  className={`rounded-xl bg-mist-50/5 px-3 py-2.5 ${
                    index > 0 ? 'border-t border-line/10 pt-3' : ''
                  }`}
                >
                  <h4 className="text-xs font-semibold tracking-wide text-accent-300 uppercase">
                    {section.title}
                  </h4>
                  {section.instruction !== undefined && section.instruction !== '' && (
                    <p className="mt-1 text-xs leading-relaxed text-mist-400">
                      {section.instruction}
                    </p>
                  )}
                </header>

                <div className="space-y-5">
                  {section.questions.map((question) => (
                    <QuestionBlock
                      key={String(question.id)}
                      question={question}
                      // Guruhda RAQAM manbadan olinadi (IELTS'da savol
                      // raqami muhim: o'quvchi "qaysi savolda qoldim"
                      // ni shu bilan kuzatadi), indeks emas.
                      label={question.id}
                      value={answers[String(question.id)]}
                      detail={details?.find(
                        (candidate) =>
                          String(candidate.question.id) === String(question.id),
                      )}
                      disabled={submitted}
                      hintContext={hintContext}
                      onChange={(value) => setAnswer(question.id, value)}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>

      {/* --- Natija --- */}
      {submitted && (
        <div
          className={`border-t border-line/10 px-4 py-3 ${
            passed ? 'bg-ok-500/10' : 'bg-warn-500/10'
          }`}
        >
          <div className="flex items-center gap-3">
            <Mascot mood={percent >= 90 ? 'celebrate' : passed ? 'happy' : 'thinking'} size={64} className="shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="text-lg font-black text-mist-50">
                {percent >= 90 ? 'Ajoyib!' : passed ? 'Yaxshi natija!' : 'Yana bir urinib koʼramiz'}
              </p>
              <p className="mt-1 flex flex-wrap gap-2">
                <span className="play-chip">✅ {correctCount}/{total}</span>
                <span className="play-chip">🎯 {percent}%</span>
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
      <div className="flex flex-wrap items-center gap-2 border-t border-line/10 px-4 py-3">
        {!submitted ? (
          <>
            <button type="button" className="play-btn" onClick={() => void handleCheck()} disabled={answeredCount === 0} title="Ctrl+Enter">
              Tekshirish
            </button>
            <span className="play-bar min-w-24 flex-1" role="progressbar" aria-label="Javob berilgan savollar"
              aria-valuemin={0} aria-valuemax={questions.length} aria-valuenow={answeredCount}>
              <i style={{ width: `${questions.length ? Math.max(4, answeredCount / questions.length * 100) : 0}%` }} />
            </span>
            <span className="text-xs font-black tabular-nums text-mist-500">
              {answeredCount}/{questions.length}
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
