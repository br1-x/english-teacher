/**
 * Offline support for the app: a per-account cache of a few GET responses (due vocabulary,
 * recently opened Reading tests, Today page numbers) and an outbox of writes made while offline.
 *
 * Only a network failure falls back to the cache — a 401 or any other server answer never does,
 * so a signed-out session is never masked by stale data. Every key carries the account id, and
 * signing out clears that account's cache and queue.
 *
 * Queued writes carry their own idempotency key (vocabulary `review_id`, Reading `attempt`),
 * so replaying one that already reached the server changes nothing.
 */

const CACHE_PREFIX = 'selfeng-offline:'
const OUTBOX_PREFIX = 'selfeng-outbox:'
const OUTBOX_EVENT = 'selfeng-outbox-change'
const MAX_CACHE_ENTRIES = 40
const MAX_ENTRY_CHARS = 600_000

const CACHEABLE = [
  /^\/api\/progress\/vocabulary(\/due)?(\?.*)?$/,
  /^\/api\/progress\/(summary|plan|skills)$/,
  /^\/api\/progress\/tests(\?.*)?$/,
  /^\/api\/achievements\/summary$/,
  /^\/api\/xp\/summary$/,
  /^\/api\/insights\/(band|daily-plan|weekly-goal)$/,
  /^\/api\/reading-bank$/,
  /^\/api\/reading-bank\/(attempts\/\d+|[^/?]+)$/,
]
const VOCAB_REVIEW = /^\/api\/progress\/vocabulary\/(\d+)\/review$/
const READING_SUBMIT = /^\/api\/reading-bank\/[^/?]+\/submit$/

export const QUEUED_MESSAGE = 'Internet yoʼq — javoblaringiz saqlandi. Ulanish qaytishi bilan avtomatik yuboriladi va natija «Reading testlar» roʼyxatida chiqadi.'

/** A write that could not reach the server and now waits in the outbox. */
export class OfflineQueuedError extends Error {
  constructor() {
    super(QUEUED_MESSAGE)
    this.name = 'OfflineQueuedError'
  }
}

export interface QueuedWrite { id: string; path: string; body: string; queuedAt: number }

function storage(): Storage | null {
  try { return window.localStorage } catch { return null }
}

/** The signed-in account (AuthGate keeps it in `_selfeng_acc`); nothing is cached without one. */
function accountId(): string | null {
  try {
    const raw = storage()?.getItem('_selfeng_acc')
    const id = raw ? (JSON.parse(raw) as { id?: unknown }).id : null
    return typeof id === 'number' ? String(id) : null
  } catch { return null }
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = storage()?.getItem(key)
    return raw ? JSON.parse(raw) as T : fallback
  } catch { return fallback }
}

export function newRequestId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`
}

/* ------------------------------------------------------------------ */
/* GET cache                                                           */

export function isCacheable(path: string) {
  return CACHEABLE.some(rule => rule.test(path))
}

function indexKey(account: string) { return `${CACHE_PREFIX}${account}:index` }

export function storeResponse(path: string, body: string) {
  const account = accountId()
  const store = storage()
  if (!account || !store || body.length > MAX_ENTRY_CHARS) return
  const index = readJson<string[]>(indexKey(account), []).filter(item => item !== path)
  index.unshift(path)
  // Evict the least recently stored entries; on a full storage keep evicting until it fits.
  while (index.length) {
    for (const stale of index.splice(MAX_CACHE_ENTRIES)) store.removeItem(`${CACHE_PREFIX}${account}:${stale}`)
    try {
      store.setItem(`${CACHE_PREFIX}${account}:${path}`, body)
      store.setItem(indexKey(account), JSON.stringify(index))
      return
    } catch {
      if (index.length <= 1) return
      const stale = index.pop()!
      store.removeItem(`${CACHE_PREFIX}${account}:${stale}`)
    }
  }
}

/** The stored body, with cards already reviewed offline left out of the due list. */
export function cachedResponse(path: string): string | null {
  const account = accountId()
  const body = account ? storage()?.getItem(`${CACHE_PREFIX}${account}:${path}`) ?? null : null
  if (!body || !path.startsWith('/api/progress/vocabulary/due')) return body
  const reviewed = new Set(pendingWrites().map(write => VOCAB_REVIEW.exec(write.path)?.[1]).filter(Boolean).map(Number))
  try {
    return JSON.stringify((JSON.parse(body) as { id: number }[]).filter(card => !reviewed.has(card.id)))
  } catch { return body }
}

function findCachedCard(cardId: number): Record<string, unknown> | null {
  const account = accountId()
  if (!account) return null
  for (const path of readJson<string[]>(indexKey(account), [])) {
    if (!path.startsWith('/api/progress/vocabulary')) continue
    const cards = readJson<Record<string, unknown>[]>(`${CACHE_PREFIX}${account}:${path}`, [])
    const card = Array.isArray(cards) ? cards.find(item => item.id === cardId) : undefined
    if (card) return card
  }
  return null
}

/* ------------------------------------------------------------------ */
/* Outbox                                                              */

function outboxKey(account: string) { return `${OUTBOX_PREFIX}${account}` }

export function pendingWrites(): QueuedWrite[] {
  const account = accountId()
  return account ? readJson<QueuedWrite[]>(outboxKey(account), []) : []
}

function saveOutbox(writes: QueuedWrite[]) {
  const account = accountId()
  if (!account) return
  try {
    if (writes.length) storage()?.setItem(outboxKey(account), JSON.stringify(writes))
    else storage()?.removeItem(outboxKey(account))
  } catch { /* storage full: the write is lost like any failed request */ }
  window.dispatchEvent(new Event(OUTBOX_EVENT))
}

export function removeWrite(id: string) {
  saveOutbox(pendingWrites().filter(write => write.id !== id))
}

export function onOutboxChange(fn: () => void) {
  window.addEventListener(OUTBOX_EVENT, fn)
  return () => window.removeEventListener(OUTBOX_EVENT, fn)
}

export function isQueueable(method: string, path: string) {
  return method === 'POST' && (VOCAB_REVIEW.test(path) || READING_SUBMIT.test(path))
}

function localDate(days: number) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

/**
 * Queues a write that failed for lack of network. An SRS review answers at once with the
 * card as the learner will roughly see it (the server sets the exact next date on replay);
 * a Reading submission cannot be graded offline, so the caller gets OfflineQueuedError.
 */
export function queueOffline(path: string, body: string): Response {
  const account = accountId()
  if (!account) throw new OfflineQueuedError()
  saveOutbox([...pendingWrites(), { id: newRequestId(), path, body, queuedAt: Date.now() }])
  const review = VOCAB_REVIEW.exec(path)
  const card = review ? findCachedCard(Number(review[1])) : null
  if (!card) throw new OfflineQueuedError()
  const quality = Number((JSON.parse(body) as { quality?: unknown }).quality)
  const days = quality < 3 ? 1 : card.status === 'mastered' ? 21 : card.status === 'reviewing' ? 7 : 3
  const updated = { ...card, times_seen: Number(card.times_seen ?? 0) + 1, due_at: localDate(days) }
  return new Response(JSON.stringify(updated), { status: 200, headers: { 'Content-Type': 'application/json', 'X-SelfENG-Offline': '1' } })
}

/** Signing out removes the account's cached responses and unsent writes from this device. */
export function clearOfflineData() {
  const account = accountId()
  const store = storage()
  if (!account || !store) return
  for (const path of readJson<string[]>(indexKey(account), [])) store.removeItem(`${CACHE_PREFIX}${account}:${path}`)
  store.removeItem(indexKey(account))
  saveOutbox([])
}
