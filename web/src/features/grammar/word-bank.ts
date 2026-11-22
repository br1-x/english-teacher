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

/* ---------------------------------------------------------------- checking feedback */

const END_PUNCT = /^[.!?…]+$/

/** Same key as the server's `_token_key`: curly apostrophes, case and clause commas don't matter. */
export function tokenKey(token: string): string {
  return token.replace(/[‘’ʼ`´]/g, "'").toLowerCase().replace(/^[,;:]+|[,;:]+$/g, '').trim()
}

/** Word blocks of a sentence, like the server's `tokenize` (final punctuation dropped). */
export function sentenceTokens(sentence: string): string[] {
  return sentence.trim().split(/\s+/).join(' ').replace(/[.!?…]+$/, '').split(' ').filter(Boolean)
}

/** Positions of `a` and `b` that form one longest common subsequence of token keys. */
function lcsPairs(a: string[], b: string[]): Array<[number, number]> {
  const table = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      table[i]![j] = a[i] === b[j] ? table[i + 1]![j + 1]! + 1 : Math.max(table[i + 1]![j]!, table[i]![j + 1]!)
  const pairs: Array<[number, number]> = []
  let i = 0, j = 0
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { pairs.push([i, j]); i++; j++ }
    else if (table[i + 1]![j]! >= table[i]![j + 1]!) i++
    else j++
  }
  return pairs
}

export interface OrderFeedback {
  /** Per learner block (answer-line order): true when it is in place. Final punctuation blocks count as fine. */
  learnerOk: boolean[]
  /** The correct sentence as blocks, with the ones the learner got wrong marked. */
  target: Array<{ text: string; ok: boolean }>
  /** Blocks of the right sentence that sit in the wrong place. */
  misplaced: string[]
  /** Blocks used that don't belong in the sentence (distractors). */
  extra: string[]
  /** Blocks of the right sentence that were left out. */
  missing: string[]
}

/** Compares the learner's blocks with the correct sentence and says exactly what went wrong. */
export function orderFeedback(learner: string[], answer: string): OrderFeedback {
  const target = sentenceTokens(answer)
  const words = learner.map((token, index) => ({ token, index })).filter(({ token }) => !END_PUNCT.test(token))
  const lk = words.map(w => tokenKey(w.token))
  const tk = target.map(tokenKey)
  const pairs = lcsPairs(lk, tk)
  const keptLearner = new Set(pairs.map(([i]) => i))
  const keptTarget = new Set(pairs.map(([, j]) => j))

  // Multiset of target words not yet matched in order: a learner block found there is misplaced, else extra.
  const pool = new Map<string, number>()
  tk.forEach((key, j) => { if (!keptTarget.has(j)) pool.set(key, (pool.get(key) ?? 0) + 1) })
  const misplaced: string[] = [], extra: string[] = []
  words.forEach((word, i) => {
    if (keptLearner.has(i)) return
    const left = pool.get(lk[i]!) ?? 0
    if (left > 0) { pool.set(lk[i]!, left - 1); misplaced.push(word.token) } else extra.push(word.token)
  })
  const missing: string[] = []
  tk.forEach((key, j) => {
    if (keptTarget.has(j)) return
    const left = pool.get(key) ?? 0
    if (left > 0) { pool.set(key, left - 1); missing.push(target[j]!) }
  })

  const learnerOk = learner.map(token => END_PUNCT.test(token))
  words.forEach((word, i) => { learnerOk[word.index] = keptLearner.has(i) })
  return { learnerOk, target: target.map((text, j) => ({ text, ok: keptTarget.has(j) })), misplaced, extra, missing }
}

const quote = (words: string[]) => words.map(w => `«${w.replace(/^[,;:]+|[,;:]+$/g, '')}»`).join(', ')

/** Short Uzbek explanation naming the exact blocks to fix. */
export function orderHint(feedback: OrderFeedback): string[] {
  const { misplaced, extra, missing } = feedback
  const lines: string[] = []
  if (extra.length === 1 && missing.length === 1) lines.push(`${quote(extra)} oʼrniga ${quote(missing)} boʼlishi kerak.`)
  else {
    if (extra.length) lines.push(`${quote(extra)} bu gapga kerak emas.`)
    if (missing.length) lines.push(`${quote(missing)} tushib qolgan.`)
  }
  if (misplaced.length) lines.push(`${quote(misplaced)} ${misplaced.length > 1 ? 'oʼz joylarida' : 'oʼz joyida'} emas.`)
  return lines
}
