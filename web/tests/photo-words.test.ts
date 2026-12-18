import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  PHOTO_MAX_SIDE,
  PHOTO_WORD_LIMIT,
  addManualWord,
  normalizeWord,
  prepareWordsForSave,
  scaleToFit,
  toggleWord,
} from '../src/features/vocabulary/photo-words.ts'

test('normalizeWord lowercases, collapses spaces and unifies apostrophes', () => {
  assert.equal(normalizeWord('  Pizza   Margherita '), 'pizza margherita')
  assert.equal(normalizeWord('Caesar’s'), "caesar's")
  assert.equal(normalizeWord('self-service'), 'self-service')
})

test('normalizeWord rejects non-English or empty input instead of guessing', () => {
  assert.equal(normalizeWord(''), null)
  assert.equal(normalizeWord('   '), null)
  assert.equal(normalizeWord('café'), null)
  assert.equal(normalizeWord('pizza 2'), null)
  assert.equal(normalizeWord('x'.repeat(121)), null)
})

test('toggleWord selects and deselects without exceeding the limit of three', () => {
  let selected: string[] = []
  selected = toggleWord(selected, 'soup')
  selected = toggleWord(selected, 'salad')
  selected = toggleWord(selected, 'bread')
  assert.deepEqual(selected, ['soup', 'salad', 'bread'])
  // Fourth word is ignored while the limit is full.
  assert.deepEqual(toggleWord(selected, 'tea'), ['soup', 'salad', 'bread'])
  // Deselecting frees a slot.
  assert.deepEqual(toggleWord(selected, 'salad'), ['soup', 'bread'])
  assert.equal(PHOTO_WORD_LIMIT, 3)
})

test('addManualWord enforces the limit and reports invalid input', () => {
  const ok = addManualWord(['soup'], 'Pizza')
  assert.deepEqual(ok, { selected: ['soup', 'pizza'], error: null })

  const dup = addManualWord(['soup'], 'SOUP')
  assert.deepEqual(dup, { selected: ['soup'], error: null })

  const full = addManualWord(['a-word', 'bread', 'salad'], 'tea')
  assert.equal(full.selected.length, 3)
  assert.match(full.error ?? '', /3 ta so'z/)

  const bad = addManualWord([], '123')
  assert.deepEqual(bad.selected, [])
  assert.ok(bad.error)
})

test('prepareWordsForSave dedupes, normalizes, caps at limit and reports invalid words', () => {
  const result = prepareWordsForSave(['Soup', 'soup', 'café', 'Bread', '', 'salad', 'tea'])
  assert.deepEqual(result.words, ['soup', 'bread', 'salad'])
  assert.deepEqual(result.invalid, ['café'])
})

test('scaleToFit keeps aspect ratio and never upscales', () => {
  assert.deepEqual(scaleToFit(4000, 3000), { width: PHOTO_MAX_SIDE, height: 1200 })
  assert.deepEqual(scaleToFit(800, 600), { width: 800, height: 600 })
  assert.deepEqual(scaleToFit(0, 600), { width: 0, height: 0 })
})
