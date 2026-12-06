import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LogOut, RotateCcw } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { usePreferences } from '../../lib/preferences'
import { isDemoMode, supabase } from '../../lib/supabase'
import { resetDemoData } from '../../lib/data'
import { friendlyError } from '../../lib/errors'
import { ErrorNote, PageHeader } from '../../components/ui'

export default function SettingsPage() {
  const { user, signOut } = useAuth()
  const { useNicknames, setUseNicknames, theme, setTheme } = usePreferences()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const changePassword = async () => {
    setMsg(null)
    setError(null)
    if (password.length < 8) return setError('Password must be at least 8 characters.')
    if (isDemoMode || !supabase) return setMsg('Demo mode: password changes work once Supabase is connected.')
    const { error } = await supabase.auth.updateUser({ password })
    if (error) return setError(friendlyError(error.message))
    setPassword('')
    setMsg('Password updated.')
  }

  return (
    <>
      <PageHeader title="Settings" />
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="font-semibold">Your account</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <div className="flex gap-2"><dt className="w-20 text-slate-500">Name</dt><dd>{user?.fullName}</dd></div>
            <div className="flex gap-2"><dt className="w-20 text-slate-500">Email</dt><dd>{user?.email}</dd></div>
          </dl>
          <div className="mt-5">
            <label className="label" htmlFor="new-pw">New password</label>
            <div className="flex gap-2">
              <input id="new-pw" type="password" className="input" value={password} onChange={(e) => { setPassword(e.target.value); setError(null) }} autoComplete="new-password" />
              <button className="btn-secondary shrink-0" onClick={changePassword}>Update</button>
            </div>
            <div className="mt-2"><ErrorNote message={error} /></div>
            {msg && <p className="mt-2 text-sm text-emerald-700">{msg}</p>}
          </div>
          <button
            className="btn-danger mt-6"
            onClick={async () => { await signOut(); navigate('/sign-in', { replace: true }) }}
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </section>

        <section className="card p-5">
          <h2 className="font-semibold">Display</h2>
          <div className="mt-3 flex gap-2" role="radiogroup" aria-label="Theme">
            {(['dark', 'light'] as const).map((t) => (
              <button key={t} role="radio" aria-checked={theme === t} className={theme === t ? 'btn-primary' : 'btn-secondary'} onClick={() => setTheme(t)}>
                {t === 'dark' ? 'Dark' : 'Light'}
              </button>
            ))}
          </div>
          <label className="mt-3 flex items-start gap-3 text-sm">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-indigo-600" checked={useNicknames} onChange={(e) => setUseNicknames(e.target.checked)} />
            <span>
              <span className="font-medium">Show agent nicknames</span>
              <span className="block text-slate-500">Turn off before screen-sharing with clients to show neutral role names instead.</span>
            </span>
          </label>

          <h2 className="mt-8 font-semibold">Connection</h2>
          <p className="mt-2 text-sm text-slate-600">
            {isDemoMode ? 'Demo mode. Data lives in this browser only.' : 'Connected to Supabase. Data is shared with your team.'}
          </p>
          {isDemoMode && (
            <button
              className="btn-secondary mt-3"
              onClick={() => { if (window.confirm('Reset demo data to the sample clients?')) { resetDemoData(); window.location.reload() } }}
            >
              <RotateCcw className="h-4 w-4" /> Reset demo data
            </button>
          )}
        </section>
      </div>
    </>
  )
}
