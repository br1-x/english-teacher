import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import App from './App.tsx'
import { bootPlatform, hideBootSplash } from './native.ts'
import { bootReaderSettings } from './features/settings/reader-settings.ts'
import { startSmartReminders } from './features/notifications/smart-reminders.ts'
import './index.css'

bootPlatform()
bootReaderSettings()
startSmartReminders()

const container = document.getElementById('root')

if (container === null) {
  // index.html buzilgan bo'lsa jimgina ishlamay qolmasin.
  throw new Error('Topilmadi: #root elementi (web/index.html)')
}

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
requestAnimationFrame(() => hideBootSplash())

// main entry
