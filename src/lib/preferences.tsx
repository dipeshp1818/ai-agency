import { createContext, useContext, useState, type ReactNode } from 'react'

interface Preferences {
  useNicknames: boolean
  setUseNicknames: (v: boolean) => void
}

const PrefContext = createContext<Preferences | null>(null)
const KEY = 'ai-agency-use-nicknames'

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
  return <PrefContext.Provider value={{ useNicknames, setUseNicknames }}>{children}</PrefContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function usePreferences() {
  const ctx = useContext(PrefContext)
  if (!ctx) throw new Error('usePreferences must be used inside PreferencesProvider')
  return ctx
}
