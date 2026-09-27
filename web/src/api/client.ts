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

import type { TestPayload } from './stream.ts'

/* =============================================================================
 *  Turlar (backend sxemalariga mos — `backend/schemas.py`)
 * ========================================================================== */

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

/** `GET /api/onboarding/status` — onboarding ekranini ko'rsatish kerakmi. */
export interface OnboardingStatus {
  completed: boolean
  completed_at: string | null
  name: string
  target_band: number
  estimated_band: number
  /** CEFR: A2 | B1 | B2 | C1 */
  level: string
  daily_study_minutes: number
  /** ISO sana (`YYYY-MM-DD`) yoki `null` — imtihon sanasi hali qo'yilmagan. */
  exam_date: string | null
  /**
   * Imtihongacha qolgan kunlar — SERVERDA hisoblanadi.
   *
   * Brauzerda hisoblanmaydi: noto'g'ri sozlangan soat yoki boshqa vaqt
   * mintaqasi "12 kun qoldi" raqamini bir kunga surib yuborardi va
   * o'quvchi rejasiga ishonmay qo'yardi.
   */
  days_until_exam: number | null
}

/** Savol turlari — `schemas.py` dagi `QuestionKind` bilan bir xil. */
export type QuestionKind =
  | 'multiple_choice'
  | 'fill_blank'
  | 'drag_drop'
  | 'true_false'
  | 'short_answer'
  | 'true_false_not_given'
  | 'matching_headings'

export interface DiagnosticQuestion {
  id: number
  kind: QuestionKind
  prompt: string
  /** Bo'sh bo'lsa — erkin yozma javob kutiladi. */
  options: string[]
  level: string
}

export interface DiagnosticSection {
  skill: string
  title_uz: string
  intro_uz: string
  questions: DiagnosticQuestion[]
}

/**
 * `GET /api/onboarding/diagnostic`.
 *
 * DIQQAT: to'g'ri javoblar bu javobda YO'Q — ular faqat serverda turadi.
 * Baholashni backend qiladi, shuning uchun frontend javobni "bilmaydi".
 */
export interface DiagnosticTest {
  sections: DiagnosticSection[]
  reading_passage: string
  total_questions: number
  estimated_minutes: number
  instructions_uz: string
}

export interface DiagnosticSectionResult {
  skill: string
  title_uz: string
  correct: number
  total: number
  /** Vaznli foiz — savollar soni bo'yicha emas. */
  percent: number
  band: number
  weak: boolean
}

export interface PlanDay {
  day_number: number
  title: string
  focus_skills: string[]
  objectives: string[]
  ai_note: string | null
  is_completed: boolean
  completed_at: string | null
  notes: string | null
  is_current: boolean
  /**
   * Reja bosqichi: `foundation | skills | mock | final` (backend
   * `services/plan.py` dagi `PHASES`).
   */
  phase: string
  /**
   * Bu qator necha kunni qamraydi.
   *
   * Uzoq muddatli rejalarda har kun alohida qator bo'lmaydi: birinchi
   * qism haftalik (`span_days = 7`), oxirgi ikki hafta esa kunlik.
   * Ya'ni "180 kunlik reja" ~38 qatordan iborat bo'ladi.
   */
  span_days: number
}

/** `POST /api/onboarding/complete` natijasi. */
export interface OnboardingResult {
  name: string
  target_band: number
  daily_study_minutes: number
  estimated_band: number
  level: string
  sections: DiagnosticSectionResult[]
  weak_skills: string[]
  correct: number
  total: number
  percent: number
  plan: PlanDay[]
  exam_date: string | null
  days_until_exam: number | null
}

/** `POST /api/progress/tests` javobi. */
export interface SavedTestResult {
  test_id: number
  correct: number
  total: number
  score_percent: number
  band_estimate: number | null
  message: string
}

/** `GET /api/progress/summary` — dashboard raqamlari. */
export interface ProgressSummary {
  student_name: string
  level: string
  target_band: number
  estimated_band: number
  plan_day: number
  plan_total_days: number
  streak_days: number
  total_study_minutes: number
  tests_taken: number
  average_score: number
  vocabulary_total: number
  vocabulary_mastered: number
  vocabulary_due_today: number
  messages_exchanged: number
  weak_areas: string[]
  exam_date: string | null
  /**
   * Imtihongacha qolgan kun (imtihon kuni = 1). MANFIY bo'lishi mumkin —
   * imtihon sanasi o'tib ketgan bo'lsa shunday ko'rsatiladi, "1 kun
   * qoldi" deb yolg'on aytilmaydi.
   */
  days_until_exam: number | null
}

/* =============================================================================
 *  So'rov yordamchilari
 * ========================================================================== */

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

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, {
    headers: { Accept: 'application/json' },
    ...init,
  })

  if (!response.ok) {
    throw new Error(await readError(response))
  }

  return (await response.json()) as T
}

function get<T>(path: string): Promise<T> {
  return request<T>(path)
}

function post<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

/* =============================================================================
 *  Endpointlar
 * ========================================================================== */

export const api = {
  health: () => get<HealthResponse>('/api/health'),

  onboarding: {
    status: () => get<OnboardingStatus>('/api/onboarding/status'),
    diagnostic: () => get<DiagnosticTest>('/api/onboarding/diagnostic'),
    /**
     * Profil + javoblarni yuboradi va shaxsiy rejani oladi.
     *
     * `answers` kalitlari — savol ID'sining SATR ko'rinishi (JSON'da
     * kalit har doim satr bo'ladi).
     *
     * `exam_date` (`YYYY-MM-DD`) MAJBURIY: reja uzunligi va bosqichlari
     * shundan kelib chiqadi. Usiz `422` qaytadi.
     */
    complete: (body: {
      name: string
      target_band: number
      daily_study_minutes: number
      exam_date: string
      answers: Record<string, string>
    }) => post<OnboardingResult>('/api/onboarding/complete', body),

    /**
     * Imtihon sanasini keyin o'zgartirish.
     *
     * Reja shu yerda QAYTA quriladi (kunlar soni o'zgaradi), shuning
     * uchun javob — yangilangan to'liq status, ya'ni chaqiruvchi qo'shimcha
     * so'rov yubormaydi.
     */
    updateExamDate: (examDate: string) =>
      request<OnboardingStatus>('/api/onboarding/exam-date', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ exam_date: examDate }),
      }),
  },

  progress: {
    summary: () => get<ProgressSummary>('/api/progress/summary'),
    plan: () => get<PlanDay[]>('/api/progress/plan'),
    weakAreas: () => get<string[]>('/api/progress/weak-areas'),

    /**
     * Test natijasini saqlaydi.
     *
     * Frontend allaqachon baholagan (`features/quiz/grade.ts`), lekin
     * backend uni QAYTA tekshiradi va bazaga yozadi — ekrandagi ball
     * bilan bazadagi ball bir xil bo'lishi kerak (CLAUDE.md invariant).
     */
    saveTest: (body: {
      payload: TestPayload
      user_answers: Record<string, unknown>
      conversation_id?: number | null
      duration_seconds?: number | null
    }) => post<SavedTestResult>('/api/progress/tests', body),
  },
}
