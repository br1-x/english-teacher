import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { celebrate, toast } from '../../components/feedback.tsx'
import { EmptyState, ErrorBox, Skeleton } from '../../components/ui.tsx'
import { Mascot, MascotBubble } from '../../components/mascot/Mascot.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { copyText, openExternal } from '../../native.ts'
import { useAccount } from '../auth/AuthGate.tsx'
import { clock } from '../reading-bank/ReadingPanes.tsx'
import { shareCard } from '../share/share-card.ts'
import { challengeLink, extrasApi, type ChallengeSide, type ReadingChallenge } from './extras-api.ts'
import '../shared/play.css'

/** -1 when `a` lost, 1 when it won, 0 for a draw: more correct first, then the faster time. */
function compare(a: ChallengeSide, b: ChallengeSide) {
  if (!a.finished || !b.finished) return 0
  const score = (side: ChallengeSide) => [side.correct ?? 0, -(side.duration_seconds ?? 0)] as const
  const [x, y] = [score(a), score(b)]
  return x[0] !== y[0] ? Math.sign(x[0] - y[0]) : Math.sign(x[1] - y[1])
}

function SideCard({ label, side, winner }: { label: string; side: ChallengeSide; winner: boolean }) {
  return <div className={`flex-1 rounded-2xl border-2 p-4 text-center ${winner ? 'border-amber-300/70 bg-amber-400/12' : 'border-line/15'}`}>
    <p className="truncate text-xs font-black uppercase tracking-wide text-mist-500">{winner ? '👑 ' : ''}{label}</p>
    <p className="mt-1 text-4xl font-black tabular-nums text-mist-50">{side.finished ? side.correct : '—'}<span className="text-lg text-mist-500">{side.finished ? `/${side.total}` : ''}</span></p>
    <p className="text-[11px] font-bold text-mist-500">{side.finished ? `⏱️ ${clock(side.duration_seconds ?? 0)}${side.band != null ? ` · band ${side.band.toFixed(1)}` : ''}` : 'hali ishlamoqda'}</p>
  </div>
}

/** Both players' answers question by question. */
function QuestionGrid({ me, rival, rivalName }: { me: ChallengeSide; rival: ChallengeSide; rivalName: string }) {
  if (!me.questions || !rival.questions) return null
  const numbers = Object.keys(me.questions).sort((a, b) => Number(a) - Number(b))
  const mark = (value: boolean | undefined) => <span className={`grid size-7 place-items-center rounded-lg text-xs font-black text-white ${value ? 'bg-[#58a700]' : 'bg-[#e03e3e]'}`}>{value ? '✓' : '✗'}</span>
  return <section className="play-card p-4">
    <h2 className="mb-3 text-base font-black text-mist-50">Savolma-savol</h2>
    <div className="grid grid-cols-[auto_1fr_1fr] items-center gap-x-3 gap-y-1.5 text-sm">
      <span />
      <span className="text-center text-xs font-black text-mist-400">Siz</span>
      <span className="truncate text-center text-xs font-black text-mist-400">{rivalName}</span>
      {numbers.map(number => <div key={number} className="contents">
        <span className="text-right text-xs font-black tabular-nums text-mist-500">{number}</span>
        <span className="flex justify-center">{mark(me.questions?.[number])}</span>
        <span className="flex justify-center">{mark(rival.questions?.[number])}</span>
      </div>)}
    </div>
  </section>
}

