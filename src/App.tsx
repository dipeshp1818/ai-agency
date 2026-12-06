import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { AuthProvider, useAuth } from './lib/auth'
import { PreferencesProvider } from './lib/preferences'
import { AgentsProvider } from './lib/agents'
import { MODULES } from './modules/registry'
import Layout from './components/Layout'
import AuthPage from './pages/AuthPage'
import ResetPasswordPage from './pages/ResetPasswordPage'
import ForgotPasswordPage from './pages/ForgotPasswordPage'
import NoAccessPage from './pages/NoAccessPage'
import ErrorBoundary from './components/ErrorBoundary'
import { Spinner } from './components/ui'

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading, recovering, isTeamMember } = useAuth()
  const location = useLocation()
  if (loading) return <div className="flex h-full items-center justify-center"><Spinner label="Checking your session…" /></div>
  if (!user) return <Navigate to="/sign-in" replace state={{ from: location.pathname }} />
  if (recovering) return <Navigate to="/reset-password" replace />
  if (isTeamMember === null) return <div className="flex h-full items-center justify-center"><Spinner label="Checking your access…" /></div>
  if (isTeamMember === false) return <NoAccessPage />
  return <>{children}</>
}

function RedirectIfSignedIn({ children }: { children: ReactNode }) {
  const { user, loading, recovering } = useAuth()
  if (loading) return null
  // Opened a password-reset link: go straight to "set a new password".
  if (recovering) return <Navigate to="/reset-password" replace />
  if (user) return <Navigate to="/" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <ErrorBoundary>
    <AuthProvider>
      <PreferencesProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/sign-in" element={<RedirectIfSignedIn><AuthPage mode="sign-in" /></RedirectIfSignedIn>} />
            <Route path="/sign-up" element={<RedirectIfSignedIn><AuthPage mode="sign-up" /></RedirectIfSignedIn>} />
            <Route path="/forgot-password" element={<RedirectIfSignedIn><ForgotPasswordPage /></RedirectIfSignedIn>} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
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
    </ErrorBoundary>
  )
}
