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

import { MascotBubble } from '../../components/mascot/Mascot.tsx'
import { useState } from 'react'

import {
  api,
  type ListeningGenerateResponse,
  type ListeningMaterialOut,
} from '../../api/client.ts'

import {
  IconSparkle,
} from '../../components/icons.tsx'
import {
  Button,
  Chip,
  ErrorBox,
  Field,
  Panel,
  SectionTitle,
  FIELD_CLASS,
} from '../../components/ui.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { ListeningWorkspace } from './ListeningWorkspace.tsx'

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
        <MascotBubble mood="listen" size={64} className="mb-5"><p className="font-semibold">Quloqchinni taqing! Audio imtihonda bir marta eshittiriladi, savollarni oldindan oʼqib oling.</p></MascotBubble>
        <SectionTitle
          title="IELTS Listening"
          subtitle="Cambridge kitobidan test tanlang. IELTS savol qog‘ozi bilan mashq qiling, yakunda transcript va audio orqali javoblarni tahlil qiling."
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
            <select
              value={String(book)}
              disabled={busy || loading}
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
            {!loading && bookTests.length === 0 ? (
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
            loading={busy && !selected?.cached}
            disabled={selected === undefined || busy}
            onClick={onStart}
            className="w-full sm:w-auto"
          >
            {!busy && <IconSparkle className="size-4" />}
            {busy ? (selected?.cached ? 'Ochilmoqda…' : busyLabel) : 'Mashqni boshlash'}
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

export function ListeningPage() {
  const materials = useAsync(() => api.content.listeningMaterials(), [])

  const [book, setBook] = useState(20)
  const [selectedUrl, setSelectedUrl] = useState('')
  const [exercise, setExercise] = useState<ListeningGenerateResponse | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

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
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally {
      setBusy(false)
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

    return setup
  }

  // ---------------------------------------------------------------------------
  //  Mashq ekrani
  // ---------------------------------------------------------------------------

  return <ListeningWorkspace key={exercise.attempt_id || exercise.test_id} exercise={exercise} onClose={() => { setExercise(null); setError(null) }} />

}
