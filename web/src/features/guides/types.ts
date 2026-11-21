export type GuideAccent = "brand" | "amber" | "sky" | "emerald" | "violet" | "rose"

export interface GuideExample {
  /** English text as written in the exam. */
  en: string
  /** Uzbek explanation. */
  uz: string
  /** What the TTS button reads aloud; defaults to `en`. */
  speak?: string
}

export interface GuideBlock {
  title: string
  /** Short paragraph under the title. */
  text?: string
  /** Bullet points. */
  items?: string[]
  /** Small pill labels, e.g. the Section 1 spelling topics. */
  tags?: string[]
  examples?: GuideExample[]
  table?: { head: string[]; rows: string[][] }
  /** Highlighted callout at the end of the block. */
  note?: string
  tone?: "default" | "warn" | "tip"
}

export interface GuideSection {
  id: string
  label: string
  eyebrow: string
  summary: string
  accent: GuideAccent
  facts?: { label: string; value: string }[]
  blocks: GuideBlock[]
  /** Starter questions for the "Savol berish" box. */
  prompts: string[]
}

export interface Guide {
  id: "listening" | "reading" | "writing"
  title: string
  eyebrow: string
  intro: string
  /** Main cards (Section 1–4, Task 1–2). */
  sections: GuideSection[]
  /** Supporting topics (overview, pronunciation, mistakes, criteria). */
  extras: GuideSection[]
  prompts: string[]
}
