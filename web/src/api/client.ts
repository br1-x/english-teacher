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

import type { QuizQuestion, TestPayload } from './stream.ts'
import { authFetch } from './auth-fetch.ts'
import { newRequestId } from '../lib/offline.ts'

export interface Account { id: number; username: string; name: string; is_admin?: boolean }
export class ApiError extends Error { constructor(message: string, public status: number) { super(message) } }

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
    provider?: 'ollama' | 'groq' | 'mistral' | 'openrouter' | 'dahl' | 'intern'
    available_tokens?: number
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
  goal_type: 'ielts' | 'english'
  goal_days: number
  target_level: Difficulty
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
  calibration_version: number
  attempt_id: string
  level: Difficulty
  listening_audio_url: string | null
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
  level?: string | null
  level_evidence?: Record<string, { correct: number; total: number }>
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
  tasks?: { grammar_topic_ids?: string[]; vocabulary_topic?: string; vocabulary_daily_goal?: number; minutes?: Record<string, number> }
}

/** `POST /api/onboarding/complete` natijasi. */
export interface OnboardingResult {
  name: string
  target_band: number
  daily_study_minutes: number
  estimated_band: number
  level: string
  level_evidence?: Record<string, { correct: number; total: number }>
  sections: DiagnosticSectionResult[]
  weak_skills: string[]
  correct: number
  total: number
  percent: number
  plan: PlanDay[]
  exam_date: string | null
  days_until_exam: number | null
  goal_type: 'ielts' | 'english'
  goal_days: number
  target_level: Difficulty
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
export interface ProgressCount { completed: number; total: number; percent: number }
export interface ProgressTrend {
  key: string
  label: string
  unit: 'band' | 'percent'
  count: number
  baseline: number | null
  current: number | null
  change: number | null
  window_size: number
  history: { date: string; score: number }[]
  diagnosis: string
}
export interface LearningStatistics {
  vocabulary: ProgressCount
  vocabulary_mastered: number
  vocabulary_today: ProgressCount
  grammar: ProgressCount
  writing: (ProgressTrend & { criteria: ProgressTrend[] })[]
  listening: ProgressTrend[]
  target_band: number
}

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
  goal_type: 'ielts' | 'english'
  goal_days: number
  target_level: Difficulty
}

/* =============================================================================
 *  Kontent — Reading va Listening (`backend/routers/content.py`)
 * ========================================================================== */

/** CEFR qiyinlik darajasi — `schemas.DifficultyLevel` bilan bir xil. */
export type Difficulty = 'A1' | 'A2' | 'B1' | 'B2' | 'C1'

/** `GET /api/content/articles` — keshdagi maqola (MATNSIZ, ro'yxat uchun). */
export interface ArticleOut {
  id: number
  url: string
  title: string
  word_count: number
  difficulty: string
  source: string
  /**
   * Qaysi qatlam ajratgan (`site` | `trafilatura`). Ko'pi `trafilatura`
   * bo'lsa — sayt selektorlari eskirgan, degani.
   */
  extractor: string
  fetched_at: string
}

/** `POST /api/content/reading/generate` javobi. */
export interface ReadingGenerateResponse {
  article_id: number
  url: string
  title: string
  word_count: number
  difficulty: Difficulty
  source: string
  extractor: string
  from_cache: boolean
  /** O'qish matni — co-pilot panelida ko'rsatiladi. */
  passage: string
  /** Modelning o'zbekcha izohi (savollarsiz). */
  prose: string
  /** `null` bo'lishi mumkin — u holda faqat matn va izoh ko'rsatiladi. */
  test: TestPayload | null
  model: string
}

/* --- Listening (Cambridge 1-20) ------------------------------------------- */

/**
 * Transkript holati.
 *
 * Manbada transkript YO'Q — matn lokal Whisper bilan yoziladi va bu
 * 30-60 soniya emas, bir necha daqiqa olishi mumkin (30 daqiqalik
 * audio, CPU). Shuning uchun u alohida so'raladi va holat ko'rsatiladi:
 *   - `none`    — hali so'ralmagan
 *   - `pending` — fonda yozilmoqda, `ready` bo'lguncha so'rab turish kerak
 *   - `ready`   — matn tayyor
 *   - `failed`  — urinish muvaffaqiyatsiz (audio va savollar baribir ishlaydi)
 */
export type TranscriptStatus = 'none' | 'pending' | 'ready' | 'failed'

/** `GET /api/content/listening/materials` elementi. */
export interface ListeningMaterialOut {
  url: string
  title: string
  book: number
  test: number
  /** Bazadagi nusxa id'si — `cached` bo'lmasa `null`. */
  id: number | null
  /** Savollar bazada bormi (ya'ni tarmoqsiz ochiladimi). */
  cached: boolean
  /** MP3 lokal nusxasi bormi. */
  has_audio: boolean
  /**
   * Savol qog'ozi bormi.
   *
   * Uch holat, ikkitasi emas: `null` — test hali yuklanmagan, ya'ni
   * NOMA'LUM; `false` — yuklangan va savollar yo'q (Cambridge 1-14:
   * saytda faqat audio bor). Noma'lumni "savolsiz" deb ko'rsatsak,
   * o'quvchi savolli testni tanlamay qo'yardi.
   */
  has_questions: boolean | null
  transcript_status: TranscriptStatus
}

/**
 * Listening savollari bo'limlarga ajratilgan holda.
 *
 * Manba to'rtta `PART n` sarlavhasidan iborat va har birining o'z
 * ko'rsatmasi bor — shuning uchun tekis ro'yxatdan tashqari bo'limlar
 * ham qaytariladi.
 */
