import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import App from './App.tsx'
import './index.css'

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
