import { useState } from "react"
import { Link, Navigate, useParams } from "react-router-dom"
import { MascotBubble, type MascotMood } from "../../components/mascot/Mascot.tsx"
import { Segmented } from "../../components/ui.tsx"
import { GuideLesson, isLessonDone } from "./GuideLesson.tsx"
import "./guides.css"
import { IconArrowRight, IconLightbulb, IconSpeaker, IconWarning } from "../../components/icons.tsx"
import { useTts } from "../tts/useTts.ts"
import { AskBox } from "./AskBox.tsx"
import { GuideScene } from "./GuideScene.tsx"
import type { Guide, GuideAccent, GuideBlock, GuideMistake, GuideSection } from "./types.ts"

const ACCENTS: Record<GuideAccent, { text: string; bg: string; card: string; border: string; dot: string; head: string }> = {
  brand: { text: "text-brand-300", bg: "bg-brand-500/15", card: "bg-brand-500/8 hover:bg-brand-500/14", border: "border-brand-500/25", dot: "bg-brand-400", head: "bg-brand-500/8" },
  amber: { text: "text-amber-300", bg: "bg-amber-500/15", card: "bg-amber-500/8 hover:bg-amber-500/14", border: "border-amber-500/25", dot: "bg-amber-400", head: "bg-amber-500/8" },
  sky: { text: "text-sky-300", bg: "bg-sky-500/15", card: "bg-sky-500/8 hover:bg-sky-500/14", border: "border-sky-500/25", dot: "bg-sky-400", head: "bg-sky-500/8" },
  emerald: { text: "text-emerald-300", bg: "bg-emerald-500/15", card: "bg-emerald-500/8 hover:bg-emerald-500/14", border: "border-emerald-500/25", dot: "bg-emerald-400", head: "bg-emerald-500/8" },
  violet: { text: "text-violet-300", bg: "bg-violet-500/15", card: "bg-violet-500/8 hover:bg-violet-500/14", border: "border-violet-500/25", dot: "bg-violet-400", head: "bg-violet-500/8" },
  rose: { text: "text-rose-300", bg: "bg-rose-500/15", card: "bg-rose-500/8 hover:bg-rose-500/14", border: "border-rose-500/25", dot: "bg-rose-400", head: "bg-rose-500/8" },
}

function sectionNumber(section: GuideSection) {
  return section.label.match(/\d/)?.[0] ?? section.label.slice(0, 1)
}

function guideContext(guide: Guide, section?: GuideSection) {
  const where = section ? `«${section.label}» boʼlimi: ${section.summary}` : guide.intro
  return `Oʼquvchi ilovadagi ${guide.title} qoʼllanmasini oʼqiyapti. ${where} ` +
    "Savolga oʼzbek tilida, qisqa va aniq javob bering. Inglizcha misollarni inglizcha qoldiring."
}

const SKILL_MOOD: Record<Guide["id"], MascotMood> = { listening: "listen", reading: "search", writing: "write" }
const SKILL_HELLO: Record<Guide["id"], string> = {
  listening: "Quloqlarni tayyorlang! Har bir section'ni birga, darsdan boshlab oʼrganamiz.",
  reading: "Matnni tez va aniq oʼqishni oʼrganamiz. Har passage'ning oʼz siri bor!",
  writing: "Qalamni oling! Har bir task'ni qadamma-qadam tushuntiraman.",
}

