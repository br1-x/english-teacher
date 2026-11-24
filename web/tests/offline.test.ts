import assert from 'node:assert/strict'
import { test } from 'node:test'

class MemoryStorage {
  data = new Map<string, string>()
  getItem(key: string) { return this.data.get(key) ?? null }
  setItem(key: string, value: string) { this.data.set(key, value) }
  removeItem(key: string) { this.data.delete(key) }
}
const storage = new MemoryStorage()
const target = new EventTarget()
Object.assign(globalThis, {
  window: { localStorage: storage, addEventListener: target.addEventListener.bind(target),
    removeEventListener: target.removeEventListener.bind(target), dispatchEvent: target.dispatchEvent.bind(target) },
})
const offline = await import('../src/lib/offline.ts')
const signIn = (id: number) => storage.setItem('_selfeng_acc', JSON.stringify({ id, username: `u${id}`, name: 'L' }))

const cards = [{ id: 1, word: 'thrive', status: 'new', times_seen: 0 }, { id: 2, word: 'cope', status: 'reviewing', times_seen: 3 }]

test('only allow-listed GETs are cached, per account', () => {
  assert.ok(offline.isCacheable('/api/progress/vocabulary/due?limit=20'))
  assert.ok(offline.isCacheable('/api/reading-bank/p1-7'))
  assert.ok(!offline.isCacheable('/api/auth/me') && !offline.isCacheable('/api/reading-bank/p1-7/submit'))
  signIn(1)
  offline.storeResponse('/api/progress/vocabulary/due?limit=20', JSON.stringify(cards))
  assert.equal(JSON.parse(offline.cachedResponse('/api/progress/vocabulary/due?limit=20')!).length, 2)
  signIn(2)
  assert.equal(offline.cachedResponse('/api/progress/vocabulary/due?limit=20'), null)
})

test('an offline review answers from the cache, is queued and leaves the due list', async () => {
  signIn(1)
  const body = JSON.stringify({ quality: 4, review_id: 'r-1' })
  const response = offline.queueOffline('/api/progress/vocabulary/2/review', body)
  const card = await response.json() as { id: number; times_seen: number; due_at: string }
  assert.equal(card.id, 2)
  assert.equal(card.times_seen, 4)
  assert.deepEqual(offline.pendingWrites().map(w => [w.path, w.body]), [['/api/progress/vocabulary/2/review', body]])
  const due = JSON.parse(offline.cachedResponse('/api/progress/vocabulary/due?limit=20')!) as { id: number }[]
  assert.deepEqual(due.map(c => c.id), [1])
})

test('an offline Reading submission is queued with its attempt key and reported to the page', () => {
  signIn(1)
  const body = JSON.stringify({ attempt: 'attempt-1', answers: { 1: 'TRUE' }, duration_seconds: 60 })
  assert.ok(offline.isQueueable('POST', '/api/reading-bank/p1-7/submit'))
  assert.throws(() => offline.queueOffline('/api/reading-bank/p1-7/submit', body), offline.OfflineQueuedError)
  assert.equal(offline.pendingWrites().at(-1)!.body, body)
})

test('signing out clears that account’s cache and queue only', () => {
  signIn(2)
  offline.storeResponse('/api/xp/summary', '{"total_xp":5}')
  signIn(1)
  offline.clearOfflineData()
  assert.equal(offline.pendingWrites().length, 0)
  assert.equal(offline.cachedResponse('/api/progress/vocabulary/due?limit=20'), null)
  signIn(2)
  assert.equal(offline.cachedResponse('/api/xp/summary'), '{"total_xp":5}')
})
