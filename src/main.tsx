import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from 'react-router'
import '@fontsource-variable/dm-sans'
import '@fontsource/playfair-display/700.css'
import '@fontsource/playfair-display/400-italic.css'
import './index.css'
import { missingFirebaseEnv } from './lib/firebase'
import { initAnalytics } from './lib/analytics'
import { captureInstallPrompt } from './lib/install'
import { queryClient } from './lib/queryClient'
import { AuthProvider } from './features/auth/session'
import { router } from './app/router'
import { ConfigError } from './app/ConfigError'

captureInstallPrompt()
initAnalytics()

const root = createRoot(document.getElementById('root')!)

root.render(
  <StrictMode>
    {missingFirebaseEnv.length > 0 ? (
      <ConfigError missing={missingFirebaseEnv} />
    ) : (
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </QueryClientProvider>
    )}
  </StrictMode>,
)
