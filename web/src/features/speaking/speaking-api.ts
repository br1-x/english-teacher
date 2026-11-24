import { ApiError } from '../../api/client.ts'
import { authFetch } from '../../api/auth-fetch.ts'

export type SpeakingPart = 1 | 2 | 3
export interface SpeakingTopic {
  id: string; title: string; emoji: string; season: string; current: boolean; in_use: boolean; part: SpeakingPart
  questions: { id: string; question: string }[]
}
export interface PartRules { part: SpeakingPart; title: string; name: string; prep_seconds: number; max_seconds: number; ideal: [number, number] }
export interface SpeakingTopics { topics: SpeakingTopic[]; max_seconds: number; rules: PartRules; parts: PartRules[]; criteria_labels: Record<string, string> }
export interface SpeakingQuestion {
  id: string; part: SpeakingPart; topic: string; topic_title: string; question: string
  also: string[]; points: string[]; part3_topic: string | null
}

export interface SpeakingFeedback {
  criteria: Record<string, { band: number; comment_uz: string }>
  criteria_labels: Record<string, string>
  overall_band: number
  summary_uz: string
  corrections: { original: string; improved: string; why_uz: string }[]
  sample_answer: string
  useful_phrases: string[]
  signals?: { words: number; duration: number; words_per_minute: number; confidence: number | null }
  pronunciation?: PronunciationAnalysis | null
}

/** Words the speech recogniser heard least clearly, with IPA and an Uzbek hint when the AI gave one. */
export interface PronunciationTip { ipa: string; tip_uz: string }
export interface PronunciationAnalysis {
  /** `word`: per-word probability (local Whisper); `segment`: per-phrase confidence (Groq). */
  source: 'word' | 'segment'
  words: { text: string; confidence: number; unclear: boolean }[]
  unclear: string[]
  tips: Record<string, PronunciationTip>
}

export interface MockPlanItem { index: number; part: SpeakingPart; question: string; points: string[]; topic_title: string; intro: string }
export interface MockAnswer {
  index: number; transcript: string; duration: number; skipped: boolean
  signals: { words: number; duration: number; words_per_minute: number; confidence: number | null } | null
  pronunciation: PronunciationAnalysis | null
}
export interface MockResult {
  criteria: Record<string, { band: number; comment_uz: string }>
  criteria_labels: Record<string, string>
  overall_band: number
  summary_uz: string
  answers: { index: number; tip_uz: string; better: string }[]
  pronunciation: { unclear: string[]; tips: Record<string, PronunciationTip> }
  signals: { answered: number; skipped: number; words: number; duration: number; words_per_minute: number; confidence: number | null }
}
export interface MockState {
  id: number; status: 'active' | 'done' | 'abandoned'
  plan: MockPlanItem[]; answers: MockAnswer[]; current: number
  rules: Record<string, PartRules>; closing: string
  result: MockResult | null; overall_band: number | null
  created_at: string; finished_at: string | null; xp_awarded: number
}
export interface MockOverview {
  active: MockState | null
  history: { id: number; overall_band: number | null; created_at: string; bands: Record<string, number> }[]
}

export interface ShadowingSet {
  id: string; level: string; title: string; emoji: string; sentences: { index: number; text: string; best: number | null }[]
  /** AI-written set on the learner's own topic; `subtitle` is the AI's English title. */
  custom?: boolean; subtitle?: string
}
export interface ShadowingSets {
  sets: ShadowingSet[]; custom: ShadowingSet[]; levels: string[]; custom_per_day: number
  speeds: { id: string; label: string; rate: string }[]; max_seconds: number; pass_accuracy: number
}
export interface ShadowingResult {
  item_id: string; sentence: string; transcript: string
  words: { text: string; ok: boolean }[]; missed: string[]; extra: string[]; accuracy: number
  pronunciation: PronunciationAnalysis | null; xp_awarded: number
}

export interface PictureCard { id: string; title: string; image: string; attempts: number }
export interface PictureResult {
  picture_id: string; transcript: string; duration: number; used: string[]; missed: string[]
  feedback: { feedback_uz: string; good_words: string[]; suggestions: { word: string; example: string }[]; model_answer: string } | null
  pronunciation: PronunciationAnalysis | null; xp_awarded: number
}

