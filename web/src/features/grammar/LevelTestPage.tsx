import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router-dom'
import { api, type GrammarLevelTest, type GrammarLevelTestResult } from '../../api/client.ts'
import { celebrate, notifyProgress } from '../../components/feedback.tsx'
import { ErrorBox, Loading } from '../../components/ui.tsx'
import { MascotBubble, type MascotMood } from '../../components/mascot/Mascot.tsx'
import { ChoiceTiles, ExerciseShell, ResultScreen } from '../shared/Exercise.tsx'
import { LEVEL_NAMES, LEVELS } from './GrammarPath.tsx'
import { BandShareButton } from '../share/BandShareButton.tsx'
import '../shared/play.css'

type TestState =
  | { phase: 'intro' }
  | { phase: 'loading' }
  | { phase: 'answering' | 'submitting'; test: GrammarLevelTest; answers: Record<string, string> }
  | { phase: 'done'; result: GrammarLevelTestResult }

const PASS_DEFAULT = 80

/** Selfi's running commentary: it cannot know right or wrong before the server grades, so it cheers progress. */
function coach(index: number, total: number, chosen: boolean): { mood: MascotMood; text: string } {
  if (index === 0 && !chosen) return { mood: 'wave', text: 'Shoshilmang, har bir gapni diqqat bilan oʼqing.' }
  if (index === total - 1) return { mood: 'cheer', text: 'Oxirgi savol! Natijani birga koʼramiz.' }
  if (index + 1 === Math.ceil(total / 2)) return { mood: 'clap', text: 'Yarmiga yetdik, zoʼr ketyapsiz!' }
  return chosen ? { mood: 'happy', text: 'Yaxshi tanlov! Davom etamiz.' } : { mood: 'thinking', text: 'Qaysi variant toʼgʼri? Oʼylab koʼring.' }
}

export function LevelTestPage() {
  const { targetLevel = '' } = useParams()
  const navigate = useNavigate()
  const [state, setState] = useState<TestState>({ phase: 'intro' })
  const [qIdx, setQIdx] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const index = LEVELS.indexOf(targetLevel as typeof LEVELS[number])
  if (index <= 0) return <Navigate to="/grammar" replace />
  const from = LEVELS[index - 1]!

  async function start() {
    setState({ phase: 'loading' }); setError(null); setQIdx(0)
    try {
      const test = await api.grammar.levelTest(targetLevel)
      setState({ phase: 'answering', test, answers: {} })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
      setState({ phase: 'intro' })
    }
  }

  async function submit() {
    if (state.phase !== 'answering') return
    setState({ ...state, phase: 'submitting' }); setError(null)
    try {
      const result = await api.grammar.levelTestSubmit(state.test.attempt_id, state.answers)
      setState({ phase: 'done', result })
      celebrate(result.passed ? 'levelup' : 'wrong')
      notifyProgress()
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
      setState({ ...state, phase: 'answering' })
    }
  }

  if (state.phase === 'loading') return <Loading label={`${targetLevel} daraja testi tayyorlanmoqda…`} />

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

  if (state.phase === 'answering' || state.phase === 'submitting') {
    const { test, answers } = state
    const question = test.questions[qIdx]
    if (!question) return null
    const total = test.questions.length
    const answered = Object.keys(answers).length
    const busy = state.phase === 'submitting'
    const last = qIdx === total - 1
    const chosen = answers[String(question.id)] || ''
    const selfi = coach(qIdx, total, Boolean(chosen))
    const choose = (value: string) => {
      if (state.phase === 'answering') setState({ ...state, answers: { ...answers, [String(question.id)]: value } })
    }
    return <ExerciseShell value={answered} total={total} label={`${qIdx + 1}/${total}`} onClose={() => navigate('/grammar')}
      footer={<>
        {qIdx > 0 && <button type="button" className="play-btn" data-tone="ghost" disabled={busy} onClick={() => setQIdx(i => i - 1)} aria-label="Oldingi savol">←</button>}
        {last
          ? <button type="button" className="play-btn" disabled={busy || answered < total} onClick={() => void submit()}>{busy ? 'Tekshirilmoqda…' : 'Natijani koʼrish'}</button>
          : <button type="button" className="play-btn" disabled={busy || !chosen} onClick={() => setQIdx(i => i + 1)}>Davom etish</button>}
      </>}>
      <p className="ex-eyebrow">{targetLevel} daraja testi · {test.covers.join(', ')}</p>
      <MascotBubble mood={selfi.mood} size={64}><span key={`${qIdx}-${selfi.mood}`} className="font-bold">{selfi.text}</span></MascotBubble>
      <h1 className="ex-prompt">{question.prompt}</h1>
      <ChoiceTiles name={`Savol ${qIdx + 1}`} options={question.options} value={chosen} onChange={choose} disabled={busy} />
      {last && answered < total && <p className="text-sm font-bold text-mist-500">Hali {total - answered} ta savolga javob berilmagan — orqaga qaytib toʼldiring.</p>}
      {error && <ErrorBox message={error} />}
    </ExerciseShell>
  }

  return <div className="animate-rise mx-auto max-w-md space-y-6 pb-10">
    <MascotBubble mood="teach" size={104}>
      <p className="text-lg font-black text-mist-50">{targetLevel} darajasini ochamizmi?</p>
      <p className="mt-1 text-sm font-semibold text-mist-400">
        {from} va undan oldingi mavzulardan aralash savollar. Kamida {PASS_DEFAULT}% toʼgʼri javob bersangiz,
        {' '}{targetLevel} · {LEVEL_NAMES[targetLevel]} darslari darhol ochiladi.
      </p>
    </MascotBubble>
    <ul className="play-card space-y-2 p-4 text-sm font-bold text-mist-200">
      <li>🎯 Oʼtish chegarasi: {PASS_DEFAULT}%</li>
      <li>⏱️ Vaqt cheklanmagan, shoshilmang</li>
      <li>🧠 Xatolaringiz oxirida tushuntiriladi</li>
    </ul>
    {error && <ErrorBox message={error} />}
    <button type="button" className="play-btn w-full" onClick={() => void start()}>Testni boshlash</button>
    <button type="button" className="play-btn w-full" data-tone="ghost" onClick={() => navigate('/grammar')}>Grammar yoʼliga qaytish</button>
  </div>
}
