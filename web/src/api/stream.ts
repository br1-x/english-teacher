import { authFetch } from './auth-fetch.ts'
/**
 * Chat oqimi (NDJSON) — `POST /api/ai/chat/stream` bilan ishlash.
 *
 * Nega `EventSource` emas? `EventSource` faqat GET so'rov yuboradi,
 * bizga esa POST va tana (suhbat tarixi) kerak. Shuning uchun `fetch` +
 * `response.body.getReader()` ishlatamiz.
 *
 * =============================================================================
 *  ENG NOZIK JOY: QATOR Bo'LAKLARGA BO'LINIB QOLISHI
 * =============================================================================
 * `reader.read()` TCP bo'lagini qaytaradi, NDJSON qatorini emas. Bitta
 * qator ikki bo'lak orasida bo'linib qolishi odatiy hol:
 *
 *     chunk 1: {"type":"text","delta":"Salom
 *     chunk 2:  dunyo"}\n{"type":"done"...
 *
 * Shuning uchun har bo'lakni TO'G'RIDAN-TO'G'RI parse qilib bo'lmaydi.
 * Oxirgi to'liq bo'lmagan qatorni buferda ushlab turamiz va keyingi
 * bo'lak bilan birlashtiramiz. Bu — serverdagi `MarkerStreamParser`
 * hal qiladigan muammoning AYNAN o'zi, faqat boshqa qatlamda.
 */

/** Modelning test JSON'i (`[[TEST]]` bloki) — `crud.save_test_result` shakli. */
export interface QuizQuestion {
  id: number | string
  kind: string
  prompt: string
  options?: string[]
  items?: { id: string; text: string }[]
  targets?: { id: string; label: string }[]
  answer: unknown
  explanation_uz?: string
  error_category?: string
}

export interface TestPayload {
  type?: string
  title?: string
  skill?: string
  difficulty?: string
  questions: QuizQuestion[]
}

/** Dars bloki (`[[LESSON]]`) — "Dars o'tadigan joy" kartochkasi. */
export interface LessonExample {
  en: string
  uz?: string
  note_uz?: string
}

export interface LessonPayload {
  type?: string
  topic?: string
  skill?: string
  hook_uz?: string
  rule_uz: string
  examples?: LessonExample[]
  recall?: {
    title?: string
    questions: QuizQuestion[]
  } | null
  mnemonic_uz?: string
  pitfall_uz?: string
}

/**
 * Oqimdan keladigan hodisalar — diskriminatsiyalangan birlashma.
 *
 * `switch (event.type)` yozsangiz TypeScript `data` maydonini
 * avtomatik toraytiradi, ya'ni `event.data.questions` faqat `test`
 * shoxobchasida mavjud bo'ladi.
 */
export type ChatEvent =
  | { type: 'start'; model: string; conversation_id: number }
  | { type: 'text'; delta: string }
  | { type: 'test'; data: TestPayload }
  | { type: 'lesson'; data: LessonPayload }
  | {
      type: 'done'
      text: string
      message_id: number | null
      has_test: boolean
      has_lesson?: boolean
    }
  | { type: 'error'; message: string }

export interface ChatMessageInput {
  role: 'user' | 'assistant'
  content: string
}

/**
 * Suhbat rejimi — backend `ChatRequest.mode` bilan bir xil.
 * `reading` rejimida `extraContext` (matn) majburiy bo'ladi.
 */
export type ChatMode =
  | 'chat'
  | 'reading'
  | 'listening'
  | 'vocabulary'
  | 'test'

export interface StreamChatOptions {
  /**
   * Xabarlar ro'yxati.
   *
   * DIQQAT: backend tarixni BAZADAN yuklaydi va bu ro'yxatdan faqat
   * OXIRGI `user` xabarini oladi (`ChatRequest` izohiga qarang). Ya'ni
   * butun tarixni yuborish shart emas — uni `conversationId` ta'minlaydi.
   */
  messages: ChatMessageInput[]
  /** Mavjud suhbatni davom ettirish uchun. */
  conversationId?: number | null
  mode?: ChatMode
  /** Reading matni kabi qo'shimcha kontekst. */
  extraContext?: string | null
  temperature?: number
  numPredict?: number
  /** Oqimni to'xtatish (komponent yo'qolganda chaqiriladi). */
  signal?: AbortSignal
}

/**
 * NDJSON javobini qatorlarga ajratib beradi.
 *
 * Butun ilova uchun YAGONA joy: yuqoridagi "bo'laklarga bo'linish"
 * muammosi har bir oqim uchun bir xil hal qilinishi kerak. Ikkinchi
 * nusxa yozilsa, unda bu buferlash unutilishi va xato faqat sekin
 * tarmoqda ko'rinishi mumkin edi.
 */
