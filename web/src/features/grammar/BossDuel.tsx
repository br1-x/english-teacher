import { useCallback, useEffect, useRef, useState } from 'react'
import { api, ApiError, type GrammarLevelTest, type GrammarLevelTestResult } from '../../api/client.ts'
import { economyApi, type LevelTestCheck } from '../../api/economy.ts'
import { AnswerFeedback, celebrate, notifyProgress, toast } from '../../components/feedback.tsx'
import { Mascot, type MascotMood } from '../../components/mascot/Mascot.tsx'
import { ErrorBox } from '../../components/ui.tsx'
import { playSound } from '../../native.ts'
import { ChoiceTiles, ExerciseShell } from '../shared/Exercise.tsx'
import { HeartsChip, OutOfHearts, type ReviewItem } from '../economy/Hearts.tsx'
import { reloadEconomy, setHearts, useEconomy, useOutfit } from '../economy/store.ts'
import { BossCharacter, bossFor, type BossMood } from './Boss.tsx'
import { bossHealth, bossLevel as guardedLevel } from './boss-rules.ts'
import '../economy/economy.css'


/**
 * The end-of-level test as a Boss duel. Each answer is checked on the server as it is given
 * (the first answer is final); correct answers hit the Boss, wrong ones cost Selfi a heart.
 * The final grade still comes from the unchanged submit endpoint and its pass rule.
 */
