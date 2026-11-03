/**
 * Listening — Cambridge 1-20 testlari.
 *
 * Manba (ieltsextremes.com) BITTA MP3 beradi: butun test, to'rtta
 * bo'lim, ~30 daqiqa. Savollar ham o'sha sahifada — model ularni
 * YOZMAYDI, shuning uchun bu yerda "savol tuzish" bosqichi yo'q va
 * qiyinlik darajasi tanlash ham ma'nosiz (u manbaniki).
 *
 * Ikki narsa ataylab yashirilgan:
 *
 *   1. **Transkript javob tekshirilguncha.** Yonida matn ko'rinib tursa,
 *      o'quvchi uni O'QIYDI va tinglash mashqi o'qish mashqiga aylanadi.
 *      Shuning uchun u javobdan keyin ochiladi — o'shanda tahlil
 *      vositasi bo'ladi ("nima deb aytilgan edi?").
 *
 *   2. **Transkript darhol tayyor emas.** Saytda umuman yo'q, u lokal
 *      Whisper bilan yoziladi va bu 30 daqiqalik audio uchun bir necha
 *      DAQIQA (CPU). Shu sababli so'rov kutib turilmaydi: holat
 *      ko'rsatiladi va tayyor bo'lganda matn o'zi keladi.
 *
 * Baholash odatdagi yo'ldan ketadi: bitta `QuizCard`, ichida to'rtta
 * bo'lim (`sections`). Bo'limlar uchun alohida karta ochilsa, har biri
 * o'z natijasini yuborib, `skill_stats` da to'rtta "sessiya" bo'lardi.
 */

import { useEffect, useRef, useState } from 'react'

import {
  api,
  type ListeningGenerateResponse,
  type ListeningMaterialOut,
  type ListeningSyncEvent,
  type TranscriptStatus,
} from '../../api/client.ts'
import { streamListeningSync } from '../../api/stream.ts'
import {
  IconClock,
  IconLock,
  IconRefresh,
  IconSparkle,
  IconWarning,
} from '../../components/icons.tsx'
import {
  Button,
  Chip,
  EmptyState,
  ErrorBox,
  Field,
  Panel,
  SectionTitle,
  FIELD_CLASS,
} from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { MessageText } from '../chat/MessageText.tsx'
import { QuizCard, type QuizSection } from '../quiz/QuizCard.tsx'
import { AudioPlayer } from './AudioPlayer.tsx'

/* =============================================================================
 *  Bo'lim tanlash
 * ========================================================================== */

const BOOKS = Array.from({ length: 20 }, (_, index) => index + 1)

function bookLabel(book: number): string {
  return `Cambridge ${book}`
}

/**
 * Katalogdagi bitta test tugmasi.
 *
 * Kesh belgisi muhim: yuklanmagan testni bosish 30 MB yuklab olishni
 * boshlaydi (bir necha o'n soniya), yuklangani esa bir zumda ochiladi.
 */
function TestButton({
  material,
  active,
  disabled,
  onClick,
}: {
  material: ListeningMaterialOut
  active: boolean
  disabled: boolean
  onClick: () => void
}) {
  // `false` — yuklangan va savolsiz (Cambridge 1-14). `null` — noma'lum,
  // ya'ni test hali ochilmagan; uni "savolsiz" deb belgilash noto'g'ri
  // bo'lardi.
  const audioOnly = material.has_questions === false

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      title={
        audioOnly
          ? "Bu testda savollar yo'q — saytda faqat audio bor"
          : material.cached
            ? 'Yuklangan — tarmoqsiz ochiladi'
            : 'Hali yuklanmagan'
      }
      className={`flex flex-col items-center gap-1 rounded-xl border px-3 py-2.5 text-sm transition
        disabled:cursor-not-allowed disabled:opacity-50 ${
          active
            ? 'border-brand-400/60 bg-brand-500/15 text-brand-100'
            : 'border-line/10 text-mist-200 hover:border-line/25 hover:bg-mist-50/5'
        }`}
    >
      <span className="font-medium">Test {material.test}</span>
      {audioOnly && (
        <span className="text-[10px] leading-none text-mist-400">faqat audio</span>
      )}
      <span
        className={`size-1.5 rounded-full ${
          material.has_audio
            ? 'bg-ok-400'
            : material.cached
              ? 'bg-warn-400'
              : 'bg-mist-50/15'
        }`}
      />
    </button>
  )
}

