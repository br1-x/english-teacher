import assert from 'node:assert/strict'
import { test } from 'node:test'
import { duelLink, multiplier, pointsFor, scorePicks } from '../src/features/game/duel.ts'
import { answeredCount, clockOffset, formatClock, secondsLeft, wordCount } from '../src/features/mock/clock.ts'

test('duel scoring matches the server rules', () => {
  assert.deepEqual([0, 2, 3, 6, 12, 40].map(multiplier), [1, 1, 2, 3, 5, 5])
  assert.equal(pointsFor(3), 20)
  // Same picks as backend test: wrong, then three right -> 10 + 10 + 10.
  assert.deepEqual(scorePicks([0, 0, 0, 0], [1, 0, 0, 0]), { score: 30, correct: 3, best_combo: 3 })
  assert.equal(scorePicks([0, 0, 0, 0, 0], [0, 0, 0, 0, 0]).score, 10 + 10 + 10 + 20 + 20)
})

test('duel links always point at the public site', () => {
  assert.equal(duelLink('abc-123', 'https://selfeng.duckdns.org/'), 'https://selfeng.duckdns.org/game/duel/abc-123')
  assert.equal(duelLink('a b', 'https://x.test'), 'https://x.test/game/duel/a%20b')
})

test('mock countdown follows the server clock, not the device clock', () => {
  const received = Date.parse('2026-11-21T10:00:00Z')
  // Device clock is 2 minutes fast.
  const offset = clockOffset('2026-11-21T09:58:00Z', received)
  assert.equal(offset, -120_000)
  assert.equal(secondsLeft('2026-11-21T10:28:00Z', offset, received), 30 * 60)
  assert.equal(secondsLeft('2026-11-21T09:00:00Z', offset, received), 0)
  assert.equal(secondsLeft(null, 0), 0)
})

test('formatting helpers', () => {
  assert.equal(formatClock(3600 + 65), '1:01:05')
  assert.equal(formatClock(59), '0:59')
  assert.equal(wordCount('  The  quick brown\nfox '), 4)
  assert.equal(wordCount(''), 0)
  assert.equal(answeredCount({ 1: 'a', 2: '', 3: [], 4: ['x'], 5: null, 6: { a: 1 } }), 3)
})

test('repeated notes prompts are trimmed around their own gap', async () => {
  const { gapContext } = await import('../src/features/mock/clock.ts')
  const notes = 'Requirements · Maximum size of photos is 30 cm. ' + 'x '.repeat(80) + 'The ______ is a good place for a drink. ' + 'y '.repeat(80)
  const short = gapContext(notes)
  assert.ok(short.includes('______') && short.length < 200 && short.startsWith('…') && short.endsWith('…'))
  assert.equal(gapContext('Name: ______'), 'Name: ______')
  assert.equal(gapContext('A long prompt without any gap '.repeat(10)), 'A long prompt without any gap '.repeat(10))
})
