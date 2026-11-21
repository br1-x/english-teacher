export interface TopicWord {
  word: string
  pos: string
  /** Uzbek translation. */
  uz: string
  ipa?: string
  example: string
  collocation: string
}

export interface VocabTopic {
  id: string
  title: string
  uz: string
  emoji: string
  words: TopicWord[]
}