export function ReadingChallengePage() {
  const { challengeId = '' } = useParams()
  const navigate = useNavigate()
  const account = useAccount()
  const [challenge, setChallenge] = useState<ReadingChallenge | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [rivalIndex, setRivalIndex] = useState(0)

  const load = useCallback(async () => {
    try { setChallenge(await extrasApi.challenge(challengeId)); setError(null) }
    catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
  }, [challengeId])
  useEffect(() => { void load() }, [load])

  const outcome = challenge && challenge.role !== 'creator' && challenge.me.finished ? compare(challenge.me, challenge.rivals[0]!) : null
  useEffect(() => { if (outcome === 1) celebrate('achievement') }, [outcome])

  if (error && !challenge) return <ErrorBox message={error} onRetry={() => void load()} />
  if (!challenge) return <Skeleton className="mx-auto h-72 max-w-xl rounded-2xl" />

  const testPath = `/practise/reading-tests/${challenge.test.id}?challenge=${challenge.id}`
  const link = challengeLink(challenge.id)
  const creator = challenge.role === 'creator' ? challenge.me : challenge.rivals[0]!
  const creatorName = creator.name ?? 'Doʼstingiz'

  async function accept() {
    setBusy(true); setError(null)
    try { await extrasApi.joinChallenge(challengeId); navigate(testPath) }
    catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)); setBusy(false) }
  }
  async function share() {
    const me = challenge!.me
    try {
      const result = await shareCard({ emoji: '📚', headline: `${me.correct}/${me.total}`, title: 'Reading bellashuvi',
        subtitle: `${challenge!.test.label} — meni yenga olasanmi?`, name: account.name, accent: 'green' },
        `SelfENG Reading testida ${me.correct}/${me.total} toʼpladim. Meni yenga olasanmi? ${link}`)
      if (result === 'downloaded') toast('Rasm yuklab olindi — havolani ham yuboring', 'success', '🖼️')
    } catch (caught) { toast(caught instanceof Error ? caught.message : 'Ulashib boʼlmadi', 'error') }
  }
  async function telegram() {
    const text = `${challenge!.test.label}: ${challenge!.me.correct}/${challenge!.me.total}. Meni yenga olasanmi? 📚`
    await openExternal(`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`)
  }
  async function copy() {
    toast(await copyText(link) ? 'Havola nusxalandi' : link, 'success', '🔗')
  }

  const rivals = challenge.rivals
  const shown = rivals[Math.min(rivalIndex, Math.max(0, rivals.length - 1))]
  return <div className="animate-rise mx-auto max-w-xl space-y-4 pb-10">
    <div className="play-card space-y-4 p-6 text-center">
      <Mascot mood={outcome === 1 ? 'celebrate' : outcome === -1 ? 'love' : 'proud'} size={96} className="mx-auto" />
      <p className="eyebrow text-mist-500">⚔️ Reading bellashuvi · {challenge.test.label}</p>
      {challenge.role === 'guest' && <h2 className="text-xl font-black text-mist-50"><span className="text-brand-300">{creatorName}</span> sizni bellashuvga chaqirdi!</h2>}
      {challenge.role === 'friend' && !challenge.me.finished && <h2 className="text-xl font-black text-mist-50">Testni ishlang va natijani solishtiring</h2>}
      {outcome !== null && <h2 className="text-2xl font-black text-mist-50">{outcome === 1 ? 'Siz yutdingiz! 🏆' : outcome === -1 ? `${creatorName} bu safar yutdi` : 'Durang! 🤝'}</h2>}
      {challenge.role === 'creator' && <h2 className="text-xl font-black text-mist-50">Doʼstlaringizni chaqiring</h2>}
      <p className="text-sm font-semibold text-mist-400">{challenge.test.title} · {challenge.test.question_count} savol · {challenge.test.minutes} daqiqa</p>

      {challenge.role === 'creator'
        ? <SideCard label="Sizning natijangiz" side={challenge.me} winner={false} />
        : <div className="flex gap-3">
          <SideCard label="Siz" side={challenge.me} winner={outcome === 1} />
          <SideCard label={creatorName} side={creator} winner={outcome === -1} />
        </div>}

      {challenge.role === 'guest' && !challenge.expired && <button type="button" className="play-btn w-full" disabled={busy} onClick={() => void accept()}>{busy ? 'Ochilmoqda…' : 'Qabul qilish va boshlash'}</button>}
      {challenge.role === 'friend' && !challenge.me.finished && <Link to={testPath} className="play-btn w-full">Testni boshlash</Link>}
      {challenge.expired && challenge.role === 'guest' && <p className="text-sm font-bold text-mist-500">Chaqiruv muddati tugagan.</p>}
      {outcome === 1 && <p className="text-xs font-black text-amber-300">+{challenge.win_xp} XP</p>}
      {challenge.role === 'creator' && <div className="grid grid-cols-2 gap-2">
        <button type="button" className="play-btn col-span-2" onClick={() => void telegram()}>✈️ Telegramda yuborish</button>
        <button type="button" className="play-btn" data-tone="ghost" onClick={() => void share()}>🖼️ Rasm bilan</button>
        <button type="button" className="play-btn" data-tone="ghost" onClick={() => void copy()}>🔗 Nusxalash</button>
      </div>}
      {error && <p role="alert" className="text-sm text-danger-400">{error}</p>}
    </div>

    {challenge.role !== 'creator' && challenge.me.finished && <QuestionGrid me={challenge.me} rival={creator} rivalName={creatorName} />}

    {challenge.role === 'creator' && (rivals.length ? <>
      <section className="play-card space-y-2 p-4">
        <h2 className="text-base font-black text-mist-50">Qabul qilganlar · {challenge.friends}</h2>
        <ul className="space-y-1.5">
          {rivals.map((rival, index) => {
            const result = compare(challenge.me, rival)
            return <li key={index}>
              <button type="button" onClick={() => setRivalIndex(index)}
                className={`flex w-full items-center gap-3 rounded-xl border-2 px-3 py-2 text-left ${index === rivalIndex ? 'border-brand-400 bg-brand-500/10' : 'border-transparent hover:bg-mist-50/5'}`}>
                <span className="min-w-0 flex-1 truncate text-sm font-bold text-mist-100">{rival.name}</span>
                <span className="text-sm font-black tabular-nums text-mist-50">{rival.finished ? `${rival.correct}/${rival.total}` : '…'}</span>
                <span className="w-6 text-center" aria-label={result === 1 ? 'siz yutdingiz' : result === -1 ? 'doʼstingiz yutdi' : ''}>{rival.finished ? (result === 1 ? '🏆' : result === -1 ? '😅' : '🤝') : '⏳'}</span>
              </button>
            </li>
          })}
        </ul>
      </section>
      {shown?.finished && <QuestionGrid me={challenge.me} rival={shown} rivalName={shown.name ?? 'Doʼst'} />}
    </> : <p className="text-center text-sm font-bold text-mist-500">Havolani yuboring — doʼstingiz shu testni ishlagach, natijalar shu yerda yonma-yon chiqadi.</p>)}
    <Link to="/practise/reading-challenges" className="block text-center text-sm font-black text-brand-300">Mening chaqiruvlarim →</Link>
  </div>
}

