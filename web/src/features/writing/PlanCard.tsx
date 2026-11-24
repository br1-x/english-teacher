import type { Task2Plan } from './writing-extras-api.ts'

/** Thesis, idea prompts and the paragraph structure of one Task 2 question. */
export function PlanCard({ plan, onUseStarter }: { plan: Task2Plan; onUseStarter?: (starter: string) => void }) {
  return <div className="space-y-3">
    <p className="rounded-xl bg-brand-500/8 p-3 text-xs font-semibold leading-relaxed text-brand-200">🧭 {plan.recognise_uz}</p>
    <div className="space-y-1">
      <p className="text-[11px] font-black uppercase tracking-wide text-mist-500">Namuna tezis</p>
      <p className="text-sm font-semibold italic leading-relaxed text-mist-100">“{plan.thesis}”</p>
    </div>
    <div className="space-y-1">
      <p className="text-[11px] font-black uppercase tracking-wide text-mist-500">Gʼoyalar</p>
      <ul className="space-y-1">{plan.ideas.map(idea => <li key={idea} className="flex gap-2 text-sm text-mist-200"><span className="text-brand-300" aria-hidden="true">•</span>{idea}</li>)}</ul>
    </div>
    <ol className="space-y-2">
      {plan.paragraphs.map((paragraph, index) => <li key={paragraph.title_uz} className="rounded-xl border-2 border-line/10 p-3">
        <p className="text-xs font-black text-mist-100">{index + 1}. {paragraph.title_uz}</p>
        <p className="text-xs leading-relaxed text-mist-400">{paragraph.prompt_uz}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-2">
          <p className="min-w-0 flex-1 text-xs font-semibold italic text-mist-300">{paragraph.starter}</p>
          {onUseStarter && <button type="button" className="play-chip !px-2 !py-1 !text-[11px]" onClick={() => onUseStarter(paragraph.starter)}>+ Qoʼshish</button>}
        </div>
      </li>)}
    </ol>
  </div>
}
