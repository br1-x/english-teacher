import assert from 'node:assert/strict'
import { test } from 'node:test'
import { gameWords, multiplier, nextRound, pointsFor, shortMeaning } from '../src/features/gamification/sixty.ts'

function seeded(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
}

test('combo multiplier grows every three hits and caps at five', () => {
  assert.deepEqual([0, 2, 3, 5, 6, 12, 99].map(multiplier), [1, 1, 2, 2, 3, 5, 5])
  assert.equal(pointsFor(0), 10)
  assert.equal(pointsFor(14), 50)
})

test('meanings are shortened and unusable cards are skipped', () => {
  assert.equal(shortMeaning('kuchli; qudratli'), 'kuchli')
  assert.equal(shortMeaning('olma (meva), olma daraxti'), 'olma')
  assert.equal(shortMeaning(null), '')
  const words = gameWords([
    { word: 'apple', translation_uz: 'olma' },
    { word: 'Apple', translation_uz: 'olma' },
    { word: 'brave', translation_uz: '' },
    { word: 'strong', translation_uz: 'kuchli; qudratli' },
  ])
  assert.deepEqual(words, [{ word: 'apple', meaning: 'olma' }, { word: 'strong', meaning: 'kuchli' }])
})

test('rounds have four unique options including the answer and never repeat the last word', () => {
  const words = ['apple', 'river', 'brave', 'strong', 'quiet', 'build'].map((word, i) => ({ word, meaning: `m${i}` }))
  const random = seeded(7)
  let previous: string | null = null
  for (let i = 0; i < 200; i++) {
    const round = nextRound(words, previous, random)
    assert.notEqual(round.word, previous)
    assert.equal(round.options.length, 4)
    assert.equal(new Set(round.options).size, 4)
    assert.ok(round.options.includes(round.answer))
    const target = words.find(w => w.word === round.word)!
    assert.equal(round.prompt, round.direction === 'en-uz' ? target.word : target.meaning)
    previous = round.word
  }
  assert.throws(() => nextRound(words.slice(0, 3), null))
})
