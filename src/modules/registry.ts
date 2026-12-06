/**
 * MODULE REGISTRY
 * Every page in the app is a module. The sidebar and routes are built from this list.
 * To add a feature: create src/modules/<name>/<Name>Page.tsx and add one entry below.
 */
import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import {
  Bot,
  BookOpen,
  Building2,
  CheckCircle2,
  LayoutDashboard,
  Plug,
  Settings,
  Trash2,
  type LucideIcon,
} from 'lucide-react'

export interface AppModule {
  id: string
  path: string
  label: string
  icon: LucideIcon
  component: LazyExoticComponent<ComponentType>
  enabled: boolean
}

export const MODULES: AppModule[] = [
  {
    id: 'dashboard',
    path: '/',
    label: 'Dashboard',
    icon: LayoutDashboard,
    component: lazy(() => import('./dashboard/DashboardPage')),
    enabled: true,
  },
  {
    id: 'clients',
    path: '/clients',
    label: 'Clients',
    icon: Building2,
    component: lazy(() => import('./clients/ClientsPage')),
    enabled: true,
  },
  {
    id: 'agents',
    path: '/agents',
    label: 'Agents',
    icon: Bot,
    component: lazy(() => import('./agents/AgentsPage')),
    enabled: true,
  },
  {
    id: 'approvals',
    path: '/approvals',
    label: 'Approvals',
    icon: CheckCircle2,
    component: lazy(() => import('./approvals/ApprovalsPage')),
    enabled: true,
  },
  {
    id: 'skills',
    path: '/skills',
    label: 'Skills',
    icon: BookOpen,
    component: lazy(() => import('./skills/SkillsPage')),
    enabled: true,
  },
  {
    id: 'connectors',
    path: '/connectors',
    label: 'Connectors',
    icon: Plug,
    component: lazy(() => import('./connectors/ConnectorsPage')),
    enabled: true,
  },
  {
    id: 'trash',
    path: '/trash',
    label: 'Trash',
    icon: Trash2,
    component: lazy(() => import('./trash/TrashPage')),
    enabled: true,
  },
  {
    id: 'settings',
    path: '/settings',
    label: 'Settings',
    icon: Settings,
    component: lazy(() => import('./settings/SettingsPage')),
    enabled: true,
  },
]
