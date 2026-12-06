import { createContext, useContext, useState, type ReactNode } from 'react'

export type Theme = 'dark' | 'light'

interface Preferences {
  useNicknames: boolean
  setUseNicknames: (v: boolean) => void
  theme: Theme
  setTheme: (t: Theme) => void
}

const PrefContext = createContext<Preferences | null>(null)
const KEY = 'ai-agency-use-nicknames'
const THEME_KEY = 'ai-agency-theme'

function applyTheme(t: Theme) {
  document.documentElement.classList.toggle('dark', t === 'dark')
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [useNicknames, setState] = useState(() => {
    try {
      return localStorage.getItem(KEY) !== 'false'
    } catch {
      return true
    }
  })
  const setUseNicknames = (v: boolean) => {
    setState(v)
    try {
      localStorage.setItem(KEY, String(v))
    } catch {
      /* storage unavailable */
    }
  }
  const [theme, setThemeState] = useState<Theme>(() => {
    try {
      return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark'
    } catch {
      return 'dark'
    }
  })
  const setTheme = (t: Theme) => {
    setThemeState(t)
    applyTheme(t)
    try {
      localStorage.setItem(THEME_KEY, t)
    } catch {
      /* storage unavailable */
    }
  }
  return <PrefContext.Provider value={{ useNicknames, setUseNicknames, theme, setTheme }}>{children}</PrefContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePreferences() {
  const ctx = useContext(PrefContext)
  if (!ctx) throw new Error('usePreferences must be used inside PreferencesProvider')
  return ctx
}