export interface ListeningPart {
  title?: string
  part: number
  instruction: string
  questions: QuizQuestion[]
}

/** `POST /api/content/listening/generate` javobi. */
export interface ListeningGenerateResponse {
  attempt_id: string | null
  test_id: number
  title: string
  book: number
  /** Kitob ichidagi test raqami. `test` EMAS — u savollar to'plami. */
  test_number: number
  /** Bizning MP3 yo'limiz; audio yuklanmagan bo'lsa bo'sh satr. */
  audio_url: string
  audio_bytes: number
  difficulty: string
  from_cache: boolean
  transcript_status: TranscriptStatus
  /** `null` bo'lishi mumkin — sahifada savol topilmagan bo'lsa. */
  test: TestPayload | null
  parts: ListeningPart[]
}

/** `GET /api/content/listening/{id}/transcript` javobi. */
export interface ListeningTranscriptResponse {
  test_id: number
  status: TranscriptStatus
  transcript: string
  segments: Array<{ start: number; end: number; text: string }>
  evidence: Record<string, { segment_index: number; match: 'answer' | 'context' }>
}

export interface ListeningGrade {
  correct: number; total: number; percent: number; attempt_id: string
  details: Array<QuizQuestion & { given: unknown; correct: boolean }>
}

/**
 * Sinxronizatsiya hodisasi — oqim o'quvchisi `api/stream.ts` da,
 * chunki NDJSON qatorlarini bo'laklarga ajratish mantig'i o'sha yerda.
 * Bu yerdan faqat qayta eksport qilinadi (import manzili bitta bo'lsin).
 */
export type { ListeningSyncEvent } from './stream.ts'

/** `POST /api/coach/hint` javobi. To'g'ri javobni OSHKOR QILMAYDI. */
export interface HintResponse {
  hint: string
  model: string
}

/* =============================================================================
 *  Writing (`backend/routers/writing.py`)
 * ========================================================================== */

/** Task 1 — grafik tavsifi, Task 2 — esse. */
export type TaskType = 'task1' | 'task2'

/** `POST /api/writing/task` javobi. */
export interface WritingTaskResponse {
  /** Ingliz tilidagi vazifa matni (imtihondagidek). */
  prompt: string
  task_type: TaskType
  /** Eng kam so'z soni — BACKEND belgilaydi, frontend qattiq yozmaydi. */
  min_words: number
  model: string
}

/** Bitta IELTS mezoni bahosi. */
export interface CriterionAssessment {
  /** 1.0–9.0, yarim ball qadamlarida. */
  band: number
  comment_uz: string
}

/** Tuzatilgan misol: asl gap -> yaxshilangan gap + sabab. */
export interface CorrectedExample {
  original: string
  improved: string
  why_uz: string
}

/**
 * To'rtta mezon bo'yicha tahlil.
 *
 * `criteria` kalitlari `services/writing.py` dagi `CRITERIA` bilan bir
 * xil: `task_achievement`, `coherence_cohesion`, `lexical_resource`,
 * `grammatical_range_accuracy`. O'zbekcha nomlar `criteria_labels` da
 * keladi — ularni frontendda qayta yozmang.
 */
export interface WritingFeedback {
  criteria: Record<string, CriterionAssessment>
  criteria_labels: Record<string, string>
  overall_band: number
  strengths_uz: string[]
  improvements_uz: string[]
  corrected_examples: CorrectedExample[]
}

/** `POST /api/writing/submit` javobi. */
export interface WritingSubmitResponse {
  id: number
  task_type: TaskType
  word_count: number
  min_words: number
  band_estimate: number | null
  /** O'zbekcha izoh (tahlildan tashqari). */
  prose: string
  /** `null` — model tuzilishni buzgan, lekin ish va izoh SAQLANGAN. */
  feedback: WritingFeedback | null
  model: string
}

/** `GET /api/writing/submissions` — ro'yxatdagi yozuv (tahlilsiz). */
export interface WritingSubmissionOut {
  id: number
  task_type: TaskType
  /** Vazifa matnining boshi yoki `(vazifasiz)`. */
  title: string
  word_count: number
  band_estimate: number | null
  /** Mezon kaliti -> band; eski yozuvlarda `null`. */
  criteria?: Record<string, number | null> | null
  /** AI-corrected version already stored (timeline badge). */
  has_improved?: boolean
  created_at: string
}

/** `POST /api/writing/submissions/{id}/improve` — yaxshilangan variant (serverda saqlanadi). */
export interface WritingImproved {
  id: number
  improved: string
  changes: Array<{ from: string; to: string; why_uz: string }>
}

/** `GET /api/writing/submissions/{id}` — to'liq yozuv. */
export interface WritingSubmissionDetail {
  id: number
  task_type: TaskType
  title: string
  prompt: string
  body: string
  word_count: number
  min_words: number
  band_estimate: number | null
  feedback_uz: string | null
  /** Mezon kaliti -> band. Eski yozuvlarda `null` (0003 dan oldin). */
  criteria: Record<string, number | null> | null
  criteria_labels: Record<string, string>
  /** Stored AI-corrected version (`null` until the learner asks for it). */
  improved?: WritingImproved | null
  created_at: string
}

/* =============================================================================
 *  Ko'nikmalar, xatolar, lug'at (`backend/routers/progress.py`)
 * ========================================================================== */

/** Bitta ko'nikma bo'yicha natija. */
export interface SkillStat {
  skill: string
  accuracy: number
  attempts: number
  correct: number
  /** Joriy moslashuvchan qiyinlik: A2 | B1 | B2 | C1. */
  difficulty: string
  last_practiced_at: string | null
}

