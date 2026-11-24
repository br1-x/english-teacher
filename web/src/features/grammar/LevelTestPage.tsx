import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { api, ApiError, type GrammarLevelTest, type GrammarLevelTestResult } from '../../api/client.ts'
import { ErrorBox, Loading } from '../../components/ui.tsx'
import { Mascot } from '../../components/mascot/Mascot.tsx'
import { ResultScreen } from '../shared/Exercise.tsx'
import { OutOfHearts } from '../economy/Hearts.tsx'
import { useOutfit } from '../economy/store.ts'
import { BossCharacter, bossFor } from './Boss.tsx'
import { BossDuel } from './BossDuel.tsx'
import { bossHealth } from './boss-rules.ts'
import { LEVEL_NAMES, LEVELS } from './GrammarPath.tsx'
import { BandShareButton } from '../share/BandShareButton.tsx'
import '../shared/play.css'

type TestState =
  | { phase: 'intro' }
  | { phase: 'loading' }
  | { phase: 'answering'; test: GrammarLevelTest }
  | { phase: 'no-hearts' }
  | { phase: 'done'; result: GrammarLevelTestResult }

const PASS_DEFAULT = 80

export function LevelTestPage() {
  const { targetLevel = '' } = useParams()
  const navigate = useNavigate()
  const [state, setState] = useState<TestState>({ phase: 'intro' })
  const [error, setError] = useState<string | null>(null)
  const outfit = useOutfit()
  const index = LEVELS.indexOf(targetLevel as typeof LEVELS[number])
  if (index <= 0) return <Navigate to="/grammar" replace />
  const from = LEVELS[index - 1]!

  async function start() {
    setState({ phase: 'loading' }); setError(null)
    try {
      const test = await api.grammar.levelTest(targetLevel)
      setState({ phase: 'answering', test })
    } catch (caught) {
      // 409: no hearts left. The Boss waits; the rules stay open.
      if (caught instanceof ApiError && caught.status === 409) { setState({ phase: 'no-hearts' }); return }
      setError(caught instanceof Error ? caught.message : String(caught))
      setState({ phase: 'intro' })
    }
  }

  if (state.phase === 'loading') return <Loading label={`${bossFor(from).name} jangga tayyorlanmoqda…`} />

  if (state.phase === 'no-hearts') return <OutOfHearts onRefilled={() => setState({ phase: 'intro' })} onLeave={() => navigate('/grammar')} />

  if (state.phase === 'done') {
    const { result } = state
    const wrong = result.details.filter(detail => !detail.correct)
    const stats = [
      { label: 'Toʼgʼri', value: `${result.correct}/${result.total}`, emoji: '✅', color: '#398401' },
      { label: 'Natija', value: `${result.percent}%`, emoji: '🎯', color: '#137cae' },
      result.passed && result.xp_awarded
        ? { label: 'XP', value: `+${result.xp_awarded}`, emoji: '⭐', color: '#8e6f00' }
        : { label: 'Kerak', value: `${result.pass_percent}%`, emoji: '🏁', color: '#aa6400' },
    ]
    return <ResultScreen mood={result.passed ? 'cheer' : 'love'}
      title={result.passed ? `${result.target_level} ochildi!` : 'Bu safar biroz yetmadi'}
      subtitle={result.passed
        ? `${LEVEL_NAMES[result.target_level]} darslari endi siz uchun ochiq.`
        : `Natija ${result.percent}% · oʼtish uchun ${result.pass_percent}% kerak. Xatolarni koʼrib, qayta urining — siz albatta uddalaysiz!`}
      stats={stats}>
      <div className="boss-result play-card flex items-center gap-3 p-4 text-left" data-won={result.passed || undefined}>
        <BossCharacter level={from} mood={result.passed ? 'defeated' : 'laugh'} size={68} className="shrink-0" />
        <div className="min-w-0">
          <p className="font-black text-mist-50">{result.passed ? `${bossFor(from).name} yengildi! 👑` : `${bossFor(from).name} hali turibdi`}</p>
          <p className="text-sm font-semibold text-mist-400">{result.passed
            ? 'Grammar yoʼlida bu bosqichga toj qoʼyildi.'
            : `Bossni yengish uchun yana ${Math.max(1, bossHealth(result.total, result.pass_percent) - result.correct)} ta toʼgʼri javob kerak edi.`}</p>
        </div>
      </div>
      {wrong.length > 0 && <section className="space-y-3 text-left">
        <h2 className="text-lg font-black text-mist-50">Xatolar ustida ishlaymiz</h2>
        {wrong.map(detail => <div key={detail.id} className="play-card space-y-2 p-4">
          <p className="font-bold text-mist-100">{detail.prompt}</p>
          <p className="text-sm font-bold text-danger-400">✕ {detail.given || '—'}</p>
          <p className="text-sm font-bold text-ok-400">✓ {detail.answer}</p>
        </div>)}
      </section>}
      <div className="grid gap-3 sm:grid-cols-2">
        {result.passed
          ? <>
            <BandShareButton className="sm:col-span-2" mood="cheer" badge={`${result.target_level} ochildi`}
              title="Grammar daraja testidan oʼtdim" detail={`${result.target_level} · ${LEVEL_NAMES[result.target_level] ?? ''} · ${result.percent}% natija`} />
            <button type="button" className="play-btn sm:col-span-2" onClick={() => navigate('/grammar')}>{result.target_level} darslariga oʼtish</button>
          </>
          : <>
            <button type="button" className="play-btn" onClick={() => void start()}>Qayta urinish</button>
            <button type="button" className="play-btn" data-tone="ghost" onClick={() => navigate('/grammar')}>Darslarga qaytish</button>
          </>}
      </div>
    </ResultScreen>
  }

  if (state.phase === 'answering') {
    return <BossDuel test={state.test} onClose={() => navigate('/grammar')} onDone={result => setState({ phase: 'done', result })} />
  }

  return <div className="animate-rise mx-auto max-w-md space-y-6 pb-10">
    <section className="boss-intro play-card p-5 text-center">
      <div className="flex items-end justify-center gap-2">
        <Mascot mood="streak" size={96} outfit={outfit} />
        <span className="boss-vs pb-8" aria-hidden="true">⚔️</span>
        <BossCharacter level={from} mood="laugh" size={104} />
      </div>
      <p className="mt-3 text-xs font-black uppercase tracking-wider text-mist-500">{from} · {bossFor(from).title}</p>
      <h1 className="mt-1 text-2xl font-black text-mist-50">{bossFor(from).name} bilan jang!</h1>
      <p className="mt-2 text-sm font-semibold text-mist-400">
        {from} va undan oldingi mavzulardan aralash savollar. Har toʼgʼri javob Bossga zarba beradi, xato javob — bitta yurak.
        Kamida {PASS_DEFAULT}% toʼgʼri javob bersangiz, Boss yengiladi va {targetLevel} · {LEVEL_NAMES[targetLevel]} darslari ochiladi.
      </p>
    </section>
    <ul className="play-card space-y-2 p-4 text-sm font-bold text-mist-200">
      <li>🎯 Oʼtish chegarasi: {PASS_DEFAULT}% — Boss kuchi shunga teng</li>
      <li>⏱️ Vaqt cheklanmagan, shoshilmang</li>
      <li>🧠 Har javobdan keyin izoh koʼrasiz</li>
    </ul>
    {error && <ErrorBox message={error} />}
    <button type="button" className="play-btn w-full" onClick={() => void start()}>Jangni boshlash</button>
    <button type="button" className="play-btn w-full" data-tone="ghost" onClick={() => navigate('/grammar')}>Grammar yoʼliga qaytish</button>
  </div>
}
