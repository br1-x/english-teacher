import type { GrammarSentenceIssue } from '../../api/client.ts'

export interface Piece { text: string; issue: number | null }

/** Splits the sentence into words, marking those inside an issue's exact substring. */
export function revealPieces(sentence: string, issues: GrammarSentenceIssue[]): Piece[] {
  const owner = new Array<number | null>(sentence.length).fill(null)
  issues.forEach((issue, i) => {
    if (!issue.text) return
    const at = sentence.toLowerCase().indexOf(issue.text.toLowerCase())
    if (at < 0) return
    for (let c = at; c < at + issue.text.length; c++) owner[c] ??= i
  })
  const pieces: Piece[] = []
  for (const match of sentence.matchAll(/\S+\s*/g)) {
    const start = match.index
    const word = match[0].trimEnd()
    const marked = owner.slice(start, start + word.length).find(value => value !== null) ?? null
    pieces.push({ text: match[0], issue: marked })
  }
  return pieces
}
