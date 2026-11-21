import { Link } from 'react-router-dom'
import type { ComponentType, SVGProps } from 'react'
import { IconListening, IconReading, IconWriting, IconGrammar, IconArrowRight, IconRefresh, IconClock, IconTarget, IconSparkle } from '../../components/icons.tsx'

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
    path: '/practise/mock',
    label: 'Mock test',
    hint: 'Listening, Reading va Writing ketma-ket, haqiqiy vaqt bilan — oxirida band hisoboti',
    Icon: IconTarget,
    accent: 'text-brand-300',
    glow: 'bg-brand-500/10 hover:bg-brand-500/16',
    iconBg: 'bg-brand-500/20',
  },
  {
    path: '/writing',
    label: 'Writing',
    hint: 'Task 1 grafik tahlili, Task 2 esse yozish va AI baholash',
    Icon: IconWriting,
    accent: 'text-sky-300',
    glow: 'bg-sky-500/8 hover:bg-sky-500/14',
    iconBg: 'bg-sky-500/15',
  },
  {
    path: '/listening',
    label: 'Listening',
    hint: 'Audio eshitib savollarga javob bering, soʼz va iboralarni oʼrganish',
    Icon: IconListening,
    accent: 'text-amber-300',
    glow: 'bg-amber-500/8 hover:bg-amber-500/14',
    iconBg: 'bg-amber-500/15',
  },
  {
    path: '/reading',
    label: 'Reading',
    hint: 'Matn oʼqib tushunish, soʼz maʼnosi, True/False/Not Given',
    Icon: IconReading,
    accent: 'text-accent-300',
    glow: 'bg-accent-500/8 hover:bg-accent-500/14',
    iconBg: 'bg-accent-500/15',
  },
  {
    path: '/grammar-test',
    label: 'Grammar Test',
    hint: 'Darajangizga mos savollar, AI tuzadi, natijalari saqlanadi',
    Icon: IconGrammar,
    accent: 'text-emerald-300',
    glow: 'bg-emerald-500/8 hover:bg-emerald-500/14',
    iconBg: 'bg-emerald-500/15',
  },
  {
    path: '/mistakes',
    label: 'Xatolar daftari',
    hint: 'Xato qilgan savollaringizni qayta yeching — 2 marta toʼgʼri javobdan soʼng daftardan chiqadi',
    Icon: IconRefresh,
    accent: 'text-rose-300',
    glow: 'bg-rose-500/8 hover:bg-rose-500/14',
    iconBg: 'bg-rose-500/15',
  },
  {
    path: '/game',
    label: '60 soniya',
    hint: 'Oʼz soʼzlaringiz bilan tezkor oʼyin: combo, rekord va XP',
    Icon: IconClock,
    accent: 'text-orange-300',
    glow: 'bg-orange-500/8 hover:bg-orange-500/14',
    iconBg: 'bg-orange-500/15',
  },
  {
    path: '/game/duels',
    label: 'Duel',
    hint: 'Doʼstingizni 60 soniyalik bellashuvga chaqiring — bir xil soʼzlar, gʼolib XP oladi',
    Icon: IconSparkle,
    accent: 'text-yellow-300',
    glow: 'bg-yellow-500/8 hover:bg-yellow-500/14',
    iconBg: 'bg-yellow-500/15',
  },
]

export function PractiseHubPage() {
  return (
    <div className="animate-rise space-y-6">
      <header className="section-hero flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="eyebrow">Amaliyot maydoni</p>
          <h1 className="mt-1 text-2xl font-bold text-mist-50">Mashqlar</h1>
          <p className="mt-1 text-sm text-mist-400">Koʼnikma — muntazam mashq bilan shakllanadi</p>
        </div>
        <span aria-hidden="true" className="grid size-14 shrink-0 rotate-[-6deg] place-items-center rounded-2xl bg-brand-500/15 text-brand-300 ring-1 ring-brand-400/25">
          <IconWriting className="size-7" />
        </span>
      </header>
      <div className="grid gap-3 sm:grid-cols-2">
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
