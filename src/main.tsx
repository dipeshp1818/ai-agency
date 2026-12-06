import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App'
import { reloadForNewVersion } from './components/ErrorBoundary'

// After a new deployment, old page files disappear. Reload once to get the new version instead of a blank page.
window.addEventListener('vite:preloadError', (event) => {
  event.preventDefault()
  reloadForNewVersion()
})
// Clear the one-time reload flag once the app has loaded successfully.
window.addEventListener('load', () => {
  setTimeout(() => {
    try { sessionStorage.removeItem('ai-agency-reloaded-for-new-version') } catch { /* ignore */ }
  }, 10000)
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
