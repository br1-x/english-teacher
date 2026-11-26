/** Pure story flow rules, shared by the story page and its tests. */
export interface FlowStory { lines: { id: number }[]; questions: { id: number; after_line: number }[] }

/** Where a learner resumes: right after the last answered question, or at the first line. */
export function firstOpenLine(story: FlowStory, answers: Record<string, unknown>): number {
  const answeredAfter = story.questions.filter(q => answers[String(q.id)] !== undefined).map(q => q.after_line)
  const allAnswered = story.questions.length > 0 && answeredAfter.length === story.questions.length
  if (allAnswered) return story.lines.length
  return Math.max(1, ...answeredAfter)
}

/** The first visible question still waiting for an answer; the story does not go on until it is answered. */
export function pendingQuestion<Q extends { id: number; after_line: number }>(
  story: { questions: Q[] }, answers: Record<string, unknown>, shown: number,
): Q | null {
  return story.questions.find(q => q.after_line <= shown && answers[String(q.id)] === undefined) ?? null
}
