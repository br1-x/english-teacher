import { useMemo, useState } from "react"
import { Link, useParams } from "react-router-dom"
import { Chip, EmptyState, ErrorBox, FIELD_CLASS, Loading, Panel } from "../../components/ui.tsx"
import { IconArrowLeft, IconArrowRight, IconBook, IconLightbulb, IconSpeaker, IconWarning } from "../../components/icons.tsx"
import { useAsync } from "../../hooks/useAsync.ts"
import { useOnline } from "../../components/ConnectivityBanner.tsx"
import { useTts } from "../tts/useTts.ts"
import { loadHandbook, searchHandbook, type HandbookLevel, type HandbookTopic } from "./handbook.ts"
import { MascotBubble } from "../../components/mascot/Mascot.tsx"
import { useHaptics } from "../../hooks/useHaptics.ts"

const LEVELS: HandbookLevel[] = ["A1", "A2", "B1", "B2", "C1"]
const LEVEL_NAMES: Record<HandbookLevel, string> = {
  A1: "Poydevor", A2: "Kundalik muloqot", B1: "Mustaqil fikr", B2: "Murakkab tuzilmalar", C1: "Erkin va aniq ifoda",
}

export function HandbookPage() {
  const { topicId } = useParams()
  const book = useAsync(() => loadHandbook(), [])
  if (book.state.kind === "loading") return <Loading label="Qoidalar kitobi ochilmoqda…" />
  if (book.state.kind === "error") return <ErrorBox message={book.state.message} onRetry={book.reload} />
  const topics = book.state.data.topics
  if (topicId) {
    const topic = topics.find(item => item.id === topicId)
    if (!topic) return <ErrorBox message="Bu qoida topilmadi." />
    return <HandbookTopicView topic={topic} topics={topics} />
  }
  return <HandbookList topics={topics} />
}

