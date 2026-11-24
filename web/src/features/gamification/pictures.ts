export const PICTURE_OPTIONS = 4
export const MIN_PICTURE_WORDS = 8

export interface PictureWord { word: string; mine: boolean }
export interface PictureRound {
  /** 'pick-word': a picture, four words. 'pick-picture': a word, four pictures. */
  mode: 'pick-word' | 'pick-picture'
  word: string
  options: string[]
}

/**
 * Game deck: the learner's own words that have a bundled picture come first (and are
 * marked), then the other bundled pictures, so the game always has enough rounds.
 */
export function pictureDeck(bundled: string[], learnerWords: string[]): PictureWord[] {
  const available = new Set(bundled.map(word => word.toLowerCase()))
  const mine = new Set<string>()
  for (const raw of learnerWords) {
    const word = raw.trim().toLowerCase()
    if (available.has(word)) mine.add(word)
  }
  return [
    ...[...mine].map(word => ({ word, mine: true })),
    ...[...available].filter(word => !mine.has(word)).map(word => ({ word, mine: false })),
  ]
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
  }
  return copy
}

/**
 * Next round. The learner's own words are asked twice as often; the previous word is
 * never repeated and the two modes alternate so both directions are practised.
 */
export function nextPictureRound(deck: PictureWord[], previous: PictureRound | null,
  random: () => number = Math.random): PictureRound {
  if (deck.length < PICTURE_OPTIONS) throw new Error('Kamida 4 ta rasm kerak.')
  const pool = deck.filter(item => item.word !== previous?.word)
  const weighted = pool.flatMap(item => item.mine ? [item, item] : [item])
  const target = weighted[Math.floor(random() * weighted.length)]!
  const mode = previous ? (previous.mode === 'pick-word' ? 'pick-picture' : 'pick-word') : (random() < 0.5 ? 'pick-word' : 'pick-picture')
  const distractors = shuffle(deck.filter(item => item.word !== target.word), random).slice(0, PICTURE_OPTIONS - 1)
  return { mode, word: target.word, options: shuffle([target, ...distractors], random).map(item => item.word) }
}