/** Testlar tarixidagi bitta yozuv. */
export interface TestResultOut {
  id: number
  title: string
  skill: string
  difficulty: string
  total_questions: number
  correct_count: number
  score_percent: number
  band_estimate: number | null
  created_at: string
}

/** Xatolar jurnalidagi bitta yozuv. */
export interface MistakeOut {
  question_id: number
  kind: string
  prompt: string
  user_answer: unknown
  correct_answer: unknown
  explanation_uz: string | null
  error_category: string | null
}

/** Lug'at bankidagi so'z (SRS holati bilan). */
export interface VocabularyCard {
  id: number
  word: string
  level?: Difficulty | null
  definition_en: string | null
  translation_uz: string | null
  example_en: string | null
  phonetic: string | null
  part_of_speech: string | null
  topic: string | null
  /** `new` | `learning` | `review` | `mastered`. */
  status: string
  times_seen: number
  times_correct: number
  due_at: string
  accuracy: number
  /** Only from `addVocabulary`: false means the word was already saved. */
  created?: boolean | null
}

export interface Achievement {
  id: string
  title: string
  description: string
  icon: string
  unlocked: boolean
  progress: number
  total: number
}

/** `GET /api/achievements/summary` — real activity, streaks and badges. */
export interface ActivitySummary {
  heatmap: { date: string; minutes: number }[]
  week: { date: string; active: boolean; frozen: boolean }[]
  today_minutes: number
  daily_goal_minutes: number
  streak_days: number
  best_streak: number
  days_active: number
  level: string
  /** One missed day per week is forgiven automatically. */
  freeze_available: boolean
  frozen_days: string[]
  stats: {
    tests_total: number
    reading_tests: number
    listening_tests: number
    writing_total: number
    vocabulary_total: number
    vocabulary_mastered: number
    grammar_completed: number
    active_days_total: number
    best_streak: number
  }
  achievements: Achievement[]
}

export interface XpSummary {
  total_xp: number
  weekly_xp: number
  today_xp: number
  level: number
  xp_in_level: number
  xp_for_next: number
  recent: { label: string; amount: number; date: string }[]
}

export interface LeagueRow { rank: number; name: string; level: number; weekly_xp: number; is_me: boolean }
export interface League {
  week_start: string
  week_end: string
  days_left: number
  participants: number
  me: LeagueRow
  rows: LeagueRow[]
}

export interface DailyQuest {
  id: number
  kind: string
  title: string
  icon: string
  path: string
  target: number
  progress: number
  reward_xp: number
  completed: boolean
  just_completed: boolean
}

export interface MistakeItem {
  id: number
  source: string
  /** The question without its answer key. */
  question: QuizQuestion
  times_wrong: number
  correct_streak: number
  needed: number
  resolved: boolean
  created_at: string | null
}
export interface MistakeNotebook { items: MistakeItem[]; open: number; resolved: number; by_source: Record<string, number> }
export interface MistakeResult extends MistakeItem { correct: boolean; answer: unknown; explanation_uz: string | null }

export interface GameStats { best_score: number; games_played: number }

/* --- Mock exam --- */
export type MockStage = 'listening' | 'reading' | 'writing' | 'grading' | 'done'
export interface MockListeningPart { part: number; title?: string; instruction?: string; questions: QuizQuestion[] }
export interface MockReport {
  overall_band: number
  bands: Partial<Record<'listening' | 'reading' | 'writing', number>>
  target_band: number | null
  listening: { correct: number | null; total: number | null; raw40: number | null; band: number | null }
  reading: { correct: number | null; total: number | null; raw40: number | null; band: number | null }
  writing: { band: number | null; words: number | null; criteria: Record<string, number | null> | null; submission_id: number | null; note?: string | null }
  weak_skills: ('listening' | 'reading' | 'writing')[]
  weak_question_types: { skill: string; kind: string; label: string; correct: number; total: number }[]
  next_steps: { label: string; path: string }[]
}
export interface MockState {
  id: string
  stage: MockStage
  created_at: string | null
  server_now: string
  deadline: string | null
  seconds_left: number
  durations: Record<'listening' | 'reading' | 'writing', number>
  draft: Record<string, unknown>
  content: null | {
    title?: string; audio_url?: string; parts?: MockListeningPart[]; questions?: QuizQuestion[]
    passages?: { title: string; material: string; questions: QuizQuestion[] }[]
    prompt?: string; min_words?: number
  }
  result: MockReport | null
}
export interface MockHistory {
  active_id: string | null
  attempts: { id: string; stage: MockStage; created_at: string | null; completed_at: string | null; overall_band: number | null; bands: MockReport['bands'] }[]
}

/* --- Duels --- */
export interface DuelResult { score: number; correct: number; wrong: number; best_combo: number; abandoned?: boolean }
export interface DuelItem { prompt: string; options: string[]; direction: 'en-uz' | 'uz-en'; word: string; answer: number }
export interface DuelState {
  id: string
  role: 'challenger' | 'opponent' | 'guest'
  expires_at: string
  expired: boolean
  challenger: { name: string | null; result: DuelResult | null; finished: boolean }
  opponent: { name: string | null; result: DuelResult | null; finished: boolean }
  started: boolean
  finished: boolean
  seconds_left: number
  items: DuelItem[] | null
  winner: 'me' | 'rival' | null
  draw: boolean
  win_xp: number
}

/* --- Certificates --- */
export interface CertificateInfo { id: number; kind: 'xp' | 'cefr'; value: string; title: string; subtitle: string; date: string; new: boolean }

