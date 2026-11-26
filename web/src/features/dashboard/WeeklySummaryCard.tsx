import { grammarExtrasApi, type WeeklySummary } from '../../api/grammar-extras.ts'
import { useAsync } from '../../hooks/useAsync.ts'
import { Skeleton } from '../../components/ui.tsx'
import { MySelfiBubble } from '../economy/MySelfi.tsx'
import { useProgressRefresh } from '../gamification/widgets.tsx'
import '../shared/play.css'

const WEEKDAYS = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya']
const WEEKDAY_NAMES = ['dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba', 'yakshanba']

function selfiLine(data: WeeklySummary): { mood: 'dance' | 'celebrate' | 'streak' | 'wave' | 'point'; title: string; text: string } {
  if (data.perfect_week) return { mood: 'dance', title: 'Mukammal hafta! 🎉', text: 'Har kuni kunlik maqsadni bajardingiz. Siz bilan faxrlanaman!' }
  if (data.last_week_perfect && data.goal_days_met <= 1) return { mood: 'celebrate', title: 'Oʼtgan hafta mukammal boʼldi!', text: 'Shu ruhda davom etamiz — yangi hafta ham har kuni.' }
  if (data.on_track && data.goal_days_met >= 2) return { mood: 'streak', title: 'Mukammal hafta sari!', text: `${data.goal_days_met} kun ketma-ket maqsad bajarildi. Hafta oxirigacha uzmaylik.` }
  if (data.sessions === 0) return { mood: 'point', title: 'Bu hafta hali dars yoʼq', text: 'Bitta qisqa grammatika darsi bilan boshlaymizmi?' }
  return { mood: 'wave', title: 'Haftangiz xulosasi', text: `${data.sessions} ta dars va takrorlash. Har kuni maqsadni bajarsangiz — mukammal hafta!` }
}

/** This week's grammar lessons: count, accuracy, crowns, perfect lessons and best day. */
export function WeeklySummaryCard() {
  const weekly = useAsync(() => grammarExtrasApi.weekly(), [])
  useProgressRefresh(weekly.reload)
  if (weekly.state.kind === 'loading') return <Skeleton className="h-56 rounded-[1.5rem]" />
  if (weekly.state.kind === 'error') return null
  const data = weekly.state.data
  const line = selfiLine(data)
  const bestIndex = data.best_day ? data.days.findIndex(day => day.date === data.best_day!.date) : -1
  const stats = [
    { label: 'Darslar', value: `${data.lessons + data.reviews + (data.stories ?? 0)}`, emoji: '📘', color: '#58cc02' },
    { label: 'Aniqlik', value: data.accuracy === null ? '—' : `${data.accuracy}%`, emoji: '🎯', color: '#1cb0f6' },
    { label: 'Tojlar', value: `+${data.crowns_gained}`, emoji: '👑', color: '#ffc800' },
    { label: 'Mukammal', value: `${data.perfect_lessons}`, emoji: '⭐', color: '#ce82ff' },
  ]
  return <section className="play-card space-y-4 p-5" aria-label="Haftalik dars xulosasi">
    <p className="eyebrow text-brand-300">Haftalik xulosa</p>
    <MySelfiBubble mood={line.mood} size={72}>
      <p className="text-base font-black text-mist-50">{line.title}</p>
      <p className="mt-0.5 text-xs font-semibold text-mist-400">{line.text}</p>
    </MySelfiBubble>
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {stats.map(stat => <div key={stat.label} className="rounded-2xl bg-mist-50/5 px-3 py-2 text-center">
        <span className="block text-lg font-black tabular-nums text-mist-50"><span aria-hidden="true">{stat.emoji} </span>{stat.value}</span>
        <span className="block text-[11px] font-bold text-mist-500">{stat.label}</span>
      </div>)}
    </div>
    <div className="grid grid-cols-7 gap-1.5" aria-label="Kunlik maqsad bu hafta">
      {data.days.map((day, index) => <div key={day.date} className="text-center">
        <span className={`mx-auto grid size-8 place-items-center rounded-full text-[11px] font-black ${day.goal_met ? 'bg-ok-500 text-white' : day.goal_met === null ? 'border-2 border-dashed border-line/15 text-mist-600' : 'bg-mist-50/6 text-mist-400'} ${index === bestIndex ? 'ring-2 ring-amber-400' : ''}`}
          aria-label={`${WEEKDAYS[index]}: ${day.lessons} ta dars, ${day.goal_met ? 'maqsad bajarildi' : day.goal_met === null ? 'hali oldinda' : 'maqsad bajarilmadi'}`}>
          {day.goal_met ? '✓' : day.lessons || ''}
        </span>
        <span className="mt-1 block text-[10px] font-bold text-mist-500">{WEEKDAYS[index]}</span>
      </div>)}
    </div>
    <p className="text-[11px] font-semibold text-mist-500">
      {data.best_day ? `Eng faol kun: ${WEEKDAY_NAMES[bestIndex] ?? data.best_day.date} (${data.best_day.lessons} ta dars) · ` : ''}
      Kunlik maqsad {data.goal_days_met}/7 kun bajarildi
    </p>
  </section>
}
