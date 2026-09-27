/**
 * API klienti.
 *
 * SPA ikkita muhitda ishlaydi va ikkalasida ham so'rovlar bir xil yo'l
 * bilan ketadi:
 *   - Ishlab chiqish: Vite dev serveri `/api` ni FastAPI'ga proksilaydi
 *     (vite.config.ts ga qarang)
 *   - Ishlab chiqarish: FastAPI SPA'ni ham, `/api` ni ham o'zi tarqatadi
 *
 * Shuning uchun bu yerda absolyut manzil YOZILMAYDI — nisbiy yo'l yetarli.
 */

/** Backend `GET /api/health` javobi (backend/main.py dagi `health()`). */
export interface HealthResponse {
  status: 'ok' | 'degraded'
  app: string
  version: string
  student_name: string
  ollama: {
    reachable: boolean
    model: string
    model_available: boolean
    available_models: string[]
    error: string | null
  }
  whisper: {
    loaded: boolean
    model: string
    device: string
  }
  database: {
    connected: boolean
    error: string | null
  }
}

/** Xato javobini o'qish uchun yordamchi (FastAPI `detail` maydonini beradi). */
async function readError(response: Response): Promise<string> {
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

async function get<T>(path: string): Promise<T> {
  const response = await fetch(path, {
    headers: { Accept: 'application/json' },
  })

  if (!response.ok) {
    throw new Error(await readError(response))
  }

  return (await response.json()) as T
}

export const api = {
  health: () => get<HealthResponse>('/api/health'),
}