export function ReadingChallengesPage() {
  const list = useAsync(() => extrasApi.challenges(), [])
  return <div className="animate-rise mx-auto max-w-xl space-y-4 pb-10">
    <MascotBubble mood="happy" size={84}>
      <p className="text-lg font-black text-mist-50">Doʼstga Reading chaqiruvi</p>
      <p className="mt-1 text-sm font-semibold text-mist-400">Istalgan Reading testini ishlang, natija sahifasida «Doʼstni chaqirish» ni bosing va havolani yuboring. Doʼstingiz xuddi shu testni ishlaydi — natijalar yonma-yon solishtiriladi.</p>
    </MascotBubble>
    <Link to="/practise/reading-tests" className="play-btn w-full">📚 Test tanlash</Link>
    {list.state.kind === 'loading' && <Skeleton className="h-40 rounded-2xl" />}
    {list.state.kind === 'error' && <ErrorBox message={list.state.message} onRetry={list.reload} />}
    {list.state.kind === 'ready' && (list.state.data.challenges.length ? <ul className="space-y-2">
      {list.state.data.challenges.map(item => {
        const rival = item.role === 'creator' ? null : item.rivals[0]
        const status = item.role === 'creator' ? `${item.friends} ta doʼst` : rival && item.me.finished
          ? ({ 1: '🏆 Gʼalaba', [-1]: 'Magʼlubiyat', 0: 'Durang' } as Record<number, string>)[compare(item.me, rival)] : 'Kutilmoqda'
        return <li key={item.id}>
          <Link to={`/practise/reading-challenge/${item.id}`} className="play-card flex items-center gap-3 p-3.5 transition hover:-translate-y-0.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-brand-500/12 text-xl" aria-hidden="true">⚔️</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-black text-mist-100">{item.test.label}{rival?.name ? ` · ${rival.name} bilan` : ''}</span>
              <span className="block text-xs font-bold text-mist-500">{status}</span>
            </span>
            <span className="text-sm font-black tabular-nums text-mist-50">{item.me.finished ? `${item.me.correct}/${item.me.total}` : '—'}</span>
          </Link>
        </li>
      })}
    </ul> : <EmptyState icon={<span className="text-2xl">⚔️</span>} title="Hali chaqiruv yoʼq" hint="Birinchi testni ishlang va doʼstingizni chaqiring." />)}
  </div>
}