/* =============================================================================
 *  Sinxronizatsiya (hammasini oldindan yuklash)
 * ========================================================================== */

/**
 * Sinxronizatsiya holati.
 *
 * `attempted` — backend qaytargan `index` (urinilgan testlar soni),
 * `saved` — muvaffaqiyatli saqlanganlar. Ikkalasi ATAYLAB alohida:
 * muvaffaqiyatsiz test ham "urinilgan" hisoblanadi, va jarayon
 * chizig'i urinishlar bo'yicha to'lishi kerak — aks holda bitta
 * yiqilgan testda chiziq abadiy 90% da qotib qolardi.
 */
interface SyncState {
  running: boolean
  total: number
  attempted: number
  saved: number
  skipped: number
  message: string
}

const IDLE_SYNC: SyncState = {
  running: false,
  total: 0,
  attempted: 0,
  saved: 0,
  skipped: 0,
  message: '',
}

function SyncPanel({
  state,
  catalogSize,
  selectedBook,
  onStart,
  onStop,
}: {
  state: SyncState
  /** Katalogdagi testlar soni — tugma matni shundan yasaladi. */
  catalogSize: number
  /** Tanlangan kitob — "faqat shuni yuklash" tugmasi uchun. */
  selectedBook: number
  onStart: (book: number | null) => void
  onStop: () => void
}) {
  const percent =
    state.total > 0 ? Math.round((state.attempted / state.total) * 100) : 0

  return (
    <Panel className="p-5">
      <SectionTitle
        title="Oldindan yuklash"
        subtitle="Testlarni oldindan yuklab qo'ying — keyin internet kerak bo'lmaydi."
      />

      <div className="mt-4 space-y-3">
        {state.running ? (
          <>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-mist-50/10">
              <div
                className="h-full rounded-full bg-accent-400/70 transition-all"
                style={{ width: `${percent}%` }}
              />
            </div>
            <p className="text-xs text-mist-400">
              {state.attempted} / {state.total} · {state.message}
            </p>
            <Button variant="outline" onClick={onStop}>
              <IconWarning className="size-4" />
              To'xtatish
            </Button>
          </>
        ) : (
          <>
            <p className="text-xs leading-relaxed text-mist-500">
              Bitta test ~30 MB audio yuklaydi, shuning uchun butun katalog bir
              necha daqiqa oladi. Transkript bu yerda yozilmaydi — u har bir
              testni ochganda alohida tayyorlanadi.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => onStart(selectedBook)}>
                Cambridge {selectedBook} ni yuklash
              </Button>
              {catalogSize > 0 && (
                <Button variant="outline" onClick={() => onStart(null)}>
                  Hammasini yuklash ({catalogSize} test)
                </Button>
              )}
            </div>
            {state.total > 0 && (
              <p className="text-xs text-ok-400">
                Oxirgi yuklashda {state.saved} ta test saqlandi
                {state.skipped > 0 ? `, ${state.skipped} tasi o'tkazib yuborildi` : ''}.
              </p>
            )}
          </>
        )}
      </div>
    </Panel>
  )
}

/* =============================================================================
 *  Tanlash ekrani
 * ========================================================================== */