export function BossDuel({ test, onDone, onClose }: {
  test: GrammarLevelTest
  onDone: (result: GrammarLevelTestResult) => void
  onClose: () => void
}) {
  const economy = useEconomy()
  const outfit = useOutfit()
  const bossLevel = guardedLevel(test.covers)
  const boss = bossFor(bossLevel)
  const total = test.questions.length
  const need = bossHealth(total, test.pass_percent)
  const [index, setIndex] = useState(0)
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [choice, setChoice] = useState('')
  const [sheet, setSheet] = useState<LevelTestCheck | null>(null)
  const [hits, setHits] = useState(0)
  const [hearts, setLocalHearts] = useState<number | null>(economy?.hearts.hearts ?? null)
  const [mistakes, setMistakes] = useState<ReviewItem[]>([])
  const [bossMood, setBossMood] = useState<BossMood>('idle')
  const [selfiMood, setSelfiMood] = useState<MascotMood>('streak')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [outOfHearts, setOutOfHearts] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const moodTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => { if (hearts === null && economy) setLocalHearts(economy.hearts.hearts) }, [economy, hearts])
  useEffect(() => () => clearTimeout(moodTimer.current), [])

  const question = test.questions[index]
  const health = Math.max(0, need - hits)
  const defeated = health === 0

  const finish = useCallback(async (final: Record<string, string>) => {
    setFinishing(true); setError(null)
    try {
      const result = await api.grammar.levelTestSubmit(test.attempt_id, final)
      celebrate(result.passed ? 'levelup' : 'wrong')
      if (result.passed) playSound('levelup')
      notifyProgress()
      void reloadEconomy()
      onDone(result)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
      setFinishing(false)
    }
  }, [onDone, test.attempt_id])

  async function check() {
    if (!question || !choice || busy) return
    setBusy(true); setError(null)
    try {
      const result = await economyApi.levelTestCheck(test.attempt_id, question.id, choice)
      setAnswers(old => ({ ...old, [String(question.id)]: result.given }))
      setHits(result.correct_count)
      setLocalHearts(result.hearts.hearts)
      setHearts(result.hearts)
      clearTimeout(moodTimer.current)
      if (result.correct) {
        setBossMood(result.correct_count >= need ? 'defeated' : 'hit'); setSelfiMood('cheer')
        if (result.correct_count === need) { playSound('combo'); toast(`${boss.name} yengildi!`, 'success', '👑') }
      } else {
        setBossMood('laugh'); setSelfiMood('oops')
        setMistakes(old => [...old, { prompt: question.prompt, given: result.given, answer: result.answer, explanation: result.explanation_uz }])
      }
      moodTimer.current = setTimeout(() => {
        setBossMood(mood => mood === 'defeated' ? mood : 'idle'); setSelfiMood('streak')
      }, 1400)
      setSheet(result)
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 409) {
        await reloadEconomy()
        setOutOfHearts(true)
      } else setError(caught instanceof Error ? caught.message : String(caught))
    } finally { setBusy(false) }
  }

  function advance() {
    const shown = sheet
    setSheet(null); setChoice('')
    const final = { ...answers }
    if (index >= total - 1) { void finish(final); return }
    if (shown && shown.hearts.hearts <= 0) { setOutOfHearts(true); return }
    setIndex(i => i + 1)
  }

  const resume = useCallback(() => {
    setOutOfHearts(false)
    setLocalHearts(current => Math.max(current ?? 0, 1))
    setIndex(i => Math.min(total - 1, answers[String(test.questions[i]?.id)] ? i + 1 : i))
  }, [answers, test.questions, total])

  if (outOfHearts) return <OutOfHearts mistakes={mistakes} onRefilled={resume} onLeave={onClose} leaveLabel="Jangni tark etish"
    extra={<button type="button" className="play-btn w-full" data-tone="ghost" disabled={finishing} onClick={() => void finish(answers)}>
      {finishing ? 'Tekshirilmoqda…' : 'Testni hozir yakunlash'}
    </button>} />

  if (!question) return null
  const answered = Object.keys(answers).length
  return <ExerciseShell value={answered} total={total} label={<HeartsChip hearts={hearts} />} onClose={onClose}
    footer={!sheet && <button type="button" className="play-btn w-full" disabled={!choice || busy || finishing} onClick={() => void check()}>
      {busy ? 'Tekshirilmoqda…' : 'Zarba berish'}
    </button>}>
    <section className="boss-arena" data-defeated={defeated || undefined} aria-label={`${boss.name} bilan jang`}>
      <div className="boss-side">
        <div className={`boss-fighter ${selfiMood === 'cheer' ? 'is-attack-right' : selfiMood === 'oops' ? 'is-hurt' : ''}`}>
          <Mascot mood={selfiMood} size={86} outfit={outfit} />
        </div>
        <span className="boss-tag">Selfi</span>
      </div>
      <span className="boss-vs" aria-hidden="true">⚔️</span>
      <div className="boss-side">
        <div className="boss-health" role="meter" aria-label={`${boss.name} kuchi`} aria-valuemin={0} aria-valuemax={need} aria-valuenow={health}>
          <i style={{ width: `${health / need * 100}%` }} />
          <b>{health}/{need}</b>
        </div>
        <div className={`boss-fighter ${bossMood === 'laugh' ? 'is-attack-left' : bossMood === 'hit' ? 'is-hurt' : ''}`}>
          <BossCharacter level={bossLevel} mood={bossMood} size={92} />
        </div>
        <span className="boss-tag">{boss.name}</span>
      </div>
    </section>
    <p className="ex-eyebrow">{defeated ? `${boss.name} yengildi! Qolgan savollar — natija uchun` : `${index + 1}/${total} · Bossni yengish uchun yana ${health} ta toʼgʼri javob`}</p>
    <h1 className="ex-prompt">{question.prompt}</h1>
    <ChoiceTiles name={`Savol ${index + 1}`} options={question.options} value={sheet ? sheet.given : choice}
      correct={sheet ? sheet.answer : undefined} onChange={setChoice} disabled={busy || Boolean(sheet) || finishing} />
    {error && <ErrorBox message={error} />}
    {sheet && <AnswerFeedback status={sheet.correct ? 'correct' : 'wrong'}
      title={sheet.correct ? (sheet.correct_count === need ? 'Boss yengildi!' : 'Zarba!') : `${boss.name} hujum qildi`}
      detail={<>{!sheet.correct && <b className="block">{sheet.answer}</b>}{sheet.explanation_uz}{!sheet.correct && <span className="block">−1 yurak</span>}</>}
      continueLabel={index >= total - 1 ? (finishing ? 'Tekshirilmoqda…' : 'Natijani koʼrish') : 'Davom etish'}
      onContinue={advance} />}
  </ExerciseShell>
}
