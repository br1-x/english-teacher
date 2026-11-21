import { useMemo, useState } from 'react'
import type { GrammarSentenceIssue } from '../../api/client.ts'
import { revealPieces } from './sentence-issues.ts'
import { MascotBubble } from '../../components/mascot/Mascot.tsx'

/** Step 6 result: the learner's sentence appears word by word; wrong parts are tappable. */
export function SentenceReveal({ sentence, issues, correct }: { sentence: string; issues: GrammarSentenceIssue[]; correct: boolean }) {
  const pieces = useMemo(() => revealPieces(sentence, issues), [sentence, issues])
  const [open, setOpen] = useState<number | null>(issues.length ? 0 : null)
  const issue = open !== null ? issues[open] : null
  return <div className="space-y-4">
    <p className="drill-reveal" aria-label={sentence}>
      {pieces.map((piece, i) => piece.issue !== null
        // Whitespace stays outside the word: inline buttons drop trailing spaces.
        ? <span key={i}><button type="button" className={`drill-word is-issue ${open === piece.issue ? 'is-open' : ''}`}
          style={{ animationDelay: `${i * 90}ms` }} onClick={() => setOpen(piece.issue)}>{piece.text.trimEnd()}</button>{piece.text.slice(piece.text.trimEnd().length)}</span>
        : <span key={i}><span className="drill-word" style={{ animationDelay: `${i * 90}ms` }}>{piece.text.trimEnd()}</span>{piece.text.slice(piece.text.trimEnd().length)}</span>)}
    </p>
    {issue && <div className="drill-issue animate-rise">
      <p className="text-sm"><span className="font-semibold text-danger-400 line-through">{issue.text}</span> → <span className="font-bold text-ok-400">{issue.fix}</span></p>
      <p className="mt-2 text-sm leading-7 text-mist-300">{issue.explanation_uz}</p>
    </div>}
    {!issues.length && <MascotBubble mood={correct ? 'celebrate' : 'thinking'} size={64}>
      <p className="text-sm font-semibold text-mist-100">{correct ? 'Ajoyib gap! Qoidani toʼgʼri qoʼlladingiz.' : 'Izohni oʼqib, gapni yana bir bor koʼring.'}</p>
    </MascotBubble>}
  </div>
}

/** Animated "…" bubble while the AI checks the sentence. */
export function ThinkingBubble() {
  return <MascotBubble mood="thinking" size={84}>
    <p className="text-sm font-semibold text-mist-100">Gapingizni tekshiryapman</p>
    <span className="drill-dots" aria-hidden="true"><i /><i /><i /></span>
  </MascotBubble>
}
