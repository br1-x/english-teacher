/**
 * Writing — vazifa olish, yozish va to'rtta mezon bo'yicha tahlil.
 *
 * =============================================================================
 *  SO'Z SONI IKKI MARTA HISOBlanADI — va bu ataylab shunday
 * =============================================================================
 * Ekrandagi hisob MAHALLIY (`countWords`) — o'quvchi yozayotganda darhol
 * ko'rishi kerak, har bosishda serverga so'rov yuborish esa bema'ni.
 * Yakuniy hisob SERVERDA (`word_count`) — tahlilga o'sha tayanadi va
 * hisobotda o'sha ko'rsatiladi. Ya'ni mahalliy raqam maslahat, server
 * raqami hukm.
 *
 * =============================================================================
 *  BAND FRONTENDDA HISOBLANMAYDI
 * =============================================================================
 * Mezonlar, umumiy band va tuzatilgan misollar — hammasi serverdan
 * keladi (`services/writing.py`). Bu yerda hech qanday "taxminiy band"
 * formulasi yo'q: u ikkinchi baholash yo'li bo'lardi va ekrandagi ball
 * bazadagi balldan ajralib qolardi.
 *
 * TAYMER: Task 1 — 20 daqiqa, Task 2 — 40 daqiqa (haqiqiy imtihon
 * vaqti). Vaqt tugashi yozishni TO'XTATMAYDI — bu mashq, va o'quvchi
 * o'z vaqtini o'zi boshqarishni o'rganishi kerak.
 */

import { MascotBubble } from '../../components/mascot/Mascot.tsx'
import { celebrate, notifyProgress } from '../../components/feedback.tsx'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'

import {
  api,
  type Difficulty,
  type TaskType,
  type WritingSubmissionDetail,
  type WritingSubmitResponse,
  type WritingTaskResponse,
} from '../../api/client.ts'
import {
  IconArrowLeft,
  IconClock,
  IconHistory,
  IconSparkle,
  IconWarning,
  IconWriting,
} from '../../components/icons.tsx'
import {
  Button,
  Chip,
  EmptyState,
  ErrorBox,
  Field,
  Loading,
  Panel,
  SectionTitle,
  Segmented,
  FIELD_CLASS,
} from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { cn } from '../../lib/cn.ts'
import { formatDateTime as formatDate } from '../../lib/date.ts'
import { MessageText } from '../chat/MessageText.tsx'
import { VocabularySuggestions } from '../vocabulary/VocabularySuggestions.tsx'
import { FeedbackReport } from './FeedbackReport.tsx'
import { ImprovedVersion, WritingTimeline, WritingTrendChart } from './WritingHistoryParts.tsx'
import { PlanCard } from './PlanCard.tsx'
import { LivePhraseHints, RewriteLoop } from './RewriteLoop.tsx'
import { writingExtrasApi, type Task2Plan } from './writing-extras-api.ts'

const DIFFICULTIES: Array<{ value: Difficulty; label: string }> = [
  { value: 'A2', label: 'A2' },
  { value: 'B1', label: 'B1' },
  { value: 'B2', label: 'B2' },
  { value: 'C1', label: 'C1' },
]

const TASK_TYPES: Array<{ value: TaskType; label: string }> = [
  { value: 'task1', label: 'Task 1 — grafik' },
  { value: 'task2', label: 'Task 2 — esse' },
]

/** Imtihon vaqti (daqiqa). Backend `min_words` ni beradi, vaqtni emas. */
const TIME_LIMIT_MINUTES: Record<TaskType, number> = { task1: 20, task2: 40 }

/** Maqsad band — `target_band` so'rovda yuboriladi, tahlil shunga qarab. */
const TARGET_BAND = 7

/** Mahalliy so'z hisobi — faqat ekranda ko'rsatish uchun. */
function countWords(text: string): number {
  const trimmed = text.trim()
  return trimmed === '' ? 0 : trimmed.split(/\s+/).length
}

