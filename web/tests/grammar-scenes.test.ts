import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { SCENES } from '../src/features/grammar/scenes/registry.ts'
import { sceneLoaderFor } from '../src/features/grammar/scenes/lookup.ts'

const scenesDir = new URL('../src/features/grammar/scenes/', import.meta.url)

function topicIds(): string[] {
  const source = readFileSync(new URL('../../backend/services/grammar_course.py', import.meta.url), 'utf8')
  const syllabus = source.slice(source.indexOf('SYLLABUS = {'), source.indexOf('TOPICS = '))
  const ids: string[] = []
  let level = ''
  for (const line of syllabus.split('\n')) {
    const levelMatch = line.match(/'(A1|A2|B1|B2|C1)': \[/)
    if (levelMatch) level = levelMatch[1]!.toLowerCase()
    for (const [, slug] of line.matchAll(/\('([a-z0-9-]+)', '/g)) ids.push(`${level}-${slug}`)
  }
  return ids
}

function sceneFiles(): string[] {
  return readdirSync(scenesDir)
    .filter(name => name.endsWith('.tsx'))
    .map(name => name.slice(0, -'.tsx'.length))
    .sort()
}

test('registry only lists known grammar topics and every scene file is registered', () => {
  const known = new Set(topicIds())
  const keys = Object.keys(SCENES).sort()
  for (const key of keys) assert.ok(known.has(key), `registry key ${key} is not a grammar topic`)
  assert.deepEqual(keys, sceneFiles(), 'run `npm --prefix web run gen:grammar-scenes`')
})

test('registry covers every grammar topic once all scenes exist', t => {
  const ids = topicIds()
  assert.equal(ids.length, 101)
  if (sceneFiles().length < ids.length) {
    t.skip(`${sceneFiles().length}/${ids.length} scene files written so far`)
    return
  }
  assert.deepEqual(Object.keys(SCENES).sort(), [...ids].sort())
})

test('unknown and prototype ids resolve to no scene, so the fallback is shown', () => {
  assert.equal(sceneLoaderFor('no-such-topic'), undefined)
  assert.equal(sceneLoaderFor(''), undefined)
  assert.equal(sceneLoaderFor('constructor'), undefined)
  assert.equal(sceneLoaderFor('__proto__'), undefined)
  assert.equal(sceneLoaderFor('toString'), undefined)
})

test('every registered loader is a function', () => {
  for (const id of Object.keys(SCENES)) assert.equal(typeof sceneLoaderFor(id), 'function')
})