async function* readNdjson<T>(
  response: Response,
  parse: (line: string) => T | null,
): AsyncGenerator<T, void, undefined> {
  if (!response.ok) {
    throw new Error(await readErrorMessage(response))
  }
  if (!response.body) {
    throw new Error('Server javob tanasisiz qaytdi (streaming qo\'llanmaydi).')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  // Oxirgi TO'LIQ bo'lmagan qator shu yerda turadi.
  let buffer = ''

  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break

      buffer += decoder.decode(value, { stream: true })

      // Qatorlar `\n` bilan ajratilgan. Oxirgi element — hali
      // tugallanmagan bo'lak, uni buferda qoldiramiz.
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''

      for (const line of lines) {
        const event = parse(line)
        if (event) yield event
      }
    }

    // Oqim tugadi: dekoderda va buferda qolganini chiqaramiz.
    buffer += decoder.decode()
    const tail = parse(buffer)
    if (tail) yield tail
  } finally {
    // O'qishni to'xtatgan bo'lsak (abort), ulanishni bo'shatamiz.
    reader.cancel().catch(() => undefined)
  }
}

/**
 * Bitta NDJSON qatorini obyektga aylantiradi.
 *
 * Bo'sh qator va buzuq JSON JIM o'tkazib yuboriladi: bitta yaroqsiz
 * qator butun javobni yo'q qilmasligi kerak. Lekin buzuq qator
 * `console.warn` qilinadi — aks holda muammo ko'rinmay qolardi.
 */
function parseLine<T>(line: string): T | null {
  const trimmed = line.trim()
  if (!trimmed) return null

  try {
    return JSON.parse(trimmed) as T
  } catch {
    console.warn('NDJSON qatorini parse qilib bo\'lmadi:', trimmed.slice(0, 200))
    return null
  }
}

/** NDJSON POST qiladi va tayyor `Response` ni qaytaradi. */
async function postNdjson(
  url: string,
  body: unknown,
  signal?: AbortSignal,
): Promise<Response> {
  return authFetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/x-ndjson',
    },
    body: JSON.stringify(body),
    signal,
  })
}

/**
 * Chat oqimini ochadi va hodisalarni KETMA-KET qaytaradi.
 *
 * Async generator: `for await (const event of streamChat(...))`.
 * Xato (tarmoq uzilishi, 503) `throw` qilinadi — oqim ichidagi xatolar
 * esa `{type:'error'}` hodisasi bo'lib keladi (server sarlavhalarni
 * allaqachon yuborgan bo'ladi va HTTP kodini o'zgartira olmaydi).
 */
export async function* streamChat(
  options: StreamChatOptions,
): AsyncGenerator<ChatEvent, void, undefined> {
  const response = await postNdjson(
    '/api/ai/chat/stream',
    {
      messages: options.messages,
      conversation_id: options.conversationId ?? null,
      mode: options.mode ?? 'chat',
      extra_context: options.extraContext ?? null,
      ...(options.temperature !== undefined && { temperature: options.temperature }),
      ...(options.numPredict !== undefined && { num_predict: options.numPredict }),
    },
    options.signal,
  )

  yield* readNdjson<ChatEvent>(response, parseLine)
}

/* =============================================================================
 *  Listening sinxronizatsiyasi (`POST /api/content/listening/sync`)
 * ========================================================================== */

/** Oqimdagi bitta hodisa — `routers/content.py` `listening_sync()` bilan mos. */
export interface ListeningSyncEvent {
  status: 'start' | 'progress' | 'skip' | 'done' | 'error'
  total?: number
  index?: number
  book?: number
  test?: number
  title?: string
  questions?: number
  audio?: boolean
  saved?: number
  message?: string
}

export interface ListeningSyncOptions {
  /** Bitta chaqiruvda nechta test (standart 4 = bitta kitob). */
  limit?: number
  /** Faqat shu kitob. */
  book?: number | null
  forceRefresh?: boolean
  signal?: AbortSignal
}

/**
 * Testlarni oldindan yuklaydi va jarayonni oqim sifatida beradi.
 *
 * `0` — "hammasi": backendda `limit > 0` tekshiruvi bor, shuning uchun
 * 0 yuborilsa butun katalog (80 test) ketadi.
 *
 * DIQQAT: bu SEKIN — har bir test o'z MP3 sini yuklaydi (30 MB gacha).
 * Transkript bu yerda yozilmaydi (Whisper bir test uchun bir necha
 * daqiqa), u test ochilganda alohida so'raladi.
 */
export async function* streamListeningSync(
  options: ListeningSyncOptions = {},
): AsyncGenerator<ListeningSyncEvent, void, undefined> {
  const params = new URLSearchParams()
  if (options.limit !== undefined) params.set('limit', String(options.limit))
  if (options.book !== undefined && options.book !== null) {
    params.set('book', String(options.book))
  }
  if (options.forceRefresh) params.set('force_refresh', 'true')

  const query = params.toString()
  const response = await postNdjson(
    `/api/content/listening/sync${query ? `?${query}` : ''}`,
    {},
    options.signal,
  )

  yield* readNdjson<ListeningSyncEvent>(response, parseLine)
}

/** FastAPI `detail` maydonini o'qish (xato matni uchun). */
async function readErrorMessage(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json()
    if (
      body !== null &&
      typeof body === 'object' &&
      'detail' in body &&
      typeof body.detail === 'string'
    ) {
      return body.detail
    }
  } catch {
    // JSON emas — umumiy xabarga tushamiz.
  }
  return `${response.status} ${response.statusText}`
}
