/**
 * `useAsync` — bitta asinxron so'rovning holati.
 *
 * Har bir sahifa "yuklanmoqda / xato / tayyor" uchligini qayta yozmasligi
 * uchun. `useState` + `useEffect` ni qo'lda yozish oson, lekin uchta
 * nozik xatoga yo'l ochadi va ularning hammasi shu yerda bir marta
 * hal qilingan:
 *
 *   1. Komponent yo'q bo'lgach javob kelishi ("setState on unmounted").
 *      -> `requestId` bilan eskirgan javob tashlanadi.
 *   2. Kechikkan javob yangisining ustiga yozishi (retry bosilganda).
 *      -> o'sha `requestId`.
 *   3. `load` funksiyasi har renderda yangi bo'lishi (inline strelka).
 *      -> funksiya `ref` da saqlanadi, shuning uchun `deps` ni
 *         chaqiruvchi belgilaydi va tsikl hosil bo'lmaydi.
 */

import { type DependencyList, useCallback, useEffect, useRef, useState } from 'react'

export type AsyncState<T> =
  | { kind: 'loading' }
  | { kind: 'error'; message: string }
  | { kind: 'ready'; data: T }

export interface AsyncResult<T> {
  state: AsyncState<T>
  /** Qayta yuklash (xato ekranidagi "Qayta urinish" tugmasi uchun). */
  reload: () => void
}

export function useAsync<T>(
  load: () => Promise<T>,
  deps: DependencyList = [],
): AsyncResult<T> {
  const [state, setState] = useState<AsyncState<T>>({ kind: 'loading' })

  const loadRef = useRef(load)
  // Effekt ichida yangilaymiz (render paytida emas) — shunda React
  // "render paytida ref o'zgardi" holatiga tushmaydi.
  useEffect(() => {
    loadRef.current = load
  })

  // Har so'rovga tartib raqami: faqat ENG OXIRGI so'rov natijani yozadi.
  const requestId = useRef(0)

  const reload = useCallback(() => {
    const mine = ++requestId.current
    setState({ kind: 'loading' })

    loadRef.current()
      .then((data) => {
        if (requestId.current === mine) setState({ kind: 'ready', data })
      })
      .catch((error: unknown) => {
        if (requestId.current !== mine) return
        setState({
          kind: 'error',
          message: error instanceof Error ? error.message : String(error),
        })
      })
  }, [])

  useEffect(() => {
    reload()
    // `deps` chaqiruvchidan keladi: `load` odatda inline strelka bo'lgani
    // uchun uni effektga qo'shsak, har renderda qayta so'rov ketardi.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reload, ...deps])

  return { state, reload }
}
