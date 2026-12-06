import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Mail } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { isDemoMode } from '../lib/supabase'
import { ErrorNote } from '../components/ui'

export default function ForgotPasswordPage() {
  const { resetPassword } = useAuth()
  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email address.')
    setBusy(true)
    try {
      await resetPassword(email.trim())
      setSent(true)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send the reset email. Try again in a few minutes.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <img src="/favicon.svg" alt="" className="h-12 w-12" />
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">Forgot your password?</h1>
          <p className="mt-1 text-sm text-slate-500">Enter your email and we'll send you a link to set a new one.</p>
        </div>

        <div className="card p-6">
          {sent ? (
            <div className="space-y-3 text-sm">
              <p className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-emerald-700">
                <Mail className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {isDemoMode
                    ? 'Demo mode: reset emails are sent once Supabase is connected.'
                    : <>If <strong>{email.trim()}</strong> has an account, a reset link is on its way. Check your inbox and spam folder.</>}
                </span>
              </p>
              <p className="text-slate-500">The link opens a page where you choose your new password.</p>
              <button type="button" className="text-sm font-medium text-indigo-600 hover:underline" onClick={() => setSent(false)}>
                Didn't get it? Send again
              </button>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4" noValidate>
              <div>
                <label htmlFor="fp-email" className="label">Email</label>
                <input id="fp-email" type="email" className="input" autoComplete="email" value={email} onChange={(e) => { setEmail(e.target.value); setError(null) }} />
              </div>
              <ErrorNote message={error} />
              <button className="btn-primary w-full" disabled={busy}>{busy ? 'Sending…' : 'Send reset link'}</button>
            </form>
          )}
        </div>

        <p className="mt-6 text-center text-sm">
          <Link to="/sign-in" className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to sign in
          </Link>
        </p>
      </div>
    </div>
  )
}
