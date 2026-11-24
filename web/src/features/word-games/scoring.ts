import { pointsFor } from '../game/duel.ts'
import { checkAnswer } from '../quiz/grade.ts'
import type { GameRound, Pick } from './word-games-api.ts'

/** Same rule as the server: a typed round accepts any listed paraphrase, like `crud.check_answer`. */
export function isHit(round: GameRound, pick: Pick) {
  return round.mode === 'type' ? typeof pick === 'string' && checkAnswer('fill_blank', pick, round.accept) : pick === round.answer
}

export interface Totals { score: number; correct: number; wrong: number; combo: number; bestCombo: number }
export const EMPTY_TOTALS: Totals = { score: 0, correct: 0, wrong: 0, combo: 0, bestCombo: 0 }

/** Running score with the shared combo multiplier, matching `services/word_games.score`. */
export function addPick(totals: Totals, hit: boolean): Totals {
  return hit
    ? { ...totals, score: totals.score + pointsFor(totals.combo), correct: totals.correct + 1, combo: totals.combo + 1, bestCombo: Math.max(totals.bestCombo, totals.combo + 1) }
    : { ...totals, wrong: totals.wrong + 1, combo: 0 }
}
