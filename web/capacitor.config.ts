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
    // Cookie-based sessions mobil WebView uchun ham ishlaydi —
    // CapacitorCookies.capGoNative = true ni backend'ga yuborilgan
    // so'rovlarga qo'shing (Capacitor >=6 standart WebView cookie'larini
    // saqlaydi, qo'shimcha plugin shart emas).
    CapacitorCookies: {
      enabled: true,
    },
  },
}

export default config
