// src/main.tsx
import { markStartup } from './api/navigationTiming'
import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { HelmetProvider } from 'react-helmet-async'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Toaster } from 'react-hot-toast'
import App from './App'
import { useAuthStore } from './store/authStore'
import './index.css'
import './App.css'
import { useThemeStore } from './store/themeStore'
import { useSettingsStore } from './store/settingsStore'
import { preloadActiveLocale } from './i18n'
import { initPwa } from './pwa/register'
import { installChunkErrorListeners } from './pwa/chunkErrors'

if (typeof window !== 'undefined' && window.location?.hostname === 'kandojapanese.vercel.app') {
  const target = `https://www.kandojapanese.cyou${window.location.pathname || '/'}${window.location.search || ''}${window.location.hash || ''}`
  window.location.replace(target)
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 1,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
})

window.addEventListener('kando:session-ended', () => {
  void queryClient.cancelQueries()
  queryClient.clear()
})

if (typeof window !== 'undefined' && window.localStorage) {
  try {
    Object.keys(localStorage).forEach((key) => {
      if (key.startsWith('sb-') || key.includes('supabase')) {
        localStorage.removeItem(key)
      }
    })
  } catch {
    // Ignore storage access errors
  }
}

markStartup('bootstrap')
installChunkErrorListeners()
initPwa()

useThemeStore.getState().initTheme()
useSettingsStore.getState().init()

// Restore the session in parallel with lazy locale loading.
void useAuthStore.getState().initialize()

function mount() {
  const rootEl = document.getElementById('root')
  if (rootEl) {
    ReactDOM.createRoot(rootEl).render(
      <React.StrictMode>
        <HelmetProvider>
          <QueryClientProvider client={queryClient}>
            <BrowserRouter>
              <App />
              <Toaster
                position="top-center"
                toastOptions={{
                  duration: 3400,
                  className: 'kando-modern-toast',
                  style: {
                    borderRadius: '16px',
                    background: 'hsl(var(--surface) / 0.92)',
                    color: 'hsl(var(--foreground))',
                    border: '1px solid hsl(var(--border) / 0.85)',
                    backdropFilter: 'blur(18px)',
                    WebkitBackdropFilter: 'blur(18px)',
                    fontSize: '13.5px',
                    fontWeight: '600',
                    padding: '12px 18px',
                    boxShadow: '0 16px 38px -6px rgba(0, 0, 0, 0.22), 0 4px 12px rgba(0, 0, 0, 0.06)',
                    letterSpacing: '-0.01em',
                  },
                  success: {
                    duration: 3200,
                    iconTheme: {
                      primary: '#22c55e',
                      secondary: '#ffffff',
                    },
                  },
                  error: {
                    duration: 4000,
                    iconTheme: {
                      primary: '#ef4444',
                      secondary: '#ffffff',
                    },
                  },
                }}
              />
            </BrowserRouter>
          </QueryClientProvider>
        </HelmetProvider>
      </React.StrictMode>,
    )
  }
}

// Non-English UI strings are lazy chunks: fetch the active language first so the
// first paint is already localised. English needs nothing; a slow network never
// blocks the app for more than ~2.5 s (English fallback renders instead).
Promise.race([preloadActiveLocale(), new Promise((resolve) => setTimeout(resolve, 2500))]).then(mount, mount)
