import { NavLink } from 'react-router-dom'
import { api } from '../api/client.ts'
import { NAV_ITEMS } from '../app/nav.ts'
import { useAsync } from '../hooks/useAsync.ts'
import { IconArrowRight } from './icons.tsx'
import { Brand } from './Brand.tsx'
import { StatusDot } from './ui.tsx'

function SystemStatus() {
  const { state } = useAsync(() => api.health(), [])
  const ready = state.kind === 'ready' && state.data.status === 'ok'
  return (
    <details className="rounded-xl border border-line/10 bg-ink-850 px-3 py-3 text-xs">
      <summary className="flex items-center gap-2 text-mist-400">
        <StatusDot state={ready ? 'ok' : state.kind === 'loading' ? 'warn' : 'off'} />
        <span className="flex-1">{state.kind === 'loading' ? 'Tizim tekshirilmoqda' : ready ? 'Tizim tayyor' : 'Tizimni tekshirish'}</span>
        <span className="text-mist-600">⌄</span>
      </summary>
      <div className="mt-3 space-y-2 border-t border-line/10 pt-3 leading-relaxed text-mist-500">
        {state.kind === 'ready' ? <>
          <p>AI ({state.data.ollama.provider === 'intern' ? 'Intern InkStone' : state.data.ollama.provider === 'dahl' ? 'Dahl' : state.data.ollama.provider === 'openrouter' ? 'OpenRouter' : state.data.ollama.provider === 'mistral' ? 'Mistral' : state.data.ollama.provider === 'groq' ? 'Groq' : 'Ollama'}): {state.data.ollama.reachable && state.data.ollama.model_available ? 'tayyor' : 'hozircha mavjud emas'}</p>
          {state.data.ollama.provider === 'dahl' && state.data.ollama.available_tokens !== undefined && <p>Qolgan tokenlar: {state.data.ollama.available_tokens.toLocaleString('uz-UZ')}</p>}
          <p>Ovoz tanish: {state.data.whisper.loaded ? 'tayyor' : 'yuklanmoqda'}</p>
          <p>Ma’lumotlar bazasi: {state.data.database.connected ? 'ulangan' : 'ulanmagan'}</p>
        </> : <p>{state.kind === 'error' ? 'Serverga ulanib bo‘lmadi. Birozdan keyin qayta urinib ko‘ring.' : 'Holat yuklanmoqda…'}</p>}
      </div>
    </details>
  )
}

export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <div className="flex h-full flex-col">
      <NavLink to="/today" onClick={onNavigate} className="flex items-center gap-3 px-6 py-8">
        <Brand tagline />
      </NavLink>
      <nav className="flex-1 space-y-1 overflow-y-auto px-4" aria-label="Asosiy menyu">
        {['/today', '/tutor', '/grammar', '/vocabulary', '/listening', '/reading', '/writing', '/statistics', '/profile'].map(path => NAV_ITEMS.find(item => item.path === path)!).map(item => {
          const Icon = item.icon
          return <div key={item.path}>
            {['/today', '/grammar', '/listening', '/statistics'].includes(item.path) && <p className="eyebrow px-3 pb-3 pt-5 text-mist-600">{{ '/today': 'Shaxsiy maydon', '/grammar': 'Til asoslari', '/listening': 'Ko‘nikmalar', '/statistics': 'Natijalar' }[item.path]}</p>}
            <NavLink to={item.path} onClick={onNavigate} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-3 text-[13px] transition ${isActive ? 'bg-brand-500/10 font-semibold text-brand-200' : 'text-mist-400 hover:bg-mist-50/5 hover:text-mist-50'}`}>
              {({ isActive }) => <><Icon className="size-[18px] shrink-0" /><span className="flex-1">{item.label}</span>{isActive && <span className="size-1.5 rounded-full bg-brand-400" />}</>}
            </NavLink>
          </div>
        })}
      </nav>
      <div className="space-y-4 px-5 pb-5 pt-6">
        <NavLink to="/tutor" onClick={onNavigate} className="block rounded-2xl bg-brand-500/8 p-4">
          <p className="text-xs font-semibold text-mist-100">Birga o‘rganamiz</p>
          <p className="mt-1.5 text-xs leading-relaxed text-mist-500">Savolingiz bormi? Repetitoringiz yordamga tayyor.</p>
          <span className="mt-3 flex items-center gap-2 text-xs font-semibold text-brand-200">Suhbatni ochish <IconArrowRight className="size-3.5" /></span>
        </NavLink>
        <SystemStatus />
      </div>
    </div>
  )
}