/** Level-grouped, searchable list; also shown on the Grammar page when offline. */
export function HandbookList({ topics, compact = false }: { topics: HandbookTopic[]; compact?: boolean }) {
  const [query, setQuery] = useState("")
  const [level, setLevel] = useState<HandbookLevel | "all">("all")
  const found = useMemo(() => searchHandbook(topics, query).filter(t => level === "all" || t.level === level), [topics, query, level])
  return (
    <div className="animate-rise mx-auto max-w-3xl space-y-6 pb-4">
      {!compact && (
        <header>
          <p className="eyebrow text-mist-600">Grammar · oflayn</p>
          <h1 className="mt-1 text-2xl font-bold text-mist-50">Qoidalar kitobi</h1>
          <p className="mt-2 max-w-prose text-sm leading-relaxed text-mist-400">
            A1 dan C1 gacha {topics.length} ta mavzu: qoida, formula, misollar va koʼp uchraydigan xatolar. Internet boʼlmasa ham ochiladi.
          </p>
        </header>
      )}
      <div className="space-y-3">
        <input type="search" value={query} onChange={event => setQuery(event.target.value)}
          placeholder="Qoida yoki misol qidirish: passive, since, adjective…" aria-label="Qoidalardan qidirish" className={FIELD_CLASS} />
        <div className="flex flex-wrap gap-2" role="group" aria-label="Daraja">
          {(["all", ...LEVELS] as const).map(value => (
            <button key={value} type="button" aria-pressed={level === value} onClick={() => setLevel(value)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${level === value ? "border-brand-400 bg-brand-500/15 text-brand-200" : "border-line/15 text-mist-400 hover:text-mist-200"}`}>
              {value === "all" ? "Hammasi" : value}
            </button>
          ))}
        </div>
      </div>
      {LEVELS.filter(l => level === "all" || l === level).map(l => {
        const items = found.filter(topic => topic.level === l)
        if (!items.length) return null
        return (
          <section key={l} className="space-y-2" aria-label={`${l} qoidalari`}>
            <h2 className="flex items-baseline gap-2 px-1 text-sm font-semibold text-mist-200">
              {l} <span className="text-xs font-normal text-mist-500">{LEVEL_NAMES[l]} · {items.length} ta</span>
            </h2>
            <ul className="divide-y divide-line/8 overflow-hidden rounded-2xl border border-line/10 bg-ink-900">
              {items.map(topic => (
                <li key={topic.id}>
                  <Link to={`/grammar/handbook/${topic.id}`} className="flex items-center gap-3 px-4 py-3 transition hover:bg-mist-50/5">
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-mist-100">{topic.title}</span>
                      {topic.formula && <span className="mt-0.5 block truncate font-mono text-[11px] text-mist-500">{topic.formula}</span>}
                    </span>
                    {!topic.available && <Chip>tez orada</Chip>}
                    <IconArrowRight className="size-4 shrink-0 text-mist-600" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )
      })}
      {found.length === 0 && <Panel><EmptyState icon={<IconBook className="size-5" />} title="Mos qoida topilmadi" hint="Boshqa soʼz bilan qidirib koʼring." /></Panel>}
    </div>
  )
}

function HandbookTopicView({ topic, topics }: { topic: HandbookTopic; topics: HandbookTopic[] }) {
  const online = useOnline()
  const index = topics.findIndex(item => item.id === topic.id)
  const prev = topics[index - 1]
  const next = topics[index + 1]
  return (
    <article className="animate-rise mx-auto max-w-3xl space-y-5 pb-4">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Chip tone="brand">{topic.level} · {LEVEL_NAMES[topic.level]}</Chip>
          <Link to="/grammar/handbook" className="text-xs text-mist-500 underline">Barcha qoidalar</Link>
        </div>
        <h1 className="text-2xl font-bold leading-tight text-mist-50">{topic.title}</h1>
        {topic.objective && <p className="text-sm leading-relaxed text-mist-400">{topic.objective}</p>}
      </header>

      <Panel className="space-y-4 p-5">
        <p className="whitespace-pre-line text-[15px] leading-relaxed text-mist-100">{topic.rule}</p>
        {topic.formula && (
          <div className="rounded-xl border border-brand-500/25 bg-brand-500/8 px-4 py-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-brand-300">Formula</p>
            <p lang="en" className="mt-1 font-mono text-sm font-semibold text-mist-50 [overflow-wrap:anywhere]">{topic.formula}</p>
          </div>
        )}
        {topic.usage && <Block title="Qachon ishlatiladi">{topic.usage}</Block>}
        {topic.signals?.length ? (
          <div className="flex flex-wrap gap-1.5" aria-label="Signal soʼzlar">
            {topic.signals.map(word => <span key={word} lang="en" className="rounded-full border border-line/15 px-2.5 py-1 font-mono text-[11px] text-mist-300">{word}</span>)}
          </div>
        ) : null}
      </Panel>

      {topic.examples?.length ? <Examples examples={topic.examples} /> : null}

      {topic.compare && (
        <Panel className="space-y-1 p-5">
          <h2 className="text-sm font-semibold text-mist-100">Farqi{topic.compare.with ? `: ${topic.compare.with}` : ""}</h2>
          {topic.compare.text && <p className="whitespace-pre-line text-sm leading-relaxed text-mist-300">{topic.compare.text}</p>}
        </Panel>
      )}

      {topic.mistakes?.length ? (
        <section className="space-y-2" aria-label="Koʼp uchraydigan xatolar">
          <h2 className="flex items-center gap-2 px-1 text-sm font-semibold text-mist-100"><IconWarning className="size-4 text-amber-400" />Koʼp uchraydigan xatolar</h2>
          <p className="px-1 text-xs text-mist-500">Har bir gapda bitta xato bor. Avval oʼzingiz toping, keyin bosib tekshiring.</p>
          <ul className="space-y-2">
            {topic.mistakes.map(item => <SpotMistake key={`${topic.id}-${item.wrong}`} item={item} />)}
          </ul>
        </section>
      ) : null}

      {topic.ielts && (
        <div className="flex gap-3 rounded-2xl border border-sky-500/25 bg-sky-500/8 p-4 text-sm leading-relaxed text-mist-200">
          <IconLightbulb className="mt-0.5 size-4 shrink-0 text-sky-300" /><p><strong className="text-sky-300">IELTS maslahati: </strong>{topic.ielts}</p>
        </div>
      )}
      {topic.notes?.map(note => <Block key={note.title} title={note.title}>{note.text}</Block>)}

      <Panel className="flex flex-wrap items-center justify-between gap-3 p-4">
        <MascotBubble mood={online ? "point" : "read"} size={56} className="w-full min-w-0 sm:w-auto sm:flex-1">{online ? "Oʼqidingizmi? Endi 5 daqiqalik mashq bilan mustahkamlaymiz!" : "Mashq qilish uchun internet kerak. Qoidani oflayn oʼqishingiz mumkin."}</MascotBubble>
        {online && <Link to={`/grammar?topic=${topic.id}`} className="inline-flex items-center gap-2 rounded-xl bg-brand-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-500">Mashq qilish<IconArrowRight className="size-4" /></Link>}
      </Panel>

      <nav className="grid grid-cols-2 gap-3" aria-label="Qoidalar boʼyicha harakat">
        {prev ? <Link to={`/grammar/handbook/${prev.id}`} className="rounded-2xl border border-line/10 p-3 text-xs text-mist-400 hover:bg-mist-50/5"><IconArrowLeft className="mb-1 size-4" />{prev.title}</Link> : <span />}
        {next ? <Link to={`/grammar/handbook/${next.id}`} className="rounded-2xl border border-line/10 p-3 text-right text-xs text-mist-400 hover:bg-mist-50/5"><IconArrowRight className="mb-1 ml-auto size-4" />{next.title}</Link> : <span />}
      </nav>
    </article>
  )
}

/** A common mistake as a tiny "find the error" game: the wrong sentence first, the fix on tap. */
function SpotMistake({ item }: { item: NonNullable<HandbookTopic["mistakes"]>[number] }) {
  const [open, setOpen] = useState(false)
  const haptics = useHaptics()
  return (
    <li>
      <button type="button" aria-expanded={open} onClick={() => { if (!open) haptics.tap(); setOpen(value => !value) }}
        className="w-full rounded-2xl border-2 border-line/10 border-b-4 bg-ink-900 px-4 py-3 text-left text-sm transition active:translate-y-0.5">
        <p lang="en" className={open ? "text-danger-400 line-through decoration-danger-400/60" : "font-medium text-mist-100"}>{item.wrong}</p>
        {open
          ? <div className="animate-rise">
              <p lang="en" className="mt-1 font-medium text-ok-400">{item.right}</p>
              {item.why && <p className="mt-1 text-xs leading-relaxed text-mist-400">{item.why}</p>}
            </div>
          : <p className="mt-1.5 text-xs font-semibold text-amber-300">Xatoni topdingizmi? Bosib tekshiring</p>}
      </button>
    </li>
  )
}

function Block({ title, children }: { title: string; children: string }) {
  return (
    <div>
      <h2 className="text-[11px] font-semibold uppercase tracking-wider text-mist-500">{title}</h2>
      <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-mist-300">{children}</p>
    </div>
  )
}

function Examples({ examples }: { examples: NonNullable<HandbookTopic["examples"]> }) {
  const tts = useTts()
  return (
    <section className="space-y-2" aria-label="Misollar">
      <h2 className="px-1 text-sm font-semibold text-mist-100">Misollar</h2>
      <ul className="divide-y divide-line/8 overflow-hidden rounded-2xl border border-line/10">
        {examples.map((example, i) => {
          const key = `hb-${i}-${example.en}`
          const playing = tts.speakingKey === key
          return (
            <li key={key} className="flex items-start gap-3 bg-ink-950/40 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p lang="en" className="text-sm font-semibold text-mist-50 [overflow-wrap:anywhere]">{example.en}</p>
                {example.uz && <p className="mt-1 text-xs leading-relaxed text-mist-400">{example.uz}</p>}
                {example.note && <p className="mt-1 text-[11px] leading-relaxed text-brand-300">{example.note}</p>}
              </div>
              <button type="button" onClick={() => void tts.speak(example.en, key)} aria-label={playing ? "Toʼxtatish" : `Eshitish: ${example.en}`}
                className={`grid size-9 shrink-0 place-items-center rounded-xl transition ${playing ? "bg-brand-500 text-white" : "bg-ink-900 text-mist-400 hover:text-mist-100"}`}>
                <IconSpeaker className={`size-4 ${tts.loadingKey === key ? "animate-pulse" : ""}`} />
              </button>
            </li>
          )
        })}
      </ul>
      {tts.error && <p role="alert" className="text-xs text-danger-400">Ovoz yuklanmadi: {tts.error}</p>}
    </section>
  )
}
