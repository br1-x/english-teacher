/** So'zni eslash → gap tuzish → rasm va talaffuz → SRS bahosi. */
import { useEffect, useState } from 'react'
import { api, type VocabularyCard } from '../../api/client.ts'
import { Button, FIELD_CLASS, Panel } from '../../components/ui.tsx'
import { IconCheck, IconSpeaker, IconRefresh } from '../../components/icons.tsx'
import { formatDue } from '../../lib/date.ts'
import { useTts } from '../tts/useTts.ts'
import { WordPicture } from './WordPicture.tsx'

type Stage = 'recall' | 'sentence' | 'reinforce'
type Feedback = { correct: boolean; feedback_uz: string; improved_sentence: string }
interface Log { word: string; quality: number; dueAt: string }
const normalize = (value: string) => value.trim().toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, ' ')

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
  const tts = useTts()
  const card = cards[index]

  function resetCard() {
    setStage('recall'); setTyped(''); setRecalled(null); setSentence(''); setFeedback(null); setError(null)
  }
  useEffect(() => { setIndex(0); setLog([]); resetCard() }, [cards])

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
    const quality = recalled && feedback?.correct ? requested : Math.min(2, requested)
    setBusy(true); setError(null)
    try {
      const updated = await api.progress.reviewVocabulary(card.id, quality)
      setLog(previous => [...previous, { word: card.word, quality, dueAt: updated.due_at }])
      tts.stop(); setIndex(value => value + 1); resetCard()
    } catch (caught) { setError(caught instanceof Error ? caught.message : String(caught)) }
    finally { setBusy(false) }
  }

  if (!card) return <Panel className="space-y-5 p-6">
    <IconCheck className="size-8 text-brand-300" />
    <h2 className="text-xl font-semibold text-mist-50">{log.length ? `${log.length} ta so‘z mashq qilindi!` : 'Takrorlash navbati bo‘sh'}</h2>
    <p className="text-sm leading-relaxed text-mist-500">{log.length ? 'Eslash, gap tuzish va talaffuz mashqi yakunlandi.' : '“Yangi so‘zlar” bo‘limida AI’dan so‘z oling yoki “Bank” orqali yangi so‘z qo‘shing. Saqlangan so‘z darhol shu navbatga tushadi.'}</p>
    {log.length > 0 && <ul className="divide-y divide-line/10">{log.map((entry, i) => <li key={i} className="flex flex-wrap justify-between gap-2 py-3 text-sm"><span className="text-mist-100">{entry.word}</span><span className="text-xs text-mist-500">{entry.quality < 3 ? 'Qayta mashq: ' : 'Keyingi takrorlash: '}{formatDue(entry.dueAt)}</span></li>)}</ul>}
    <Button variant="outline" onClick={onFinished}><IconRefresh className="size-4" />Navbatni yangilash</Button>
  </Panel>

  const steps: Stage[] = ['recall', 'sentence', 'reinforce']
  return <Panel className="overflow-hidden">
    <div className="space-y-4 border-b border-line/10 bg-brand-500/8 p-5">
      <div className="flex justify-between text-sm"><h2 className="font-semibold text-mist-100">So‘zni faol yodlash</h2><span className="text-mist-500">{index + 1} / {cards.length}</span></div>
      <ol className="flex flex-wrap gap-2">{['1. Yozib eslash', '2. Gap tuzish', '3. Rasm va talaffuz'].map((label, i) => <li key={label} aria-current={stage === steps[i] ? 'step' : undefined} className={`rounded-full px-3 py-1.5 text-xs ${stage === steps[i] ? 'bg-brand-600 text-white' : 'bg-mist-50/5 text-mist-500'}`}>{label}</li>)}</ol>
    </div>
    <div className="space-y-5 p-5 sm:p-7">
      {stage === 'recall' && <>
        <div><p className="eyebrow text-mist-500">Ma’nosini o‘qing va inglizchasini yozing</p><p className="mt-3 text-2xl font-semibold text-mist-50">{card.translation_uz || card.definition_en || 'Bu kartada tarjima yo‘q. Javobni ochib, so‘zni o‘rganing.'}</p></div>
        <form className="space-y-4" onSubmit={event => { event.preventDefault(); if (typed.trim() && recalled === null) setRecalled(normalize(typed) === normalize(card.word)) }}>
          <label className="block text-sm text-mist-400">Inglizcha so‘z yoki birikma<input key={`${card.id}-recall`} autoFocus autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} disabled={recalled !== null} value={typed} onChange={event => setTyped(event.target.value)} className={`${FIELD_CLASS} mt-2`} placeholder="Xotirangizdan yozing…" /></label>
          {recalled === null ? <div className="flex flex-wrap gap-2"><Button type="submit" disabled={!typed.trim()}>Javobni tekshirish</Button><Button type="button" variant="ghost" onClick={() => setRecalled(false)}>Eslay olmadim</Button></div> : <div aria-live="polite" className="space-y-3"><p className={recalled ? 'text-ok-400' : 'text-warn-400'}>{recalled ? 'To‘g‘ri esladingiz!' : `To‘g‘ri javob: ${card.word}`}</p><Button type="button" onClick={() => setStage('sentence')}>Endi gap tuzamiz</Button></div>}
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
        <div className="grid items-start gap-6 md:grid-cols-2"><div className="space-y-4"><h3 className="text-3xl font-semibold text-mist-50">{card.word}</h3>{card.phonetic && <p className="text-sm text-mist-500">{card.phonetic}</p>}<p className="text-lg text-brand-200">{card.translation_uz}</p><p className="text-sm text-mist-500">{card.definition_en}</p><p className="rounded-xl bg-ink-950/40 p-4 text-sm leading-relaxed text-mist-200">{card.example_en || feedback?.improved_sentence}</p><div className="flex flex-wrap gap-2"><Button variant="outline" loading={tts.loadingKey === 'word'} onClick={() => void tts.speak(card.word, 'word')}><IconSpeaker className="size-4" />So‘zni eshitish</Button>{card.example_en && <Button variant="ghost" onClick={() => void tts.speak(card.example_en!, 'example')}>Misolni eshitish</Button>}</div></div><WordPicture key={card.id} word={card.word} meaning={card.definition_en || card.example_en || ''} /></div>
        <div className="space-y-3 border-t border-line/10 pt-5"><p className="text-sm text-mist-400">{recalled && feedback?.correct ? 'Qanchalik oson esladingiz?' : 'Bu so‘zni ertaga yana mashq qilamiz.'}</p><div className="flex flex-wrap gap-2">{(recalled && feedback?.correct ? [{ q: 3, label: 'Qiyin esladim' }, { q: 4, label: 'Esladim' }, { q: 5, label: 'Oson' }] : [{ q: 1, label: 'Saqlash va keyingi so‘z' }]).map(option => <Button key={option.q} variant="outline" loading={busy} onClick={() => void grade(option.q)}>{option.label}</Button>)}</div></div>
      </>}
      {(error || tts.error) && <p role="alert" className="rounded-xl bg-danger-500/10 p-3 text-sm text-danger-400">{error || tts.error}</p>}
    </div>
  </Panel>
}
