/** Word-bank exercise state: tokens stay in their pool slots; `placed` is the answer line, in order. */
export interface WordBank {
  tokens: string[]
  placed: number[]
}

export function createBank(tokens: string[]): WordBank {
  return { tokens, placed: [] }
}

export function isPlaced(bank: WordBank, index: number) {
  return bank.placed.includes(index)
}

/** Moves a pool token to the end of the answer line (no-op if already there). */
export function place(bank: WordBank, index: number): WordBank {
  if (index < 0 || index >= bank.tokens.length || isPlaced(bank, index)) return bank
  return { ...bank, placed: [...bank.placed, index] }
}

/** Returns the token at an answer-line position back to its pool slot. */
export function unplace(bank: WordBank, position: number): WordBank {
  if (position < 0 || position >= bank.placed.length) return bank
  return { ...bank, placed: bank.placed.filter((_, i) => i !== position) }
}

const NO_SPACE_BEFORE = /^[.,!?;:%)'’]|^n't$|^'(s|re|ve|ll|d|m)$/i

/** The sentence the learner built, with English spacing around punctuation and contractions. */
export function answerText(bank: WordBank): string {
  return bank.placed.reduce((text, index, position) => {
    const token = bank.tokens[index]!
    if (position === 0) return token
    return NO_SPACE_BEFORE.test(token) ? text + token : `${text} ${token}`
  }, '')
}

/** Pool index of the likely first word (the capitalised one), for the idle hint. */
export function firstWordHint(bank: WordBank): number | null {
  const candidates = bank.tokens
    .map((token, index) => ({ token, index }))
    .filter(({ token, index }) => !isPlaced(bank, index) && /^[A-Z]/.test(token) && token !== 'I')
  return candidates.length === 1 ? candidates[0]!.index : null
}
