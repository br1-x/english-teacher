import type { GrammarDrill } from '../../api/client.ts'

/** Drills answered by building a sentence from word blocks (shared word-bank UI and server grading). */
export type BankDrill = Extract<GrammarDrill, { kind: 'order' | 'listen' | 'translate' }>

export function isBankDrill(drill: GrammarDrill | undefined): drill is BankDrill {
  return drill?.kind === 'order' || drill?.kind === 'listen' || drill?.kind === 'translate'
}

/** Small caps label above the drill. */
export function drillEyebrow(drill: GrammarDrill): string {
  switch (drill.kind) {
    case 'order': return 'Gapni tuzing'
    case 'gap': return 'Toʼldiring'
    case 'listen': return 'Tinglang va tuzing'
    case 'spot': return 'Xatoni toping'
    case 'say': return 'Ovoz chiqarib ayting'
    case 'translate': return 'Tarjima qiling'
    default: return 'Toʼgʼrisini tanlang'
  }
}

/** What Selfi says in the speech bubble. */
export function drillPrompt(drill: GrammarDrill): string {
  switch (drill.kind) {
    case 'order': return drill.translation_uz
    case 'choose': return drill.prompt_uz
    case 'gap': return 'Boʼsh joyni toʼldiring'
    case 'listen': return 'Tinglang va eshitgan gapingizni tuzing.'
    case 'spot': return 'Bu gapda bitta soʼz xato. Uni bosing.'
    case 'say': return 'Gapni ovoz chiqarib oʼqing.'
    case 'translate': return drill.source_uz
  }
}

/** Short task text for the out-of-hearts mistakes review. Listen text is shown only once answered. */
export function drillReviewPrompt(drill: GrammarDrill): string {
  switch (drill.kind) {
    case 'order': return drill.translation_uz
    case 'choose': return drill.prompt_uz
    case 'gap': case 'spot': case 'say': return drill.sentence
    case 'listen': return 'Tinglab, gapni tuzing'
    case 'translate': return drill.source_uz
  }
}

/** The answer a learner gave, as shown in the review: the tapped word for spot drills. */
export function givenText(drill: GrammarDrill, answer: string): string {
  if (drill.kind !== 'spot') return answer
  return drill.tokens[Number(answer)] ?? answer
}