function SetupPanel({
  materials,
  loading,
  error,
  book,
  selectedUrl,
  busy,
  busyLabel,
  errorMessage,
  onBook,
  onSelect,
  onStart,
  onReload,
}: {
  materials: ListeningMaterialOut[]
  loading: boolean
  error: string | null
  book: number
  selectedUrl: string
  busy: boolean
  busyLabel: string
  errorMessage: string | null
  onBook: (book: number) => void
  onSelect: (material: ListeningMaterialOut) => void
  onStart: () => void
  onReload: () => void
}) {
  const bookTests = materials.filter((item) => item.book === book)
  const selected = materials.find((item) => item.url === selectedUrl)
  const cached = materials.filter((item) => item.has_audio).length

  return (
    <div className="animate-rise space-y-5">
      <Panel className="p-6">
        <SectionTitle
          title="IELTS Listening"
          subtitle="Cambridge 1-20 kitoblari, har birida 4 ta test. Audio va savollar ieltsextremes.com dan — model ularni yozmaydi."
          action={
            !loading && materials.length > 0 ? (
              <Chip tone="neutral">{cached} / {materials.length} yuklangan</Chip>
            ) : undefined
          }
        />

        <div className="mt-5 space-y-5">
          <Field
            label="Kitob"
            hint={`Katalogda ${materials.length} ta test`}
          >
            {loading ? (
              <div className="rounded-xl border border-line/10 bg-mist-50/5 px-4 py-3 text-sm text-mist-400">
                Katalog yuklanmoqda…
              </div>
            ) : (
              <select
                value={String(book)}
                disabled={busy}
                onChange={(event) => onBook(Number(event.target.value))}
                className={FIELD_CLASS}
              >
                {BOOKS.map((value) => {
                  const tests = materials.filter((item) => item.book === value)
                  return (
                    <option key={value} value={value}>
                      {bookLabel(value)}
                      {tests.length > 0 ? ` (${tests.length} test)` : ''}
                    </option>
                  )
                })}
              </select>
            )}
          </Field>

          {/*
            Bu ro'yxat ATAYLAB `Field` ichida emas: `Field` — `<label>`,
            va yorliq ichidagi bosish o'zining "bog'langan" elementiga
            (ya'ni BIRINCHI tugmaga) qo'shimcha bosish yuboradi. U holda
            "Test 3" ni bosgan o'quvchi "Test 1" ni ham ishga tushirardi.
          */}
          <div>
            <span className="mb-1.5 block text-xs font-medium text-mist-400">
              Test
            </span>
            {bookTests.length === 0 ? (
              <div className="rounded-xl border border-line/10 bg-mist-50/5 px-4 py-3 text-sm text-mist-400">
                Bu kitob uchun test topilmadi
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {bookTests.map((material) => (
                  <TestButton
                    key={material.url}
                    material={material}
                    active={material.url === selectedUrl}
                    disabled={busy}
                    onClick={() => onSelect(material)}
                  />
                ))}
              </div>
            )}
            <span className="mt-1 block text-xs text-mist-600">
              {error !== null
                ? "Ro'yxat yuklanmadi — pastdagi tugma bilan qayta urinib ko'ring"
                : 'Yashil nuqta — audio yuklangan, darhol ochiladi'}
            </span>
          </div>

          {errorMessage !== null && <ErrorBox message={errorMessage} />}
          {error !== null && (
            <ErrorBox message={error} onRetry={onReload} retryLabel="Qayta urinish" />
          )}

          <Button
            loading={busy}
            disabled={selected === undefined}
            onClick={onStart}
            className="w-full sm:w-auto"
          >
            {!busy && <IconSparkle className="size-4" />}
            {busy ? busyLabel : 'Mashqni boshlash'}
          </Button>

          {selected !== undefined && selected.cached && !busy && (
            <p className="text-xs text-mist-500">
              Bu test allaqachon yuklangan — bir zumda ochiladi.
            </p>
          )}
          {selected !== undefined && !selected.cached && !busy && (
            <p className="text-xs leading-relaxed text-mist-500">
              Birinchi ochilishda ~30 MB audio yuklanadi. Bu bir necha o'n
              soniya olishi mumkin; keyin keshdan ishlaydi.
            </p>
          )}
        </div>
      </Panel>
    </div>
  )
}

/* =============================================================================
 *  Transkript paneli
 * ========================================================================== */

const TRANSCRIPT_HINTS: Record<TranscriptStatus, string> = {
  none: 'Transkript hali so\'ralmagan.',
  pending: 'Transkript tayyorlanmoqda (Whisper, CPU). Bu bir necha daqiqa olishi mumkin.',
  ready: '',
  failed: "Transkriptni yozib bo'lmadi. Audio va savollar baribir ishlaydi.",
}

