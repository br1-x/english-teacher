import type { CapacitorConfig } from '@capacitor/cli'

// The APK bundles the web build (`npm run build:apk`) and talks to the backend
// through VITE_API_BASE; there is deliberately no server.url.
const config: CapacitorConfig = {
  appId: 'uz.selfeng.app',
  appName: 'SelfENG',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
  },
  plugins: {
    CapacitorCookies: { enabled: true },
    SplashScreen: {
      launchShowDuration: 1500,
      launchAutoHide: false,
      backgroundColor: '#121b17',
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
    },
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#121b17',
      overlaysWebView: false,
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_selfeng',
      iconColor: '#368656',
    },
  },
}

export default config
