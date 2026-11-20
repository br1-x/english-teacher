declare module '@capacitor/local-notifications' {
  interface PermissionStatus { display: 'granted' | 'denied' | 'prompt' }
  interface LocalNotification {
    id: number; title: string; body: string
    schedule?: { on?: { hour?: number; minute?: number; second?: number }; every?: string; allowWhileIdle?: boolean }
    smallIcon?: string; sound?: string
  }
  interface PendingLocalNotificationSchema { id: number }
  interface PendingResult { notifications: PendingLocalNotificationSchema[] }
  interface CancelOptions { notifications: { id: number }[] }
  export const LocalNotifications: {
    requestPermissions(): Promise<PermissionStatus>
    schedule(options: { notifications: LocalNotification[] }): Promise<void>
    getPending(): Promise<PendingResult>
    cancel(options: CancelOptions): Promise<void>
  }
}