export interface SpeakingAttempt {
  id: number
  part: SpeakingPart
  points: string[]
  part3_topic: string | null
  question_id: string
  topic: string
  question: string
  transcript: string
  duration_seconds: number
  overall_band: number | null
  bands: Record<string, number | null>
  feedback?: SpeakingFeedback | null
  created_at: string
  xp_awarded?: number
}

export const CRITERIA_ORDER = ['fluency_coherence', 'lexical_resource', 'grammatical_range_accuracy', 'pronunciation'] as const

async function json<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let message = `${response.status} ${response.statusText}`
    try {
      const body = await response.json() as { detail?: unknown }
      if (typeof body.detail === 'string') message = body.detail
    } catch { /* not JSON */ }
    throw new ApiError(message, response.status)
  }
  return await response.json() as T
}

const get = <T,>(path: string) => authFetch(path, { headers: { Accept: 'application/json' } }).then(r => json<T>(r))
const post = <T,>(path: string) => authFetch(path, { method: 'POST', headers: { Accept: 'application/json' } }).then(r => json<T>(r))
/** Raw audio body (webm/ogg/m4a/wav), like the Part 1–3 upload. */
const sendJson = <T,>(method: string, path: string, body?: unknown) => authFetch(path, {
  method, headers: { Accept: 'application/json', ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
}).then(r => json<T>(r))
const postAudio = <T,>(path: string, audio: Blob) => authFetch(path, {
  method: 'POST',
  headers: { Accept: 'application/json', 'Content-Type': audio.type || 'application/octet-stream' },
  body: audio,
}).then(r => json<T>(r))

export const speakingApi = {
  topics: (part: SpeakingPart = 1) => get<SpeakingTopics>(`/api/speaking/topics?part=${part}`),
  question: (part: SpeakingPart, topic?: string | null, exclude?: string | null) => {
    const query = new URLSearchParams({ part: String(part) })
    if (topic) query.set('topic', topic)
    if (exclude) query.set('exclude', exclude)
    return get<SpeakingQuestion>(`/api/speaking/question?${query}`)
  },
  /** Raw audio body; `attempt` makes a retried upload return the stored result. */
  submit: (audio: Blob, questionId: string, attempt: string) =>
    postAudio<SpeakingAttempt>(`/api/speaking/attempts?question_id=${encodeURIComponent(questionId)}&attempt=${encodeURIComponent(attempt)}`, audio),
  attempts: (limit = 20) => get<{ attempts: SpeakingAttempt[] }>(`/api/speaking/attempts?limit=${limit}`),
  attempt: (id: number) => get<SpeakingAttempt>(`/api/speaking/attempts/${id}`),
}

export const mockApi = {
  overview: () => get<MockOverview>('/api/speaking/mock'),
  start: () => post<MockState>('/api/speaking/mock/start'),
  /** A retried upload for an answered question returns the state unchanged. */
  answer: (id: number, index: number, audio: Blob) => postAudio<MockState>(`/api/speaking/mock/${id}/answers?index=${index}`, audio),
  skip: (id: number, index: number) => post<MockState>(`/api/speaking/mock/${id}/answers/${index}/skip`),
  finish: (id: number) => post<MockState>(`/api/speaking/mock/${id}/finish`),
  abandon: (id: number) => post<MockState>(`/api/speaking/mock/${id}/abandon`),
}

export const shadowingApi = {
  sets: () => get<ShadowingSets>('/api/speaking/shadowing'),
  createCustom: (topic: string, level: string) => sendJson<ShadowingSet>('POST', '/api/speaking/shadowing/custom', { topic, level }),
  deleteCustom: (setId: string) => sendJson<{ ok: boolean }>('DELETE', `/api/speaking/shadowing/custom/${encodeURIComponent(setId)}`),
  submit: (setId: string, index: number, attempt: string, audio: Blob) =>
    postAudio<ShadowingResult>(`/api/speaking/shadowing/attempts?set=${encodeURIComponent(setId)}&index=${index}&attempt=${encodeURIComponent(attempt)}`, audio),
}

export const pictureApi = {
  list: () => get<{ pictures: PictureCard[]; max_seconds: number; ideal_seconds: number }>('/api/speaking/pictures'),
  submit: (id: string, attempt: string, audio: Blob) =>
    postAudio<PictureResult>(`/api/speaking/pictures/${encodeURIComponent(id)}/attempts?attempt=${encodeURIComponent(attempt)}`, audio),
}
