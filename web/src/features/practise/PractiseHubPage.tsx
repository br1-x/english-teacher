import { useNavigate } from 'react-router-dom'
import type { ComponentType, SVGProps } from 'react'
import { IconListening, IconReading, IconWriting, IconGrammar } from '../../components/icons.tsx'

interface HubItem {
  path: string
  label: string
  hint: string
  Icon: ComponentType<SVGProps<SVGSVGElement>>
  accent: string
  glow: string
}

const ITEMS: HubItem[] = [
  {
    path: '/writing',
    label: 'Writing',
    hint: 'Task 1 / Task 2 va mezonlar tahlili',
    Icon: IconWriting,
    accent: 'text-sky-300',
    glow: 'bg-sky-500/8',
  },
  {
    path: '/listening',
    label: 'Listening',
    hint: 'Tinglab tushunish, audio bilan mashq',
    Icon: IconListening,
    accent: 'text-amber-300',
    glow: 'bg-amber-500/8',
  },
  {
    path: '/reading',
    label: 'Reading',
    hint: 'Matn ustida ishlash va tushunish',
    Icon: IconReading,
    accent: 'text-accent-300',
    glow: 'bg-accent-500/8',
  },
  {
    path: '/grammar-test',
    label: 'Grammar Test',
    hint: "AI darajangizga mos savollar tuzadi",
    Icon: IconGrammar,
    accent: 'text-emerald-300',
    glow: 'bg-emerald-500/8',
  },
]

export function PractiseHubPage() {
  const navigate = useNavigate()

  return (
    <div className="animate-rise space-y-5">
      <div>
        <p className="eyebrow text-mist-600">Amaliyot maydoni</p>
        <h1 className="mt-1 text-xl font-semibold text-mist-50">Mashqlar</h1>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {ITEMS.map(({ path, label, hint, Icon, accent, glow }) => (
          <button
            key={path}
            type="button"
            onClick={() => navigate(path)}
            className={`flex flex-col gap-4 rounded-2xl border border-line/10 ${glow} p-5 text-left transition hover:border-line/20 active:scale-[0.98]`}
          >
            <Icon className={`size-7 ${accent}`} />
            <div>
              <p className="font-semibold text-mist-100">{label}</p>
              <p className="mt-1 text-xs leading-relaxed text-mist-400">{hint}</p>
            </div>
          </button>
        ))}
      </div>
    </div>
  )
}
