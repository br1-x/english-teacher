export type HandbookLevel = "A1" | "A2" | "B1" | "B2" | "C1"

export interface HandbookExample { en: string; uz?: string; note?: string }
export interface HandbookMistake { wrong: string; right: string; why?: string }

export interface HandbookTopic {
  id: string
  level: HandbookLevel
  title: string
  order: number
  available: boolean
  objective?: string
  rule: string
  formula?: string
  usage?: string
  examples?: HandbookExample[]
  mistakes?: HandbookMistake[]
  signals?: string[]
  compare?: { with?: string; text?: string }
  ielts?: string
  notes?: { title: string; text: string }[]
}

export interface Handbook { version: number; topics: HandbookTopic[] }

let cached: Promise<Handbook> | null = null

/** The JSON ships as its own chunk (bundled in the APK), so the main bundle stays small. */
export function loadHandbook(): Promise<Handbook> {
  cached ??= import("./handbook.json").then(module => module.default as Handbook)
    .catch(error => { cached = null; throw error })
  return cached
}

export function searchHandbook(topics: HandbookTopic[], query: string): HandbookTopic[] {
  const needle = query.trim().toLocaleLowerCase()
  if (!needle) return topics
  return topics.filter(topic =>
    [topic.title, topic.rule, topic.formula, topic.usage, ...(topic.examples ?? []).map(e => e.en)]
      .some(value => value?.toLocaleLowerCase().includes(needle)))
}
