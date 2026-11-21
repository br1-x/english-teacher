import assert from "node:assert/strict"
import { test } from "node:test"
import { LISTENING_GUIDE } from "../src/features/guides/listening-content.ts"
import { WRITING_GUIDE } from "../src/features/guides/writing-content.ts"

for (const guide of [LISTENING_GUIDE, WRITING_GUIDE]) {
  test(`${guide.id} guide sections are routable and complete`, () => {
    const all = [...guide.sections, ...guide.extras]
    const ids = all.map(section => section.id)
    assert.equal(new Set(ids).size, ids.length, "section ids must be unique")
    for (const section of all) {
      assert.match(section.id, /^[a-z0-9-]+$/, `${section.id} must be URL-safe`)
      assert.ok(section.blocks.length > 0, `${section.id} needs content`)
      assert.ok(section.prompts.length > 0, `${section.id} needs starter questions`)
      for (const block of section.blocks) {
        assert.ok(block.text || block.items || block.tags || block.examples || block.table, `${section.id}/${block.title} is empty`)
        for (const row of block.table?.rows ?? []) assert.equal(row.length, block.table!.head.length, `${block.title} row width`)
      }
    }
  })
}

test("listening guide covers four sections of ten questions", () => {
  assert.deepEqual(LISTENING_GUIDE.sections.map(s => s.id), ["section-1", "section-2", "section-3", "section-4"])
  for (const section of LISTENING_GUIDE.sections) {
    assert.match(section.facts?.find(f => f.label === "Savollar")?.value ?? "", /^10 ta/)
  }
})
