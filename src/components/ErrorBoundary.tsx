import { Component, type ErrorInfo, type ReactNode } from 'react'

interface State {
  error: Error | null
}

const RELOAD_KEY = 'ai-agency-reloaded-for-new-version'

/** A page can't load because a new version was deployed while the tab was open. */
export function isStaleChunkError(error: unknown) {
  const msg = error instanceof Error ? error.message : String(error)
  return /dynamically imported module|Importing a module script failed|error loading dynamically|Failed to fetch dynamically/i.test(msg)
}

/** Reload once to pick up the new version (guarded so it can never loop). */
export function reloadForNewVersion() {
  try {
    if (sessionStorage.getItem(RELOAD_KEY)) return false
    sessionStorage.setItem(RELOAD_KEY, '1')
  } catch {
    /* storage unavailable */
  }
  window.location.reload()
  return true
}

/**
 * Catches crashes in a page so the whole app doesn't go blank.
 * Shows a friendly message with "Try again" and "Reload" buttons.
 */
export default class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Page crashed:', error, info.componentStack)
    if (isStaleChunkError(error)) reloadForNewVersion()
  }

  render() {
    if (!this.state.error) return this.props.children
    const stale = isStaleChunkError(this.state.error)
    return (
      <div className="card mx-auto mt-10 max-w-lg p-6 text-center">
        <h2 className="text-lg font-semibold">{stale ? 'A new version is available' : 'Something went wrong on this page'}</h2>
        <p className="mt-2 text-sm text-slate-600">
          {stale
            ? 'The app was updated while this tab was open. Reload to continue.'
            : 'Your data is safe. Try again, or reload the page. If it keeps happening, tell your admin what you clicked.'}
        </p>
        {!stale && <p className="mt-3 rounded-lg bg-slate-50 px-3 py-2 text-left font-mono text-xs text-slate-500">{this.state.error.message}</p>}
        <div className="mt-5 flex justify-center gap-2">
          {!stale && (
            <button className="btn-secondary" onClick={() => this.setState({ error: null })}>
              Try again
            </button>
          )}
          <button className="btn-primary" onClick={() => window.location.reload()}>
            Reload page
          </button>
        </div>
      </div>
    )
  }
}
