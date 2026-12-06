/**
 * Turns technical errors from Supabase / the network into messages your team can act on.
 */
export function friendlyError(raw: unknown): string {
  const msg = raw instanceof Error ? raw.message : typeof raw === 'string' ? raw : 'Something went wrong.'
  const m = msg.toLowerCase()

  if (m.includes('invalid login credentials')) return 'Wrong email or password. Try again, or use "Forgot password?".'
  if (m.includes('email not confirmed'))
    return 'Your email is not confirmed yet. Open the confirmation email we sent you (check spam), or resend it below.'
  if (m.includes('user already registered')) return 'An account with this email already exists. Sign in instead, or use "Forgot password?".'
  if (m.includes('rate limit') || m.includes('too many requests') || m.includes('429'))
    return 'Too many attempts or emails in a short time. Please wait a few minutes and try again.'
  if (m.includes('email address not authorized') || m.includes('not authorized'))
    return 'Supabase could not send an email to this address. Ask your admin to set up custom email (SMTP) in Supabase.'
  if (m.includes('password should be') || m.includes('weak password')) return 'Choose a stronger password (at least 8 characters, mix letters and numbers).'
  if (m.includes('row-level security') || m.includes('permission denied'))
    return 'You do not have access to change this. Ask an admin to add your email to the team list.'
  if (m.includes('jwt expired') || m.includes('invalid jwt') || m.includes('not signed in'))
    return 'Your session has expired. Please sign out and sign in again.'
  if (m.includes('failed to fetch') || m.includes('networkerror') || m.includes('load failed'))
    return 'Cannot reach the server. Check your internet connection and try again.'
  if (m.includes('duplicate key')) return 'This already exists. Use a different name or value.'
  if (m.includes('violates foreign key')) return 'This item is linked to something that no longer exists. Refresh the page and try again.'
  if (m.includes('violates check constraint')) return 'One of the values is not allowed. Check the form and try again.'
  return msg
}
