import assert from 'node:assert/strict'
import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

const root = new URL('../src/', import.meta.url).pathname

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name)
    if (statSync(path).isDirectory()) return sources(path)
    return /\.(ts|tsx)$/.test(name) ? [path] : []
  })
}

function coreRange(): Set<number> {
  const css = readFileSync(join(root, 'emoji-font.css'), 'utf8')
  const block = css.split('@font-face').find(part => part.includes('selfemoji-core'))!
  const ranges = block.match(/unicode-range: ([^;]+);/)![1]!
  const covered = new Set<number>()
  for (const part of ranges.split(',')) {
    const [from, to] = part.trim().replace(/U\+/g, '').split('-')
    for (let cp = parseInt(from!, 16); cp <= parseInt(to ?? from!, 16); cp++) covered.add(cp)
  }
  return covered
}

test('every pictographic emoji in the app is in the precached core emoji font', () => {
  const covered = coreRange()
  const missing = new Set<string>()
  for (const file of sources(root)) {
    for (const char of readFileSync(file, 'utf8')) {
      const cp = char.codePointAt(0)!
      if (cp >= 0x1f300 && cp <= 0x1faff && !(cp >= 0x1f3fb && cp <= 0x1f3ff) && !covered.has(cp)) missing.add(char)
    }
  }
  assert.deepEqual([...missing], [], 'Run scripts/emoji/build_emoji_font.py to add these to the core font')
})

test('the service worker precaches the current core font', () => {
  const css = readFileSync(join(root, 'emoji-font.css'), 'utf8')
  const core = css.match(/\/fonts\/selfemoji-core-[0-9a-f]+\.ttf/)![0]
  assert.ok(readFileSync(join(root, '../public/sw.js'), 'utf8').includes(core))
})
