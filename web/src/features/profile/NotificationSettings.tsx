import { useEffect, useState } from 'react'
import { isNative } from '../../native.ts'
import { toast } from '../../components/feedback.tsx'

const REMINDER_ID = 1001
const HOURS = [7, 8, 9, 12, 18, 19, 20, 21, 22]
const STORAGE = { hour: 'notif_hour', enabled: 'notif_enabled' }

function readSetting(key: string) {
  try { return localStorage.getItem(key) } catch { return null }
}

async function applyReminder(enabled: boolean, hour: number): Promise<'ok' | 'denied' | 'failed'> {
  try {
    const { LocalNotifications } = await import('@capacitor/local-notifications')
    await LocalNotifications.cancel({ notifications: [{ id: REMINDER_ID }, { id: 1 }] })
    if (!enabled) return 'ok'
    const permission = await LocalNotifications.requestPermissions()
    if (permission.display !== 'granted') return 'denied'
    await LocalNotifications.schedule({
      notifications: [{
        id: REMINDER_ID,
        title: 'SelfENG — o‘qish vaqti 📚',
        body: 'Bugungi darsni bajaring va seriyangizni saqlang!',
        schedule: { on: { hour, minute: 0 }, allowWhileIdle: true },
      }],
    })
    return 'ok'
  } catch {
    return 'failed'
  }
}

/** Daily study reminder. Local notifications exist only in the Android app. */
export function NotificationSettings() {
  const [enabled, setEnabled] = useState(() => readSetting(STORAGE.enabled) === '1')
  const [hour, setHour] = useState(() => Number(readSetting(STORAGE.hour)) || 20)
  const [busy, setBusy] = useState(false)

  // Re-apply the saved reminder once, e.g. after the app was reinstalled.
  useEffect(() => { if (isNative && enabled) void applyReminder(true, hour) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  async function update(nextEnabled: boolean, nextHour: number) {
    if (busy) return
    setBusy(true)
    const result = await applyReminder(nextEnabled, nextHour)
    setBusy(false)
    if (result !== 'ok') {
      toast(result === 'denied' ? 'Bildirishnomaga ruxsat berilmadi. Telefon sozlamalaridan yoqing.' : 'Eslatmani saqlab bo‘lmadi.', 'error')
      setEnabled(false)
      return
    }
    setEnabled(nextEnabled); setHour(nextHour)
    try {
      localStorage.setItem(STORAGE.enabled, nextEnabled ? '1' : '0')
      localStorage.setItem(STORAGE.hour, String(nextHour))
    } catch { /* The reminder is scheduled even if the choice is not remembered. */ }
    toast(nextEnabled ? `Har kuni soat ${nextHour}:00 da eslatamiz` : 'Kunlik eslatma o‘chirildi', 'success', '🔔')
  }

  return (
    <div className="space-y-4 rounded-2xl border border-line/10 bg-ink-900 p-5">
      <div className="flex items-center gap-3">
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-xl bg-brand-500/10 text-base">🔔</span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-mist-100">Kunlik eslatma</p>
          <p className="mt-0.5 text-xs text-mist-500">
            {!isNative ? 'Eslatmalar SelfENG Android ilovasida ishlaydi' : enabled ? `Har kuni soat ${hour}:00 da` : 'O‘chirilgan'}
          </p>
        </div>
        {isNative && <button type="button" role="switch" aria-checked={enabled} aria-label="Kunlik eslatma" disabled={busy}
          onClick={() => void update(!enabled, hour)}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60 ${enabled ? 'bg-brand-500' : 'bg-mist-50/15'}`}>
          <span className={`absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform ${enabled ? 'translate-x-5' : ''}`} />
        </button>}
      </div>
      {isNative && enabled && <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Eslatma vaqti">
        {HOURS.map(value => (
          <button key={value} type="button" role="radio" aria-checked={hour === value} disabled={busy}
            onClick={() => value !== hour && void update(true, value)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${hour === value ? 'bg-brand-500 text-white' : 'bg-mist-50/5 text-mist-400 hover:text-mist-200'}`}>
            {value}:00
          </button>
        ))}
      </div>}
    </div>
  )
}
