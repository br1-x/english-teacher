export const TOPIC_FAMILIES = [
  'present', 'tenses', 'past', 'future', 'passive', 'comparison', 'articles', 'pronouns', 'prepositions',
  'conditionals', 'modals', 'questions', 'plurals', 'reported', 'relatives', 'wordorder', 'partsofspeech',
  'linking', 'generic',
] as const
export type TopicFamily = typeof TOPIC_FAMILIES[number]

/** First match wins, so the more specific patterns come first (e.g. passive-modals is passive). */
const RULES: [RegExp, TopicFamily][] = [
  [/passive|causative/, 'passive'],
  [/reported|indirect/, 'reported'],
  [/relative/, 'relatives'],
  [/conditional|zero-first|wish|subjunctive/, 'conditionals'],
  [/comparative|superlative|comparison/, 'comparison'],
  [/article/, 'articles'],
  [/pronoun|possessive|demonstrative/, 'pronouns'],
  [/preposition/, 'prepositions'],
  [/question/, 'questions'],
  [/plural|some-any|quantif|too-enough|determiner/, 'plurals'],
  [/modal|-can$|obligation|hedging/, 'modals'],
  [/future/, 'future'],
  [/perfect|tense/, 'tenses'],
  [/past|used-to/, 'past'],
  [/present|-be$|-have$|there-is|frequency|imperative/, 'present'],
  [/word-order|inversion|fronting|emphasis|ellipsis/, 'wordorder'],
  [/parts-of-speech|adjective|adverb|ed-ing|nominal|noun-phrase|nonfinite|participle|gerund|verb-pattern|phrasal/, 'partsofspeech'],
  [/connector|concession|purpose|discourse|synthesis|register|punctuation|agreement/, 'linking'],
]

export function topicFamily(topicId: string): TopicFamily {
  return RULES.find(([pattern]) => pattern.test(topicId))?.[1] ?? 'generic'
}
