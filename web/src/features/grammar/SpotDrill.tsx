import type { GrammarDrill, GrammarDrillFeedback } from '../../api/client.ts'

type SpotDrill = Extract<GrammarDrill, { kind: 'spot' }>

/** The sentence as tappable words; the learner picks the one wrong word. After checking, it is shown fixed. */
export function SpotSentence({ drill, value, onChange, disabled, result }: {
  drill: SpotDrill; value: string; onChange: (value: string) => void; disabled: boolean
  result: GrammarDrillFeedback | null
}) {
  const wrong = result?.wrong_index ?? null
  return <div className="drill-spot" role="group" aria-label="Gapdagi soʼzlar">
    {drill.tokens.map((token, index) => {
      const picked = value === String(index)
      const state = wrong === null ? (picked ? 'is-picked' : '')
        : index === wrong ? (picked ? 'is-right' : 'is-answer') : picked ? 'is-wrong' : ''
      return <button key={index} type="button" disabled={disabled} aria-pressed={picked}
        className={`drill-spot-word ${state}`} onClick={() => onChange(String(index))}>
        {wrong === index && result?.correction
          ? <>{edges(token).lead}<span className="line-through">{edges(token).core}</span>
            <span className="drill-spot-fix">{result.correction}</span>{edges(token).trail}</>
          : <span className={wrong === index ? 'line-through' : undefined}>{token}</span>}
      </button>
    })}
  </div>
}

/** Splits «quick.» into lead «», core «quick» and trail «.» so a fix keeps the sentence punctuation. */
function edges(token: string) {
  const match = /^([^\p{L}\p{N}']*)(.*?)([^\p{L}\p{N}']*)$/u.exec(token)
  return { lead: match?.[1] ?? '', core: match?.[2] || token, trail: match?.[3] ?? '' }
}

/** Feedback text: «wrong» → «right», then the short Uzbek reason. */
export function SpotFix({ drill, result }: { drill: SpotDrill; result: GrammarDrillFeedback }) {
  const wrong = result.wrong_index !== undefined ? drill.tokens[result.wrong_index] : undefined
  const bare = (word: string) => word.replace(/^[^\p{L}\p{N}']+|[^\p{L}\p{N}']+$/gu, '')
  return <>
    {wrong && result.correction && <span className="drill-fix-line">
      <span className="line-through opacity-80">{bare(wrong)}</span><span aria-hidden="true">→</span>
      <span className="drill-fix">{result.correction}</span>
    </span>}
    <b className="block">{result.answer}</b>
    {result.explanation_uz}
  </>
}
