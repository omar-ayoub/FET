import React from 'react'
import ReactDOM from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import './i18n'
import './index.css'
import App from './App'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)

;(async () => {
  if (navigator.storage && navigator.storage.persist) {
    const persisted = await navigator.storage.persist()
    console.log('Storage persistence:', persisted ? 'granted' : 'denied')
  }
})()

registerSW({
  onRegistered(registration: ServiceWorkerRegistration | undefined) {
    console.log('SW registered:', registration)
  },
  onRegisterError(error: unknown) {
    console.error('SW registration error:', error)
  },
  onNeedRefresh() {
    console.log('New content available')
  },
  onOfflineReady() {
    console.log('App ready to work offline')
  }
})
