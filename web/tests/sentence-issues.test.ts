import assert from 'node:assert/strict'
import { test } from 'node:test'
import { revealPieces } from '../src/features/grammar/sentence-issues.ts'

test('marks every word inside an issue substring, case-insensitively', () => {
  const pieces = revealPieces('Yesterday I go to the park.', [{ text: 'i go', fix: 'I went', explanation_uz: 'Past Simple' }])
  assert.deepEqual(pieces.map(p => [p.text.trim(), p.issue]), [['Yesterday', null], ['I', 0], ['go', 0], ['to', null], ['the', null], ['park.', null]])
  assert.equal(pieces.map(p => p.text).join(''), 'Yesterday I go to the park.')
})

test('unknown or empty issue texts leave the sentence unmarked', () => {
  const pieces = revealPieces('She likes tea.', [{ text: 'coffee', fix: '', explanation_uz: '' }, { text: '', fix: '', explanation_uz: '' }])
  assert.ok(pieces.every(p => p.issue === null))
})
