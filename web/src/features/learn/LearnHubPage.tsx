import { Link } from 'react-router-dom'
import type { ComponentType, SVGProps } from 'react'
import { IconGrammar, IconTutor, IconVocabulary, IconArrowRight, IconListening, IconReading, IconWriting, IconBook } from '../../components/icons.tsx'

interface HubItem {
  path: string
  label: string
  hint: string
  Icon: ComponentType<SVGProps<SVGSVGElement>>
  accent: string
  glow: string
  iconBg: string
}

const ITEMS: HubItem[] = [
  {
    path: '/tutor',
    label: 'Repetitor',
    hint: 'AI bilan inglizcha suhbat qiling, savollar bering, tushuntirish soʼraning',
    Icon: IconTutor,
    accent: 'text-brand-300',
    glow: 'bg-brand-500/8 hover:bg-brand-500/14',
    iconBg: 'bg-brand-500/15',
  },
  {
    path: '/grammar',
    label: 'Grammar',
    hint: 'Present, Past, Future zamonlar, artikl, preposition va koʼp qoidalar',
    Icon: IconGrammar,
    accent: 'text-emerald-300',
    glow: 'bg-emerald-500/8 hover:bg-emerald-500/14',
    iconBg: 'bg-emerald-500/15',
  },
  {
    path: '/grammar/handbook',
    label: 'Qoidalar kitobi',
    hint: 'A1 dan C1 gacha barcha grammatika qoidalari: formula, misollar, xatolar. Internetsiz ham ochiladi',
    Icon: IconBook,
    accent: 'text-teal-300',
    glow: 'bg-teal-500/8 hover:bg-teal-500/14',
    iconBg: 'bg-teal-500/15',
  },
  {
    path: '/vocabulary',
    label: 'Vocabulary',
    hint: 'Kunlik yangi soʼz, rasm orqali yodlash, spaced repetition takrorlash',
    Icon: IconVocabulary,
    accent: 'text-violet-300',
    glow: 'bg-violet-500/8 hover:bg-violet-500/14',
    iconBg: 'bg-violet-500/15',
  },
  {
    path: '/learn/listening',
    label: 'Listening',
    hint: 'Section 1–4 qanday tuzilgan, harflar talaffuzi, koʼp uchraydigan xatolar va ball jadvali',
    Icon: IconListening,
    accent: 'text-amber-300',
    glow: 'bg-amber-500/8 hover:bg-amber-500/14',
    iconBg: 'bg-amber-500/15',
  },
  {
    path: '/learn/reading',
    label: 'Reading',
    hint: 'Passage 1–3, 11 xil savol turi, False va Not Given farqi, skimming, vaqt rejasi va ball jadvali',
    Icon: IconReading,
    accent: 'text-rose-300',
    glow: 'bg-rose-500/8 hover:bg-rose-500/14',
    iconBg: 'bg-rose-500/15',
  },
  {
    path: '/learn/writing',
    label: 'Writing',
    hint: 'Task 1 diagramma va Task 2 essay tuzilmasi, baholash mezonlari, tayyor iboralar',
    Icon: IconWriting,
    accent: 'text-sky-300',
    glow: 'bg-sky-500/8 hover:bg-sky-500/14',
    iconBg: 'bg-sky-500/15',
  },
]

export function LearnHubPage() {
  return (
    <div className="animate-rise space-y-6">
      <header className="section-hero flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="eyebrow">Oʼz surʼatingizda</p>
          <h1 className="mt-1 text-2xl font-bold text-mist-50">Oʼrganish</h1>
          <p className="mt-1 text-sm text-mist-400">Bilim — har kuni bir qadam</p>
        </div>
        <span aria-hidden="true" className="grid size-14 shrink-0 rotate-[-6deg] place-items-center rounded-2xl bg-brand-500/15 text-brand-300 ring-1 ring-brand-400/25">
          <IconTutor className="size-7" />
        </span>
      </header>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ITEMS.map(({ path, label, hint, Icon, accent, glow, iconBg }) => (
          <Link
            key={path}
            to={path}
            className={`flex items-start gap-4 rounded-2xl border border-line/10 ${glow} p-5 transition active:scale-[0.97]`}
          >
            <span className={`mt-0.5 grid size-11 shrink-0 place-items-center rounded-xl ${iconBg}`}>
              <Icon className={`size-6 ${accent}`} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold text-mist-100">{label}</span>
              <span className="mt-1 block text-xs leading-relaxed text-mist-400">{hint}</span>
            </span>
            <IconArrowRight className="mt-1 size-4 shrink-0 text-mist-600" />
          </Link>
        ))}
      </div>
    </div>
  )
}
