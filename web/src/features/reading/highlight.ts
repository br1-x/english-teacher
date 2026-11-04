export interface HighlightPart { text: string; offset: number; itemIndex: number | null }

const normalize = (value: string) => value.trim().replace(/\s+/g, ' ').toLowerCase()
const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Preserve the source text; whole terms and the longest matching phrase win. */
export function highlightPassage(text: string, words: string[]): HighlightPart[] {
  const indices = new Map<string, number>()
  words.forEach((word, index) => { if (normalize(word) && !indices.has(normalize(word))) indices.set(normalize(word), index) })
  if (!indices.size) return [{ text, offset: 0, itemIndex: null }]
  const terms = [...indices.keys()].sort((a, b) => b.length - a.length)
    .map(word => word.split(' ').map(escape).join('\\s+'))
  const pattern = new RegExp(`(?<![\\p{L}\\p{N}_])(?:${terms.join('|')})(?![\\p{L}\\p{N}_])`, 'giu')
  const parts: HighlightPart[] = []
  let cursor = 0
  for (const match of text.matchAll(pattern)) {
    const offset = match.index
    if (offset > cursor) parts.push({ text: text.slice(cursor, offset), offset: cursor, itemIndex: null })
    parts.push({ text: match[0], offset, itemIndex: indices.get(normalize(match[0])) ?? null })
    cursor = offset + match[0].length
  }
  if (cursor < text.length) parts.push({ text: text.slice(cursor), offset: cursor, itemIndex: null })
  return parts
}
