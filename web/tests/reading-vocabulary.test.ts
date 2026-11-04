import assert from 'node:assert/strict'
import test from 'node:test'
import { highlightPassage } from '../src/features/reading/highlight.ts'

test('highlight whole words, retaining original punctuation and case', () => {
  const text = 'A river bank, not banking. BANK!'
  const parts = highlightPassage(text, ['bank'])
  assert.equal(parts.map(p => p.text).join(''), text)
  assert.deepEqual(parts.filter(p => p.itemIndex !== null).map(p => p.text), ['bank', 'BANK'])
})

test('longest phrase wins and shorter terms remain available elsewhere', () => {
  const parts = highlightPassage('River bank and bank; river\n bank.', ['bank', 'river bank'])
  assert.deepEqual(parts.filter(p => p.itemIndex !== null).map(p => [p.text, p.itemIndex]), [['River bank', 1], ['bank', 0], ['river\n bank', 1]])
})

test('escape regex punctuation in vocabulary without matching unrelated text', () => {
  const parts = highlightPassage('C++ and a.b and axb', ['C++', 'a.b'])
  assert.deepEqual(parts.filter(p => p.itemIndex !== null).map(p => p.text), ['C++', 'a.b'])
})

test('do not highlight inside Unicode words or corrupt emoji/text offsets', () => {
  const text = '🙂 bank écolebank banké bank.'
  const parts = highlightPassage(text, ['bank'])
  assert.equal(parts.map(p => p.text).join(''), text)
  assert.deepEqual(parts.filter(p => p.itemIndex !== null).map(p => p.offset), [3, 24])
})

test('empty terms and repeated case variants do not produce duplicate highlights', () => {
  assert.deepEqual(highlightPassage('Bank', ['', 'bank', 'BANK']).filter(p => p.itemIndex !== null).map(p => p.itemIndex), [1])
  assert.deepEqual(highlightPassage('plain text', []), [{ text: 'plain text', offset: 0, itemIndex: null }])
})
