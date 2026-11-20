export const GAME_SECONDS = 60
export const POINTS_PER_HIT = 10
export const MAX_MULTIPLIER = 5
export const OPTIONS = 4

export interface GameWord { word: string; meaning: string }
export interface Round { prompt: string; answer: string; options: string[]; direction: 'en-uz' | 'uz-en'; word: string }

/** Every three correct answers in a row raise the multiplier, up to ×5. */
export function multiplier(combo: number) {
  return Math.min(MAX_MULTIPLIER, 1 + Math.floor(Math.max(0, combo) / 3))
}

export function pointsFor(comboBefore: number) {
  return POINTS_PER_HIT * multiplier(comboBefore)
}

/** First short Uzbek meaning, so options stay readable on a phone. */
export function shortMeaning(translation: string | null | undefined) {
  const first = (translation ?? '').split(/[;,/\n]|\s\d+\.\s/)[0]?.replace(/\(.*?\)/g, '').trim() ?? ''
  return first.length > 40 ? '' : first
}

/** Playable words: unique English words with unique short Uzbek meanings. */
export function gameWords(cards: { word: string; translation_uz: string | null }[]): GameWord[] {
  const seenWords = new Set<string>()
  const seenMeanings = new Set<string>()
  const words: GameWord[] = []
  for (const card of cards) {
    const word = card.word.trim()
    const meaning = shortMeaning(card.translation_uz)
    if (!word || !meaning || seenWords.has(word.toLowerCase()) || seenMeanings.has(meaning.toLowerCase())) continue
    seenWords.add(word.toLowerCase())
    seenMeanings.add(meaning.toLowerCase())
    words.push({ word, meaning })
  }
  return words
}

function shuffle<T>(items: T[], random: () => number): T[] {
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
  }
  return copy
}

/** A new round that never repeats the previous word; options are always unique. */
export function nextRound(words: GameWord[], previous: string | null, random: () => number = Math.random): Round {
  if (words.length < OPTIONS) throw new Error('Kamida 4 ta soʼz kerak.')
  const pool = words.filter(item => item.word !== previous)
  const target = pool[Math.floor(random() * pool.length)]!
  const direction = random() < 0.5 ? 'en-uz' : 'uz-en'
  const distractors = shuffle(words.filter(item => item.word !== target.word), random).slice(0, OPTIONS - 1)
  const pick = (item: GameWord) => direction === 'en-uz' ? item.meaning : item.word
  return {
    word: target.word,
    direction,
    prompt: direction === 'en-uz' ? target.word : target.meaning,
    answer: pick(target),
    options: shuffle([target, ...distractors], random).map(pick),
  }
}
