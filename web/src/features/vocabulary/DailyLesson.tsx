import { useEffect, useState } from 'react'
import { api, ApiError, type DailyVocabularyLesson, type VocabularyCard } from '../../api/client.ts'
import { celebrate, notifyProgress, toast } from '../../components/feedback.tsx'
import { useHaptics } from '../../hooks/useHaptics.ts'
import { Button, ErrorBox, FIELD_CLASS, Loading, Panel } from '../../components/ui.tsx'
import { IconCheck, IconRefresh, IconSpeaker } from '../../components/icons.tsx'
import { useAsync } from '../../hooks/useAsync.ts'
import { useTts } from '../tts/useTts.ts'
import { WordPicture } from './WordPicture.tsx'
import { TypingPractice } from './TypingPractice.tsx'
import { Mascot, MascotBubble } from '../../components/mascot/Mascot.tsx'

type Result = DailyVocabularyLesson & { correct: boolean; feedback_uz: string; improved_sentence: string }
const STEPS = ['Ma’no', 'Talaffuz', 'So‘zni yozish', 'Misolni yozish', 'O‘z gapingiz']
const STEP_HINTS = ['So‘zni tasavvur bilan bog‘lang', 'Tinglang, keyin ovoz chiqarib ayting', 'So‘zning yozilishini mashq qiling', 'So‘zni gap ichida ishlating', 'Endi o‘z fikringizni yozing']

export function DailyLesson({ onCompleted }: { onCompleted?: () => void }) {
  const daily = useAsync(() => api.progress.dailyVocabulary(), [])
  if (daily.state.kind === 'loading') return <Loading label="Kunlik rejangizdagi so‘zlar tayyorlanmoqda…" />
  if (daily.state.kind === 'error') return <ErrorBox message={daily.state.message} onRetry={daily.reload} />
  return <LessonQueue key={daily.state.data.day} initial={daily.state.data} onReload={daily.reload} onCompleted={onCompleted} />
}

function LessonQueue({ initial, onReload, onCompleted }: { initial: DailyVocabularyLesson; onReload: () => void; onCompleted?: () => void }) {
  const [lesson, setLesson] = useState(initial)
  const [extending, setExtending] = useState<5 | 10 | 'plan' | null>(null)
  const [extendError, setExtendError] = useState<string | null>(null)
  const card = lesson.cards[0]
  async function extend(count: 5 | 10 | null) {
    if (extending !== null) return
    setExtending(count ?? 'plan'); setExtendError(null)
    try {
      setLesson(await api.progress.extendDailyVocabulary(lesson.day, lesson.goal, count))
    } catch (caught) {
      setExtendError(caught instanceof Error ? caught.message : String(caught))
    } finally { setExtending(null) }
  }
  return <div className="space-y-3">
    <div className="space-y-1.5" title={`${lesson.day} · Kun Toshkent vaqti bilan yangilanadi`}>
      <div className="flex items-center justify-between text-xs"><span className="font-semibold text-mist-300">Bugungi soʼzlar</span><span className="font-bold text-brand-200">{lesson.completed} / {lesson.goal}{lesson.goal > lesson.planned_goal && <span className="font-normal text-mist-500"> · reja {lesson.planned_goal}</span>}</span></div>
      <div role="progressbar" aria-label="Kunlik so‘z mashqlari" aria-valuemin={0} aria-valuemax={lesson.goal} aria-valuenow={lesson.completed} className="h-2.5 overflow-hidden rounded-full bg-mist-50/8"><div className="h-full rounded-full bg-brand-400 transition-all" style={{ width: `${Math.min(100, lesson.completed / lesson.goal * 100)}%` }} /></div>
    </div>
    {card ? <WordLesson key={card.id} card={card} day={lesson.day} onNext={next => { setLesson(next); onCompleted?.(); if (next.completed > lesson.completed) notifyProgress(); if (next.cards.length > 0 && next.completed * 2 >= next.goal && lesson.completed * 2 < lesson.goal) toast('Yarmiga yetdingiz! Shu sur’atda davom eting', 'info', '⭐'); if (lesson.cards.length > 0 && next.cards.length === 0) { celebrate('complete'); toast(`Bugungi ${next.completed} ta so‘z bajarildi!`, 'success', '🎉') } }} onReload={onReload} /> : <Panel className="space-y-5 p-7">
      <Mascot mood="celebrate" size={96} />
      <h3 className="text-xl font-semibold text-mist-50">Bugungi {lesson.completed} ta so‘z mashqi bajarildi!</h3>
      <p className="text-sm leading-relaxed text-mist-500">Davom etishingiz mumkin. Yana 5 yoki 10 ta, yoki kunlik rejangizdagi {lesson.planned_goal} ta so‘z miqdorida yangi so‘zlar qo‘shing. Har safar yangi to‘plamni tugatgach, yana davom etasiz.</p>
      <div className="flex flex-wrap gap-3">
        <Button variant="outline" disabled={extending !== null} loading={extending === 5} onClick={() => void extend(5)}>Yana 5 ta so‘z</Button>
        <Button variant="outline" disabled={extending !== null} loading={extending === 10} onClick={() => void extend(10)}>Yana 10 ta so‘z</Button>
        <Button disabled={extending !== null} loading={extending === 'plan'} onClick={() => void extend(null)}>Reja bo‘yicha +{lesson.planned_goal} ta</Button>
      </div>
      {extending !== null && <p role="status" className="text-sm text-mist-500">Darajangizga mos yangi so‘zlar va lug‘at ma’lumotlari tayyorlanmoqda…</p>}
      {extendError && <ErrorBox message={extendError} onRetry={onReload} />}
      <Button variant="ghost" disabled={extending !== null} onClick={onReload}>Kunlik holatni yangilash</Button>
    </Panel>}
  </div>
}