export function GuideHubPage({ guide }: { guide: Guide }) {
  const all = [...guide.sections, ...guide.extras]
  const done = all.filter(section => section.lesson?.length && isLessonDone(guide, section)).length
  const withLessons = all.filter(section => section.lesson?.length).length
  return (
    <div className="animate-rise mx-auto max-w-3xl space-y-6 pb-4">
      <header className="space-y-4">
        <div>
          <p className="eyebrow text-mist-600">{guide.eyebrow}</p>
          <h1 className="mt-1 text-2xl font-bold text-mist-50">{guide.title}</h1>
          <p className="mt-2 max-w-prose text-sm leading-relaxed text-mist-400">{guide.intro}</p>
        </div>
        <MascotBubble mood={SKILL_MOOD[guide.id]} size={84}>
          <p className="font-semibold">{SKILL_HELLO[guide.id]}</p>
          {withLessons > 0 && <p className="mt-1 text-xs text-mist-400">Tugatilgan darslar: {done} / {withLessons}</p>}
        </MascotBubble>
      </header>

      <div className={`grid gap-3 ${guide.sections.length > 2 ? "grid-cols-2" : "sm:grid-cols-2"}`}>
        {guide.sections.map(section => {
          const accent = ACCENTS[section.accent]
          const finished = isLessonDone(guide, section)
          return (
            <Link key={section.id} to={section.id}
              className={`guide-card group relative flex flex-col gap-3 rounded-3xl ${accent.card} p-4 sm:p-5`}>
              {finished && <span className="absolute right-3 top-3 grid size-7 place-items-center rounded-full bg-gold-400 text-sm font-black text-ink-950" aria-label="Dars tugatilgan">✓</span>}
              <span className={`grid size-12 place-items-center rounded-2xl ${accent.bg} text-xl font-black ${accent.text}`}>
                {sectionNumber(section)}
              </span>
              <span className="min-w-0">
                <span className="block font-bold text-mist-50">{section.label}</span>
                <span className={`mt-0.5 block text-[11px] font-semibold ${accent.text}`}>{section.eyebrow}</span>
                <span className="mt-2 hidden text-xs leading-relaxed text-mist-400 sm:block">{section.summary}</span>
              </span>
              {section.lesson?.length ? <span className="mt-auto text-[11px] font-semibold text-mist-500">{finished ? "Takrorlash" : `Dars · ${section.lesson.length} qadam`}</span> : null}
            </Link>
          )
        })}
      </div>

      <div className="space-y-2">
        <p className="px-1 text-xs font-medium uppercase tracking-wider text-mist-600">Qoʼshimcha</p>
        {guide.extras.map(section => {
          const accent = ACCENTS[section.accent]
          return (
            <Link key={section.id} to={section.id}
              className="guide-card flex items-center gap-4 rounded-2xl bg-ink-900 p-4 hover:bg-ink-800">
              <span className={`size-3 shrink-0 rounded-full ${accent.dot}`} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-bold text-mist-100">{section.label}</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-mist-500">{section.summary}</span>
              </span>
              {isLessonDone(guide, section) ? <span className="text-sm font-black text-gold-400" aria-label="Dars tugatilgan">✓</span> : <IconArrowRight className="size-4 shrink-0 text-mist-600" />}
            </Link>
          )
        })}
      </div>

      <AskBox context={guideContext(guide)} prompts={guide.prompts} />
    </div>
  )
}

type GuideTab = "dars" | "qollanma" | "xatolar"

function readTab(key: string): GuideTab | null {
  try { const value = localStorage.getItem(key); return value === "dars" || value === "qollanma" || value === "xatolar" ? value : null }
  catch { return null }
}

export function GuideSectionPage({ guide }: { guide: Guide }) {
  const { sectionId } = useParams()
  const all = [...guide.sections, ...guide.extras]
  const index = all.findIndex(section => section.id === sectionId)
  const section = all[index]
  if (!section) return <Navigate to={`/learn/${guide.id}`} replace />
  return <SectionView key={section.id} guide={guide} section={section} next={all[index + 1]} />
}

