import { NavLink } from 'react-router-dom'
import { NAV_ITEMS } from '../app/nav.ts'
import { IconArrowRight } from './icons.tsx'
import { Brand } from './Brand.tsx'
import { useAsync } from '../hooks/useAsync.ts'
import { api } from '../api/client.ts'


export function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const meState = useAsync(() => api.auth.me(), [])
  const isAdmin = meState.state.kind === 'ready' && Boolean(meState.state.data.is_admin)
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
            <NavLink to={item.path} onClick={onNavigate} className={({ isActive }) => `flex items-center gap-3 rounded-2xl border-2 px-3 py-2.5 text-[14px] font-bold transition ${isActive ? 'border-brand-400 bg-brand-400/12 text-brand-300' : 'border-transparent text-mist-400 hover:bg-mist-50/5 hover:text-mist-50'}`}>
              {({ isActive }) => <><Icon className={`size-7 shrink-0 ${isActive ? '' : 'opacity-85 saturate-[.7]'}`} /><span className="flex-1">{item.label}</span></>}
            </NavLink>
          </div>
        })}
      </nav>
      {isAdmin && (
        <div className="px-4 pb-1">
          <NavLink to="/admin" onClick={onNavigate}
            className={({ isActive }) => `flex items-center gap-2 rounded-xl px-3 py-2.5 text-[12px] transition ${isActive ? 'bg-brand-500/10 font-semibold text-brand-200' : 'text-mist-500 hover:bg-mist-50/5 hover:text-mist-300'}`}>
            <span>Admin</span>
          </NavLink>
        </div>
      )}
      <div className="space-y-4 px-5 pb-5 pt-6">
        <NavLink to="/tutor" onClick={onNavigate} className="panel panel-interactive block rounded-2xl p-4">
          <p className="text-xs font-semibold text-mist-100">Birga o‘rganamiz</p>
          <p className="mt-1.5 text-xs leading-relaxed text-mist-500">Savolingiz bormi? Repetitoringiz yordamga tayyor.</p>
          <span className="mt-3 flex items-center gap-2 text-xs font-semibold text-brand-200">Suhbatni ochish <IconArrowRight className="size-3.5" /></span>
        </NavLink>
      </div>
    </div>
  )
}