/** `754` -> `12:34`. */
function formatClock(seconds: number): string {
  const safe = Math.max(0, seconds)
  const minutes = Math.floor(safe / 60)
  return `${minutes}:${String(safe % 60).padStart(2, '0')}`
}

/** Orqaga sanash — vazifa ochilgandan to topshirilgunga qadar ishlaydi. */
function useCountdown(limitSeconds: number, running: boolean): number {
  const [left, setLeft] = useState(limitSeconds)

  useEffect(() => setLeft(limitSeconds), [limitSeconds])

  useEffect(() => {
    if (!running) return
    const id = window.setInterval(
      () => setLeft((value) => (value > 0 ? value - 1 : 0)),
      1000,
    )
    return () => window.clearInterval(id)
  }, [running])

  return left
}

/* =============================================================================
 *  Yozish bo'limi
 * ========================================================================== */

function ComposeTab({ onSaved }: { onSaved: () => void }) {
  const [taskType, setTaskType] = useState<TaskType>('task2')
  const [difficulty, setDifficulty] = useState<Difficulty>('B1')
  const [topic, setTopic] = useState('')

  const [task, setTask] = useState<WritingTaskResponse | null>(null)
  const [body, setBody] = useState('')
  const [result, setResult] = useState<WritingSubmitResponse | null>(null)
  // Planning template of a question picked from the Task 2 bank (`/writing?bank=<id>`).
  const [plan, setPlan] = useState<Task2Plan | null>(null)
  const [loopActive, setLoopActive] = useState(false)
  const [params, setParams] = useSearchParams()
  const bankId = params.get('bank')

  const [busyTask, setBusyTask] = useState(false)
  const [busySubmit, setBusySubmit] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const editorRef = useRef<HTMLTextAreaElement | null>(null)

  const words = countWords(body)
  // Server hisoblagan raqam ustuvor: topshirilgach u ko'rsatiladi.
  const shownWords = result?.word_count ?? words
  const minWords = result?.min_words ?? (taskType === 'task1' ? 150 : 250)

  const limit = TIME_LIMIT_MINUTES[taskType] * 60
  const left = useCountdown(limit, task !== null && result === null)
  const overtime = left === 0 && task !== null && result === null

  useEffect(() => {
    if (!bankId) return
    let alive = true
    writingExtrasApi.task2Bank().then(bank => {
      const picked = bank.questions.find(q => q.id === bankId)
      if (!alive || !picked) return
      setTaskType('task2')
      setTask({ prompt: picked.question, task_type: 'task2', min_words: 250, model: 'bank' })
      setPlan(picked.plan)
      setBody('')
      setResult(null)
      setParams({}, { replace: true })
      requestAnimationFrame(() => editorRef.current?.focus())
    }).catch((caught: unknown) => { if (alive) setError(caught instanceof Error ? caught.message : String(caught)) })
    return () => { alive = false }
  }, [bankId, setParams])

  /** Inserts text at the editor cursor with spaces around it as needed. */
  function insertAtCursor(text: string) {
    const editor = editorRef.current
    const start = editor?.selectionStart ?? body.length
    const end = editor?.selectionEnd ?? body.length
    const prefix = start > 0 && !/\s/.test(body[start - 1] ?? '') ? ' ' : ''
    const suffix = end < body.length && !/\s/.test(body[end] ?? '') ? ' ' : ''
    const inserted = prefix + text + suffix
    setBody(previous => previous.slice(0, start) + inserted + previous.slice(end))
    requestAnimationFrame(() => { editor?.focus(); editor?.setSelectionRange(start + inserted.length, start + inserted.length) })
  }

  async function askTask() {
    setBusyTask(true)
    setError(null)
    try {
      const generated = await api.writing.task({
        task_type: taskType,
        difficulty,
        topic: topic.trim() === '' ? null : topic.trim(),
      })
      setTask(generated)
      setPlan(null)
      setBody('')
      setResult(null)
      requestAnimationFrame(() => editorRef.current?.focus())
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally {
      setBusyTask(false)
    }
  }

  async function submit() {
    if (task === null || body.trim() === '') return
    setBusySubmit(true)
    setError(null)
    try {
      const graded = await api.writing.submit({
        task_type: task.task_type,
        prompt: task.prompt,
        body,
        target_band: TARGET_BAND,
      })
      setLoopActive(false)
      setResult(graded)
      onSaved()
      notifyProgress()
      celebrate('complete')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally {
      setBusySubmit(false)
    }
  }

  const enough = shownWords >= minWords

  return (
    <div className="space-y-5">
      {/* --- Sozlash --- */}
      <Panel className="p-6">
        <MascotBubble mood="write" size={64} className="mb-5"><p className="font-semibold">Avval reja tuzing: kirish, ikki asosiy fikr va xulosa. Keyin yozamiz!</p></MascotBubble>
        <SectionTitle
          title="Vazifa olish"
          subtitle="IELTS Writing vazifasi matni model tomonidan yoziladi — imtihondagidek."
        />

        <div className="mt-5 space-y-5">
          <div className="space-y-2">
            <span className="block text-xs font-medium text-mist-400">Vazifa turi</span>
            <Segmented
              value={taskType}
              onChange={setTaskType}
              disabled={busyTask}
              options={TASK_TYPES}
            />
            <p className="text-xs text-mist-600">
              Task 1 — grafik/jadval tavsifi, kamida 150 so'z, 20 daqiqa.
              Task 2 — esse, kamida 250 so'z, 40 daqiqa.
            </p>
          </div>

          <div className="flex flex-wrap items-end gap-6">
            <div className="space-y-2">
              <span className="block text-xs font-medium text-mist-400">Qiyinlik</span>
              <Segmented
                value={difficulty}
                onChange={setDifficulty}
                disabled={busyTask}
                options={DIFFICULTIES}
              />
            </div>

            <Field
              label="Mavzu"
              className="min-w-64 flex-1"
              hint="Bo'sh qoldirsangiz, model mavzuni o'zi tanlaydi."
            >
              <input
                type="text"
                value={topic}
                disabled={busyTask}
                placeholder="Masalan: uy ishi yoki sinf ishi — qaysi biri foydali?"
                onChange={(event) => setTopic(event.target.value)}
                className={FIELD_CLASS}
              />
            </Field>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button loading={busyTask} onClick={() => void askTask()}>
              {!busyTask && <IconSparkle className="size-4" />}
              {busyTask ? 'Vazifa yozilmoqda…' : 'Vazifa berish'}
            </Button>
            <Link to="/writing/topics" className="rounded-xl border-2 border-line/15 px-3 py-2 text-sm font-bold text-mist-200 transition hover:border-brand-400">
              📚 Task 2 savollar banki
            </Link>
          </div>
        </div>
      </Panel>

      {error !== null && <ErrorBox message={error} onRetry={() => setError(null)} retryLabel="Yopish" />}

      {task === null ? (
        <Panel>
          <EmptyState
            icon={<IconWriting className="size-5" />}
            title="Vazifa hali olinmagan"
            hint="Yuqoridagi tugmani bosing — matn tayyor bo'lgach, yozish maydoni ochiladi."
          />
        </Panel>
      ) : result === null ? (
        <>
          {/* --- Vazifa matni --- */}
          <Panel className="overflow-hidden">
            <div className="flex flex-wrap items-center gap-2 border-b border-line/10 bg-brand-500/10 px-4 py-3">
              <IconWriting className="size-4 shrink-0 text-brand-200" />
              <h3 className="min-w-0 flex-1 text-sm font-semibold text-mist-50">
                Vazifa
              </h3>
              <Chip tone="neutral">
                {task.task_type === 'task1' ? 'Task 1' : 'Task 2'}
              </Chip>
            </div>
            <div className="space-y-3 px-4 py-4">
              <p className="text-sm leading-relaxed whitespace-pre-line text-mist-100">
                {task.prompt}
              </p>
              <p className="text-xs text-mist-500">
                Kamida <span className="font-medium text-mist-300">{task.min_words}</span> so'z
                yozing.
              </p>
            </div>
          </Panel>

          <Panel className="space-y-4 p-5">
            <SectionTitle title="Yozish uchun yordam" subtitle="Joriy vazifaga mos so‘z va birikmalar: tarjima, misol va ishlatish tavsiyasi." />
            <VocabularySuggestions key={task.prompt} context={task.prompt} mode={task.task_type} difficulty={difficulty} onInsert={insertAtCursor} />
          </Panel>

          {plan !== null && (
            <Panel className="p-5">
              <details open>
                <summary className="cursor-pointer text-sm font-black text-mist-50">🧭 Esse rejasi</summary>
                <div className="mt-4"><PlanCard plan={plan} onUseStarter={insertAtCursor} /></div>
              </details>
            </Panel>
          )}

          {/* --- Muharrir --- */}
          <Panel className="overflow-hidden">
            <div className="flex flex-wrap items-center gap-3 border-b border-line/10 bg-mist-50/5 px-4 py-3">
              <IconClock
                className={cn(
                  'size-4 shrink-0',
                  overtime ? 'text-danger-400' : left < 300 ? 'text-warn-400' : 'text-mist-500',
                )}
              />
              <span
                className={cn(
                  'text-sm tabular-nums',
                  overtime ? 'text-danger-400' : left < 300 ? 'text-warn-400' : 'text-mist-200',
                )}
              >
                {formatClock(left)}
              </span>
              <span className="text-xs text-mist-600">
                {overtime ? "vaqt tugadi — xotirjam tugatasiz" : 'qoldi'}
              </span>

              <span
                className={cn(
                  'ml-auto text-xs tabular-nums',
                  enough ? 'text-ok-400' : 'text-mist-500',
                )}
              >
                {shownWords} / {minWords} so'z
              </span>
            </div>

            <textarea
              ref={editorRef}
              value={body}
              spellCheck={false}
              placeholder="Javobingizni shu yerga yozing…"
              onChange={(event) => setBody(event.target.value)}
              className="min-h-80 w-full resize-y border-0 bg-transparent px-5 py-5 text-base
                leading-8 text-mist-100 placeholder:text-mist-600 focus:outline-none"
            />

            <LivePhraseHints text={body} onChange={setBody} />

            <div className="flex flex-wrap items-center gap-3 border-t border-line/10 px-4 py-3">
              <Button
                loading={busySubmit}
                disabled={body.trim() === ''}
                onClick={() => void submit()}
              >
                {busySubmit ? 'Tahlil qilinmoqda…' : 'Tekshirishga yuborish'}
              </Button>
              <button
                type="button"
                disabled={busySubmit}
                onClick={() => {
                  setTask(null)
                  setBody('')
                }}
                className="rounded-lg px-2 py-1 text-xs text-mist-500 transition
                  hover:bg-mist-50/5 hover:text-mist-100 disabled:opacity-60"
              >
                Vazifadan voz kechish
              </button>
              <span className="text-xs text-mist-600">
                {words} so'z · {body.length} belgi
              </span>
            </div>
          </Panel>

          {busySubmit && (
            <p className="px-1 text-xs leading-relaxed text-mist-500">
              Butun matn to'rtta mezon bo'yicha tahlil qilinmoqda. Bu eng sekin
              chaqiruv — bir necha o'n soniya kutasiz.
            </p>
          )}
        </>
      ) : (
        <>
          {/* --- Natija --- */}
          {result.feedback !== null ? (
            <FeedbackReport
              feedback={result.feedback}
              wordCount={result.word_count}
              minWords={result.min_words}
              hideExamples={loopActive}
            />
          ) : (
            <Panel className="p-4">
              <div className="flex gap-2 text-sm text-warn-400">
                <IconWarning className="mt-0.5 size-4 shrink-0" />
                <p className="leading-relaxed">
                  Mezonlar jadvali tuzilmadi, lekin ishingiz va izoh saqlanib qoldi.
                  Tarix bo'limida uni qayta ko'rishingiz mumkin.
                </p>
              </div>
            </Panel>
          )}

          {result.prose.trim() !== '' && (
            <Panel className="p-4">
              <MessageText text={result.prose} />
            </Panel>
          )}

          {result.feedback !== null && (
            <RewriteLoop submissionId={result.id} body={body} band={result.band_estimate}
              labels={result.feedback.criteria_labels} onLoaded={revision => setLoopActive((revision?.sentences.length ?? 0) > 0)} />
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Button
              onClick={() => {
                setTask(null)
                setBody('')
                setResult(null)
              }}
            >
              Yangi vazifa
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setResult(null)
                setBody('')
                requestAnimationFrame(() => editorRef.current?.focus())
              }}
            >
              Shu vazifani qayta yozish
            </Button>
          </div>
        </>
      )}
    </div>
  )
}

/* =============================================================================
 *  Tarix bo'limi
 * ========================================================================== */

/** Saqlangan ishning mezon jadvali (izohlarsiz — ular saqlanmagan). */
function CriteriaTable({
  criteria,
  labels,
  minWords,
  wordCount,
}: {
  criteria: Record<string, number | null>
  labels: Record<string, string>
  minWords: number
  wordCount: number
}) {
  return (
    <div className="space-y-3">
      <h4 className="text-xs font-semibold tracking-wide text-mist-500 uppercase">
        Mezonlar
      </h4>
      <div className="space-y-2">
        {Object.entries(criteria).map(([key, band]) => (
          <div key={key} className="flex items-center gap-3">
            <span className="w-40 shrink-0 text-xs text-mist-400">
              {labels[key] ?? key}
            </span>
            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-mist-50/5">
              <div
                className={cn(
                  'h-full rounded-full',
                  band === null
                    ? 'bg-mist-50/10'
                    : band >= 7
                      ? 'bg-ok-500'
                      : band >= 5.5
                        ? 'bg-warn-500'
                        : 'bg-danger-500',
                )}
                style={{ width: `${((band ?? 0) / 9) * 100}%` }}
              />
            </div>
            <span className="w-8 shrink-0 text-right text-xs tabular-nums text-mist-200">
              {band === null ? '—' : band.toFixed(1)}
            </span>
          </div>
        ))}
      </div>
      {wordCount < minWords && (
        <p className="text-xs text-warn-400">
          {wordCount} so'z — kamida {minWords} bo'lishi kerak edi.
        </p>
      )}
    </div>
  )
}

function HistoryTab({ reloadKey }: { reloadKey: number }) {
  const [selectedId, setSelectedId] = useState<number | null>(null)

  const list = useAsync(
    () => api.writing.submissions(50),
    [reloadKey],
  )

  const detail = useAsync<WritingSubmissionDetail | null>(
    () => (selectedId === null ? Promise.resolve(null) : api.writing.submission(selectedId)),
    [selectedId],
  )

  return (
    <div className="space-y-5">
      <Panel className="p-6">
        <SectionTitle
          title="Yozma ishlar tarixi"
          subtitle="Har bir tekshirilgan ish saqlanadi — band o'sishini kuzatish mumkin."
        />

        {list.state.kind === 'ready' && <WritingTrendChart entries={list.state.data} />}

        {list.state.kind === 'loading' && (
          <p className="mt-4 text-sm text-mist-500">Yuklanmoqda…</p>
        )}

        {list.state.kind === 'error' && (
          <div className="mt-4">
            <ErrorBox message={list.state.message} onRetry={list.reload} />
          </div>
        )}

        {list.state.kind === 'ready' && list.state.data.length === 0 && (
          <EmptyState
            icon={<IconHistory className="size-5" />}
            title="Hali ish topshirilmagan"
            hint="«Yozish» bo'limida vazifa olib, matn yozing — tekshirilgan ishlar shu yerda to'planadi."
          />
        )}

        {list.state.kind === 'ready' && list.state.data.length > 0 && (
          <WritingTimeline entries={list.state.data} selectedId={selectedId} onSelect={setSelectedId} formatDate={formatDate} />
        )}
      </Panel>

      {selectedId !== null && (
        <Panel className="overflow-hidden">
          <div className="flex items-center gap-2 border-b border-line/10 bg-mist-50/5 px-4 py-3">
            <button
              type="button"
              onClick={() => setSelectedId(null)}
              className="grid size-7 place-items-center rounded-lg text-mist-500 transition
                hover:bg-mist-50/5 hover:text-mist-100"
              aria-label="Ro'yxatga qaytish"
            >
              <IconArrowLeft className="size-4" />
            </button>
            <h3 className="text-sm font-semibold text-mist-50">Ish tafsiloti</h3>
          </div>

          {detail.state.kind === 'loading' && <Loading label="Yuklanmoqda…" />}

          {detail.state.kind === 'error' && (
            <div className="p-4">
              <ErrorBox message={detail.state.message} />
            </div>
          )}

          {detail.state.kind === 'ready' && detail.state.data !== null && (
            <div className="space-y-4 p-4">
              {detail.state.data.prompt !== '' && (
                <div className="rounded-xl border border-line/10 bg-ink-950/20 p-3">
                  <p className="text-xs text-mist-500">Vazifa</p>
                  <p className="mt-1 text-sm leading-relaxed whitespace-pre-line text-mist-300">
                    {detail.state.data.prompt}
                  </p>
                </div>
              )}

              <div>
                <p className="text-xs text-mist-500">
                  Javobingiz · {detail.state.data.word_count} so'z
                </p>
                <p className="mt-1 text-sm leading-7 whitespace-pre-line text-mist-100">
                  {detail.state.data.body}
                </p>
              </div>

              {detail.state.data.feedback_uz !== null &&
                detail.state.data.feedback_uz.trim() !== '' && (
                  <MessageText text={detail.state.data.feedback_uz} />
                )}

              {detail.state.data.criteria !== null ? (
                <CriteriaTable
                  criteria={detail.state.data.criteria}
                  labels={detail.state.data.criteria_labels}
                  minWords={detail.state.data.min_words}
                  wordCount={detail.state.data.word_count}
                />
              ) : (
                <p className="text-xs text-mist-600">
                  Bu ish mezonlar jadvali qo'shilishidan oldin saqlangan.
                </p>
              )}

              <ImprovedVersion id={detail.state.data.id} body={detail.state.data.body} initial={detail.state.data.improved ?? null} />

              <RewriteLoop submissionId={detail.state.data.id} body={detail.state.data.body}
                band={detail.state.data.band_estimate} labels={detail.state.data.criteria_labels} />
            </div>
          )}
        </Panel>
      )}
    </div>
  )
}

/* =============================================================================
 *  Sahifa
 * ========================================================================== */

export function WritingPage() {
  const [tab, setTab] = useState<'compose' | 'history'>('compose')
  // Tarix ro'yxatini yangi topshirilgan ish bilan yangilash uchun.
  const [historyKey, setHistoryKey] = useState(0)

  return (
    <div className="animate-rise space-y-5">
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'compose', label: 'Yozish' },
          { value: 'history', label: 'Tarix' },
        ]}
      />

      {tab === 'compose' ? (
        <ComposeTab onSaved={() => setHistoryKey((key) => key + 1)} />
      ) : (
        <HistoryTab reloadKey={historyKey} />
      )}
    </div>
  )
}
