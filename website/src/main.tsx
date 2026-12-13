import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import LandingPage from './landing/LandingPage.tsx'
import { AuthProvider } from './components/Auth/AuthProvider'

// Public landing page at `/`; the full interactive app lives at `/app`.
// Native (Capacitor) builds serve from http://localhost/ and must open the
// app directly, never the marketing landing page.
const isNativeBuild =
  window.location.hostname === 'localhost' && window.location.protocol === 'http:'
const path = window.location.pathname;
const showLanding =
  !isNativeBuild && (path === '/' || path === '' || path === '/index.html');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {showLanding ? (
      <LandingPage />
    ) : (
      <AuthProvider>
        <App />
      </AuthProvider>
    )}
  </StrictMode>,
)

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js').catch((error: unknown) => {
      console.error('Offline diagnosis assets could not be cached:', error)
    })
  })
}
