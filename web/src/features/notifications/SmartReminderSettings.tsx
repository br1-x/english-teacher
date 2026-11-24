import { useState } from 'react'
import { toast } from '../../components/feedback.tsx'
import { isNative } from '../../native.ts'
import { ensurePermission, reminderPrefs, rescheduleReminders, saveReminderPrefs } from './smart-reminders.ts'
import type { ReminderKind } from './reminder-plan.ts'

const OPTIONS: { kind: ReminderKind; icon: string; title: string; hint: string }[] = [
  { kind: 'streak', icon: '🔥', title: 'Seriya xavf ostida', hint: 'Kechqurun 20:30 da, agar bugun hali mashq qilmagan boʼlsangiz' },
  { kind: 'chest', icon: '🎁', title: 'Kunlik sandiq tayyor', hint: 'Maqsad bajarilib, sandiq ochilmay qolganda' },
  { kind: 'plan', icon: '📝', title: 'Bugungi reja', hint: 'Ertalab reja tayyor boʼlganda va 18:00 da qolgan vazifalar haqida' },
]

/** Profile → smart reminders (Android app only): one switch per reminder kind. */
export function SmartReminderSettings() {
  const [prefs, setPrefs] = useState(reminderPrefs)
  const [busy, setBusy] = useState<ReminderKind | null>(null)

  async function toggle(kind: ReminderKind) {
    if (busy) return
    const next = { ...prefs, [kind]: !prefs[kind] }
    setBusy(kind)
    try {
      if (next[kind] && !(await ensurePermission())) {
        toast('Bildirishnomaga ruxsat berilmadi. Telefon sozlamalaridan SelfENG uchun yoqing.', 'error')
        return
      }
      saveReminderPrefs(next)
      setPrefs(next)
      await rescheduleReminders()
    } catch {
      toast('Eslatmani saqlab boʼlmadi.', 'error')
    } finally { setBusy(null) }
  }

  return <div className="space-y-3 rounded-2xl border border-line/10 bg-ink-900 p-5">
    <div>
      <p className="text-sm font-semibold text-mist-100">Aqlli eslatmalar</p>
      <p className="mt-0.5 text-xs text-mist-500">{isNative ? 'Faqat kerak boʼlganda — bajarilgan ish uchun eslatmaymiz' : 'Eslatmalar SelfENG Android ilovasida ishlaydi'}</p>
    </div>
    {isNative && <ul className="space-y-2">
      {OPTIONS.map(option => <li key={option.kind} className="flex items-center gap-3">
        <span aria-hidden="true" className="grid size-9 shrink-0 place-items-center rounded-xl bg-mist-50/5 text-base">{option.icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-mist-100">{option.title}</span>
          <span className="block text-[11px] text-mist-500">{option.hint}</span>
        </span>
        <button type="button" role="switch" aria-checked={prefs[option.kind]} aria-label={option.title} disabled={busy !== null}
          onClick={() => void toggle(option.kind)}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-60 ${prefs[option.kind] ? 'bg-brand-500' : 'bg-mist-50/15'}`}>
          <span className={`absolute left-0.5 top-0.5 size-5 rounded-full bg-white shadow transition-transform ${prefs[option.kind] ? 'translate-x-5' : ''}`} />
        </button>
      </li>)}
    </ul>}
  </div>
}
