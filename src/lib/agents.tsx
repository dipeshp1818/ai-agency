import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { AGENTS, type AgentDefinition, type Department } from '../config/agents'
import { api } from './data'
import { usePreferences } from './preferences'
import type { CustomAgent, NewCustomAgent } from './types'

/**
 * All agents = built-in team (src/config/agents.ts) + agents your team adds in the dashboard.
 */
interface AgentsContextValue {
  agents: AgentDefinition[]
  getAgent: (id: string) => AgentDefinition | undefined
  nameOf: (id: string) => string
  addAgent: (a: Omit<NewCustomAgent, 'id'>) => Promise<AgentDefinition>
  removeAgent: (id: string) => Promise<void>
  loading: boolean
}

const AgentsContext = createContext<AgentsContextValue | null>(null)

const toDefinition = (c: CustomAgent): AgentDefinition => ({
  id: c.id,
  displayName: c.display_name,
  roleTitle: c.role_title,
  department: (c.department as Department) ?? 'shared',
  reportsTo: c.reports_to,
  description: c.description,
  autonomy: c.autonomy,
  skills: [],
  connectors: [],
  status: 'active',
  custom: true,
})

const slug = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 30) || 'agent'

export function AgentsProvider({ children }: { children: ReactNode }) {
  const { useNicknames } = usePreferences()
  const [custom, setCustom] = useState<AgentDefinition[]>([])
  const [loading, setLoading] = useState(true)

  const load = useCallback(async () => {
    try {
      const rows = await api.customAgents.list()
      setCustom(rows.map(toDefinition))
    } catch {
      // table may not exist yet (migration not run) – fall back to built-in team only
      setCustom([])
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  const value = useMemo<AgentsContextValue>(() => {
    const agents = [...AGENTS, ...custom]
    const getAgent = (id: string) => agents.find((a) => a.id === id)
    return {
      agents,
      getAgent,
      nameOf: (id) => {
        const a = getAgent(id)
        if (!a) return id
        return useNicknames ? a.displayName : a.roleTitle
      },
      async addAgent(input) {
        const id = `custom-${slug(input.role_title || input.display_name)}-${Math.random().toString(36).slice(2, 6)}`
        const row = await api.customAgents.create({ ...input, id })
        const def = toDefinition(row)
        setCustom((cur) => [...cur, def])
        return def
      },
      async removeAgent(id) {
        await api.customAgents.remove(id)
        setCustom((cur) => cur.filter((a) => a.id !== id))
      },
      loading,
    }
  }, [custom, useNicknames, loading])

  return <AgentsContext.Provider value={value}>{children}</AgentsContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAgents() {
  const ctx = useContext(AgentsContext)
  if (!ctx) throw new Error('useAgents must be used inside AgentsProvider')
  return ctx
}
