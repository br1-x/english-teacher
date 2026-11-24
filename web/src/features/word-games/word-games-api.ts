import { authFetch } from '../../api/auth-fetch.ts'
import { get, json, post } from '../reading-bank/reading-bank-api.ts'

export type WordGame = 'collocation' | 'paraphrase'

export interface ChooseRound { mode: 'choose'; prompt: string; options: string[]; answer: number; accept: string[]; meaning_uz: string; sentence?: string }
export interface TypeRound { mode: 'type'; prompt: string; hint: string; accept: string[]; meaning_uz: string; sentence?: string }
export type GameRound = ChooseRound | TypeRound
/** An option index for a picked round, the typed text for a typed one. */
export type Pick = number | string

export interface GameRun { session: string; game: WordGame; items: GameRound[]; seconds_left: number | null; result: GameResult | null }
export interface GameStats { best_score: number; games_played: number }
export interface GameResult extends GameStats {
  score: number; correct: number; wrong: number; best_combo: number; xp_awarded: number; record: boolean; previous_best: number
}

export type DiffStatus = 'ok' | 'spelling' | 'wrong' | 'missing' | 'extra'
export interface DiffToken { expected: string | null; given: string | null; status: DiffStatus }
export interface DictationResult {
  id: string
  sentence: string
  translation_uz: string
  tokens: DiffToken[]
  correct_words: number
  total_words: number
  spelling: number
  wrong: number
  missing: number
  extra: number
  accuracy: number
  passed: boolean
  xp_awarded: number
}

export const wordGamesApi = {
  stats: (game: WordGame) => get<GameStats>(`/api/word-games/${game}`),
  start: (game: WordGame, session: string) => post<GameRun>(`/api/word-games/${game}/start`, { session }),
  finish: (game: WordGame, session: string, picks: Pick[]) =>
    post<GameResult>(`/api/word-games/${game}/${encodeURIComponent(session)}/finish`, { picks }),

  dictationSet: () => get<{ items: { id: string; words: number }[] }>('/api/word-games/dictation'),
  dictationCheck: (id: string, text: string) => post<DictationResult>(`/api/word-games/dictation/${encodeURIComponent(id)}/check`, { text }),
  /** The sentence's audio as a blob (the text itself stays on the server until checked). */
  dictationAudio: async (id: string, slow: boolean) => {
    const response = await authFetch(`/api/word-games/dictation/${encodeURIComponent(id)}/audio${slow ? '?slow=true' : ''}`)
    if (!response.ok) await json(response)
    return await response.blob()
  },
}
