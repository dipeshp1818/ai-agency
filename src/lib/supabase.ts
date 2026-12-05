import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/**
 * When Supabase keys are missing the app runs in DEMO MODE:
 * sign-in accepts any email/password and data is kept in this browser only.
 * Add your keys to .env.local (see .env.example) to switch to real auth + database.
 */
export const isDemoMode = !url || !anonKey || url.includes('your-project-id')

export const supabase: SupabaseClient | null = isDemoMode
  ? null
  : createClient(url!, anonKey!, {
      auth: { persistSession: true, autoRefreshToken: true },
    })

export const allowSignup = (import.meta.env.VITE_ALLOW_SIGNUP ?? 'true') !== 'false'
