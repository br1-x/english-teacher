import { useNavigate } from 'react-router-dom'
import type { ComponentType, SVGProps } from 'react'
import { IconGrammar, IconTutor, IconVocabulary } from '../../components/icons.tsx'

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
    path: '/tutor',
    label: 'Repetitor',
    hint: 'AI bilan suhbat va tushuntirish',
    Icon: IconTutor,
    accent: 'text-brand-300',
    glow: 'bg-brand-500/8',
  },
  {
    path: '/grammar',
    label: 'Grammar',
    hint: 'Zamonlar, qoidalar va gap tuzilishi',
    Icon: IconGrammar,
    accent: 'text-emerald-300',
    glow: 'bg-emerald-500/8',
  },
  {
    path: '/vocabulary',
    label: 'Vocabulary',
    hint: 'Kunlik so‘zlar va takrorlash',
    Icon: IconVocabulary,
    accent: 'text-violet-300',
    glow: 'bg-violet-500/8',
  },
]

export function LearnHubPage() {
  const navigate = useNavigate()

  return (
    <div className="animate-rise space-y-5">
      <div>
        <p className="eyebrow text-mist-600">O‘rganish maydoni</p>
        <h1 className="mt-1 text-xl font-semibold text-mist-50">O‘rganish</h1>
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
