import assert from 'node:assert/strict'
import { test } from 'node:test'
import { nextPictureRound, pictureDeck, PICTURE_OPTIONS } from '../src/features/gamification/pictures.ts'
import { bundledPictureWords, localImageFor } from '../src/features/vocabulary/local-images.ts'

function seeded(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }
}

test('deck puts the learner’s pictured words first and skips words without a picture', () => {
  const deck = pictureDeck(['apple', 'lion', 'river', 'book'], ['Lion', 'serendipity', 'apple', 'lion'])
  assert.deepEqual(deck, [
    { word: 'lion', mine: true }, { word: 'apple', mine: true },
    { word: 'river', mine: false }, { word: 'book', mine: false },
  ])
})

test('rounds alternate modes, never repeat the previous word and keep unique options', () => {
  const random = seeded(7)
  const deck = pictureDeck(bundledPictureWords(), ['apple', 'tiger'])
  let round = nextPictureRound(deck, null, random)
  for (let i = 0; i < 200; i++) {
    const next = nextPictureRound(deck, round, random)
    assert.notEqual(next.word, round.word)
    assert.notEqual(next.mode, round.mode)
    assert.equal(next.options.length, PICTURE_OPTIONS)
    assert.equal(new Set(next.options).size, PICTURE_OPTIONS)
    assert.ok(next.options.includes(next.word))
    round = next
  }
})

test('every bundled picture word resolves to a local image', () => {
  const words = bundledPictureWords()
  assert.ok(words.length >= 100)
  for (const word of words) assert.ok(localImageFor(word)?.startsWith('/vocab-images/'))
})
