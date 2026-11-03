/**
 * Ovozli suhbat — `/ws/voice` kanali bilan ishlash.
 *
 * =============================================================================
 *  NEGA WEB SOCKET, NEGA REST EMAS
 * =============================================================================
 * REST yo'lida har bir almashuv uchta so'rov: yuklash (STT), so'rash (LLM),
 * yuklab olish (TTS). Bu yerda bitta ochiq kanal bor va undan hammasi
 * oqadi: mikrofon bo'laklari, model matni, sintez qilingan ovoz.
 *
 * =============================================================================
 *  IKKI XIL KADr: JSON VA IKKILIK
 * =============================================================================
 * Bitta soketdan ikki xil ma'lumot keladi:
 *   - MATN kadrlari  — JSON hodisalar (`final`, `text`, `audio_start`, ...)
 *   - IKKILIK kadrlar — MP3 bo'laklari (`audio_start` va `audio_end`
 *     orasida keladi)
 *
 * Ikkilik bo'laklar `Blob` ko'rinishida keladi va ularni `arrayBuffer()`
 * ASINXRON o'qiydi. Shu sababli hamma ikkilik ishlov bitta `pending`
 * zanjiri orqali ketadi — aks holda sekin o'qilgan bo'lak `audio_end`
 * dan KEYIN yetib kelib, ovozning bir qismi yo'qolardi.
 *
 * =============================================================================
 *  NAVBAT BILAN IJRO
 * =============================================================================
 * Server har bir gapni ALOHIDA MP3 qilib yuboradi (gap-darajasida sintez —
 * birinchi gapni qolganini kutmasdan eshitish uchun). Bu bo'laklar
 * bir vaqtda ijro etilsa, gaplar ustma-ust tushardi. Shuning uchun ular
 * navbatga qo'yiladi va biri tugagach keyingisi boshlanadi.
 *
 * =============================================================================
 *  BARGE-IN
 * =============================================================================
 * O'quvchi AI gapirib turganda gapira boshlasa — joriy javob to'xtaydi
 * (serverda ham, brauzerda ham). Bu "barge-in" deb ataladi va jonli
 * suhbatning asosiy sharti: odam suhbatdoshini to'xtata olishi kerak.
 */

import { useCallback, useEffect, useRef, useState } from 'react'

import type { TestPayload } from '../../api/stream.ts'

/** Suhbat kanali holati. */
export type VoiceStatus =
  | 'idle'
  | 'connecting'
  | 'ready'
  | 'recording'
  | 'thinking'
  | 'speaking'
  | 'error'

/** Bitta navbat (o'quvchi yoki AI). */
export interface VoiceTurn {
  id: number
  role: 'user' | 'assistant'
  text: string
  /** Javob hali kelmoqda / transkript hali tayyor emas. */
  streaming: boolean
  /** Whisper ishonch darajasi (0..1) — faqat ovozli o'quvchi navbatida. */
  confidence: number | null
  /** Model test bersa — shu yerda (QuizCard chizadi). */
  test: TestPayload | null
  error: string | null
}

export interface UseVoiceSessionResult {
  status: VoiceStatus
  turns: VoiceTurn[]
  conversationId: number | null
  error: string | null
  /** Mikrofon signal darajasi ko'rsatkichi uchun (yozib olish paytida). */
  analyser: AnalyserNode | null
  /** Ovoz yozishni boshlaydi (ruxsat so'raladi). */
  startRecording: () => Promise<void>
  /** Yozishni to'xtatadi va gapni serverga yuboradi. */
  stopRecording: () => void
  /** Yozilgan matnni yuboradi (mikrofon ishlamasa — zaxira yo'l). */
  sendText: (text: string) => void
  /** Joriy javobni to'xtatadi (barge-in tugmasi). */
  interrupt: () => void
  /** Xatoni tozalash. */
  clearError: () => void
}

/** `MediaRecorder` qo'llab-quvvatlaydigan birinchi mime turi. */
function pickMimeType(): string {
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/ogg;codecs=opus',
    'audio/mp4',
  ]
  for (const candidate of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(candidate)) {
      return candidate
    }
  }
  return ''
}

