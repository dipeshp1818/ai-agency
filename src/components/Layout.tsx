import { Suspense, useEffect, useState } from 'react'
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { LogOut, Menu, Moon, Sun, X } from 'lucide-react'
import { MODULES, type ModuleGroup } from '../modules/registry'
import { usePreferences } from '../lib/preferences'
import { agencyFlags, loadWorkspace } from '../lib/insights'
import { useAuth } from '../lib/auth'
import { isDemoMode } from '../lib/supabase'
import { Spinner } from './ui'
import { initials } from '../lib/format'
import ErrorBoundary from './ErrorBoundary'

export default function Layout() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const { theme, setTheme } = usePreferences()
  const [counts, setCounts] = useState<{ flags: number; approvals: number }>({ flags: 0, approvals: 0 })

  // Live counts for the sidebar (refreshed when you change page, at most once a minute).
  useEffect(() => {
    let cancelled = false
    const last = Number(sessionStorage.getItem('ai-agency-counts-at') ?? 0)
    if (Date.now() - last < 60000 && counts.flags + counts.approvals > 0) return
    loadWorkspace()
      .then((ws) => {
        if (cancelled) return
        sessionStorage.setItem('ai-agency-counts-at', String(Date.now()))
        setCounts({ flags: agencyFlags(ws).length, approvals: ws.approvals.filter((a) => a.status === 'pending').length })
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname])

  const handleSignOut = async () => {
    await signOut()
    navigate('/sign-in', { replace: true })
  }

  const groups: ModuleGroup[] = ['Navigation', 'AI team', 'System']
  const nav = (
    <nav className="flex flex-1 flex-col gap-4 overflow-y-auto px-3 pb-3">
      {groups.map((g) => (
        <div key={g}>
          <p className="mb-1 px-3 text-[11px] font-medium uppercase tracking-wider text-slate-500">{g}</p>
          <div className="flex flex-col gap-0.5">
            {MODULES.filter((m) => m.enabled && !m.hidden && m.group === g).map((m) => {
              const badge = m.badge ? counts[m.badge] : 0
              return (
                <NavLink
                  key={m.id}
                  to={m.path}
                  end={m.path === '/'}
                  onClick={() => setOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-3 rounded-lg border-l-2 px-3 py-2 text-sm font-medium transition ${
                      isActive ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`
                  }
                >
                  <m.icon className="h-4 w-4" aria-hidden="true" />
                  <span className="flex-1">{m.label}</span>
                  {badge > 0 && (
                    <span className={`badge ${m.badge === 'flags' ? 'bg-red-50 text-red-700' : 'bg-indigo-50 text-indigo-700'}`}>{badge}</span>
                  )}
                </NavLink>
              )
            })}
          </div>
        </div>
      ))}
    </nav>
  )

  const brand = (
    <div className="flex items-center gap-2.5 px-6 py-5">
      <img src="/favicon.svg" alt="" className="h-8 w-8" />
      <div>
        <p className="text-sm font-semibold text-slate-900">AI Agency</p>
        <p className="text-xs text-slate-500">Agent command center</p>
      </div>
    </div>
  )

  const userBox = user && (
    <div className="border-t border-slate-200 p-3">
      <div className="flex items-center gap-3 rounded-lg px-2 py-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-xs font-semibold text-indigo-700">
          {initials(user.fullName)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-slate-900">{user.fullName}</p>
          <p className="truncate text-xs text-slate-500">{user.email}</p>
        </div>
      </div>
      <div className="mt-2 flex gap-2">
        <button
          onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          className="btn-secondary px-3"
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
        <button onClick={handleSignOut} className="btn-secondary flex-1">
          <LogOut className="h-4 w-4" aria-hidden="true" />
          Sign out
        </button>
      </div>
    </div>
  )

  return (
    <div className="flex h-full">
      {/* Desktop sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        {brand}
        {nav}
        {userBox}
      </aside>

      {/* Mobile sidebar */}
      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40" onClick={() => setOpen(false)} />
          <aside className="relative flex h-full w-64 flex-col bg-white">
            <button className="absolute right-3 top-5 p-1 text-slate-500" onClick={() => setOpen(false)} aria-label="Close menu">
              <X className="h-5 w-5" />
            </button>
            {brand}
            {nav}
            {userBox}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <button onClick={() => setOpen(true)} className="p-1 text-slate-600" aria-label="Open menu">
            <Menu className="h-5 w-5" />
          </button>
          <p className="text-sm font-semibold">AI Agency</p>
        </header>

        {isDemoMode && (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-xs text-amber-800 lg:px-8">
            Demo mode: data is saved in this browser only. Add your Supabase keys (see README) for real sign-in and a shared database.
          </div>
        )}

        <main className="flex-1 overflow-y-auto px-4 py-6 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-7xl">
            <ErrorBoundary key={location.pathname}>
              <Suspense fallback={<Spinner />}>
                <Outlet />
              </Suspense>
            </ErrorBoundary>
          </div>
        </main>
      </div>
    </div>
  )
}