function SectionView({ guide, section, next }: { guide: Guide; section: GuideSection; next?: GuideSection }) {
  const accent = ACCENTS[section.accent]
  const tabs: Array<{ value: GuideTab; label: string }> = [
    ...(section.lesson?.length ? [{ value: "dars" as const, label: "Dars" }] : []),
    { value: "qollanma", label: "Qoʼllanma" },
    ...(section.mistakes?.length ? [{ value: "xatolar" as const, label: "Xatolar" }] : []),
  ]
  const tabKey = `selfeng-guide-tab:${guide.id}:${section.id}`
  const [tab, setTabState] = useState<GuideTab>(() => {
    const saved = readTab(tabKey)
    return saved && tabs.some(t => t.value === saved) ? saved : tabs[0]!.value
  })
  const setTab = (value: GuideTab) => {
    setTabState(value)
    try { localStorage.setItem(tabKey, value) } catch { /* remembered for this visit */ }
  }

  return (
    <article data-reader className="animate-rise mx-auto max-w-3xl space-y-4 pb-4">
      <header className={`rounded-3xl border-2 ${accent.border} ${accent.head} p-4 sm:p-5`}>
        <p className={`eyebrow ${accent.text}`}>{guide.title} · {section.eyebrow}</p>
        <h1 className="mt-1 text-xl font-bold text-mist-50 sm:text-2xl">{section.label}</h1>
        <p className="mt-1.5 max-w-prose text-sm leading-relaxed text-mist-300">{section.summary}</p>
        {section.facts && (
          <dl className="mt-3 flex flex-wrap gap-1.5">
            {section.facts.map(fact => (
              <div key={fact.label} className="flex gap-1 rounded-full bg-ink-900/70 px-2.5 py-1 text-[11px]">
                <dt className="text-mist-500">{fact.label}:</dt>
                <dd className="font-semibold text-mist-100">{fact.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </header>

      <GuideScene guideId={guide.id} sectionId={section.id} />

      {tabs.length > 1 && <div className="guide-tabs -mx-1 bg-ink-950/90 px-1 py-2 backdrop-blur-md">
        <Segmented value={tab} onChange={setTab} options={tabs} />
      </div>}

      {tab === "dars" && <GuideLesson guide={guide} section={section} onShowMistakes={section.mistakes?.length ? () => setTab("xatolar") : undefined} />}
      {tab === "qollanma" && <div className="space-y-4">
        {section.blocks.map((block, i) => <Block key={block.title} block={block} accent={section.accent} number={i + 1} />)}
      </div>}
      {tab === "xatolar" && section.mistakes && <Mistakes mistakes={section.mistakes} />}

      {next && (
        <Link to={`/learn/${guide.id}/${next.id}`}
          className="guide-card flex items-center justify-between gap-3 rounded-2xl bg-ink-900 px-5 py-4 hover:bg-ink-800">
          <span>
            <span className="block text-[11px] uppercase tracking-wider text-mist-500">Keyingi</span>
            <span className="block text-sm font-bold text-mist-100">{next.label}</span>
          </span>
          <IconArrowRight className="size-4 text-mist-500" />
        </Link>
      )}

      <AskBox key={section.id} context={guideContext(guide, section)} prompts={section.prompts} />
    </article>
  )
}

function Mistakes({ mistakes }: { mistakes: GuideMistake[] }) {
  return <div className="space-y-3">
    <MascotBubble mood="oops" size={72}><p className="font-semibold">Koʼpchilik shu yerlarda ball yoʼqotadi. Siz yoʼqotmang!</p></MascotBubble>
    {mistakes.map((mistake, i) => (
      <section key={mistake.title} className="guide-card animate-rise space-y-2 rounded-3xl bg-ink-900 p-5" style={{ animationDelay: `${Math.min(i, 6) * 60}ms` }}>
        <h2 className="flex items-center gap-2 font-bold text-mist-50">
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-rose-500/15 text-xs font-black text-rose-300">{i + 1}</span>
          {mistake.title}
        </h2>
        {mistake.wrong && <p lang="en" className="guide-strike text-sm font-semibold text-rose-300">{mistake.wrong}</p>}
        {mistake.right && <p lang="en" className="text-sm font-bold text-ok-400">✓ {mistake.right}</p>}
        <p className="text-sm leading-6 text-mist-300">{mistake.why}</p>
        {mistake.tip && <p className="rounded-2xl bg-brand-500/10 px-4 py-2.5 text-sm font-medium text-brand-200">💡 {mistake.tip}</p>}
      </section>
    ))}
  </div>
}

function Block({ block, accent, number }: { block: GuideBlock; accent: GuideAccent; number?: number }) {
  const tone = block.tone === "warn"
    ? "border-rose-500/25 bg-rose-500/5"
    : block.tone === "tip" ? "border-brand-500/20 bg-brand-500/5" : "border-line/10 bg-ink-900"
  return (
    <section className={`guide-card space-y-3 rounded-3xl ${tone} p-5`}>
      <h2 className="flex items-center gap-2 font-bold text-mist-50">
        {number !== undefined && !block.tone && <span className={`grid size-7 shrink-0 place-items-center rounded-full ${ACCENTS[accent].bg} text-xs font-black ${ACCENTS[accent].text}`}>{number}</span>}
        {block.tone === "tip" && <IconLightbulb className="size-4 text-brand-300" />}
        {block.tone === "warn" && <IconWarning className="size-4 text-rose-300" />}
        {block.title}
      </h2>
      {block.text && <p className="max-w-prose text-sm leading-relaxed text-mist-300">{block.text}</p>}
      {block.tags && (
        <ul className="flex flex-wrap gap-2">
          {block.tags.map(tag => (
            <li key={tag} className={`rounded-full ${ACCENTS[accent].bg} px-3 py-1 text-xs font-medium ${ACCENTS[accent].text}`}>{tag}</li>
          ))}
        </ul>
      )}
      {block.items && (
        <ul className="space-y-2">
          {block.items.map(item => (
            <li key={item} className="flex gap-2.5 text-sm leading-relaxed text-mist-300">
              <span className={`mt-2 size-1.5 shrink-0 rounded-full ${ACCENTS[accent].dot}`} aria-hidden="true" />
              <span className="min-w-0">{item}</span>
            </li>
          ))}
        </ul>
      )}
      {block.examples && <Examples examples={block.examples} />}
      {block.table && (
        <div className="-mx-1 overflow-x-auto">
          <table className="w-full min-w-[320px] border-separate border-spacing-0 text-left text-sm">
            <thead>
              <tr>{block.table.head.map(cell => <th key={cell} scope="col" className="border-b border-line/15 px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-mist-500">{cell}</th>)}</tr>
            </thead>
            <tbody>
              {block.table.rows.map(row => (
                <tr key={row.join("|")}>
                  {row.map((cell, i) => <td key={i} className={`border-b border-line/8 px-3 py-2 align-top leading-relaxed ${i === 0 ? "font-medium text-mist-100" : "text-mist-300"}`}>{cell}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {block.note && <p className={`rounded-2xl ${ACCENTS[accent].bg} px-4 py-3 text-sm font-medium ${ACCENTS[accent].text}`}>{block.note}</p>}
    </section>
  )
}

function Examples({ examples }: { examples: NonNullable<GuideBlock["examples"]> }) {
  const tts = useTts()
  const speakable = examples.some(example => example.speak)
  return (
    <div className="space-y-2">
      <ul className="divide-y divide-line/8 overflow-hidden rounded-2xl border border-line/10">
        {examples.map((example, i) => {
          const key = `ex-${i}-${example.en}`
          const playing = tts.speakingKey === key
          return (
            <li key={key} className="flex items-start gap-3 bg-ink-950/40 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p lang="en" className="font-mono text-sm font-semibold text-mist-50 [overflow-wrap:anywhere]">{example.en}</p>
                {example.uz && <p className="mt-1 text-xs leading-relaxed text-mist-400">{example.uz}</p>}
              </div>
              {speakable && (
                <button type="button" onClick={() => void tts.speak(example.speak ?? example.en, key)}
                  aria-label={playing ? "Toʼxtatish" : `Eshitish: ${example.en}`}
                  className={`grid size-9 shrink-0 place-items-center rounded-xl transition ${playing ? "bg-brand-500 text-white" : "bg-ink-900 text-mist-400 hover:text-mist-100"}`}>
                  <IconSpeaker className={`size-4 ${tts.loadingKey === key ? "animate-pulse" : ""}`} />
                </button>
              )}
            </li>
          )
        })}
      </ul>
      {speakable && tts.error && <p role="alert" className="text-xs text-danger-400">Ovoz yuklanmadi: {tts.error}</p>}
    </div>
  )
}
