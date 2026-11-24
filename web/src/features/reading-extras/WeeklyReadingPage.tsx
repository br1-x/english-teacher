import { Link } from 'react-router-dom'
import { ErrorBox, Skeleton } from '../../components/ui.tsx'
import { Mascot, MascotBubble } from '../../components/mascot/Mascot.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { clock } from '../reading-bank/ReadingPanes.tsx'
import { extrasApi, type WeeklyRow } from './extras-api.ts'
import '../shared/play.css'

const MEDALS = ['🥇', '🥈', '🥉']
// Second, first, third from left to right; gold, silver and bronze blocks.
const PODIUM = [{ place: 1, height: 'h-24' }, { place: 0, height: 'h-32' }, { place: 2, height: 'h-20' }]
const PODIUM_COLORS = ['#e5a800', '#9aa7b1', '#c8733a']

function Podium({ rows }: { rows: WeeklyRow[] }) {
  return <div className="grid grid-cols-3 items-end gap-2 pt-2" aria-label="Top 3">
    {PODIUM.map(({ place, height }) => {
      const row = rows[place]
      return <div key={place} className="flex flex-col items-center gap-1 text-center">
        {row ? <>
          <span className="text-3xl" aria-hidden="true">{MEDALS[place]}</span>
          <span className={`max-w-full truncate text-xs font-black ${row.is_me ? 'text-brand-300' : 'text-mist-100'}`}>{row.name}</span>
          <span className="text-[11px] font-bold tabular-nums text-mist-400">{row.correct}/{row.total} · {clock(row.duration_seconds)}</span>
        </> : <span className="text-xs font-bold text-mist-600">—</span>}
        <div className={`w-full rounded-t-2xl ${height} grid place-items-center text-2xl font-black text-white/90 shadow-[inset_0_-6px_0_rgb(0_0_0/.15)]`}
          style={{ background: row ? PODIUM_COLORS[place] : 'rgb(127 127 127 / .2)' }}>{place + 1}</div>
      </div>
    })}
  </div>
}

export function WeeklyReadingPage() {
  const board = useAsync(() => extrasApi.weekly(), [])
  if (board.state.kind === 'loading') return <div className="mx-auto max-w-2xl space-y-3"><Skeleton className="h-40 rounded-2xl" /><Skeleton className="h-64 rounded-2xl" /></div>
  if (board.state.kind === 'error') return <ErrorBox message={board.state.message} onRetry={board.reload} />
  const data = board.state.data
  const test = data.test
  return <div className="animate-rise mx-auto max-w-2xl space-y-5 pb-10">
    <MascotBubble mood="proud" size={88}>
      <p className="text-lg font-black text-mist-50">Haftalik Reading chempionati</p>
      <p className="mt-1 text-sm font-semibold text-mist-400">Har hafta hamma uchun bitta test. Haftadagi birinchi urinishingiz hisoblanadi: koʼproq toʼgʼri javob, teng boʼlsa — tezroq ishlagan yuqorida.</p>
    </MascotBubble>

    {!test ? <p className="play-card p-6 text-center text-sm font-bold text-mist-400">Hozircha Reading testlari yuklanmagan.</p> : <div className="play-card space-y-4 p-5">
      <div className="flex items-center justify-between gap-3">
        <span className="play-chip">📅 {data.week}</span>
        <span className="play-chip">{data.days_left === 0 ? '⏳ Bugun oxirgi kun' : `⏳ ${data.days_left} kun qoldi`}</span>
      </div>
      <div>
        <p className="eyebrow text-mist-500">Bu haftaning testi</p>
        <p className="text-xl font-black text-mist-50">{test.label}</p>
        <p className="text-sm font-semibold text-mist-400">{test.title}</p>
        <p className="text-xs font-bold text-mist-500">{test.question_count} savol · {test.minutes} daqiqa</p>
      </div>
      {data.me ? <div className="flex items-center gap-3 rounded-2xl bg-brand-500/12 p-3">
        <Mascot mood={data.me.rank <= 3 ? 'celebrate' : 'happy'} size={56} />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-black text-mist-50">Siz {data.me.rank}-oʼrindasiz{data.me.rank <= 3 ? ` ${MEDALS[data.me.rank - 1]}` : ''}</p>
          <p className="text-xs font-bold text-mist-400">{data.me.correct}/{data.me.total} · ⏱️ {clock(data.me.duration_seconds)} · {data.participants} ishtirokchi</p>
        </div>
      </div> : <Link to={`/practise/reading-tests/${test.id}?weekly=1`} className="play-btn w-full">🏁 Qatnashish</Link>}
    </div>}

    {data.rows.length > 0 && <section className="play-card space-y-4 p-5">
      <h2 className="text-lg font-black text-mist-50">Reyting</h2>
      <Podium rows={data.rows} />
      <ol className="divide-y divide-line/10">
        {data.rows.slice(3).map(row => <li key={row.rank} className={`flex items-center gap-3 py-2.5 ${row.is_me ? 'rounded-xl bg-brand-500/10 px-2' : ''}`}>
          <span className="w-7 text-center text-sm font-black tabular-nums text-mist-500">{row.rank}</span>
          <span className={`min-w-0 flex-1 truncate text-sm font-bold ${row.is_me ? 'text-brand-300' : 'text-mist-100'}`}>{row.name}{row.is_me ? ' (siz)' : ''}</span>
          <span className="text-sm font-black tabular-nums text-mist-50">{row.correct}/{row.total}</span>
          <span className="w-14 text-right text-xs font-bold tabular-nums text-mist-500">{clock(row.duration_seconds)}</span>
        </li>)}
      </ol>
    </section>}
    {data.rows.length === 0 && test && <p className="text-center text-sm font-bold text-mist-500">Hali hech kim qatnashmadi — birinchi boʼling! 🚀</p>}
    <p className="text-center text-xs font-bold text-mist-500">📢 Yakshanba kechqurun TOP-10 Telegram kanalimizda eʼlon qilinadi.</p>
  </div>
}
