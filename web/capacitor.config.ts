import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'uz.selfeng.app',
  appName: 'SelfENG',
  webDir: 'dist',
  // server.url — production backendni ko'rsating; localhost mobil qurilmada ishlamaydi
  // .env yoki CI/CD da VITE_BACKEND_URL orqali boshqarish mumkin
  // server.url removed: app loads bundled web assets from APK (native mode)
  // API calls use VITE_API_BASE env variable pointing to backend
  android: {
    buildOptions: {
      keystorePath: 'release.keystore',
      keystoreAlias: 'selfeng',
    },
  },
  plugins: {
    CapacitorCookies: {
      enabled: true,
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_icon_config_sample',
      iconColor: '#368656',
      sound: 'default',
    },
  },
}

export default config
