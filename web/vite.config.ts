import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// Dev va production bir xil `/` manzildan ishlaydi; dev /api ni proksilaydi.
export default defineConfig({
  plugins: [react(), tailwindcss()],

  base: '/',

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
    },
  },
})
