/** Display helpers for topic mastery crowns; the rules themselves live on the server (grammar_mastery.py). */

export interface CrownView {
  crowns: number
  max: number
  cracked: boolean
  days_idle?: number | null
  next_accuracy?: number | null
}

/** One entry per crown slot: true = earned. */
export function crownPips(view: CrownView | undefined, max = 5): boolean[] {
  const total = Math.max(1, view?.max ?? max)
  const earned = Math.max(0, Math.min(total, view?.crowns ?? 0))
  return Array.from({ length: total }, (_, index) => index < earned)
}

/** Short Uzbek caption for the topic card. */
export function masteryCaption(view: CrownView | undefined): string {
  if (!view || view.crowns <= 0) return 'Darsni 80% bilan tugatib, birinchi tojni oling'
  if (view.cracked) return `Zaiflashgan · ${view.days_idle ?? 14} kundan beri mashq qilinmadi. Takrorlash kerak`
  if (view.next_accuracy == null) return `${view.crowns}/${view.max} toj · toʼliq oʼzlashtirilgan`
  return `${view.crowns}/${view.max} toj · keyingisi uchun boshqa kuni ${view.next_accuracy}% natija`
}

/** Topics that need a refresh, most neglected first. */
export function crackedTopics<T extends { id: string }>(topics: T[], mastery: Record<string, CrownView> | undefined): T[] {
  if (!mastery) return []
  return topics.filter(topic => mastery[topic.id]?.cracked)
    .sort((a, b) => (mastery[b.id]?.days_idle ?? 0) - (mastery[a.id]?.days_idle ?? 0))
}