/* --- Admin statistics --- */
export interface AdminStats {
  generated_at: string
  active_users: { day: number; week: number; month: number }
  total_users: number
  registrations: { date: string; count: number }[]
  activity: ({ date: string } & Record<string, number | string>)[]
  missed_grammar_topics: { id: string; title: string; level: string | null; average_score: number; learners: number }[]
  question_types: { kind: string; answers: number; wrong: number; accuracy: number }[]
  average_bands: Record<string, { band: number; count: number }>
  cache: { grammar: { cached: number; v3: number; total: number }; test_pool: Record<string, unknown> }
  learners: { id: number; name: string; username: string | null; level: string; target_band: number; is_admin: boolean
    created_at: string | null; last_active: string | null; streak_days: number; total_xp: number; xp_level: number; active_days_30: number }[]
}

export interface DailyVocabularyLesson {
  day: string
  goal: number
  planned_goal: number
  completed: number
  cards: VocabularyCard[]
}

export interface GrammarTopic {
  id: string; title: string; level: Difficulty; order: number; completed: boolean; best_score: number
}
export interface GrammarLevelStatus {
  level: Difficulty; status: 'passed' | 'unlocked' | 'locked'
  topics_done: number; topics_total: number; test_passed: boolean; best_test_percent: number
}
export interface GrammarCurriculum {
  topics: GrammarTopic[]; level: Difficulty; next_topic_id: string | null; completed: number; total: number
  /** Level locks; missing on servers older than the level tests (then nothing is hard-locked). */
  unlocked_level?: Difficulty; levels?: GrammarLevelStatus[]
  /** Topic id -> crowns (1-5) and decay; missing on older servers. */
  mastery?: Record<string, import('./grammar-extras.ts').TopicMastery>
}
export interface GrammarTestQuestion { id: number; prompt: string; options: string[]; kind: string }
export interface GrammarTestDetail { id: number; prompt: string; options: string[]; answer: string; given: string; correct: boolean }
export interface GrammarLevelTest {
  attempt_id: string; target_level: Difficulty; covers: string[]; questions: GrammarTestQuestion[]; total: number; pass_percent: number
}
export interface GrammarLevelTestResult {
  correct: number; total: number; percent: number; passed: boolean; pass_percent: number
  target_level: Difficulty; unlocked_level: Difficulty; details: GrammarTestDetail[]; xp_awarded?: number
}
export interface GrammarLesson {
  attempt_id: string; topic_id: string; title: string; level: Difficulty
  rule_uz: string; examples: string[]; questions: DiagnosticQuestion[]
  teaching?: {
    objective_uz: string; formula: string; usage_uz: string
    examples: { en: string; uz: string; note_uz: string }[]
    mistakes: { wrong: string; right: string; why_uz: string }[]
    discovery: { context_uz: string; examples: { en: string; uz: string }[]; question: DiagnosticQuestion }
    guided: (DiagnosticQuestion & { hint_uz: string })[]
    production: { prompt_uz: string; context_uz: string; starter: string }
    /* teaching v3: full self-study theory */
    explanation_uz?: string
    forms?: { label_uz: string; pattern: string; example: string }[]
    usage_cases_uz?: string[]
    signal_words?: string[]
    compare?: { topic: string; explanation_uz: string; examples: { en: string; uz: string }[] }
    ielts_tip_uz?: string
    /* drills v1: optional Duolingo-style practice; absent until generated */
    drills?: GrammarDrill[]
  } | null
  teaching_version?: number
  drills_version?: number
  progress: GrammarPracticeProgress
  practice_feedback: Record<string, GrammarPracticeFeedback>
  /** Latest result per drill id, for resuming a lesson. */
  drill_feedback?: Record<string, GrammarDrillFeedback>
  application_feedback?: GrammarApplicationFeedback | null
}
export interface GrammarPracticeProgress {
  discovery: boolean; guided: Record<string, boolean>; application: boolean
  /** Drill id -> solved. Drills are optional and never gate mastery. */
  drills_done?: Record<string, boolean>
}
export type GrammarDrill =
  | { id: number; kind: 'choose'; prompt_uz: string; options: string[] }
  | { id: number; kind: 'order'; translation_uz: string; tokens: string[] }
  | { id: number; kind: 'gap'; sentence: string; hint?: string }
  /** The server speaks the sentence (`/drill/{id}/audio`); its text arrives only with the verdict (`heard`). */
  | { id: number; kind: 'listen'; tokens: string[] }
  /** `tokens` are the sentence's words; the answer is the index of the wrong one. */
  | { id: number; kind: 'spot'; sentence: string; tokens: string[] }
  /** Read aloud; graded from the Whisper transcript of the recording. */
  | { id: number; kind: 'say'; sentence: string; translation_uz: string }
  | { id: number; kind: 'translate'; source_uz: string; tokens: string[] }
