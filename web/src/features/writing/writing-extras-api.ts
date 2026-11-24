import { ApiError } from '../../api/client.ts'
import { authFetch } from '../../api/auth-fetch.ts'

/** A plain phrase in the essay and a stronger Band 7+ alternative (`services/writing_phrases.py`). */
export interface PhraseUpgrade { plain: string; better: string; why_uz: string }

export interface RevisionSentence {
  index: number
  original: string
  why_uz: string
  status: 'open' | 'accepted' | 'revealed'
  attempts: number
  rewrite: string
  hint_uz: string
  can_reveal: boolean
  /** The suggested correction — only once accepted or revealed. */
  improved: string | null
}

export interface WritingRevision {
  submission_id: number
  sentences: RevisionSentence[]
  upgrades: PhraseUpgrade[]
  revised_body: string | null
  revised_band: number | null
  revised_criteria: Record<string, number> | null
  xp_awarded?: number
}

export interface Task2Plan {
  thesis: string
  ideas: string[]
  paragraphs: { title_uz: string; prompt_uz: string; starter: string }[]
  recognise_uz: string
}
export interface Task2Question { id: string; topic: string; type: string; question: string; written: boolean; plan: Task2Plan }
export interface Task2Bank {
  topics: { id: string; title: string; emoji: string }[]
  types: { id: string; title: string; short: string }[]
  questions: Task2Question[]
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await authFetch(path, { ...init, headers: { Accept: 'application/json', ...(init?.body ? { 'Content-Type': 'application/json' } : {}) } })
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

const post = <T,>(path: string, body?: unknown) => request<T>(path, { method: 'POST', ...(body === undefined ? {} : { body: JSON.stringify(body) }) })

export const writingExtrasApi = {
  task2Bank: () => request<Task2Bank>('/api/writing/task2-bank'),
  phraseUpgrades: () => request<{ upgrades: PhraseUpgrade[] }>('/api/writing/phrase-upgrades'),
  /** `null` for essays checked before the rewrite loop existed. */
  revision: (id: number) => request<WritingRevision>(`/api/writing/submissions/${id}/revision`)
    .catch((caught: unknown) => { if (caught instanceof ApiError && caught.status === 404) return null; throw caught }),
  check: (id: number, index: number, text: string) => post<WritingRevision>(`/api/writing/submissions/${id}/revision/sentences/${index}`, { text }),
  reveal: (id: number, index: number) => post<WritingRevision>(`/api/writing/submissions/${id}/revision/sentences/${index}/reveal`),
  finish: (id: number, body: string) => post<WritingRevision>(`/api/writing/submissions/${id}/revision/finish`, { body }),
}

function phrasePattern(plain: string) {
  return new RegExp(`(?<![\\w'])${plain.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w'])`, 'i')
}

export function containsPhrase(text: string, plain: string): boolean {
  return phrasePattern(plain).test(text)
}

/** Replaces the first case-insensitive whole-phrase match, keeping a capital first letter. */
export function replacePhrase(text: string, plain: string, better: string): string {
  return text.replace(phrasePattern(plain), match => /^[A-Z]/.test(match) ? better[0]!.toUpperCase() + better.slice(1) : better)
}
