export const POINTS_PER_HIT = 10
export const MAX_MULTIPLIER = 5

/** Same rule as the server: every three correct answers in a row raise the multiplier, up to ×5. */
export function multiplier(combo: number) {
  return Math.min(MAX_MULTIPLIER, 1 + Math.floor(Math.max(0, combo) / 3))
}

export function pointsFor(comboBefore: number) {
  return POINTS_PER_HIT * multiplier(comboBefore)
}

/** Public web link: the APK runs on https://localhost, so it must point at the real site. */
export function duelLink(id: string, base: string = (import.meta.env?.VITE_API_BASE as string | undefined) || globalThis.location?.origin || '') {
  return `${base.replace(/\/$/, '')}/game/duel/${encodeURIComponent(id)}`
}

/** Server-equivalent score for a list of picks, used to preview the result before it is saved. */
export function scorePicks(answers: number[], picks: number[]) {
  let score = 0, correct = 0, combo = 0, best = 0
  picks.forEach((pick, index) => {
    if (pick === answers[index]) { score += pointsFor(combo); correct += 1; combo += 1; best = Math.max(best, combo) }
    else combo = 0
  })
  return { score, correct, best_combo: best }
}
