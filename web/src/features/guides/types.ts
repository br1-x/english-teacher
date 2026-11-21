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

/** Selfi moods a guide lesson step may use (all exist in components/mascot). */
export type GuideMood = 'happy' | 'wave' | 'thinking' | 'celebrate' | 'sad' | 'teach' | 'point' | 'read' | 'write'
  | 'listen' | 'idea' | 'confused' | 'surprised' | 'clap' | 'proud' | 'oops' | 'cheer' | 'timer' | 'search'

export interface GuideCheck { question: string; options: string[]; answer: string; explain: string }

export interface GuideLessonStep {
  mood: GuideMood
  /** Selfi's bubble (Uzbek, short, friendly). */
  say: string
  title?: string
  /** 1–3 sentences. */
  body?: string
  points?: string[]
  examples?: GuideExample[]
  mistake?: { wrong: string; right: string; why: string }
  /** An inline mini-check. */
  check?: GuideCheck
}

export interface GuideMistake { title: string; wrong?: string; right?: string; why: string; tip?: string }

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
  /** Selfi-led lesson for the "Dars" tab. */
  lesson?: GuideLessonStep[]
  /** This section's own common mistakes for the "Xatolar" tab. */
  mistakes?: GuideMistake[]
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