export interface GrammarDrillFeedback {
  correct: boolean; given: string; answer: string; explanation_uz: string
  /** word-bank drills: indexes (in the learner's token order) that are misplaced or wrong. */
  wrong_positions?: number[]
  /** spot drills: the wrong word's index and its correction. */
  wrong_index?: number; correction?: string
  /** say drills: which words of the sentence were heard, and the share heard (0-100). */
  words?: { text: string; ok: boolean }[]; accuracy?: number
  /** listen drills: the sentence that was spoken. */
  heard?: string
}
export interface AdminLearningTopic { topic_id: string; title: string; level: string; learners: number; answers: number; accuracy: number }
export interface AdminLearning {
  window_days: number
  active: { today: number; week: number; month: number }
  sessions: { lesson: number; review: number; story: number }
  hardest: AdminLearningTopic[]
  mistakes: { topic_id: string; title: string; open: number; learners: number }[]
  crowns: { crowned_topics: number; cracked: number }
  open_reports: number
}
export interface GrammarSentenceIssue { text: string; fix: string; explanation_uz: string }
export interface GrammarPracticeFeedback { correct: boolean; given: string; answer: string; explanation_uz: string; progress?: GrammarPracticeProgress }
export interface GrammarApplicationFeedback {
  correct: boolean; sentence: string; feedback_uz: string; improved_sentence: string; progress?: GrammarPracticeProgress
  /** Wrong parts of the learner's sentence (exact substrings), with fixes. */
  issues?: GrammarSentenceIssue[]
}
export interface TutorSuggestion {
  id: string; skill: string; title: string; reason: string; prompt: string
}
export interface GrammarGrade {
  correct: number; total: number; percent: number; completed: boolean; next_topic_id: string | null
  details: Array<DiagnosticQuestion & { answer: string; given: string; correct: boolean; explanation_uz: string }>
}

/** AI tavsiya qilgan so'z yoki birikma. */
export interface VocabularySuggestion {
  word: string
  translation_uz: string
  definition_en: string
  example_en: string
  usage_uz: string
  phonetic?: string
  image_query?: string
  image_url?: string
  br_audio?: string
  us_audio?: string
  source_url?: string
  provider?: string
  word_class?: string
  examples?: string[]
}

/** Suhbatlar ro'yxatidagi yozuv. */
export interface ConversationOut {
  id: number
  title: string
  mode: string
  message_count: number
  started_at: string
  last_active_at: string
}

/* =============================================================================
 *  Ovoz (`backend/routers/voice.py`)
 * ========================================================================== */

export interface VoiceOption {
  id: string
  label: string
  lang: string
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
  const response = await authFetch(path, {
    headers: { Accept: 'application/json' },
    ...init,
  })

  if (!response.ok) {
    throw new ApiError(await readError(response), response.status)
  }

  return (await response.json()) as T
}

function get<T>(path: string): Promise<T> {
  return request<T>(path)
}