function WordLesson({ card, day, onNext, onReload }: {
  card: VocabularyCard; day: string; onNext: (lesson: DailyVocabularyLesson) => void; onReload: () => void
}) {
  const [step, setStep] = useState(0)
  const [word, setWord] = useState('')
  const [example, setExample] = useState('')
  const [sentence, setSentence] = useState('')
  const [heard, setHeard] = useState(false)
  const [busy, setBusy] = useState(false)
  const [rerolling, setRerolling] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [errorStatus, setErrorStatus] = useState<number | null>(null)
  const [lastAction, setLastAction] = useState<'reroll' | 'submit' | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const tts = useTts()
  const haptics = useHaptics()
  const dictionary = useAsync(() => api.vocabularyDictionary(card.word), [card.word])
  const entry = dictionary.state.kind === 'ready' ? dictionary.state.data : null
  useEffect(() => { if (tts.completedKey === 'pronunciation') setHeard(true) }, [tts.completedKey])
  const target = card.example_en || ''
  const norm = (s: string) => s.trim().toLowerCase().replace(/[.,;:!?]/g, '').replace(/\s+/g, ' ')
  function advance() { tts.stop(); setStep(v => { const n = v + 1; return n === 3 && !target ? 4 : n }) }
  async function reroll() {
    if (busy || result?.correct) return
    tts.stop(); setBusy(true); setRerolling(true); setError(null); setLastAction('reroll')
    try {
      const next = await api.progress.rerollDailyVocabulary(card.id, day)
      haptics.tap()
      toast('Yangi so‘z tanlandi', 'info', '🔄')
      onNext(next)
    } catch (caught) { fail(caught) }
    finally { setBusy(false); setRerolling(false) }
  }
  function fail(caught: unknown) {
    setErrorStatus(caught instanceof ApiError ? caught.status : null)
    setError(caught instanceof ApiError && caught.status === 503
      ? 'Yangi so‘z hozir tayyorlanmadi — xizmat band. Joriy so‘z saqlangan, birozdan so‘ng qayta urinib ko‘ring.'
      : caught instanceof Error ? caught.message : String(caught))
    haptics.wrong()
  }
  async function submit() {
    if (busy || !heard) return
    setBusy(true); setError(null); setResult(null); setLastAction('submit')
    try {
      const checked = await api.progress.completeDailyVocabulary(card.id, {
        day, typed_word: word, typed_example: example, sentence: sentence.trim(), heard: true,
      })
      setResult(checked)
      if (checked.correct) { haptics.correct(); celebrate('correct') } else haptics.wrong()
    } catch (caught) { fail(caught) }
    finally { setBusy(false) }
  }
  return <Panel className="overflow-hidden">
    <div className="flex items-center gap-3 border-b border-line/10 px-4 py-2.5">
      <div className="flex flex-1 gap-1" role="tablist" aria-label="Soʼz bosqichlari">{STEPS.map((label, index) => <button key={label} type="button" role="tab" aria-selected={index === step} aria-label={label} title={label}
        disabled={busy || Boolean(result?.correct)} onClick={() => { tts.stop(); setStep(index); setResult(null) }}
        className={`h-2 flex-1 rounded-full transition-colors ${index === step ? 'bg-brand-400' : index < step ? 'bg-brand-400/50' : 'bg-mist-50/10'}`} />)}</div>
      <span className="shrink-0 text-xs font-semibold text-mist-400">{step + 1}/{STEPS.length} · {STEPS[step]}</span>
    </div>
    <div className="mx-auto max-w-3xl space-y-4 p-4 sm:space-y-6 sm:p-8">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0"><h3 className="break-words text-3xl font-bold tracking-tight text-mist-50 sm:text-4xl">{card.word}</h3><p className="mt-1 text-lg text-brand-200">{card.translation_uz}</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">{card.level && <span className="rounded-full bg-brand-500/10 px-2 py-0.5 text-[11px] font-medium text-brand-200">{card.level}</span>}{card.part_of_speech && <span className="rounded-full border border-line/15 px-2 py-0.5 text-[11px] text-mist-500">{card.part_of_speech}</span>}</div></div>
        <Button variant="outline" loading={rerolling} disabled={busy || Boolean(result?.correct)} onClick={() => void reroll()} aria-label="Boshqa soʼz (reroll)"
          title="Bu soʼzni oʼrganmoqchi emasmisiz? Almashtirsangiz, u boshqa chiqmaydi." className="shrink-0 !px-3"><IconRefresh className="size-4" /></Button>
      </div>
      <p className="eyebrow text-brand-300">{STEP_HINTS[step]}</p>
      {step === 0 && <><div className="grid items-center gap-3 sm:grid-cols-2 sm:gap-6"><WordPicture word={card.word} meaning={card.definition_en || card.example_en || ''} /><div className="space-y-2.5"><p className="text-sm leading-6 text-mist-200">{card.definition_en || card.translation_uz}</p>{card.example_en && <p className="border-l-2 border-brand-400/50 pl-3 text-sm italic leading-6 text-mist-400">{card.example_en}</p>}</div></div><Button className="w-full sm:w-auto" onClick={advance}>Talaffuzni o‘rganish →</Button></>}
      {step === 1 && <><p className="font-mono text-2xl text-mist-300">{entry?.phonetic || card.phonetic || 'Talaffuzni tinglang'}</p><p className="text-sm text-mist-500">Avval so‘zni oxirigacha tinglang. Keyin ovoz chiqarib aytib ko‘ring.</p>{[['BrE', entry?.br_audio], ['AmE', entry?.us_audio]].map(([label, url]) => url && <label key={label} className="block space-y-1 text-xs text-mist-500"><span>Wisdom · {label}</span><audio controls preload="none" src={url} onPlay={tts.stop} onEnded={() => setHeard(true)} className="h-10 w-full" /></label>)}<div className="flex flex-wrap gap-3"><Button variant="outline" loading={tts.loadingKey === 'pronunciation'} onClick={() => void tts.speak(card.word, 'pronunciation')}><IconSpeaker className="size-4" />{tts.speakingKey === 'pronunciation' ? 'To‘xtatish' : 'Talaffuzni eshitish'}</Button><Button disabled={!heard} onClick={advance}>Endi so‘zni yozamiz</Button></div>{heard && <p className="text-sm text-ok-400">Talaffuz tinglandi.</p>}</>}
      {step === 2 && <><TypingPractice target={card.word} value={word} onChange={setWord} onFinished={advance} /><Button disabled={!word.trim() || norm(word) !== norm(card.word)} onClick={advance}>Namunaviy gapga o‘tish</Button></>}
      {step === 3 && <><p className="text-sm text-mist-500">Endi namunaviy gapni Monkeytype kabi harfma-harf yozing.</p><Button variant="ghost" onClick={() => void tts.speak(target, 'example')}><IconSpeaker className="size-4" />Gapni eshitish</Button><TypingPractice key="example" target={target} value={example} onChange={setExample} onFinished={advance} /><Button disabled={!target || norm(example) !== norm(target)} onClick={advance}>O‘zim gap tuzaman</Button></>}
      {step === 4 && <form className="space-y-4" onSubmit={event => { event.preventDefault(); void submit() }}><label className="block space-y-2 text-sm text-mist-400"><span>“{card.word}” bilan o‘zingizga oid yangi inglizcha gap tuzing.</span><textarea autoFocus value={sentence} disabled={busy || result?.correct} maxLength={1500} rows={3} className={FIELD_CLASS} placeholder="Namunani ko‘chirmang — o‘z fikringizni yozing…" onChange={event => { setSentence(event.target.value); setResult(null) }} /></label>{!result?.correct && <Button type="submit" loading={busy} disabled={sentence.trim().length < 3}>Gapni tekshirish va saqlash</Button>}{result && <div role="status" className={`space-y-3 rounded-xl p-4 ${result.correct ? 'bg-ok-500/10' : 'bg-warn-500/10'}`}><MascotBubble mood={result.correct ? 'proud' : 'thinking'} size={60}><b className={result.correct ? 'text-ok-400' : 'text-warn-400'}>{result.correct ? 'Ajoyib gap!' : 'Deyarli! Biroz tuzatamiz'}</b><br /><span className="text-mist-300">{result.feedback_uz}</span></MascotBubble><p className="text-sm text-mist-300"><span className="text-mist-500">Yaxshiroq varianti: </span>{result.improved_sentence}</p>{result.correct && <Button type="button" onClick={() => { tts.stop(); onNext(result) }}><IconCheck className="size-4" />Saqlandi — keyingi so‘z</Button>}</div>}</form>}
      {(error || tts.error) && <div role="alert" className="space-y-2 text-sm text-danger-400"><p>{error || `Talaffuz yuklanmadi: ${tts.error}`}</p>{error && <div className="flex flex-wrap gap-4">{errorStatus !== 409 && lastAction && <button type="button" className="font-medium underline" onClick={() => void (lastAction === 'reroll' ? reroll() : submit())}>Qayta urinish</button>}<button type="button" className="underline" onClick={onReload}>Kunlik holatni qayta yuklash</button></div>}</div>}
    </div>
  </Panel>
}
