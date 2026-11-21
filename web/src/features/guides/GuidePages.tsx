import { Link, Navigate, useParams } from "react-router-dom"
import { IconArrowRight, IconLightbulb, IconSpeaker, IconWarning } from "../../components/icons.tsx"
import { useTts } from "../tts/useTts.ts"
import { AskBox } from "./AskBox.tsx"
import type { Guide, GuideAccent, GuideBlock, GuideSection } from "./types.ts"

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

export function GuideHubPage({ guide }: { guide: Guide }) {
  return (
    <div className="animate-rise mx-auto max-w-3xl space-y-7 pb-4">
      <header>
        <p className="eyebrow text-mist-600">{guide.eyebrow}</p>
        <h1 className="mt-1 text-2xl font-bold text-mist-50">{guide.title}</h1>
        <p className="mt-2 max-w-prose text-sm leading-relaxed text-mist-400">{guide.intro}</p>
      </header>

      <div className={`grid gap-3 ${guide.sections.length > 2 ? "grid-cols-2" : "sm:grid-cols-2"}`}>
        {guide.sections.map(section => {
          const accent = ACCENTS[section.accent]
          return (
            <Link key={section.id} to={section.id}
              className={`group flex flex-col gap-3 rounded-2xl border border-line/10 ${accent.card} p-4 transition active:scale-[0.97] sm:p-5`}>
              <span className={`grid size-11 place-items-center rounded-xl ${accent.bg} text-lg font-bold ${accent.text}`}>
                {sectionNumber(section)}
              </span>
              <span className="min-w-0">
                <span className="block font-semibold text-mist-100">{section.label}</span>
                <span className={`mt-0.5 block text-[11px] font-medium ${accent.text}`}>{section.eyebrow}</span>
                <span className="mt-2 hidden text-xs leading-relaxed text-mist-400 sm:block">{section.summary}</span>
              </span>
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
              className="flex items-center gap-4 rounded-2xl border border-line/10 bg-ink-900 p-4 transition hover:bg-ink-800 active:scale-[0.99]">
              <span className={`size-2.5 shrink-0 rounded-full ${accent.dot}`} aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-mist-100">{section.label}</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-mist-500">{section.summary}</span>
              </span>
              <IconArrowRight className="size-4 shrink-0 text-mist-600" />
            </Link>
          )
        })}
      </div>

      <AskBox context={guideContext(guide)} prompts={guide.prompts} />
    </div>
  )
}

export function GuideSectionPage({ guide }: { guide: Guide }) {
  const { sectionId } = useParams()
  const all = [...guide.sections, ...guide.extras]
  const index = all.findIndex(section => section.id === sectionId)
  const section = all[index]
  if (!section) return <Navigate to={`/learn/${guide.id}`} replace />
  const accent = ACCENTS[section.accent]
  const next = all[index + 1]

  return (
    <article key={section.id} className="animate-rise mx-auto max-w-3xl space-y-5 pb-4">
      <header className={`rounded-3xl border ${accent.border} ${accent.head} p-5`}>
        <p className={`eyebrow ${accent.text}`}>{guide.title} · {section.eyebrow}</p>
        <h1 className="mt-1 text-2xl font-bold text-mist-50">{section.label}</h1>
        <p className="mt-2 max-w-prose text-sm leading-relaxed text-mist-300">{section.summary}</p>
        {section.facts && (
          <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {section.facts.map(fact => (
              <div key={fact.label} className="rounded-2xl bg-ink-900/70 px-3 py-2.5">
                <dt className="text-[10px] font-medium uppercase tracking-wider text-mist-500">{fact.label}</dt>
                <dd className="mt-0.5 text-sm font-semibold text-mist-100">{fact.value}</dd>
              </div>
            ))}
          </dl>
        )}
      </header>

      {section.blocks.map(block => <Block key={block.title} block={block} accent={section.accent} />)}

      {next && (
        <Link to={`/learn/${guide.id}/${next.id}`}
          className="flex items-center justify-between gap-3 rounded-2xl border border-line/10 bg-ink-900 px-5 py-4 transition hover:bg-ink-800">
          <span>
            <span className="block text-[11px] uppercase tracking-wider text-mist-500">Keyingi</span>
            <span className="block text-sm font-semibold text-mist-100">{next.label}</span>
          </span>
          <IconArrowRight className="size-4 text-mist-500" />
        </Link>
      )}

      <AskBox key={section.id} context={guideContext(guide, section)} prompts={section.prompts} />
    </article>
  )
}

function Block({ block, accent }: { block: GuideBlock; accent: GuideAccent }) {
  const tone = block.tone === "warn"
    ? "border-rose-500/25 bg-rose-500/5"
    : block.tone === "tip" ? "border-brand-500/20 bg-brand-500/5" : "border-line/10 bg-ink-900"
  return (
    <section className={`space-y-3 rounded-3xl border ${tone} p-5`}>
      <h2 className="flex items-center gap-2 font-semibold text-mist-50">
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