function post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  return request<T>(path, {
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}

/**
 * Tanasi BO'LMAGAN POST (`POST /api/progress/plan/{kun}/complete`).
 *
 * `post(path, undefined)` yuborib bo'lmaydi: `JSON.stringify(undefined)`
 * `undefined` qaytaradi, ya'ni so'rov tanasiz ketadi, lekin
 * `Content-Type: application/json` sarlavhasi qolib ketadi va FastAPI
 * bo'sh tanani JSON deb o'qishga urinib yiqiladi. Shu sababli bu yerda
 * sarlavha umuman qo'yilmaydi.
 */
function postEmpty<T>(path: string): Promise<T> {
  return request<T>(path, { method: 'POST' })
}


/* =============================================================================
 *  Endpointlar
 * ========================================================================== */

export const api = {
  auth: {
    me: () => get<Account>('/api/auth/me'),
    login: (username: string, password: string) => post<Account>('/api/auth/login', { username, password }),
    register: (name: string, username: string, password: string) => post<Account>('/api/auth/register', { name, username, password }),
    logout: () => post<{ ok: boolean }>('/api/auth/logout', {}),
  },
  readingVocabulary: (passage: string, difficulty: Difficulty, signal?: AbortSignal) =>
    post<{ items: VocabularySuggestion[]; model: string }>('/api/ai/reading/vocabulary', { passage, difficulty }, signal),
  vocabularySentence: (word: string, sentence: string) => post<{
    correct: boolean; feedback_uz: string; improved_sentence: string
  }>('/api/ai/vocabulary/sentence', { word, sentence }),

  vocabularyDictionary: (word: string) => get<VocabularySuggestion | null>(
    `/api/ai/vocabulary/dictionary?word=${encodeURIComponent(word)}`,
  ),

  vocabularyImage: (word: string, meaning = '') => get<{
    status: 'ready' | 'loading' | 'unavailable' | 'error'
    score: number | null
    provider: string
    url: string | null; source_url: string | null; author: string | null; license: string | null
  }>(`/api/ai/vocabulary/image?word=${encodeURIComponent(word)}&meaning=${encodeURIComponent(meaning.slice(0, 500))}`),

  vocabularySuggestions: (body: {
    context: string
    mode: 'vocabulary' | 'lookup' | 'task1' | 'task2'
    difficulty: Difficulty
  }, signal?: AbortSignal) => post<{ items: VocabularySuggestion[]; model: string }>(
    '/api/ai/vocabulary', body, signal,
  ),

  grammar: {
    practice: (topicId: string, body: { attempt_id: string; stage: 'discovery' | 'guided'; question_id: number; answer: string }) => post<GrammarPracticeFeedback & { progress: GrammarPracticeProgress }>(`/api/grammar/${topicId}/practice`, body),
    drill: (topicId: string, body: { attempt_id: string; drill_id: number; answer: string }) => post<GrammarDrillFeedback & { progress: GrammarPracticeProgress }>(`/api/grammar/${topicId}/drill`, body),
    /** Raw recording of a read-aloud drill; the server transcribes it with the shared Whisper service. */
    drillSay: (topicId: string, attemptId: string, drillId: number, audio: Blob) => request<GrammarDrillFeedback & { progress: GrammarPracticeProgress }>(
      `/api/grammar/${topicId}/drill/${drillId}/say?attempt_id=${encodeURIComponent(attemptId)}`,
      { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': audio.type || 'application/octet-stream' }, body: audio }),
    /** MP3 of a listen drill (normal or slow), spoken by the server so the answer stays private. */
    drillAudio: (topicId: string, attemptId: string, drillId: number, slow = false) => authFetch(
      `/api/grammar/${topicId}/drill/${drillId}/audio?attempt_id=${encodeURIComponent(attemptId)}${slow ? '&slow=true' : ''}`)
      .then(async response => { if (!response.ok) throw new Error(`audio ${response.status}`); return response.blob() }),
    apply: (topicId: string, body: { attempt_id: string; sentence: string }) => post<GrammarApplicationFeedback & { progress: GrammarPracticeProgress }>(`/api/grammar/${topicId}/apply`, body),
    curriculum: () => get<GrammarCurriculum>('/api/grammar/curriculum'),
    lesson: (topicId: string, refresh = false, mastery = false) => post<GrammarLesson>(`/api/grammar/${topicId}/lesson`, { refresh, mastery }),
    grade: (topicId: string, attemptId: string, answers: Record<string, string>) => post<GrammarGrade>(
      `/api/grammar/${topicId}/grade`, { attempt_id: attemptId, answers }),
    quickTest: (count: number) => post<{ attempt_id: string; level: string; questions: Array<{ id: number; prompt: string; options: string[]; kind: string }>; total: number }>(
      '/api/grammar/quick-test', { count }),
    quickTestSubmit: (attemptId: string, answers: Record<string, string>) => post<{ correct: number; total: number; percent: number; details: Array<{ id: number; prompt: string; options: string[]; answer: string; given: string; correct: boolean }> }>(
      `/api/grammar/quick-test/${attemptId}/submit`, { answers }),
    levelTest: (targetLevel: string) => post<GrammarLevelTest>('/api/grammar/level-test', { target_level: targetLevel }),
    levelTestSubmit: (attemptId: string, answers: Record<string, string>) => post<GrammarLevelTestResult>(
      `/api/grammar/level-test/${attemptId}/submit`, { answers }),
  },

  health: () => get<HealthResponse>('/api/health'),

  onboarding: {
    updateProfile: (body: { name: string; target_band: number; daily_study_minutes: number;
      goal_type: 'ielts' | 'english'; goal_days: number; target_level: Difficulty }) => request<OnboardingStatus>(
        '/api/onboarding/profile', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    status: () => get<OnboardingStatus>('/api/onboarding/status'),
    diagnostic: (body: { level: Difficulty; listening_count: 5 | 10; refresh?: boolean }) => post<DiagnosticTest>('/api/onboarding/diagnostic', body),
    /** Diagnostikasiz boshlash: server darajani A1 qilib, boshlang‘ich reja tuzadi. */
    beginner: (body: { name: string; target_band: number; daily_study_minutes: number; exam_date: string | null
      goal_type?: 'ielts' | 'english'; goal_days?: number; target_level?: Difficulty }) =>
      post<OnboardingStatus>('/api/onboarding/beginner', body),
    /**
     * Profil + javoblarni yuboradi va shaxsiy rejani oladi.
     *
     * `answers` kalitlari — savol ID'sining SATR ko'rinishi (JSON'da
     * kalit har doim satr bo'ladi).
     *
     * `exam_date` ixtiyoriy; `attempt_id` serverdagi diagnostika kalitiga bog‘laydi.
     */
    complete: (body: {
      attempt_id: string
      name: string
      target_band: number
      daily_study_minutes: number
      exam_date: string | null
      answers: Record<string, string>
      goal_type?: 'ielts' | 'english'
      goal_days?: number
      target_level?: Difficulty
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
    statistics: () => get<LearningStatistics>('/api/progress/statistics'),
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

    /** Ko'nikmalar bo'yicha aniqlik (eng zaifi birinchi). */
    skills: () => get<SkillStat[]>('/api/progress/skills'),

    /** Testlar tarixi (eng yangisi birinchi). */
    tests: (limit = 20) => get<TestResultOut[]>(`/api/progress/tests?limit=${limit}`),

    /** Xatolar jurnali — noto'g'ri javob berilgan savollar. */
    mistakes: (limit = 30) =>
      get<MistakeOut[]>(`/api/progress/mistakes?limit=${limit}`),

    /* --- Lug'at banki (SRS) --- */

    vocabulary: (limit = 200) =>
      get<VocabularyCard[]>(`/api/progress/vocabulary?limit=${limit}`),

    /** Bugun takrorlash muddati kelgan so'zlar. */
    vocabularyDue: (limit = 20) =>
      get<VocabularyCard[]>(`/api/progress/vocabulary/due?limit=${limit}`),

    dailyVocabulary: () => post<DailyVocabularyLesson>('/api/progress/vocabulary/daily', {}),

    rerollDailyVocabulary: (cardId: number, day: string) =>
      post<DailyVocabularyLesson>(`/api/progress/vocabulary/daily/${cardId}/reroll`, { day }),

    extendDailyVocabulary: (day: string, expectedTotal: number, count: 5 | 10 | null) =>
      post<DailyVocabularyLesson>('/api/progress/vocabulary/daily/extend', {
        day, expected_total: expectedTotal, count,
      }),

    completeDailyVocabulary: (cardId: number, body: {
      day: string; typed_word: string; typed_example: string; sentence: string; heard: true
    }) => post<DailyVocabularyLesson & { correct: boolean; feedback_uz: string; improved_sentence: string }>(
      `/api/progress/vocabulary/daily/${cardId}/complete`, body,
    ),

    addVocabulary: (body: {
      word: string
      definition_en?: string | null
      translation_uz?: string | null
      example_en?: string | null
      phonetic?: string | null
      part_of_speech?: string | null
      topic?: string | null
      source?: string
    }) => post<VocabularyCard>('/api/progress/vocabulary', body),

    /** Suratdan so'zlar: funksiya yoqilganmi va serverda OCR (tesseract) bormi. */
    photoWordsStatus: () => get<{ enabled: boolean; ocr_available: boolean }>('/api/progress/photo-words/status'),

    /** Rasmdan so'z nomzodlarini o'qiydi (lokal OCR). Rasm serverda saqlanmaydi. */
    photoWords: (body: { image_base64: string; mime?: string }) =>
      post<{ ocr_available: boolean; words: string[] }>('/api/progress/photo-words', body),

    /**
     * Takrorlash natijasini qayd etadi va keyingi sanani belgilaydi.
     *
     * `quality`: 0–2 = bilmadi, 3 = qiyin esladi, 4 = esladi, 5 = oson.
     * Oraliq SM-2 bo'yicha hisoblanadi (`crud.schedule_next_review`).
     */
    reviewVocabulary: (cardId: number, quality: number) =>
      // `review_id` makes a replay from the offline queue (lib/offline.ts) count once.
      post<VocabularyCard>(`/api/progress/vocabulary/${cardId}/review`, { quality, review_id: newRequestId() }),

    /* --- Reja --- */

    /** Kunni yakunlangan deb belgilaydi. `notes` — so'rov parametri. */
    completePlanDay: (dayNumber: number, notes?: string) =>
      postEmpty<PlanDay>(
        `/api/progress/plan/${dayNumber}/complete` +
          (notes !== undefined && notes !== ''
            ? `?notes=${encodeURIComponent(notes)}`
            : ''),
      ),

    /* --- Suhbatlar tarixi --- */

    conversations: (limit = 30) =>
      get<ConversationOut[]>(`/api/progress/conversations?limit=${limit}`),
  },

  xp: {
    summary: () => get<XpSummary>('/api/xp/summary'),
    league: () => get<League>('/api/xp/league'),
    quests: () => get<{ day: string; quests: DailyQuest[]; all_completed: boolean }>('/api/xp/quests'),
  },

  mistakes: {
    list: () => get<MistakeNotebook>('/api/mistakes'),
    answer: (id: number, answer: unknown, attempt: string) =>
      post<MistakeResult>(`/api/mistakes/${id}/answer`, { answer, attempt }),
  },

  games: {
    sixtyStats: () => get<GameStats>('/api/games/sixty'),
    sixtySave: (body: { session: string; score: number; correct: number; wrong: number; best_combo: number }) =>
      post<GameStats & { xp_awarded: number; record: boolean; previous_best: number }>('/api/games/sixty', body),
    picturesStats: () => get<GameStats>('/api/games/pictures'),
    picturesSave: (body: { session: string; score: number; correct: number; wrong: number; best_combo: number }) =>
      post<GameStats & { xp_awarded: number; record: boolean; previous_best: number }>('/api/games/pictures', body),
  },

  mock: {
    history: () => get<MockHistory>('/api/mock'),
    start: () => postEmpty<MockState>('/api/mock/start'),
    state: (id: string) => get<MockState>(`/api/mock/${id}`),
    draft: (id: string, stage: 'listening' | 'reading' | 'writing', answers: Record<string, unknown>) =>
      request<{ saved: boolean }>(`/api/mock/${id}/draft`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ stage, answers }),
      }),
    submit: (id: string, stage: 'listening' | 'reading' | 'writing', answers: Record<string, unknown>) =>
      post<MockState>(`/api/mock/${id}/submit`, { stage, answers }),
    grade: (id: string) => postEmpty<MockState>(`/api/mock/${id}/grade`),
  },

  duels: {
    list: () => get<{ duels: DuelState[] }>('/api/duels'),
    create: () => postEmpty<DuelState>('/api/duels'),
    get: (id: string) => get<DuelState>(`/api/duels/${encodeURIComponent(id)}`),
    start: (id: string) => postEmpty<DuelState>(`/api/duels/${encodeURIComponent(id)}/start`),
    finish: (id: string, picks: number[]) => post<DuelState>(`/api/duels/${encodeURIComponent(id)}/finish`, { picks }),
  },

  certificates: {
    list: () => get<{ certificates: CertificateInfo[] }>('/api/certificates'),
    seen: (id: number) => postEmpty<{ ok: boolean }>(`/api/certificates/${id}/seen`),
  },

  achievements: {
    /** 84 kunlik faoliyat heatmap + umumiy statistika (yutuqlar uchun). */
    summary: () => get<ActivitySummary>('/api/achievements/summary'),
  },

  /* ===========================================================================
   *  Kontent — Reading va Listening
   * ======================================================================== */

  content: {
    /**
     * Reading mashqi tayyorlaydi (maqola + savollar).
     *
     * Asosiy rejim AI yaratgan original matn; cache va URL rejimlari ixtiyoriy.
     *
     * Bu SEKIN chaqiruv: scraper + model. Bir necha o'n soniya.
     */
    readingGenerate: (body: {
      source?: 'ai' | 'cache' | 'url'
      topic?: string
      url?: string | null
      difficulty?: Difficulty
      num_questions?: number
      force_refresh?: boolean
    }, signal?: AbortSignal) => post<ReadingGenerateResponse>('/api/content/reading/generate', body, signal),

    /**
     * Cambridge listening testlari katalogi — 20 kitob x 4 test.
     *
     * Har bir element kesh holatini ham olib keladi (`cached`,
     * `has_audio`, `transcript_status`), shuning uchun UI "bu test
     * tayyormi yoki internet kerakmi?" ni oldindan ko'rsata oladi.
     *
     * Sayt javob bermasa ham ishlaydi: bazadagi testlar qaytariladi.
     */
    listeningMaterials: () =>
      get<ListeningMaterialOut[]>('/api/content/listening/materials'),

    /**
     * Listening mashqini tayyorlaydi: savollar + MP3 nusxasi.
     *
     * Model CHAQIRILMAYDI — savollar va javob kaliti manbada tayyor.
     *
     * `book`/`test` ni katalogdan uzatib yuboring: URL slug'lari
     * ishonchsiz (`cambrige-20-...`, `cambridge-ielts-20-...`).
     *
     * Birinchi chaqiruv SEKIN (30 MB MP3 yuklanadi), keyingilari
     * keshdan bir zumda keladi.
     */
    listeningGenerate: (body: {
      url: string
      book?: number | null
      test?: number | null
      difficulty?: Difficulty
      force_refresh?: boolean
    }) => post<ListeningGenerateResponse>('/api/content/listening/generate', body),

    /**
     * Transkriptni so'raydi; kerak bo'lsa yaratishni boshlaydi.
     *
     * Birinchi javob odatda `pending` bo'ladi (Whisper fonda ishlaydi),
     * shuning uchun uni bir necha soniyada qayta chaqirib turing.
     */
    listeningSubmit: (testId: number, body: { attempt_id: string; answers: Record<string, unknown>; duration_seconds: number }) => post<ListeningGrade>(`/api/content/listening/${testId}/submit`, body),

    listeningTranscript: (testId: number, attemptId?: string) =>
      get<ListeningTranscriptResponse>(
        `/api/content/listening/${testId}/transcript${attemptId ? `?attempt_id=${encodeURIComponent(attemptId)}` : ''}`,
      ),

    /** Bazada saqlangan maqolalar — qayta ishlatish uchun. */
    articles: (limit = 50) => get<ArticleOut[]>(`/api/content/articles?limit=${limit}`),
  },

  /* ===========================================================================
   *  Interaktiv yordam (test paytida)
   * ======================================================================== */

  coach: {
    suggestions: (rotation = 0) => request<{ level: string; suggestions: TutorSuggestion[] }>(`/api/coach/suggestions?rotation=${rotation}`),
    /**
     * Bitta savol bo'yicha yo'l ko'rsatadi — JAVOBNI AYTM AYDI.
     *
     * Javob kalitini yuborish mumkin, backend uni prompt qurishdan oldin
     * o'chiradi (`services.coaching.strip_answer_key`), ya'ni tasodifan
     * oshkor qilish xavfi yo'q.
     */
    hint: (body: {
      mode: 'reading' | 'listening'
      question: QuizQuestion
      passage?: string | null
      passage_title?: string | null
      user_answer?: unknown
      section?: number | null
      stage?: 'pre' | 'during' | 'post'
      extra_note?: string | null
      target_band?: number | null
    }) => post<HintResponse>('/api/coach/hint', body),
  },

  /* ===========================================================================
   *  Writing
   * ======================================================================== */

  writing: {
    /** IELTS vazifasi matnini yozdiradi (Task 1 yoki Task 2). */
    task: (body: {
      task_type: TaskType
      difficulty?: Difficulty
      topic?: string | null
    }) => post<WritingTaskResponse>('/api/writing/task', body),

    /**
     * Yozma ishni baholaydi va SAQLAYDI.
     *
     * `word_count` backendda hisoblanadi — bu yerga yuborilmaydi.
     * Bu eng sekin chaqiruv (butun esse tahlil qilinadi).
     */
    submit: (body: {
      task_type: TaskType
      prompt: string
      body: string
      target_band?: number | null
    }) => post<WritingSubmitResponse>('/api/writing/submit', body),

    submissions: (limit = 20) =>
      get<WritingSubmissionOut[]>(`/api/writing/submissions?limit=${limit}`),

    submission: (id: number) =>
      get<WritingSubmissionDetail>(`/api/writing/submissions/${id}`),

    /** Stored version when there is one; `refresh` asks the AI for a new one. */
    improve: (id: number, refresh = false) =>
      post<WritingImproved>(`/api/writing/submissions/${id}/improve${refresh ? '?refresh=true' : ''}`, {}),
  },

  /* ===========================================================================
   *  Ovoz
   * ======================================================================== */

  voice: {
    /** Tanlanadigan ovozlar ro'yxati (o'zbek va ingliz). */
    voices: () => get<VoiceOption[]>('/api/voice/voices'),
  },

  /* ===========================================================================
   *  Admin panel
   * ======================================================================== */

  admin: {
    overview: () => get<Record<string, unknown>>('/api/admin/overview'),
    users: (page = 1, perPage = 20) =>
      get<Record<string, unknown>>(`/api/admin/users?page=${page}&per_page=${perPage}`),
    analytics: () => get<Record<string, unknown>>('/api/admin/analytics'),
    learning: () => get<AdminLearning>('/api/admin/learning'),
    stats: () => get<AdminStats>('/api/admin/stats'),
  },

  /* ===========================================================================
   *  Telegram bot: reminders and the referral link
   * ======================================================================== */

  bot: {
    me: () => get<BotSettings>('/api/bot/me'),
    setReminders: (enabled: boolean) => post<Omit<BotSettings, 'referral'>>('/api/bot/reminders', { enabled }),
  },
}

export interface BotReferral {
  code: string
  link: string
  invited: number
  rewarded: number
  reward_xp: number
  active_days_needed: number
}

export interface BotSettings {
  telegram_linked: boolean
  reminders_enabled: boolean
  reachable: boolean
  bot_url: string
  referral: BotReferral
}
