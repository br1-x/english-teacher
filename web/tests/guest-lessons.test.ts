import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import {
  freeRoute, grammarPath, landingGrammar, landingShadowing, shadowPath, isSafeContentId,
  type GrammarRow, type ShadowRow,
} from '../src/features/guest/guest-content.ts'

const bundle = (name: string) => new URL(`../public/offline/${name}`, import.meta.url)
const readJson = (name: string) => JSON.parse(readFileSync(bundle(name), 'utf8'))
const FORBIDDEN = ['answer', 'answers', 'alternatives', 'correction', 'wrong_index', 'drills', 'questions', 'discovery', 'guided', 'production', 'solution', 'model_answer']

function keys(value: unknown, out: string[] = []): string[] {
  if (Array.isArray(value)) value.forEach(child => keys(child, out))
  else if (value && typeof value === 'object') for (const [key, child] of Object.entries(value)) { out.push(key); keys(child, out) }
  return out
}

test('/free routes: grammar ids open teaching pages, shadow- prefix opens shadowing sets, junk is rejected', () => {
  assert.deepEqual(freeRoute('a1-articles'), { kind: 'grammar', id: 'a1-articles' })
  assert.deepEqual(freeRoute('shadow-a2-daily'), { kind: 'shadow', id: 'a2-daily' })
  assert.equal(grammarPath('a1-be'), '/free/a1-be')
  assert.equal(shadowPath('b1-travel'), '/free/shadow-b1-travel')
  for (const id of [undefined, '', 'shadow-', '../etc', 'A1-Articles', 'shadow-../x', 'a1 be', '__proto__']) assert.equal(freeRoute(id), null, String(id))
  assert.equal(isSafeContentId('a1-articles'), true)
  assert.equal(isSafeContentId('a1/articles'), false)
})

test('landing picks the first eight A1 grammar topics and the first three shadowing sets in order', () => {
  const grammar: GrammarRow[] = [
    { id: 'a2-x', level: 'A2', title: 'x', order: 1 },
    ...Array.from({ length: 10 }, (_, i) => ({ id: `a1-${i}`, level: 'A1', title: `t${i}`, order: 20 - i })),
  ]
  const picked = landingGrammar(grammar)
  assert.equal(picked.length, 8)
  assert.deepEqual(picked.map(row => row.order), [11, 12, 13, 14, 15, 16, 17, 18])
  const shadow: ShadowRow[] = [3, 1, 2, 4].map(order => ({ id: `s${order}`, level: 'A2', title: '', emoji: '', order, count: 6 }))
  assert.deepEqual(landingShadowing(shadow).map(row => row.id), ['s1', 's2', 's3'])
})

test('offline grammar bundle: every topic has teaching content and no answer keys or drills', () => {
  const index = readJson('grammar/index.json') as GrammarRow[]
  assert.equal(index.length, 101)
  const files = readdirSync(new URL('../public/offline/grammar/', import.meta.url)).filter(name => name.endsWith('.json') && name !== 'index.json')
  assert.equal(files.length, index.length)
  for (const row of index) {
    const topic = readJson(`grammar/${row.id}.json`)
    assert.equal(topic.id, row.id)
    assert.ok(topic.teaching && typeof topic.teaching === 'object', row.id)
    const leaked = keys(topic).filter(key => FORBIDDEN.includes(key))
    assert.deepEqual(leaked, [], `${row.id} leaks ${leaked.join(', ')}`)
  }
})

test('offline shadowing bundle mirrors the curated sets with six sentences each', () => {
  const index = readJson('shadowing/index.json') as ShadowRow[]
  assert.equal(index.length, 27)
  for (const row of index) {
    const set = readJson(`shadowing/${row.id}.json`)
    assert.equal(set.id, row.id)
    assert.equal(set.sentences.length, row.count)
    assert.equal(row.count, 6)
    assert.ok(set.sentences.every((sentence: unknown) => typeof sentence === 'string' && sentence.length > 0))
    assert.deepEqual(keys(set).filter(key => ['answer', 'score', 'accuracy', 'user_id', 'recording', 'transcript'].includes(key)), [])
  }
})
