import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../lib/auth'
import { allowSignup, isDemoMode } from '../lib/supabase'
import { ErrorNote } from '../components/ui'

export default function AuthPage({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const { signIn, signUp, resendConfirmation } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [info, setInfo] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const isSignUp = mode === 'sign-up'
  const signupBlocked = isSignUp && !allowSignup

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setInfo(null)
    if (!email.trim() || !password) {
      setError('Enter your email and password.')
      return
    }
    setBusy(true)
    try {
      if (isSignUp) {
        const { needsConfirmation } = await signUp(email.trim(), password, fullName.trim())
        if (needsConfirmation) {
          setInfo('Account created. Check your email to confirm it, then sign in.')
          return
        }
      } else {
        await signIn(email.trim(), password)
      }
      navigate(from, { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="flex min-h-full items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center text-center">
          <img src="/favicon.svg" alt="" className="h-12 w-12" />
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">AI Agency</h1>
          <p className="mt-1 text-sm text-slate-500">{isSignUp ? 'Create your team account' : 'Sign in to your agent command center'}</p>
        </div>

        <div className="card p-6">
          {signupBlocked ? (
            <p className="text-sm text-slate-600">
              New sign-ups are turned off. Ask your admin to invite you, then{' '}
              <Link to="/sign-in" className="font-medium text-indigo-600 hover:underline">sign in</Link>.
            </p>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4" noValidate>
              {isSignUp && (
                <div>
                  <label htmlFor="fullName" className="label">Full name</label>
                  <input id="fullName" className="input" value={fullName} onChange={(e) => setFullName(e.target.value)} autoComplete="name" />
                </div>
              )}
              <div>
                <label htmlFor="email" className="label">Email</label>
                <input id="email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="password" className="label">Password</label>
                </div>
                <input
                  id="password"
                  type="password"
                  className="input"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={isSignUp ? 'new-password' : 'current-password'}
                  required
                />
                {isSignUp && <p className="mt-1 text-xs text-slate-500">At least 8 characters.</p>}
              </div>

              <ErrorNote message={error} />
              {error?.includes('not confirmed') && (
                <button
                  type="button"
                  className="text-sm font-medium text-indigo-600 hover:underline"
                  onClick={async () => {
                    try {
                      await resendConfirmation(email.trim())
                      setError(null)
                      setInfo('Confirmation email sent again. Check your inbox and spam folder.')
                    } catch (err) {
                      setError(err instanceof Error ? err.message : 'Could not resend the email.')
                    }
                  }}
                >
                  Resend confirmation email
                </button>
              )}
              {info && <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{info}</p>}

              <button type="submit" className="btn-primary w-full" disabled={busy}>
                {busy ? 'Please wait…' : isSignUp ? 'Create account' : 'Sign in'}
              </button>
              {!isSignUp && (
                <Link to="/forgot-password" className="btn-secondary w-full">
                  Forgot password?
                </Link>
              )}
            </form>
          )}
        </div>

        {allowSignup && (
          <p className="mt-6 text-center text-sm text-slate-500">
            {isSignUp ? (
              <>Already have an account? <Link to="/sign-in" className="font-medium text-indigo-600 hover:underline">Sign in</Link></>
            ) : (
              <>New team member? <Link to="/sign-up" className="font-medium text-indigo-600 hover:underline">Create an account</Link></>
            )}
          </p>
        )}

        {isDemoMode && (
          <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-center text-xs text-amber-800">
            Demo mode: any email and password will sign you in. Connect Supabase for real accounts.
          </p>
        )}
      </div>
    </div>
  )
}
