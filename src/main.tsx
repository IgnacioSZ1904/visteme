import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './index.css'
import App from './App.tsx'
import Privacidad from './Privacidad.tsx'

// Si hay una versión nueva publicada, recarga la app al abrirla.
registerSW({ immediate: true })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {window.location.pathname === '/privacidad' ? <Privacidad /> : <App />}
  </StrictMode>,
)
