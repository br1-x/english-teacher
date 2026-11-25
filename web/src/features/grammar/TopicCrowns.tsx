import type { TopicMastery } from '../../api/grammar-extras.ts'
import { crownPips, masteryCaption } from './mastery.ts'
import './mastery.css'

/** 1–5 mastery crowns above a path node, plus a «Takrorlash kerak» tag when the topic has cracked. */
export function TopicCrowns({ view }: { view: TopicMastery | undefined }) {
  if (!view || view.crowns <= 0) return null
  return <>
    <span className="gp-crowns" data-cracked={view.cracked || undefined} aria-hidden="true">
      {crownPips(view).map((on, index) => <i key={index} data-on={on || undefined} />)}
    </span>
    {view.cracked && <span className="gp-review" aria-hidden="true">Takrorlash kerak</span>}
  </>
}

/** One line for the topic card. */
export function TopicMasteryLine({ view }: { view: TopicMastery | undefined }) {
  if (!view) return null
  return <p className="gp-mastery-line">{view.cracked ? '⚠️ ' : view.crowns > 0 ? '👑 ' : ''}{masteryCaption(view)}</p>
}

export function masteryLabel(view: TopicMastery | undefined) {
  if (!view || view.crowns <= 0) return ''
  return `, ${view.crowns} ta toj${view.cracked ? ', zaiflashgan — takrorlash kerak' : ''}`
}
