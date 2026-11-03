import { useState } from 'react'
import { api } from '../../api/client.ts'
import { useAsync } from '../../hooks/useAsync.ts'

export function WordPicture({ word }: { word: string }) {
  const result = useAsync(() => api.vocabularyImage(word), [word])
  const [failed, setFailed] = useState(false)
  if (result.state.kind === 'loading') return <p className="py-4 text-xs text-mist-500">Ma’noga mos rasm qidirilmoqda…</p>
  const search = <a href={`https://yandex.com/images/search?text=${encodeURIComponent(word)}&family=yes`} target="_blank" rel="noreferrer" className="underline">Yandex Images’da ochish</a>
  if (result.state.kind === 'error' || failed) return <div className="space-y-2 py-3 text-xs text-mist-500"><p>Rasmni yuklab bo‘lmadi.</p>{search}<button type="button" className="ml-3 underline" onClick={() => { setFailed(false); result.reload() }}>Qayta qidirish</button></div>
  const picture = result.state.data
  if (!picture.url) return <div className="py-3 text-xs text-mist-500"><p>Yandex’dan rasm olinmadi.</p>{search}</div>
  return <figure className="overflow-hidden rounded-xl border border-line/10 bg-ink-950/30">
    <img src={picture.url} alt={`${word} ma’nosini eslab qolish uchun rasm`} onError={() => setFailed(true)} className="max-h-64 w-full object-contain" loading="lazy" referrerPolicy="no-referrer" />
    <figcaption className="px-3 py-2 text-[10px] leading-relaxed text-mist-500">
      {picture.provider} · <a href={picture.source_url ?? undefined} target="_blank" rel="noreferrer" className="underline">{picture.author || 'Asl manba'}</a>{picture.license ? ` · ${picture.license}` : ''}
    </figcaption>
  </figure>
}
