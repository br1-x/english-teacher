/** So'zni eslash → gap tuzish → rasm va talaffuz → SRS bahosi. */
import { useEffect, useState } from 'react'
import { api, type VocabularyCard } from '../../api/client.ts'
import { Button, FIELD_CLASS, Panel } from '../../components/ui.tsx'
import { IconSpeaker, IconRefresh } from '../../components/icons.tsx'
import { formatDue } from '../../lib/date.ts'
import { useTts } from '../tts/useTts.ts'
import { WordPicture } from './WordPicture.tsx'
import { StepRail } from '../../components/LearningUI.tsx'
import { FlipCard } from '../../components/ui/flip-card.tsx'
import { MascotBubble } from '../../components/mascot/Mascot.tsx'
import { celebrate } from '../../components/feedback.tsx'
import { useOnline } from '../../components/ConnectivityBanner.tsx'
import '../shared/play.css'

type Stage = 'recall' | 'sentence' | 'reinforce'
type Feedback = { correct: boolean; feedback_uz: string; improved_sentence: string }
interface Log { word: string; quality: number; dueAt: string }
const normalize = (value: string) => value.trim().toLowerCase().replace(/[.,;:!?]/g, '').replace(/['\u2018\u2019]/g, "'").replace(/\s+/g, ' ')

export function ReviewSession({ cards, onFinished }: { cards: VocabularyCard[]; onFinished: () => void }) {
  const [index, setIndex] = useState(0)
  const [stage, setStage] = useState<Stage>('recall')
  const [typed, setTyped] = useState('')
  const [recalled, setRecalled] = useState<boolean | null>(null)
  const [sentence, setSentence] = useState('')
  const [feedback, setFeedback] = useState<Feedback | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [log, setLog] = useState<Log[]>([])
  // Consecutive words recalled from memory; survives between cards so a streak feels earned.
  const [combo, setCombo] = useState(0)
  const [recalledCount, setRecalledCount] = useState(0)
  const tts = useTts()
  const card = cards[index]
  // Offline the AI sentence check cannot run, so a word typed correctly from memory is trusted.
  const online = useOnline()
  const trusted = Boolean(recalled && (feedback?.correct || !online))

  function resetCard() {
    setStage('recall'); setTyped(''); setRecalled(null); setSentence(''); setFeedback(null); setError(null)
  }
  useEffect(() => { setIndex(0); setLog([]); setCombo(0); setRecalledCount(0); resetCard() }, [cards])

  function checkRecall() {
    if (!card || !typed.trim() || recalled !== null) return
    const ok = normalize(typed) === normalize(card.word)
    setRecalled(ok)
    if (ok) {
      setRecalledCount(value => value + 1)
      setCombo(value => { const next = value + 1; if (next % 3 === 0) celebrate('streak'); return next })
    } else setCombo(0)
  }

  async function checkSentence() {
    if (!card || busy || sentence.trim().length < 3) return
    setBusy(true); setError(null)
    try { setFeedback(await api.vocabularySentence(card.word, sentence.trim())) }
    catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setBusy(false) }
  }

  async function grade(requested: number) {
    if (!card || busy) return
    // Eslay olmagan so'z ertaga qaytsin; yordam bilan topilgan javob yodlangan sanalmasin.
    const quality = trusted ? requested : Math.min(2, requested)
    setBusy(true); setError(null)
    try {
      const updated = await api.progress.reviewVocabulary(card.id, quality)
      setLog(previous => [...previous, { word: card.word, quality, dueAt: updated.due_at }])
      tts.stop(); setIndex(value => value + 1); resetCard()
    } catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setBusy(false) }
  }

  if (!card) return <Panel className="space-y-5 p-6">
    <MascotBubble mood={log.length ? (recalledCount === log.length ? 'proud' : 'celebrate') : 'sleep'} size={76}>
      {log.length
        ? <><b className="text-mist-50">{recalledCount === log.length ? 'Mukammal! Hammasini xotiradan topdingiz.' : 'Zoʼr ish! Takrorlash tugadi.'}</b><br /><span className="text-mist-400">{log.length} ta soʼzdan {recalledCount} tasini oʼzingiz esladingiz.</span></>
        : <><b className="text-mist-50">Hozircha takrorlash yoʼq</b><br /><span className="text-mist-400">Soʼzlar dam olyapti — vaqti kelganda shu yerda kutib turaman.</span></>}
    </MascotBubble>
    <h2 className="text-xl font-semibold text-mist-50">{log.length ? `${log.length} ta so‘z mashq qilindi!` : 'Takrorlash navbati bo‘sh'}</h2>
    <p className="text-sm leading-relaxed text-mist-500">{log.length ? 'Eslash, gap tuzish va talaffuz mashqi yakunlandi.' : '“Bugungi dars” bo‘limida yangi so‘zlarni o‘rganing yoki “So‘zlarim” orqali so‘z qo‘shing. Takrorlash vaqti kelganda ular shu yerda ko‘rinadi.'}</p>
    {log.length > 0 && <ul className="divide-y divide-line/10">{log.map((entry, i) => <li key={i} className="flex flex-wrap justify-between gap-2 py-3 text-sm"><span className="text-mist-100">{entry.word}</span><span className="text-xs text-mist-500">{entry.quality < 3 ? 'Qayta mashq: ' : 'Keyingi takrorlash: '}{formatDue(entry.dueAt)}</span></li>)}</ul>}
    <Button variant="outline" onClick={onFinished}><IconRefresh className="size-4" />Navbatni yangilash</Button>
  </Panel>

  const steps: Stage[] = ['recall', 'sentence', 'reinforce']
  return <Panel className="overflow-hidden">
    <div className="space-y-4 border-b border-line/10 bg-brand-500/8 p-5">
      <div className="flex items-center gap-3"><div className="play-bar flex-1" role="progressbar" aria-label="Takrorlash jarayoni" aria-valuemin={0} aria-valuemax={cards.length} aria-valuenow={index}><i style={{ width: `${Math.max(3, index / cards.length * 100)}%` }} /></div><span className="text-sm font-black tabular-nums text-mist-500">{index + 1}/{cards.length}</span></div><h2 className="text-xl font-black text-mist-50">So‘zni faol yodlash</h2>
      <StepRail steps={['Yozib eslash', 'Gap tuzish', 'Mustahkamlash']} current={steps.indexOf(stage)} />
    </div>
    <div className="space-y-5 p-5 sm:p-7">
      {stage === 'recall' && <>
        <div><p className="eyebrow text-mist-500">Ma’nosini o‘qing va inglizchasini yozing</p><p className="mt-3 text-2xl font-semibold text-mist-50">{card.translation_uz || card.definition_en || 'Bu kartada tarjima yo‘q. Javobni ochib, so‘zni o‘rganing.'}</p></div>
        <form className="space-y-4" onSubmit={event => { event.preventDefault(); checkRecall() }}>
          <label className="block text-sm text-mist-400">Inglizcha so‘z yoki birikma<input key={`${card.id}-recall`} autoFocus autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} disabled={recalled !== null} value={typed} onChange={event => setTyped(event.target.value)} className={`${FIELD_CLASS} mt-2`} placeholder="Xotirangizdan yozing…" /></label>
          {recalled === null ? <div className="flex flex-wrap gap-2"><Button type="submit" disabled={!typed.trim()}>Javobni tekshirish</Button><Button type="button" variant="ghost" onClick={() => setRecalled(false)}>Eslay olmadim</Button></div> : <div aria-live="polite" className="space-y-3"><MascotBubble mood={recalled ? (combo >= 3 ? 'streak' : 'cheer') : 'oops'} size={64}>{recalled
            ? <><b className={combo >= 3 ? 'text-orange-300' : 'text-ok-400'}>{combo >= 3 ? `🔥 ${combo} ta ketma-ket!` : 'Toʼgʼri esladingiz!'}</b><br /><span className="text-mist-400">{combo >= 3 ? 'Xotirangiz qizib ketdi, toʼxtamang!' : 'Endi uni oʼz gapingizda ishlatamiz.'}</span></>
            : <><span className="text-mist-400">Toʼgʼri javob: </span><b className="text-mist-50">{card.word}</b><br /><span className="text-mist-400">Hechqisi yoʼq — takrorlash aynan shuning uchun.</span></>}</MascotBubble><Button type="button" onClick={() => setStage('sentence')}>Endi gap tuzamiz</Button></div>}
        </form>
      </>}
      {stage === 'sentence' && <>
        <div><p className="eyebrow text-mist-500">So‘zni o‘z fikringizda ishlating</p><h3 className="mt-3 text-2xl font-semibold text-mist-50">{card.word}</h3><p className="mt-1 text-sm text-mist-500">{card.translation_uz}</p></div>
        <form className="space-y-4" onSubmit={event => { event.preventDefault(); void checkSentence() }}>
          <label className="block text-sm text-mist-400">Shu so‘z bilan bitta inglizcha gap tuzing<textarea key={`${card.id}-sentence`} autoFocus value={sentence} disabled={busy} onChange={event => { setSentence(event.target.value); setFeedback(null) }} rows={3} className={`${FIELD_CLASS} mt-2`} placeholder="O‘zingizga oid misol o‘ylab toping…" /></label>
          <Button type="submit" loading={busy} disabled={sentence.trim().length < 3}>AI bilan gapni tekshirish</Button>
        </form>
        {feedback && <div aria-live="polite" className={`space-y-3 rounded-xl border p-4 ${feedback.correct ? 'border-ok-400/25 bg-ok-500/8' : 'border-warn-400/25 bg-warn-500/8'}`}><p className="text-sm text-mist-200">{feedback.feedback_uz}</p><p className="text-sm font-medium text-mist-100">{feedback.improved_sentence}</p><Button variant="outline" onClick={() => setStage('reinforce')}>Rasm va talaffuzga o‘tish</Button></div>}
        {!feedback && <Button variant="ghost" disabled={busy} onClick={() => setStage('reinforce')}>Hozircha gapni o‘tkazish</Button>}
      </>}
      {stage === 'reinforce' && <>
        <FlipCard
          className="rounded-2xl overflow-hidden"
          front={
            <div className="rounded-2xl border border-line/10 bg-ink-900 p-6 flex flex-col items-center justify-center gap-4 min-h-[280px] text-center">
              <p className="text-xs text-mist-500 uppercase tracking-wider">Bosib orqasini ko‘ring</p>
              <h3 className="text-4xl font-bold text-mist-50">{card.word}</h3>
              {card.phonetic && <p className="font-mono text-sm text-mist-400">{card.phonetic}</p>}
              <p className="text-xl text-brand-200">{card.translation_uz}</p>
            </div>
          }
          back={
            <div className="rounded-2xl border border-line/10 bg-ink-900 p-5 flex flex-col gap-4 min-h-[280px]">
              <p className="text-xs text-mist-500 uppercase tracking-wider">Ma‘no va misol</p>
              <div className="flex gap-4 items-start">
                <div className="shrink-0 w-24 h-24 rounded-xl overflow-hidden">
                  <WordPicture key={card.id} word={card.word} meaning={card.definition_en || card.example_en || ''} />
                </div>
                <div className="flex-1 space-y-2 min-w-0">
                  <p className="text-sm text-mist-300">{card.definition_en}</p>
                  <p className="rounded-lg bg-ink-950/40 p-2.5 text-xs leading-relaxed text-mist-400">{card.example_en || feedback?.improved_sentence}</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2 mt-auto pt-2 border-t border-line/10">
                <Button variant="outline" loading={tts.loadingKey === 'word'} onClick={e => { e.stopPropagation(); void tts.speak(card.word, 'word') }}><IconSpeaker className="size-4" />So‘zni eshitish</Button>
                {card.example_en && <Button variant="ghost" onClick={e => { e.stopPropagation(); void tts.speak(card.example_en!, 'example') }}>Misolni eshitish</Button>}
              </div>
            </div>
          }
        />
        <div className="space-y-3 border-t border-line/10 pt-5"><p className="text-sm text-mist-400">{trusted ? 'Qanchalik oson esladingiz?' : 'Bu so‘zni ertaga yana mashq qilamiz.'}</p><div className="flex flex-wrap gap-2">{(trusted ? [{ q: 3, label: '😅 Qiyin', tone: 'ghost' }, { q: 4, label: '🙂 Esladim', tone: 'brand' }, { q: 5, label: '😎 Oson', tone: undefined }] : [{ q: 1, label: 'Keyingi soʼz', tone: undefined }]).map(option => <button key={option.q} type="button" className="play-btn flex-1" data-tone={option.tone} disabled={busy} onClick={() => void grade(option.q)}>{option.label}</button>)}</div></div>
      </>}
      {(error || tts.error) && <p role="alert" className="rounded-xl bg-danger-500/10 p-3 text-sm text-danger-400">{error || tts.error}</p>}
    </div>
  </Panel>
}
