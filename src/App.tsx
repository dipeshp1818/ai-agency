import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { AuthProvider, useAuth } from './lib/auth'
import { PreferencesProvider } from './lib/preferences'
import { AgentsProvider } from './lib/agents'
import { MODULES } from './modules/registry'
import Layout from './components/Layout'
import AuthPage from './pages/AuthPage'
import { Spinner } from './components/ui'

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const location = useLocation()
  if (loading) return <div className="flex h-full items-center justify-center"><Spinner label="Checking your session…" /></div>
  if (!user) return <Navigate to="/sign-in" replace state={{ from: location.pathname }} />
  return <>{children}</>
}

function RedirectIfSignedIn({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  if (loading) return null
  if (user) return <Navigate to="/" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <AuthProvider>
      <PreferencesProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/sign-in" element={<RedirectIfSignedIn><AuthPage mode="sign-in" /></RedirectIfSignedIn>} />
            <Route path="/sign-up" element={<RedirectIfSignedIn><AuthPage mode="sign-up" /></RedirectIfSignedIn>} />
            <Route
              element={
                <RequireAuth>
                  <AgentsProvider>
                    <Layout />
                  </AgentsProvider>
                </RequireAuth>
              }
            >
              {MODULES.filter((m) => m.enabled).map((m) => (
                <Route key={m.id} path={m.path} element={<m.component />} />
              ))}
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </PreferencesProvider>
    </AuthProvider>
  )
}