function TranscriptPanel({
  status,
  text,
  onRequest,
  noQuiz = false,
}: {
  status: TranscriptStatus
  text: string
  onRequest: () => void
  /**
   * Testda savol yo'q (Cambridge 1-14). U holda qulf haqidagi izoh
   * ma'nosiz: "javoblar tekshirilgach ochiladi" deb yozsak, o'quvchi
   * bo'lmagan javoblarni kutib qolardi.
   */
  noQuiz?: boolean
}) {
  return (
    <Panel className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-2 border-b border-line/10 bg-mist-50/5 px-4 py-3">
        {status !== 'ready' && <IconLock className="size-4 shrink-0 text-mist-600" />}
        <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-mist-50">
          Transkript (tinglanadigan matn)
        </h3>
        {status === 'pending' && (
          <Chip tone="warn">
            <IconClock className="size-3" />
            tayyorlanmoqda
          </Chip>
        )}
        {status === 'ready' && <Chip tone="ok">tayyor</Chip>}
        {status === 'failed' && <Chip tone="danger">xato</Chip>}
      </div>

      <div className="px-4 py-4">
        {status === 'ready' && text !== '' ? (
          <MessageText text={text} />
        ) : (
          <div className="text-center">
            <p className="text-sm text-mist-400">{TRANSCRIPT_HINTS[status]}</p>
            <p className="mx-auto mt-1 max-w-md text-xs leading-relaxed text-mist-600">
              {noQuiz
                ? "Bu testda tekshiriladigan javob yo'q, shuning uchun transkript shu yerda ochiladi. Avval tinglang, keyin matn bilan solishtiring."
                : "Transkript javoblar tekshirilgandan keyin ochiladi — aks holda uni tinglash o'rniga o'qib qo'yardingiz va mashqning ma'nosi qolmasdi."}
            </p>
            {(status === 'none' || status === 'failed') && (
              <Button variant="outline" className="mt-3" onClick={onRequest}>
                <IconRefresh className="size-4" />
                {status === 'failed' ? 'Qayta urinish' : 'Tayyorlash'}
              </Button>
            )}
          </div>
        )}
      </div>
    </Panel>
  )
}

/* =============================================================================
 *  Sahifa
 * ========================================================================== */

