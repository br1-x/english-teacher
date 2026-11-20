import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lookupForm, rangeBetween, tokenize, toggleRange } from '../src/components/word-tokens.ts'

test('tokenize keeps every character and gives absolute word offsets', () => {
  const text = "It’s a well-known fact, isn't it?"
  const tokens = tokenize(text, 100)
  assert.equal(tokens.map(token => token.text).join(''), text)
  const words = tokens.filter(token => token.kind === 'word')
  assert.deepEqual(words.map(word => word.text), ['It’s', 'a', 'well-known', 'fact', "isn't", 'it'])
  assert.deepEqual(words.map(word => word.offset - 100), words.map(word => text.indexOf(word.text)))
})

test('tokenize handles text without words and non-latin letters', () => {
  assert.deepEqual(tokenize('...'), [{ kind: 'gap', text: '...', offset: 0 }])
  assert.deepEqual(tokenize('Oʻzbek café 2026').filter(t => t.kind === 'word').map(t => t.text), ['Oʻzbek', 'café', '2026'])
})

test('rangeBetween works in both directions and ignores unknown offsets', () => {
  const order = [0, 5, 9, 14]
  assert.deepEqual(rangeBetween(order, 5, 14), [5, 9, 14])
  assert.deepEqual(rangeBetween(order, 14, 5), [5, 9, 14])
  assert.deepEqual(rangeBetween(order, 9, 9), [9])
  assert.deepEqual(rangeBetween(order, 9, 99), [9])
})

test('toggleRange marks a partially marked range and clears a fully marked one', () => {
  const partly = toggleRange(new Set([5]), [5, 9])
  assert.deepEqual([...partly].sort((a, b) => a - b), [5, 9])
  assert.deepEqual([...toggleRange(partly, [5, 9])], [])
  assert.deepEqual([...toggleRange(new Set([1]), [])], [1])
})

test('lookupForm normalises curly apostrophes, spacing and case', () => {
  assert.equal(lookupForm('  Isn’t   IT '), "isn't it")
})
