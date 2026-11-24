/** Correct answers needed to beat the Boss: the level test's pass rule (80% by default) on the server. */
export function bossHealth(total: number, passPercent: number): number {
  return Math.max(1, Math.ceil(total * passPercent / 100 - 1e-9))
}

/** The Boss guards the last level the test covers (a checkpoint covers one level, a jump several). */
export function bossLevel(covers: string[], fallback = 'A1'): string {
  return covers[covers.length - 1] ?? fallback
}
