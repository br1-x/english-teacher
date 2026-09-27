import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Ikkita rejim bor va ularning `base`i boshqacha:
//
//   - Ishlab chiqish (dev):  Vite o'z serverida (:5173) `/` dan xizmat
//     qiladi va /api, /ws ni FastAPI'ga proksilaydi. Shu tarzda hot-reload
//     ishlaydi — har o'zgarishda image qayta qurilmaydi.
//
//   - Build: SPA FastAPI ichidan `/app` ostida tarqatiladi (eski UI `/` da
//     qoladi, migratsiya tugagach u olib tashlanadi).
export default defineConfig(({ command }) => ({
  plugins: [react(), tailwindcss()],

  base: command === 'build' ? '/app/' : '/',

  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // Xatolar ishlab chiqarishda jimgina yutilmasin.
    sourcemap: true,
  },

  server: {
    port: 5173,
    // Backend boshqa konteynerda (yoki hostda :8000 da) ishlaydi.
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
      },
      // Phase 1'da qo'shiladigan real-vaqt ovoz kanali.
      '/ws': {
        target: 'ws://localhost:8000',
        ws: true,
      },
    },
  },
}))
