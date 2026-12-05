import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { isDemoMode, supabase } from './supabase'

export interface AppUser {
  id: string
  email: string
  fullName: string
}

interface AuthContextValue {
  user: AppUser | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string, fullName: string) => Promise<{ needsConfirmation: boolean }>
  signOut: () => Promise<void>
  resetPassword: (email: string) => Promise<void>
  /** true after the user opens the link in a password-reset email */
  recovering: boolean
  updatePassword: (password: string) => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)
const DEMO_KEY = 'ai-agency-demo-user'

function readDemoUser(): AppUser | null {
  try {
    const raw = localStorage.getItem(DEMO_KEY)
    return raw ? (JSON.parse(raw) as AppUser) : null
  } catch {
    return null
  }
}

function nameFromEmail(email: string) {
  const base = email.split('@')[0] ?? 'Team member'
  return base.charAt(0).toUpperCase() + base.slice(1)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null)
  const [loading, setLoading] = useState(true)
  const [recovering, setRecovering] = useState(
    () => typeof window !== 'undefined' && window.location.hash.includes('type=recovery'),
  )

  useEffect(() => {
    if (isDemoMode || !supabase) {
      setUser(readDemoUser())
      setLoading(false)
      return
    }

    const toAppUser = (u: { id: string; email?: string; user_metadata?: Record<string, unknown> } | null) =>
      u
        ? {
            id: u.id,
            email: u.email ?? '',
            fullName: (u.user_metadata?.full_name as string) || nameFromEmail(u.email ?? ''),
          }
        : null

    supabase.auth.getSession().then(({ data }) => {
      setUser(toAppUser(data.session?.user ?? null))
      setLoading(false)
    })

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setRecovering(true)
      setUser(toAppUser(session?.user ?? null))
    })
    return () => sub.subscription.unsubscribe()
  }, [])

  const value: AuthContextValue = {
    user,
    loading,
    recovering,

    async updatePassword(password) {
      if (password.length < 8) throw new Error('Password must be at least 8 characters.')
      if (isDemoMode || !supabase) {
        setRecovering(false)
        return
      }
      const { error } = await supabase.auth.updateUser({ password })
      if (error) throw new Error(error.message)
      setRecovering(false)
    },

    async signIn(email, password) {
      if (!email || !password) throw new Error('Enter your email and password.')
      if (isDemoMode || !supabase) {
        const demo = { id: 'demo-user', email, fullName: nameFromEmail(email) }
        localStorage.setItem(DEMO_KEY, JSON.stringify(demo))
        setUser(demo)
        return
      }
      const { error } = await supabase.auth.signInWithPassword({ email, password })
      if (error) throw new Error(error.message)
    },

    async signUp(email, password, fullName) {
      if (password.length < 8) throw new Error('Password must be at least 8 characters.')
      if (isDemoMode || !supabase) {
        const demo = { id: 'demo-user', email, fullName: fullName || nameFromEmail(email) }
        localStorage.setItem(DEMO_KEY, JSON.stringify(demo))
        setUser(demo)
        return { needsConfirmation: false }
      }
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName }, emailRedirectTo: window.location.origin },
      })
      if (error) throw new Error(error.message)
      return { needsConfirmation: !data.session }
    },

    async signOut() {
      if (isDemoMode || !supabase) {
        localStorage.removeItem(DEMO_KEY)
        setUser(null)
        return
      }
      await supabase.auth.signOut()
      setUser(null)
    },

    async resetPassword(email) {
      if (!email) throw new Error('Enter your email first.')
      if (isDemoMode || !supabase) return
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      })
      if (error) throw new Error(error.message)
    },
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
