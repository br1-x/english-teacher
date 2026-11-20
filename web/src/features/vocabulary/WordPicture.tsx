import { useEffect, useState } from 'react'
import { api } from '../../api/client.ts'
import { useAsync } from '../../hooks/useAsync.ts'

export function WordPicture({ word, meaning = '', imageUrl = '' }: {
  word: string; meaning?: string; imageUrl?: string
}) {
  // If Wisdom already returned an image (from vocab suggestion), skip API call
  if (imageUrl) {
    return <figure className="overflow-hidden rounded-xl border border-line/10 bg-ink-950/30">
      <img src={imageUrl} alt={`${word} ma'nosini eslab qolish uchun rasm`} className="max-h-64 w-full object-contain" loading="lazy" referrerPolicy="no-referrer" />
      <figcaption className="px-3 py-2 text-[10px] leading-relaxed text-mist-500">
        Wisdom lug'ati · <a href="https://wisdomlugati.uz/" target="_blank" rel="noreferrer" className="underline">wisdomlugati.uz</a>
      </figcaption>
    </figure>
  }
  const result = useAsync(() => api.vocabularyImage(word, meaning), [word, meaning])
  const [failed, setFailed] = useState(false)
  useEffect(() => setFailed(false), [word, meaning])
  useEffect(() => {
    if (result.state.kind !== 'ready' || result.state.data.status !== 'loading') return
    const timer = setTimeout(result.reload, 4000)
    return () => clearTimeout(timer)
  }, [result.state, result.reload])
  if (result.state.kind === 'ready' && result.state.data.status === 'loading') return <p role="status" className="py-4 text-xs text-mist-500">Rasmlarni ma'noga mos tanlash tayyorlanmoqda. Birinchi marta model yuklanadi…</p>
  if (result.state.kind === 'loading') return <p className="py-4 text-xs text-mist-500">Ma'noga mos rasm qidirilmoqda…</p>
  const search = <a href={`https://yandex.com/images/search?text=${encodeURIComponent(word)}&family=yes`} target="_blank" rel="noreferrer" className="underline">Yandex Images'da ochish</a>
  if (result.state.kind === 'error' || failed || result.state.kind === 'ready' && result.state.data.status === 'error') return <div className="space-y-2 py-3 text-xs text-mist-500"><p>Rasmni yuklab bo'lmadi.</p>{search}<button type="button" className="ml-3 underline" onClick={() => { setFailed(false); result.reload() }}>Qayta qidirish</button></div>
  const picture = result.state.data
  if (!picture.url) return <div className="py-3 text-xs text-mist-500"><p>Ma'noga yetarlicha mos rasm topilmadi.</p>{search}<button type="button" onClick={result.reload} className="ml-3 underline">Qayta qidirish</button></div>
  return <figure className="overflow-hidden rounded-xl border border-line/10 bg-ink-950/30">
    <img src={picture.url} alt={`${word} ma'nosini eslab qolish uchun rasm`} onError={() => setFailed(true)} className="max-h-64 w-full object-contain" loading="lazy" referrerPolicy="no-referrer" />
    <figcaption className="px-3 py-2 text-[10px] leading-relaxed text-mist-500">
      Ma'no bo'yicha tanlangan · <a href={picture.source_url ?? undefined} target="_blank" rel="noreferrer" className="underline">{picture.author || 'Asl manba'}</a>{picture.license ? ` · ${picture.license}` : ''}
    </figcaption>
  </figure>
}
