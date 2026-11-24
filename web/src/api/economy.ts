/** Game economy API: spendable XP, hearts, streak freezes, the daily chest, Selfi outfits and the pair streak. */
import { authFetch } from './auth-fetch.ts'
import { ApiError } from './client.ts'

export type OutfitId = 'glasses' | 'bowtie' | 'scarf' | 'headphones' | 'doppi' | 'ielts_cap'

export interface HeartsState {
  hearts: number
  max: number
  next_heart_at: string | null
  /** Only on /api/economy and /api/economy/hearts (server clock, so phone clock skew does not matter). */
  seconds_to_next?: number | null
  refill_xp?: number
  regen_minutes?: number
}

export interface Economy {
  earned_xp: number
  spent_xp: number
  spendable_xp: number
  hearts: HeartsState
  coins: number
  outfit: OutfitId | null
  outfits: { id: OutfitId; price_xp: number; owned: boolean }[]
  freezes: { held: number; max: number; price_xp: number }
}

export interface ChestState {
  quests_done: number
  quests_total: number
  minutes: number
  goal_minutes: number
  ready: boolean
  opened: boolean
  reward: { kind: 'xp' | 'freeze' | 'coin'; amount: number } | null
  opened_now?: boolean
}

export interface PairDay { date: string; me: boolean; partner: boolean; both: boolean }
export interface PairState {
  pair: { id: number; partner_name: string; since: string; streak_days: number; me_today: boolean; partner_today: boolean; week: PairDay[] } | null
  incoming: { id: number; name: string }[]
  outgoing: { id: number; name: string } | null
}

export interface LevelTestCheck {
  question_id: number
  given: string
  correct: boolean
  answer: string
  explanation_uz: string
  checked: number
  correct_count: number
  total: number
  hearts: HeartsState
}

async function call<T>(path: string, body?: unknown): Promise<T> {
  const response = await authFetch(path, body === undefined ? { headers: { Accept: 'application/json' } } : {
    method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  })
  if (!response.ok) {
    let message = `${response.status} ${response.statusText}`
    try {
      const data: unknown = await response.json()
      if (data && typeof data === 'object' && 'detail' in data && typeof data.detail === 'string') message = data.detail
    } catch { /* not JSON */ }
    throw new ApiError(message, response.status)
  }
  return await response.json() as T
}

/** A fresh id per purchase click: a retried request is never charged twice. */
export function requestId() {
  return (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 48)
}

export const economyApi = {
  summary: () => call<Economy>('/api/economy'),
  hearts: () => call<HeartsState>('/api/economy/hearts'),
  refillHearts: () => call<HeartsState>('/api/economy/hearts/refill', { request_id: requestId() }),
  buyFreeze: () => call<Economy>('/api/economy/freeze', { request_id: requestId() }),
  buyOutfit: (outfit: OutfitId, pay: 'xp' | 'coin') => call<Economy>('/api/economy/outfits/buy', { outfit, pay }),
  equipOutfit: (outfit: OutfitId | null) => call<Economy>('/api/economy/outfits/equip', { outfit }),
  chest: () => call<ChestState>('/api/economy/chest'),
  openChest: () => call<ChestState>('/api/economy/chest/open', {}),
  pair: () => call<PairState>('/api/pair'),
  invite: (username: string) => call<PairState>('/api/pair/invite', { username }),
  respond: (id: number, accept: boolean) => call<PairState>(`/api/pair/${id}/respond`, { accept }),
  leave: (id: number) => call<PairState>(`/api/pair/${id}/leave`, {}),
  levelTestCheck: (attemptId: string, questionId: number, answer: string) =>
    call<LevelTestCheck>(`/api/grammar/level-test/${encodeURIComponent(attemptId)}/check`, { question_id: questionId, answer }),
}
