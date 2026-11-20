import { useState, useEffect } from 'react'
import { Button } from '../../components/ui.tsx'

export function NotificationSettings() {
  const [enabled, setEnabled] = useState(false)
  const [hour, setHour] = useState(20)
  const [status, setStatus] = useState<'idle' | 'saving' | 'done' | 'error'>('idle')

  useEffect(() => {
    try {
      const savedHour = localStorage.getItem('notif_hour')
      const savedEnabled = localStorage.getItem('notif_enabled')
      if (savedHour) setHour(Number(savedHour))
      if (savedEnabled) setEnabled(savedEnabled === '1')
    } catch {}
  }, [])

  async function save() {
    setStatus('saving')
    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications')
      const perm = await LocalNotifications.requestPermissions()
      if (perm.display !== 'granted') {
        setStatus('error')
        setTimeout(() => setStatus('idle'), 3000)
        return
      }
      await LocalNotifications.cancel({ notifications: [{ id: 1 }] })
      if (enabled) {
        const schedule = new Date()
        schedule.setHours(hour, 0, 0, 0)
        if (schedule <= new Date()) schedule.setDate(schedule.getDate() + 1)
        await LocalNotifications.schedule({
          notifications: [{
            id: 1,
            title: "SelfENG — O'qish vaqti! 📚",
            body: 'Bugungi darsni bajaring va streakingizni saqlang!',
            schedule: {
              on: { hour, minute: 0 },
              allowWhileIdle: true,
            },
            smallIcon: 'ic_stat_icon_config_sample',
          }],
        })
      }
      localStorage.setItem('notif_hour', String(hour))
      localStorage.setItem('notif_enabled', enabled ? '1' : '0')
      setStatus('done')
      setTimeout(() => setStatus('idle'), 2500)
    } catch {
      setStatus('error')
      setTimeout(() => setStatus('idle'), 3000)
    }
  }

  const HOURS = [7, 8, 9, 18, 19, 20, 21, 22]

  return (
    <div className="rounded-2xl border border-line/10 bg-ink-900 p-5 space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-semibold text-mist-100 text-sm">Kunlik eslatma</p>
          <p className="text-xs text-mist-500 mt-0.5">
            {enabled ? `Har kuni soat ${hour}:00 da` : "Yoqilmagan"}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEnabled(v => !v)}
          aria-pressed={enabled}
          className={[
            'relative w-11 h-6 rounded-full transition-colors',
            enabled ? 'bg-brand-500' : 'bg-ink-700',
          ].join(' ')}
        >
          <span
            className={[
              'absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform',
              enabled ? 'translate-x-5' : '',
            ].join(' ')}
          />
        </button>
      </div>

      {enabled && (
        <div className="flex flex-wrap gap-2">
          {HOURS.map(h => (
            <button
              key={h}
              type="button"
              onClick={() => setHour(h)}
              className={[
                'px-3 py-1.5 rounded-xl text-xs font-semibold transition',
                hour === h
                  ? 'bg-brand-500 text-white shadow-sm'
                  : 'bg-ink-800 text-mist-400 hover:text-mist-200 hover:bg-ink-700',
              ].join(' ')}
            >
              {h}:00
            </button>
          ))}
        </div>
      )}

      <Button
        onClick={() => void save()}
        disabled={status === 'saving'}
        className="w-full"
      >
        {status === 'saving'
          ? 'Saqlanmoqda…'
          : status === 'done'
          ? '✓ Saqlandi'
          : status === 'error'
          ? 'Ruxsat berilmadi'
          : 'Saqlash'}
      </Button>
    </div>
  )
}
