/** Capacitor LocalNotifications wrapper — web'da graceful fallback. */
export function useNotifications() {
  async function scheduleDaily(hour: number, minute: number): Promise<boolean> {
    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications')
      const perm = await LocalNotifications.requestPermissions()
      if (perm.display !== 'granted') return false
      // Cancel existing SelfENG notifications before scheduling new ones
      const pending = await LocalNotifications.getPending()
      const selfengIds = pending.notifications
        .filter(n => n.id >= 1000 && n.id < 1010)
        .map(n => ({ id: n.id }))
      if (selfengIds.length > 0) await LocalNotifications.cancel({ notifications: selfengIds })
      await LocalNotifications.schedule({
        notifications: [
          {
            id: 1001,
            title: 'SelfENG — O\'rganish vaqti!',
            body: 'Bugungi darsni boshlaymizmi? Har bir qadam maqsadingizga yaqinlashtiradi.',
            schedule: { on: { hour, minute }, every: 'day', allowWhileIdle: true },
            smallIcon: 'ic_stat_icon',
            sound: 'default',
          },
        ],
      })
      return true
    } catch {
      return false
    }
  }

  async function cancel(): Promise<void> {
    try {
      const { LocalNotifications } = await import('@capacitor/local-notifications')
      const pending = await LocalNotifications.getPending()
      const selfengIds = pending.notifications
        .filter(n => n.id >= 1000 && n.id < 1010)
        .map(n => ({ id: n.id }))
      if (selfengIds.length > 0) await LocalNotifications.cancel({ notifications: selfengIds })
    } catch { /* web fallback */ }
  }

  return { scheduleDaily, cancel }
}
