export type TextToken =
  | { kind: 'word'; text: string; offset: number }
  | { kind: 'gap'; text: string; offset: number }

const WORD = /[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu

/** Split text into words and the untouched gaps between them; offsets are absolute. */
export function tokenize(text: string, base = 0): TextToken[] {
  const tokens: TextToken[] = []
  let cursor = 0
  for (const match of text.matchAll(WORD)) {
    const index = match.index
    if (index > cursor) tokens.push({ kind: 'gap', text: text.slice(cursor, index), offset: base + cursor })
    tokens.push({ kind: 'word', text: match[0], offset: base + index })
    cursor = index + match[0].length
  }
  if (cursor < text.length) tokens.push({ kind: 'gap', text: text.slice(cursor), offset: base + cursor })
  return tokens
}

/** Every word offset between two words inclusive, in reading order. */
export function rangeBetween(order: number[], from: number, to: number): number[] {
  const a = order.indexOf(from)
  const b = order.indexOf(to)
  if (a < 0 || b < 0) return a >= 0 ? [from] : b >= 0 ? [to] : []
  return order.slice(Math.min(a, b), Math.max(a, b) + 1)
}

/** Marking a range unmarks it only when every word in it is already marked. */
export function toggleRange(marks: ReadonlySet<number>, range: number[]): Set<number> {
  const next = new Set(marks)
  const allMarked = range.length > 0 && range.every(offset => next.has(offset))
  for (const offset of range) {
    if (allMarked) next.delete(offset)
    else next.add(offset)
  }
  return next
}

/** Normalise a word or phrase for dictionary lookup and saving. */
export function lookupForm(text: string): string {
  return text.replace(/[’]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase()
}
