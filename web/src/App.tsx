import { QueryClientProvider, type QueryClient } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'

import { ServicesProvider } from './app/services'
import type { Services } from './app/services-context'
import { AuthProvider } from './auth/AuthProvider'
import { Gate } from './auth/Gate'
import { createSupabaseAuthService } from './auth/supabase-auth'
import { Card, FullPageMessage } from './components/ui'
import { AuthCallbackPage } from './features/auth/AuthCallbackPage'
import { LoginPage } from './features/auth/LoginPage'
import { HomePage } from './features/home/HomePage'
import { OnboardingPage } from './features/onboarding/OnboardingPage'
import { ApiClient } from './lib/api'
import { config, isSupabaseConfigured } from './lib/config'
import { createQueryClient } from './lib/query-client'

/** Everything that needs services. Tests render this with fakes inside a MemoryRouter. */
export function AppProviders({
  services,
  queryClient,
  children,
}: {
  services: Services
  queryClient: QueryClient
  children: ReactNode
}) {
  return (
    <ServicesProvider services={services}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>{children}</AuthProvider>
      </QueryClientProvider>
    </ServicesProvider>
  )
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Gate />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/auth/callback" element={<AuthCallbackPage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

function ConfigMissing() {
  return (
    <FullPageMessage>
      <Card className="max-w-md">
        <h1 className="text-lg font-semibold">BuildPath isn't configured</h1>
        <p className="mt-2 text-slate-600 dark:text-slate-300">
          Copy <code>web/.env.example</code> to <code>web/.env.local</code> and set{' '}
          <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code>, then restart the dev
          server.
        </p>
      </Card>
    </FullPageMessage>
  )
}

export default function App() {
  const [queryClient] = useState(() => createQueryClient())
  const [services] = useState<Services | null>(() => {
    if (!isSupabaseConfigured()) return null
    const auth = createSupabaseAuthService(config.supabaseUrl, config.supabaseAnonKey)
    return { auth, api: new ApiClient(config.apiBaseUrl, () => auth.getAccessToken()) }
  })

  if (!services) return <ConfigMissing />

  return (
    <BrowserRouter>
      <AppProviders services={services} queryClient={queryClient}>
        <AppRoutes />
      </AppProviders>
    </BrowserRouter>
  )
}
