import { useState } from 'react'
import { Brand } from '../../components/Brand.tsx'
import { authFetch } from '../../api/auth-fetch.ts'

type State = 'idle' | 'busy' | 'forbidden' | 'error'

/** Admin-only: downloads the learners table (daraja, ism, telefon) as an Excel file. The API enforces admin. */
export function DbPage() {
  const [state, setState] = useState<State>('idle')

  async function download() {
    setState('busy')
    try {
      const response = await authFetch('/api/admin/users.xlsx')
      if (response.status === 401 || response.status === 403) {
        setState('forbidden')
        return
      }
      if (!response.ok) {
        setState('error')
        return
      }
      const url = URL.createObjectURL(await response.blob())
      const link = document.createElement('a')
      link.href = url
      link.download = 'selfeng-foydalanuvchilar.xlsx'
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      setState('idle')
    } catch {
      setState('error')
    }
  }

  return (
    <main className="mx-auto flex min-h-[100svh] max-w-md flex-col items-start gap-6 px-4 py-10">
      <Brand />
      <h1 className="text-2xl font-bold text-mist-50">Foydalanuvchilar jadvali</h1>
      <p className="text-sm text-mist-300">Excel fayl: daraja, ism va telefon raqami. Faqat admin uchun.</p>
      <button type="button" onClick={download} disabled={state === 'busy'}
        className="min-h-11 rounded-xl bg-brand-500 px-5 py-3 text-sm font-bold text-ink-950 disabled:opacity-60">
        {state === 'busy' ? 'Tayyorlanmoqda…' : 'Excel yuklab olish'}
      </button>
      {state === 'forbidden' && <p role="alert" className="text-sm text-warn-500">Bu sahifa faqat admin uchun. Admin hisobi bilan kiring.</p>}
      {state === 'error' && <p role="alert" className="text-sm text-warn-500">Yuklab bo‘lmadi. Qayta urinib ko‘ring.</p>}
    </main>
  )
}
