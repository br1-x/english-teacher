import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { api, ApiError, type Account } from '../../api/client.ts'
import { Brand } from '../../components/Brand.tsx'
import { Button, ErrorBox, Loading } from '../../components/ui.tsx'

const AccountContext = createContext<Account | null>(null)
export function useAccount(): Account {
  const value = useContext(AccountContext)
  if (!value) throw new Error('Account context is missing')
  return value
}

export function AuthGate({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const location = useLocation()
  const register = location.pathname === '/register'
  const authPage = register || location.pathname === '/login'

  async function check(silent = false) {
    if (!silent) setLoading(true)
    setError(null)
    try { setAccount(await api.auth.me()) }
    catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) setAccount(null)
      else setError(caught instanceof Error ? caught.message : 'Serverga ulanib bo‘lmadi.')
    } finally { setLoading(false) }
  }
  useEffect(() => {
    void check()
    const expired = () => { setAccount(null); setError(null) }
    // Refresh on focus also catches logout or account switching in another tab.
    const focus = () => { void check(true) }
    window.addEventListener('selfeng-session-expired', expired)
    window.addEventListener('focus', focus)
    return () => {
      window.removeEventListener('selfeng-session-expired', expired)
      window.removeEventListener('focus', focus)
    }
  }, [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError(null)
    const form = new FormData(event.currentTarget)
    try {
      const username = String(form.get('username'))
      const password = String(form.get('password'))
      if (register && password !== String(form.get('confirm'))) {
        setError('Parollar bir xil bo‘lishi kerak.'); return
      }
      setAccount(register ? await api.auth.register(String(form.get('name')), username, password) : await api.auth.login(username, password))
    } catch (caught) {
      setError(caught instanceof ApiError && caught.status === 422 ? 'Login va parol talablarini tekshiring.' : caught instanceof Error ? caught.message : 'Qayta urinib ko‘ring.')
    } finally { setBusy(false) }
  }
  async function logout() {
    setBusy(true); setError(null)
    try { await api.auth.logout(); setAccount(null) }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Chiqib bo‘lmadi.') }
    finally { setBusy(false) }
  }

  if (loading) return <div className="grid min-h-screen place-items-center"><Loading label="Hisob tekshirilmoqda…" /></div>
  if (account) {
    if (authPage) return <Navigate to="/today" replace />
    return <AccountContext.Provider value={account}>
      <div className="flex items-center justify-end gap-3 border-b border-line/10 bg-ink-900 px-5 py-2 text-xs text-mist-400">
        <span>{account.name} <span className="text-mist-600">@{account.username}</span></span>
        <button type="button" disabled={busy} onClick={() => void logout()} className="rounded-lg border border-line/15 px-3 py-1.5 hover:text-mist-100">Chiqish</button>
      </div>
      {error && <ErrorBox message={error} />}
      <div key={account.id}>{children}</div>
    </AccountContext.Provider>
  }
  if (!authPage && !error) return <Navigate to="/login" replace />
  const inputClass = 'mt-2 w-full rounded-xl border border-line/15 bg-ink-950 px-4 py-3 text-sm text-mist-100 outline-none focus:border-brand-400'
  return <main className="relative z-10 mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12">
    <div className="mb-9"><Brand tagline /></div>
    <div className="rounded-3xl border border-line/10 bg-ink-900 p-7 shadow-xl">
      <p className="eyebrow text-brand-300">Shaxsiy o‘quv maydoningiz</p>
      <h1 className="mt-3 text-2xl font-semibold text-mist-50">{register ? 'Hisob yarating' : 'Xush kelibsiz'}</h1>
      <p className="mt-2 text-sm leading-relaxed text-mist-400">{register ? 'O‘z rejangiz, mashqlaringiz va natijalaringiz bir joyda.' : 'O‘rganishni davom ettirish uchun hisobingizga kiring.'}</p>
      <form key={register ? 'register' : 'login'} onSubmit={event => void submit(event)} className="mt-7 space-y-4">
        {register && <label className="block text-sm text-mist-300">Ismingiz<input name="name" required maxLength={64} autoComplete="name" className={inputClass} /></label>}
        <label className="block text-sm text-mist-300">Login<input name="username" required minLength={3} maxLength={32} pattern="[a-zA-Z0-9_]+" autoComplete="username" autoCapitalize="none" spellCheck={false} className={inputClass} />{register && <span className="mt-1 block text-xs text-mist-500">3–32 ta lotin harfi, raqam yoki pastki chiziq.</span>}</label>
        <label className="block text-sm text-mist-300">Parol<input name="password" type="password" required minLength={10} maxLength={128} autoComplete={register ? 'new-password' : 'current-password'} className={inputClass} />{register && <span className="mt-1 block text-xs text-mist-500">Kamida 10 ta belgi.</span>}</label>
        {register && <label className="block text-sm text-mist-300">Parolni takrorlang<input name="confirm" type="password" required minLength={10} maxLength={128} autoComplete="new-password" className={inputClass} /></label>}
        {error && <ErrorBox message={error} onRetry={!authPage ? () => void check() : undefined} />}
        <Button type="submit" disabled={busy || !authPage} className="w-full">{busy ? 'Kutilmoqda…' : register ? 'Ro‘yxatdan o‘tish' : 'Kirish'}</Button>
      </form>
      <p className="mt-6 text-center text-sm text-mist-400">{register ? 'Hisobingiz bormi? ' : 'Hali hisobingiz yo‘qmi? '}<Link onClick={() => setError(null)} to={register ? '/login' : '/register'} className="font-medium text-brand-300 hover:underline">{register ? 'Kirish' : 'Ro‘yxatdan o‘tish'}</Link></p>
    </div>
  </main>
}
