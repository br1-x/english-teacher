import assert from 'node:assert/strict'
import { test } from 'node:test'
import { crackedTopics, crownPips, masteryCaption } from '../src/features/grammar/mastery.ts'
import { SFX, sfxDuration } from '../src/lib/sfx.ts'

test('crown pips show earned slots and clamp bad values', () => {
  assert.deepEqual(crownPips({ crowns: 2, max: 5, cracked: false }), [true, true, false, false, false])
  assert.deepEqual(crownPips(undefined), [false, false, false, false, false])
  assert.deepEqual(crownPips({ crowns: 9, max: 5, cracked: false }), [true, true, true, true, true])
  assert.deepEqual(crownPips({ crowns: -1, max: 3, cracked: false }), [false, false, false])
})

test('captions explain the next crown and cracked topics', () => {
  assert.match(masteryCaption(undefined), /birinchi tojni/)
  assert.match(masteryCaption({ crowns: 3, max: 5, cracked: true, days_idle: 20 }), /Takrorlash kerak/)
  assert.match(masteryCaption({ crowns: 2, max: 5, cracked: false, next_accuracy: 85 }), /85%/)
  assert.match(masteryCaption({ crowns: 5, max: 5, cracked: false, next_accuracy: null }), /toʼliq/)
})

test('cracked topics are listed most neglected first', () => {
  const topics = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]
  const mastery = {
    a: { crowns: 1, max: 5, cracked: true, days_idle: 15 },
    b: { crowns: 2, max: 5, cracked: false, days_idle: 3 },
    c: { crowns: 4, max: 5, cracked: true, days_idle: 40 },
  }
  assert.deepEqual(crackedTopics(topics, mastery).map(t => t.id), ['c', 'a'])
  assert.deepEqual(crackedTopics(topics, undefined), [])
})

test('every sound effect is short and well formed', () => {
  for (const [name, notes] of Object.entries(SFX)) {
    assert.ok(notes.length > 0, name)
    assert.ok(sfxDuration(name as keyof typeof SFX) < 1.2, name)
    for (const note of notes) assert.ok(note.freq > 20 && note.len > 0 && note.at >= 0, name)
  }
})