export function ListeningPage() {
  const materials = useAsync(() => api.content.listeningMaterials(), [])

  const [book, setBook] = useState(20)
  const [selectedUrl, setSelectedUrl] = useState('')
  const [exercise, setExercise] = useState<ListeningGenerateResponse | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [graded, setGraded] = useState(false)

  // --- Transkript holati (javob tekshirilgach so'raladi) ---
  const [transcriptStatus, setTranscriptStatus] = useState<TranscriptStatus>('none')
  const [transcript, setTranscript] = useState('')

  // --- Sinxronizatsiya ---
  const [sync, setSync] = useState<SyncState>(IDLE_SYNC)
  const syncAbort = useRef<AbortController | null>(null)

  // Sahifa yopilsa — ketayotgan yuklashni to'xtatamiz.
  useEffect(() => {
    return () => syncAbort.current?.abort()
  }, [])

  // --- Transkript: javob tekshirilgach so'raymiz ---
  //
  // Ikki holat bir xil yo'ldan ketadi:
  //   - `pending` — Whisper fonda ishlayapti, tayyor bo'lguncha so'rab turamiz
  //   - `ready`, lekin matn qo'lda yo'q — test ilgari ochilgan va transkript
  //     allaqachon bazada. Bunda matn BIRINCHI so'rovda keladi.
  //
  // Ikkalasi bitta effektda, chunki ajratsak "ready, matn bo'sh" holati
  // hech qachon so'ralmay qolardi va panel bo'sh ko'rinardi.
  useEffect(() => {
    if (!graded || exercise === null) return
    if (transcript !== '') return
    if (transcriptStatus !== 'pending' && transcriptStatus !== 'ready') return

    let cancelled = false
    let timer: ReturnType<typeof setTimeout> | undefined

    function poll() {
      void api.content
        .listeningTranscript(exercise!.test_id)
        .then((result) => {
          if (cancelled) return
          setTranscript(result.transcript)
          setTranscriptStatus(result.status)
          // Hali tayyor emas — birozdan keyin yana so'raymiz. Bu
          // `setInterval` emas: oldingi so'rov tugamaguncha yangisi
          // boshlanmaydi, ya'ni sekin serverda so'rovlar to'planib
          // qolmaydi.
          if (result.status === 'pending') timer = setTimeout(poll, 5000)
        })
        .catch(() => {
          // Vaqtinchalik tarmoq xatosi — jim o'tkazamiz va qayta
          // urinamiz: bir marta uzilish transkriptni yo'qotmasligi kerak.
          if (!cancelled) timer = setTimeout(poll, 5000)
        })
    }

    poll()

    return () => {
      cancelled = true
      if (timer !== undefined) clearTimeout(timer)
    }
  }, [graded, exercise, transcriptStatus, transcript])

  async function start() {
    const material = materials.state.kind === 'ready'
      ? materials.state.data.find((item) => item.url === selectedUrl)
      : undefined
    if (material === undefined) {
      setError('Avval testni tanlang.')
      return
    }

    setBusy(true)
    setError(null)
    try {
      const result = await api.content.listeningGenerate({
        url: material.url,
        // Katalogdagi raqamlar URL'dan ishonchliroq (slug'lar xato
        // yozilgan: `cambrige-20-...`, `cambridge-ielts-20-...`).
        book: material.book,
        test: material.test,
      })
      setExercise(result)
      setGraded(false)
      setTranscriptStatus(result.transcript_status)
      setTranscript('')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally {
      setBusy(false)
    }
  }

  /**
   * Transkript tayyorlashni boshlaydi (javob tekshirilgandan keyin).
   *
   * So'rovni bu yerda yubormaymiz: `pending` ga o'tish yuqoridagi
   * effektni ishga tushiradi va u birinchi so'rovni ham o'zi yuboradi.
   * Shu tarzda "kim so'rov yuboradi" savolining javobi bitta joyda
   * qoladi — aks holda tugma bosilganda ikki so'rov ketardi.
   */
  function requestTranscript() {
    setTranscript('')
    setTranscriptStatus('pending')
  }

  async function runSync(targetBook: number | null) {
    const controller = new AbortController()
    syncAbort.current = controller

    setSync({ ...IDLE_SYNC, running: true, message: 'Boshlanmoqda…' })

    try {
      const stream = streamListeningSync({
        // `limit: 4` — bitta kitob. `null` (hammasi) uchun 0 yuboramiz:
        // backendda `limit > 0` tekshiruvi bor, ya'ni 0 "cheksiz".
        limit: targetBook === null ? 0 : 4,
        book: targetBook,
        signal: controller.signal,
      })

      for await (const event of stream) {
        setSync((previous) => applySyncEvent(previous, event))
      }
    } catch (caught) {
      if (!controller.signal.aborted) {
        setSync((previous) => ({
          ...previous,
          running: false,
          message: caught instanceof Error ? caught.message : String(caught),
        }))
      } else {
        setSync((previous) => ({ ...previous, running: false, message: 'To\'xtatildi' }))
      }
    } finally {
      syncAbort.current = null
      // Yangi yuklangan testlar ro'yxatda "yuklangan" bo'lib ko'rinishi
      // uchun katalogni yangilaymiz.
      materials.reload()
    }
  }

  // ---------------------------------------------------------------------------
  //  Tanlash ekrani
  // ---------------------------------------------------------------------------

  if (exercise === null) {
    const setup = (
      <SetupPanel
        materials={materials.state.kind === 'ready' ? materials.state.data : []}
        loading={materials.state.kind === 'loading'}
        error={materials.state.kind === 'error' ? materials.state.message : null}
        book={book}
        selectedUrl={selectedUrl}
        busy={busy}
        busyLabel="Audio yuklanmoqda…"
        errorMessage={error}
        onBook={(value) => {
          setBook(value)
          setSelectedUrl('')
        }}
        onSelect={(material) => setSelectedUrl(material.url)}
        onStart={() => void start()}
        onReload={materials.reload}
      />
    )

    return (
      <div className="space-y-5">
        {setup}
        <SyncPanel
          state={sync}
          catalogSize={materials.state.kind === 'ready' ? materials.state.data.length : 0}
          selectedBook={book}
          onStart={(target) => void runSync(target)}
          onStop={() => syncAbort.current?.abort()}
        />
      </div>
    )
  }

  // ---------------------------------------------------------------------------
  //  Mashq ekrani
  // ---------------------------------------------------------------------------

  const sections: QuizSection[] | undefined =
    exercise.parts.length > 0
      ? exercise.parts.map((part) => ({
          title: `Part ${part.part}`,
          instruction: part.instruction,
          questions: part.questions,
        }))
      : undefined

  return (
    <div className="animate-rise space-y-5">
      {/* --- Sarlavha --- */}
      <Panel className="flex flex-wrap items-center gap-3 px-4 py-3">
        <span className="text-base">🎧</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-mist-50">
            Cambridge {exercise.book} · Listening Test {exercise.test_number}
          </p>
          <p className="truncate text-xs text-mist-500">
            {exercise.test === null
              ? "savollar yo'q · faqat audio"
              : `${exercise.test.questions.length} savol · ${exercise.parts.length} bo'lim`}
          </p>
        </div>
        {exercise.from_cache && <Chip tone="ok">keshdan</Chip>}
        {exercise.transcript_status === 'ready' && <Chip tone="neutral">transkript bor</Chip>}
        <button
          type="button"
          onClick={() => {
            setExercise(null)
            setError(null)
            setTranscript('')
            setTranscriptStatus('none')
          }}
          className="rounded-lg px-2 py-1 text-xs text-mist-500 transition
            hover:bg-mist-50/5 hover:text-mist-100"
        >
          Boshqa test
        </button>
      </Panel>

      {error !== null && (
        <ErrorBox message={error} onRetry={() => setError(null)} retryLabel="Yopish" />
      )}

      {exercise.audio_url === '' ? (
        <ErrorBox message="Audio yuklanmadi. Savollarni ko'rib chiqishingiz mumkin, lekin tinglash uchun internet kerak." />
      ) : (
        <AudioPlayer
          src={exercise.audio_url}
          title={`Cambridge ${exercise.book} — Test ${exercise.test_number}`}
        />
      )}

      {exercise.test === null ? (
        <Panel>
          <EmptyState
            icon={<IconSparkle className="size-5" />}
            title="Bu testda savollar yo'q — faqat audio"
            hint="Manba saytda Cambridge 1-14 kitoblarining savol qog'ozi yo'q. Tinglashni shu audio bilan mashq qiling, savolli testlarni esa 15-20 kitoblardan tanlang."
          />
        </Panel>
      ) : (
        <QuizCard
          payload={exercise.test}
          sections={sections}
          onGraded={() => setGraded(true)}
          hintContext={{ mode: 'listening' }}
        />
      )}

      {/*
        Savolsiz testda `graded` hech qachon `true` bo'lmaydi (baholaydigan
        savol yo'q), lekin transkript aynan shunday testda kerak: uni
        o'qib, tinglab tushunganini tekshirishdan boshqa yo'l yo'q.
      */}
      {(graded || exercise.test === null) && (
        <TranscriptPanel
          status={transcriptStatus}
          text={transcript}
          onRequest={requestTranscript}
          noQuiz={exercise.test === null}
        />
      )}
    </div>
  )
}

/* =============================================================================
 *  Sinxronizatsiya hodisalari
 * ========================================================================== */

function applySyncEvent(previous: SyncState, event: ListeningSyncEvent): SyncState {
  switch (event.status) {
    case 'start':
      return {
        ...previous,
        running: true,
        total: event.total ?? 0,
        attempted: 0,
        saved: 0,
        skipped: 0,
        message: 'Yuklanmoqda…',
      }
    case 'progress':
      return {
        ...previous,
        attempted: event.index ?? previous.attempted,
        saved: previous.saved + 1,
        message: `Cambridge ${event.book ?? '?'} · Test ${event.test ?? '?'} saqlandi`,
      }
    case 'skip':
      return {
        ...previous,
        attempted: event.index ?? previous.attempted,
        skipped: previous.skipped + 1,
        message: `Cambridge ${event.book ?? '?'} · Test ${event.test ?? '?'} o'tkazildi`,
      }
    case 'done':
      return {
        ...previous,
        running: false,
        attempted: previous.total,
        saved: event.saved ?? previous.saved,
        message: 'Tugadi',
      }
    case 'error':
      return { ...previous, running: false, message: event.message ?? 'Xato' }
    default:
      return previous
  }
}
