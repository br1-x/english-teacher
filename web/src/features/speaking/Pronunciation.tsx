import { useState } from 'react'
import type { useTts } from '../tts/useTts.ts'
import type { PronunciationAnalysis, PronunciationTip } from './speaking-api.ts'

const SLOW_RATE = '-35%'

function normalize(word: string) {
  return word.toLowerCase().replace(/[’ʼ]/g, "'").replace(/^[^\w']+|[^\w']+$/g, '').replace(/^'+|'+$/g, '')
}

/**
 * Words the speech recogniser heard least clearly. Low recogniser confidence often means an unclear
 * or mispronounced word, but noise and fast speech cause it too — so the wording stays "noaniq".
 * Tapping a word plays the model pronunciation (normal or slow) and shows IPA and a hint when available.
 */
export function PronunciationPanel({ unclear, tips, words, source, tts, idPrefix }: {
  unclear: string[]
  tips: Record<string, PronunciationTip>
  words?: PronunciationAnalysis['words']
  source?: PronunciationAnalysis['source']
  tts: ReturnType<typeof useTts>
  idPrefix: string
}) {
  const [picked, setPicked] = useState<string | null>(unclear[0] ?? null)
  const tip = picked ? tips[picked] : undefined
  const play = (word: string, slow: boolean) => void tts.speak(word, `${idPrefix}-${word}-${slow ? 'slow' : 'normal'}`, slow ? SLOW_RATE : undefined)
  const choose = (word: string) => { setPicked(word); play(word, false) }

  return <section className="play-card space-y-3 p-4">
    <div className="flex flex-wrap items-center gap-2">
      <p className="text-sm font-black text-mist-100">🗣️ Noaniq eshitilgan soʼzlar</p>
      <span className="rounded-md bg-warn-500/15 px-1.5 py-0.5 text-[10px] font-black text-warn-400">taxminiy</span>
    </div>

    {unclear.length === 0
      ? <p className="text-sm font-semibold text-ok-400">👏 Barcha soʼzlar aniq eshitildi — talaffuzingiz tushunarli.</p>
      : <>
        {words && words.length > 0
          ? <p className="text-sm leading-8 text-mist-200">
            {words.map((word, index) => {
              const key = normalize(word.text)
              return word.unclear
                ? <button key={index} type="button" onClick={() => choose(key)}
                  className={`mx-0.5 rounded-md border-b-2 border-dashed px-1 font-bold transition ${picked === key ? 'border-warn-400 bg-warn-500/20 text-warn-300' : 'border-warn-400/70 bg-warn-500/8 text-warn-400 hover:bg-warn-500/15'}`}>
                  {word.text}</button>
                : <span key={index}>{word.text} </span>
            })}
          </p>
          : <div className="flex flex-wrap gap-1.5">
            {unclear.map(word => <button key={word} type="button" onClick={() => choose(word)}
              className={`play-chip ${picked === word ? 'border-warn-400 text-warn-300' : ''}`}>{word}</button>)}
          </div>}

        {picked && <div className="play-pop flex flex-wrap items-center gap-3 rounded-2xl border-2 border-warn-400/30 bg-warn-500/8 p-3">
          <div className="min-w-0 flex-1">
            <p className="text-lg font-black text-mist-50">{picked} {tip?.ipa && <span className="ml-1 font-mono text-sm font-bold text-mist-400">{tip.ipa}</span>}</p>
            {tip?.tip_uz && <p className="text-xs font-semibold leading-relaxed text-mist-300">{tip.tip_uz}</p>}
          </div>
          <div className="flex gap-2">
            <button type="button" className="play-chip" onClick={() => play(picked, false)} aria-label="Toʼgʼri talaffuzni eshitish">🔊</button>
            <button type="button" className="play-chip" onClick={() => play(picked, true)} aria-label="Sekin eshitish">🐢</button>
          </div>
        </div>}
        <p className="text-[11px] leading-relaxed text-mist-600">
          Bu soʼzlarni nutqni tanish dasturi ishonchsiz eshitdi — sababi talaffuz, shovqin yoki juda tez gapirish boʼlishi mumkin.
          {source === 'segment' && ' Aniqlik soʼz boʼyicha emas, gap boʼlagi boʼyicha oʼlchandi.'} Soʼzni bosing, eshiting va takrorlang.
        </p>
      </>}
  </section>
}
