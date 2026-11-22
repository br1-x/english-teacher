import { createContext, useContext, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { api, ApiError, type Account } from '../../api/client.ts'
import { Brand } from '../../components/Brand.tsx'
import { Button, ErrorBox, Loading } from '../../components/ui.tsx'
import { ExternalLink } from '../../components/ExternalLink.tsx'
import { IconTelegram } from '../../components/icons-brand.tsx'
import { TELEGRAM_BOT_NAME, TELEGRAM_BOT_URL, TELEGRAM_CHANNEL_URL } from '../../config/links.ts'

const AccountContext = createContext<Account | null>(null)
export function useAccount(): Account {
  const value = useContext(AccountContext)
  if (!value) throw new Error('Account context is missing')
  return value
}

const FEATURES = [
  { emoji: '🎓', label: 'AI Repetitor' },
  { emoji: '📚', label: 'Smart Soʼz' },
  { emoji: '✍️', label: 'IELTS Mashq' },
]

const RETURN_KEY = 'selfeng-after-login'

/** A duel link or deep link opened while signed out should open after login, not Today. */
function rememberReturnPath(path: string) {
  if (path === '/' || path.startsWith('/today')) return
  try { sessionStorage.setItem(RETURN_KEY, path) } catch { /* private mode */ }
}

function takeReturnPath() {
  try {
    const path = sessionStorage.getItem(RETURN_KEY)
    sessionStorage.removeItem(RETURN_KEY)
    if (path && path.startsWith('/') && !path.startsWith('//')) return path
  } catch { /* private mode */ }
  return '/today'
}

export function AuthGate({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const register = location.pathname === '/register'
  const authPage = register || location.pathname === '/login'

  async function check(silent = false) {
    if (!silent) setLoading(true)
    setError(null)
    try {
      const acc = await api.auth.me()
      setAccount(acc)
      try { localStorage.setItem('_selfeng_acc', JSON.stringify(acc)) } catch { /* */ }
    } catch (caught) {
      if (caught instanceof ApiError && caught.status === 401) {
        setAccount(null)
        try { localStorage.removeItem('_selfeng_acc') } catch { /* */ }
      } else {
        let cached: Account | null = null
        try { const s = localStorage.getItem('_selfeng_acc'); if (s) cached = JSON.parse(s) as Account } catch { /* */ }
        if (cached) setAccount(cached)
        else setError(caught instanceof Error ? caught.message : 'Serverga ulanib boʼlamadi.')
      }
    } finally { setLoading(false) }
  }
  useEffect(() => {
    void check()
    const expired = () => { setAccount(null); setError(null) }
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
        setError('Parollar bir xil boʼlishi kerak.'); return
      }
      setAccount(register
        ? await api.auth.register(String(form.get('name')), username, password)
        : await api.auth.login(username, password))
    } catch (caught) {
      setError(
        caught instanceof ApiError && caught.status === 422
          ? 'Login va parol talablarini tekshiring.'
          : caught instanceof Error ? caught.message : 'Qayta urinib koʾring.'
      )
    } finally { setBusy(false) }
  }

  if (loading) return (
    <div className="grid min-h-screen place-items-center bg-ink-950">
      <Loading label="Hisob tekshirilmoqda…" />
    </div>
  )

  if (account) {
    if (authPage) return <Navigate to={takeReturnPath()} replace />
    return (
      <AccountContext.Provider value={account}>
        {error && <ErrorBox message={error} />}
        <div key={account.id}>{children}</div>
      </AccountContext.Provider>
    )
  }

  if (!authPage && !error) {
    rememberReturnPath(location.pathname + location.search)
    return <Navigate to="/login" replace />
  }

  const inputClass = 'mt-2 w-full rounded-xl border border-line/15 bg-ink-950 px-4 py-3 text-sm text-mist-100 outline-none focus:border-brand-400 transition'

  function switchTab(tab: 'login' | 'register') {
    navigate(tab === 'login' ? '/login' : '/register', { replace: true })
    setError(null)
  }

  return (
    <div className="min-h-screen bg-ink-950 flex flex-col">
      {/* Hero */}
      <div
        className="flex flex-col items-center justify-center px-6 pt-14 pb-10 text-center"
        style={{ background: 'radial-gradient(ellipse 80% 60% at 50% 0%, rgba(54,134,86,0.18) 0%, transparent 70%)' }}
      >
        <Brand tagline />
        <h1 className="mt-5 text-2xl font-bold leading-tight tracking-tight text-mist-50 sm:text-3xl">
          Ingliz tilini AI bilan oʼrgan
        </h1>
        <p className="mt-3 max-w-xs text-sm leading-relaxed text-mist-400">
          IELTS, Grammar, Vocabulary — hammasi bir joyda.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {FEATURES.map(f => (
            <span key={f.label}
              className="flex items-center gap-1.5 rounded-full border border-brand-500/25 bg-brand-500/10 px-3.5 py-1.5 text-xs font-medium text-brand-200">
              <span aria-hidden="true">{f.emoji}</span>
              {f.label}
            </span>
          ))}
        </div>
      </div>

      {/* Auth card */}
      <div className="flex flex-1 flex-col items-center px-5 pb-10">
        <div className="w-full max-w-sm overflow-hidden rounded-3xl border border-line/10 bg-ink-900 shadow-2xl">
          {/* Tabs */}
          <div className="flex border-b border-line/10">
            {(['login', 'register'] as const).map(tab => (
              <button key={tab} type="button" onClick={() => switchTab(tab)}
                className={[
                  'flex-1 py-4 text-sm font-semibold transition',
                  (tab === 'register') === register
                    ? 'text-brand-300 border-b-2 border-brand-400 -mb-px'
                    : 'text-mist-500 hover:text-mist-300',
                ].join(' ')}
              >
                {tab === 'login' ? 'Kirish' : 'Roʼyxat'}
              </button>
            ))}
          </div>
          <div className="p-6">
            {register ? <TelegramSignup onLogin={() => switchTab('login')} /> : <form key="login" onSubmit={event => void submit(event)} className="space-y-4">
              {register && (
                <label className="block text-sm text-mist-300">
                  Ismingiz
                  <input name="name" required maxLength={64} autoComplete="name" className={inputClass} />
                </label>
              )}
              <label className="block text-sm text-mist-300">
                Login
                <input name="username" required minLength={3} maxLength={32} pattern="[a-zA-Z0-9_]+"
                  autoComplete="username" autoCapitalize="none" spellCheck={false} className={inputClass} />
                {register && <span className="mt-1 block text-xs text-mist-500">3–32 ta lotin harfi, raqam yoki pastki chiziq.</span>}
              </label>
              <label className="block text-sm text-mist-300">
                Parol
                <input name="password" type="password" required minLength={10} maxLength={128}
                  autoComplete={register ? 'new-password' : 'current-password'} className={inputClass} />
                {register && <span className="mt-1 block text-xs text-mist-500">Kamida 10 ta belgi.</span>}
              </label>
              {register && (
                <label className="block text-sm text-mist-300">
                  Parolni takrorlang
                  <input name="confirm" type="password" required minLength={10} maxLength={128}
                    autoComplete="new-password" className={inputClass} />
                </label>
              )}
              {error && <ErrorBox message={error} onRetry={!authPage ? () => void check() : undefined} />}
              <Button type="submit" disabled={busy || !authPage} className="w-full mt-2">
                {busy ? 'Kutilmoqda…' : register ? 'Roʼyxatdan oʼtish' : 'Kirish'}
              </Button>
              <p className="text-center text-xs text-mist-500">
                Login yoki parolni unutdingizmi?{' '}
                <ExternalLink href={TELEGRAM_BOT_URL} className="font-semibold text-sky-300 hover:underline">@{TELEGRAM_BOT_NAME}</ExternalLink>
                {' '}botiga <b className="text-mist-300">/reset</b> yozing.
              </p>
            </form>}
          </div>
        </div>
        <ExternalLink href={TELEGRAM_CHANNEL_URL}
          className="mt-6 inline-flex items-center gap-2 rounded-full border border-sky-400/25 bg-sky-500/10 px-4 py-2 text-xs font-medium text-sky-300 transition hover:bg-sky-500/15">
          <IconTelegram className="size-4" />Bizni Telegramda kuzating
        </ExternalLink>
        <p className="mt-4 text-center text-xs text-mist-600">
          SelfENG · Shaxsiy IELTS maydoni
        </p>
      </div>
    </div>
  )
}


const SIGNUP_STEPS = [
  { title: 'Kanalga obuna boʼling', text: 'Bot obunani tugma orqali tekshiradi' },
  { title: 'Raqamingizni tasdiqlang', text: 'Faqat oʼzingizning +998 raqamingiz' },
  { title: 'Ism, login va parol', text: 'Bot login va parolingizni yuboradi' },
]

/** Sign-up lives in the @selfengapp bot: channel subscription, own Uzbek phone, then name, login and password. */
function TelegramSignup({ onLogin }: { onLogin: () => void }) {
  return (
    <div className="space-y-5">
      <div className="rounded-2xl border-2 border-[#2AABEE] bg-[#2AABEE]/10 p-5 text-center shadow-[0_0_0_4px_rgba(42,171,238,0.08)]">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-[#2AABEE] shadow-lg shadow-[#2AABEE]/30">
          <IconTelegram className="size-9 text-white" />
        </span>
        <h2 className="mt-3 text-lg font-bold text-mist-50">Telegram orqali roʼyxatdan oʼting</h2>
        <p className="mt-1 text-xs leading-relaxed text-mist-400">1 daqiqa · <span className="font-semibold text-sky-300">@{TELEGRAM_BOT_NAME}</span> boti</p>
        <ol className="mt-4 space-y-2.5 text-left">
          {SIGNUP_STEPS.map((step, index) => (
            <li key={step.title} className="flex items-start gap-3">
              <span className="grid size-6 shrink-0 place-items-center rounded-full bg-[#2AABEE] text-xs font-black text-white">{index + 1}</span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-mist-100">{step.title}</span>
                <span className="block text-xs text-mist-500">{step.text}</span>
              </span>
            </li>
          ))}
        </ol>
        <ExternalLink href={`${TELEGRAM_BOT_URL}?start=register`}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl border-b-4 border-[#1c8fd0] bg-[#2AABEE] px-4 py-3.5 text-sm font-black uppercase tracking-wide text-white transition hover:brightness-110 active:translate-y-0.5 active:border-b-2">
          <IconTelegram className="size-5" />Telegram botni ochish
        </ExternalLink>
      </div>
      <p className="text-center text-xs leading-relaxed text-mist-500">
        Roʼyxatdan oʼtgach, shu yerga qayting va{' '}
        <button type="button" onClick={onLogin} className="font-semibold text-brand-300 hover:underline">Kirish</button>
        {' '}orqali login va parolingiz bilan kiring.
      </p>
    </div>
  )
}
