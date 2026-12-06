import { useNavigate } from 'react-router-dom'
import { LogOut, ShieldAlert } from 'lucide-react'
import { useAuth } from '../lib/auth'

/** Signed in, but the email is not on the team list yet. */
export default function NoAccessPage() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()

  return (
    <div className="flex min-h-full items-center justify-center bg-slate-50 px-4 py-12">
      <div className="card w-full max-w-md p-6 text-center">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-xl font-semibold">Waiting for access</h1>
        <p className="mt-2 text-sm text-slate-600">
          You're signed in as <strong>{user?.email}</strong>, but this email isn't on the team list yet.
        </p>
        <p className="mt-2 text-sm text-slate-600">Ask your admin to add you. Then sign out and sign in again.</p>
        <div className="mt-6 flex justify-center gap-2">
          <button className="btn-secondary" onClick={() => window.location.reload()}>
            Check again
          </button>
          <button
            className="btn-primary"
            onClick={async () => {
              await signOut()
              navigate('/sign-in', { replace: true })
            }}
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      </div>
    </div>
  )
}
