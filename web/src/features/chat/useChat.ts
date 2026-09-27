/**
 * Suhbat holati — oqimni boshqaradi va javobni bo'laklarga yig'adi.
 *
 * =============================================================================
 *  TARIX YUBORILMAYDI
 * =============================================================================
 * Faqat OXIRGI foydalanuvchi xabari yuboriladi. Suhbat tarixini backend
 * bazadan o'zi yuklaydi (`ChatRequest` izohiga qarang) — `conversation_id`
 * shu uchun kerak. Ya'ni bu yerda tarixni har so'rovda qayta yuborish
 * kerak emas va u keraksiz trafik bo'lardi.
 *
 * =============================================================================
 *  JAVOB — BO'LAKLAR RO'YXATI, BITTA MATN EMAS
 * =============================================================================
 * Model javobi aralash bo'ladi: matn, keyin dars kartochkasi, keyin
 * yana matn, keyin test. Agar hammasini bitta matn maydoniga yig'sak,
 * tartib yo'qoladi va o'quvchi savolni darsdan OLDIN ko'rib qolardi.
 * Shuning uchun har bir bo'lak kelgan tartibda saqlanadi.
 */

import { useCallback, useEffect, useRef, useState } from 'react'

import { streamChat, type ChatMode, type LessonPayload, type TestPayload } from '../../api/stream.ts'

/** Assistent javobining bir bo'lagi. */
export type ChatPart =
  | { kind: 'text'; text: string }
  | { kind: 'test'; payload: TestPayload }
  | { kind: 'lesson'; payload: LessonPayload }

export interface ChatTurn {
  /** Barqaror kalit (React uchun) — indeks emas, chunki ro'yxat o'sadi. */
  id: number
  role: 'user' | 'assistant'
  parts: ChatPart[]
  /** Javob hali kelmoqda (indikator shu bilan ko'rsatiladi). */
  streaming: boolean
  error: string | null
}

/** Bo'laklar ro'yxatidan butun matnni yig'adi (TTS va nusxalash uchun). */
export function turnText(turn: ChatTurn): string {
  return turn.parts
    .filter((part): part is { kind: 'text'; text: string } => part.kind === 'text')
    .map((part) => part.text)
    .join('')
}

export interface UseChatResult {
  turns: ChatTurn[]
  busy: boolean
  conversationId: number | null
  send: (text: string) => Promise<void>
  stop: () => void
  /** Suhbatni tozalaydi (yangi suhbat boshlanadi). */
  reset: () => void
}

export function useChat({
  mode = 'chat',
  extraContext = null,
}: {
  mode?: ChatMode
  /** Reading matni kabi qo'shimcha kontekst (o'zgarsa, keyingi so'rovda ishlatiladi). */
  extraContext?: string | null
} = {}): UseChatResult {
  const [turns, setTurns] = useState<ChatTurn[]>([])
  const [busy, setBusy] = useState(false)
  const [conversationId, setConversationId] = useState<number | null>(null)

  const abort = useRef<AbortController | null>(null)
  // Turn ID'lari uchun hisoblagich: `Date.now()` emas, chunki bir
  // millisekundda ikki turn yaratilishi mumkin va kalitlar to'qnashardi.
  const nextId = useRef(1)

  // Komponent yo'qolganda oqimni to'xtatamiz — aks holda javob kelishda
  // davom etadi va allaqachon yo'q bo'lgan holatga yozishga urinadi.
  useEffect(() => () => abort.current?.abort(), [])

  /** Bitta assistant turnini yangilash (funksional yangilash). */
  const updateTurn = useCallback(
    (id: number, update: (turn: ChatTurn) => ChatTurn) => {
      setTurns((previous) =>
        previous.map((turn) => (turn.id === id ? update(turn) : turn)),
      )
    },
    [],
  )

  const stop = useCallback(() => {
    abort.current?.abort()
    abort.current = null
    setBusy(false)
    setTurns((previous) =>
      previous.map((turn) => (turn.streaming ? { ...turn, streaming: false } : turn)),
    )
  }, [])

  const reset = useCallback(() => {
    stop()
    setTurns([])
    setConversationId(null)
  }, [stop])

  const send = useCallback(
    async (text: string) => {
      const trimmed = text.trim()
      if (trimmed === '' || busy) return

      const userId = nextId.current++
      const assistantId = nextId.current++

      setTurns((previous) => [
        ...previous,
        { id: userId, role: 'user', parts: [{ kind: 'text', text: trimmed }], streaming: false, error: null },
        { id: assistantId, role: 'assistant', parts: [], streaming: true, error: null },
      ])
      setBusy(true)

      const controller = new AbortController()
      abort.current = controller

      try {
        for await (const event of streamChat({
          messages: [{ role: 'user', content: trimmed }],
          conversationId,
          mode,
          extraContext,
          signal: controller.signal,
        })) {
          switch (event.type) {
            case 'start':
              setConversationId(event.conversation_id)
              break

            case 'text':
              updateTurn(assistantId, (turn) => ({
                ...turn,
                parts: appendText(turn.parts, event.delta),
              }))
              break

            case 'test':
              updateTurn(assistantId, (turn) => ({
                ...turn,
                parts: [...turn.parts, { kind: 'test', payload: event.data }],
              }))
              break

            case 'lesson':
              updateTurn(assistantId, (turn) => ({
                ...turn,
                parts: [...turn.parts, { kind: 'lesson', payload: event.data }],
              }))
              break

            case 'error':
              updateTurn(assistantId, (turn) => ({
                ...turn,
                error: event.message,
                streaming: false,
              }))
              break

            case 'done':
              // `done` — oqimning yakuni. Matn bo'laklari allaqachon
              // yig'ilgan, shuning uchun bu yerda faqat indikatorni
              // o'chiramiz.
              updateTurn(assistantId, (turn) => ({ ...turn, streaming: false }))
              break
          }
        }
      } catch (caught) {
        // Abort — xato emas, foydalanuvchi o'zi to'xtatgan.
        const aborted = caught instanceof DOMException && caught.name === 'AbortError'
        if (!aborted) {
          updateTurn(assistantId, (turn) => ({
            ...turn,
            error: caught instanceof Error ? caught.message : String(caught),
            streaming: false,
          }))
        }
      } finally {
        abort.current = null
        setBusy(false)
        // Bo'sh javob (masalan, faqat xato) "yozayapti" bo'lib qolmasin.
        updateTurn(assistantId, (turn) => ({ ...turn, streaming: false }))
      }
    },
    [busy, conversationId, mode, extraContext, updateTurn],
  )

  return { turns, busy, conversationId, send, stop, reset }
}

/**
 * Matn bo'lagini qo'shadi.
 *
 * Oxirgi bo'lak matn bo'lsa — unga QO'SHILADI (har bir harf uchun yangi
 * bo'lak yaratish ro'yxatni minglab elementga aylantirardi). Aks holda
 * yangi bo'lak ochiladi.
 */
function appendText(parts: ChatPart[], delta: string): ChatPart[] {
  const last = parts.at(-1)
  if (last !== undefined && last.kind === 'text') {
    return [...parts.slice(0, -1), { kind: 'text', text: last.text + delta }]
  }
  return [...parts, { kind: 'text', text: delta }]
}
