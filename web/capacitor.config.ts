import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'uz.selfeng.app',
  appName: 'SelfENG',
  webDir: 'dist',
  // server.url — production backendni ko'rsating; localhost mobil qurilmada ishlamaydi
  // .env yoki CI/CD da VITE_BACKEND_URL orqali boshqarish mumkin
  server: {
    url: process.env.CAPACITOR_SERVER_URL ?? 'https://selfeng.duckdns.org',
    cleartext: false,
  },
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
