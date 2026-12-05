import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { ErrorNote, Spinner } from '../components/ui'

/**
 * Opened from the "Reset password" email.
 * Supabase signs the user in with a one-time recovery session; here they choose a new password.
 */
export default function ResetPasswordPage() {
  const { user, loading, updatePassword } = useAuth()
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (password.length < 8) return setError('Password must be at least 8 characters.')
    if (password !== confirm) return setError('The two passwords do not match.')
    setBusy(true)
    try {
      await updatePassword(password)
      setDone(true)
      setTimeout(() => navigate('/', { replace: true }), 1500)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the password.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <img src="/favicon.svg" alt="" className="h-12 w-12" />
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">Set a new password</h1>
          {user && <p className="mt-1 text-sm text-slate-500">for {user.email}</p>}
        </div>

        <div className="card p-6">
          {loading ? (
            <Spinner label="Checking your reset link…" />
          ) : !user ? (
            <div className="space-y-3 text-sm text-slate-600">
              <p>This reset link has expired or was already used.</p>
              <p>
                Go to <Link to="/sign-in" className="font-medium text-indigo-600 hover:underline">sign in</Link>, enter your email and click
                <span className="font-medium"> Forgot password?</span> to get a new link.
              </p>
            </div>
          ) : done ? (
            <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
              Password updated. Taking you to your dashboard…
            </p>
          ) : (
            <form onSubmit={submit} className="space-y-4" noValidate>
              <div>
                <label htmlFor="new-password" className="label">New password</label>
                <input id="new-password" type="password" className="input" autoComplete="new-password" value={password} onChange={(e) => { setPassword(e.target.value); setError(null) }} />
                <p className="mt-1 text-xs text-slate-500">At least 8 characters.</p>
              </div>
              <div>
                <label htmlFor="confirm-password" className="label">Confirm new password</label>
                <input id="confirm-password" type="password" className="input" autoComplete="new-password" value={confirm} onChange={(e) => { setConfirm(e.target.value); setError(null) }} />
              </div>
              <ErrorNote message={error} />
              <button className="btn-primary w-full" disabled={busy}>{busy ? 'Saving…' : 'Save new password'}</button>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