export function useVoiceSession({
  mode = 'speaking',
}: { mode?: string } = {}): UseVoiceSessionResult {
  const [status, setStatus] = useState<VoiceStatus>('idle')
  const [turns, setTurns] = useState<VoiceTurn[]>([])
  const [conversationId, setConversationId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null)

  const socket = useRef<WebSocket | null>(null)
  const recorder = useRef<MediaRecorder | null>(null)
  const micStream = useRef<MediaStream | null>(null)
  const audioContext = useRef<AudioContext | null>(null)

  /** Joriy gapning MP3 bo'laklari (audio_start..audio_end orasida). */
  const chunks = useRef<ArrayBuffer[]>([])
  /** Ikkilik ishlov zanjiri — tartib saqlanishi uchun. */
  const pending = useRef<Promise<void>>(Promise.resolve())

  /** Ijro navbati (blob URL'lar). */
  const queue = useRef<string[]>([])
  const playing = useRef(false)
  const current = useRef<HTMLAudioElement | null>(null)

  const nextId = useRef(1)
  /** Joriy assistant navbatining id'si (bo'laklar shunga qo'shiladi). */
  const assistantId = useRef<number | null>(null)

  /** Komponent yo'q bo'lgandan keyin holat yangilanmasin. */
  const alive = useRef(true)

  // ===================================================================
  //  Yordamchilar
  // ===================================================================

  const updateTurn = useCallback((id: number, update: (turn: VoiceTurn) => VoiceTurn) => {
    if (!alive.current) return
    setTurns((previous) => previous.map((turn) => (turn.id === id ? update(turn) : turn)))
  }, [])

  const stopAudio = useCallback(() => {
    if (current.current !== null) {
      current.current.pause()
      current.current = null
    }
    for (const url of queue.current) URL.revokeObjectURL(url)
    queue.current = []
    playing.current = false
  }, [])

  /** Navbatdagi bo'lakni ijro etadi; navbat bo'shasa holat yangilanadi. */
  const playNext = useCallback(() => {
    const url = queue.current.shift()
    if (url === undefined) {
      playing.current = false
      // Ovoz tugadi, lekin javob hali yozilayotgan bo'lishi mumkin —
      // u holda `thinking` ga qaytamiz, `ready` ga emas.
      setStatus((value) =>
        value !== 'speaking' ? value : assistantId.current !== null ? 'thinking' : 'ready',
      )
      return
    }

    playing.current = true
    setStatus('speaking')

    const element = new Audio(url)
    current.current = element

    const advance = () => {
      URL.revokeObjectURL(url)
      if (current.current === element) current.current = null
      playNext()
    }

    element.addEventListener('ended', advance)
    element.addEventListener('error', advance)

    void element.play().catch((caught: unknown) => {
      setError(
        caught instanceof Error
          ? `Ovozni ijro etib bo'lmadi: ${caught.message}`
          : "Ovozni ijro etib bo'lmadi.",
      )
      advance()
    })
  }, [])

  /** Tayyor MP3 bo'lakni navbatga qo'yadi. */
  const enqueue = useCallback(
    (blob: Blob) => {
      const url = URL.createObjectURL(blob)
      queue.current.push(url)
      if (!playing.current) playNext()
    },
    [playNext],
  )

  /** Joriy assistant navbatini ochadi (bo'lmasa) va id'sini qaytaradi. */
  const ensureAssistant = useCallback(() => {
    if (assistantId.current !== null) return assistantId.current
    const id = nextId.current++
    assistantId.current = id
    setTurns((previous) => [
      ...previous,
      {
        id,
        role: 'assistant',
        text: '',
        streaming: true,
        confidence: null,
        test: null,
        error: null,
      },
    ])
    return id
  }, [])

  // ===================================================================
  //  Hodisalarni qayta ishlash
  // ===================================================================

  const handleEvent = useCallback(
    (event: Record<string, unknown>) => {
      const kind = event.type

      switch (kind) {
        case 'ready': {
          if (typeof event.conversation_id === 'number') {
            setConversationId(event.conversation_id)
          }
          setStatus('ready')
          break
        }

        case 'final': {
          // Whisper transkripti tayyor — o'quvchi navbatini to'ldiramiz.
          const text = typeof event.text === 'string' ? event.text : ''
          const confidence =
            typeof event.confidence === 'number' ? event.confidence : null
          setTurns((previous) => {
            const last = previous.at(-1)
            if (last === undefined || last.role !== 'user') return previous
            return [
              ...previous.slice(0, -1),
              { ...last, text, streaming: false, confidence },
            ]
          })
          break
        }

        case 'text': {
          const delta = typeof event.delta === 'string' ? event.delta : ''
          if (delta === '') break
          const id = ensureAssistant()
          updateTurn(id, (turn) => ({ ...turn, text: turn.text + delta }))
          // Ovoz hali kelmagan bo'lsa — "o'ylayapti" holati.
          setStatus((value) => (value === 'speaking' ? value : 'thinking'))
          break
        }

        case 'test': {
          const payload = event.payload as TestPayload | undefined
          if (payload === undefined) break
          const id = ensureAssistant()
          updateTurn(id, (turn) => ({ ...turn, test: payload }))
          setStatus((value) => (value === 'speaking' ? value : 'thinking'))
          break
        }

        case 'audio_start': {
          ensureAssistant()
          // Gapning bo'laklari shu yerdan boshlanadi.
          chunks.current = []
          break
        }

        case 'audio_end': {
          // Ikkilik zanjir tugagach blobga yig'amiz — tartib kafolatlanadi.
          pending.current = pending.current.then(() => {
            if (chunks.current.length === 0) return
            const blob = new Blob(chunks.current, { type: 'audio/mpeg' })
            chunks.current = []
            if (alive.current) enqueue(blob)
          })
          break
        }

        case 'done': {
          const id = assistantId.current
          assistantId.current = null
          if (id !== null) {
            updateTurn(id, (turn) => ({ ...turn, streaming: false }))
          }
          // Javob tugadi: agar navbatda ovoz qolmagan bo'lsa — `ready`.
          if (!playing.current) setStatus('ready')
          break
        }

        case 'error': {
          const detail =
            typeof event.detail === 'string' ? event.detail : "Noma'lum xato."
          setError(detail)
          const id = assistantId.current
          if (id !== null) {
            updateTurn(id, (turn) => ({ ...turn, streaming: false, error: detail }))
            assistantId.current = null
          }
          setStatus('ready')
          break
        }

        default:
          // `pong` va kelajakdagi hodisalar — e'tiborsiz qoldiriladi.
          break
      }
    },
    [ensureAssistant, enqueue, updateTurn],
  )

  // ===================================================================
  //  Ulanish
  // ===================================================================

  const connect = useCallback((): WebSocket => {
    const existing = socket.current
    if (existing !== null && existing.readyState <= WebSocket.OPEN) return existing

    setStatus('connecting')
    setError(null)

    // Protokol va host `window.location` dan olinadi: dev rejimida Vite
    // `/ws` ni proksilaydi, ishlab chiqarishda esa hammasi bir domenda.
    const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws'
    const url = `${scheme}://${window.location.host}/ws/voice?mode=${encodeURIComponent(mode)}`
    const ws = new WebSocket(url)
    ws.binaryType = 'blob'

    ws.onmessage = (message: MessageEvent) => {
      // --- Ikkilik kadr: MP3 bo'lagi ---
      if (typeof message.data !== 'string') {
        const blob = message.data as Blob
        pending.current = pending.current.then(async () => {
          try {
            const buffer = await blob.arrayBuffer()
            chunks.current.push(buffer)
          } catch {
            // O'qilmagan bo'lak — qolganini yo'qotmaymiz, shunchaki
            // e'tiborsiz qoldiramiz.
          }
        })
        return
      }

      // --- Matn kadri: JSON hodisa ---
      try {
        const parsed: unknown = JSON.parse(message.data)
        if (typeof parsed === 'object' && parsed !== null) {
          handleEvent(parsed as Record<string, unknown>)
        }
      } catch {
        setError("Serverdan tushunarsiz javob keldi.")
      }
    }

    ws.onerror = () => {
      // `onerror` tafsilot bermaydi — sabab `onclose` da aniqlanadi.
      setError("Ovozli kanalga ulanib bo'lmadi.")
    }

    ws.onclose = () => {
      socket.current = null
      if (!alive.current) return
      stopAudio()
      setStatus((value) => (value === 'error' ? value : 'idle'))
      setAnalyser(null)
    }

    socket.current = ws
    return ws
  }, [handleEvent, mode, stopAudio])

  // ===================================================================
  //  Mikrofon
  // ===================================================================

  const startRecording = useCallback(async () => {
    if (status === 'recording') return

    const ws = connect()

    // Yozishdan oldin joriy javobni to'xtatamiz — barge-in.
    stopAudio()
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'interrupt' }))
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      })
      micStream.current = stream

      // Signal darajasi ko'rsatkichi uchun (mikrofon ishlayotganini
      // ko'rsatadi — "yozilyaptimi?" degan savol tug'ilmasin).
      const context = new AudioContext()
      const source = context.createMediaStreamSource(stream)
      const node = context.createAnalyser()
      node.fftSize = 512
      source.connect(node)
      audioContext.current = context
      setAnalyser(node)

      const mimeType = pickMimeType()
      const media = mimeType === '' ? new MediaRecorder(stream) : new MediaRecorder(stream, { mimeType })
      recorder.current = media

      media.ondataavailable = (event: BlobEvent) => {
        if (event.data.size === 0) return
        const target = socket.current
        if (target !== null && target.readyState === WebSocket.OPEN) {
          target.send(event.data)
        }
      }

      // `audio_start` bo'laklardan OLDIN ketishi shart — server mime
      // turini shundan bilib, vaqtinchalik fayl kengaytmasini tanlaydi.
      const waitForOpen = () =>
        new Promise<void>((resolve) => {
          if (ws.readyState === WebSocket.OPEN) {
            resolve()
            return
          }
          const onOpen = () => {
            ws.removeEventListener('open', onOpen)
            resolve()
          }
          ws.addEventListener('open', onOpen)
        })

      await waitForOpen()

      // Navbatdagi o'quvchi javobi uchun joy ochamiz.
      const userId = nextId.current++
      setTurns((previous) => [
        ...previous,
        {
          id: userId,
          role: 'user',
          text: '',
          streaming: true,
          confidence: null,
          test: null,
          error: null,
        },
      ])

      ws.send(
        JSON.stringify({ type: 'audio_start', mime: media.mimeType || 'audio/webm' }),
      )
      // 250 ms bo'laklar: deyarli jonli oqim, lekin kadrlar juda mayda
      // bo'lib ketmaydi.
      media.start(250)
      setStatus('recording')
    } catch (caught) {
      // Mikrofon ruxsati berilmagan yoki qurilma yo'q.
      const message =
        caught instanceof Error ? caught.message : String(caught)
      setError(`Mikrofonni ochib bo'lmadi: ${message}`)
      setStatus('error')
    }
  }, [connect, status, stopAudio])

  const stopRecording = useCallback(() => {
    const media = recorder.current
    recorder.current = null

    if (media !== null && media.state !== 'inactive') {
      media.stop()
    }

    const ws = socket.current
    if (ws !== null && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'audio_end' }))
    }

    // Mikrofonni bo'shatamiz — aks holda brauzerda "yozib olinmoqda"
    // belgisi yonib turadi va batareya ketadi.
    micStream.current?.getTracks().forEach((track) => track.stop())
    micStream.current = null

    void audioContext.current?.close()
    audioContext.current = null
    setAnalyser(null)
    setStatus('thinking')
  }, [])

  const sendText = useCallback(
    (text: string) => {
      const trimmed = text.trim()
      if (trimmed === '') return
      const ws = connect()

      const userId = nextId.current++
      setTurns((previous) => [
        ...previous,
        {
          id: userId,
          role: 'user',
          text: trimmed,
          streaming: false,
          confidence: null,
          test: null,
          error: null,
        },
      ])

      stopAudio()
      const send = () => ws.send(JSON.stringify({ type: 'text', text: trimmed }))
      if (ws.readyState === WebSocket.OPEN) send()
      else ws.addEventListener('open', send, { once: true })

      setStatus('thinking')
    },
    [connect, stopAudio],
  )

  const interrupt = useCallback(() => {
    stopAudio()
    const ws = socket.current
    if (ws !== null && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'interrupt' }))
    }
    setStatus('ready')
  }, [stopAudio])

  // ===================================================================
  //  Tozalash
  // ===================================================================

  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
      if (recorder.current !== null && recorder.current.state !== 'inactive') {
        recorder.current.stop()
      }
      micStream.current?.getTracks().forEach((track) => track.stop())
      void audioContext.current?.close()
      socket.current?.close()
      socket.current = null
      for (const url of queue.current) URL.revokeObjectURL(url)
      queue.current = []
    }
  }, [])

  return {
    status,
    turns,
    conversationId,
    error,
    analyser,
    startRecording,
    stopRecording,
    sendText,
    interrupt,
    clearError: () => setError(null),
  }
}
