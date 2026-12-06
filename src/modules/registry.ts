/**
 * MODULE REGISTRY
 * Every page in the app is a module. The sidebar and routes are built from this list.
 * To add a feature: create src/modules/<name>/<Name>Page.tsx and add one entry below.
 */
import { lazy, type ComponentType, type LazyExoticComponent } from 'react'
import {
  BarChart3,
  BookOpen,
  Bot,
  CalendarClock,
  CheckCircle2,
  CheckSquare,
  Flag,
  LayoutDashboard,
  Plug,
  SearchCheck,
  Target,
  Settings,
  Timer,
  Trash2,
  Trophy,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react'

export type ModuleGroup = 'Navigation' | 'AI team' | 'System'

export interface AppModule {
  id: string
  path: string
  label: string
  icon: LucideIcon
  component: LazyExoticComponent<ComponentType>
  enabled: boolean
  group: ModuleGroup
  /** Routed but not shown in the sidebar (e.g. detail pages). */
  hidden?: boolean
  /** Which live count to show next to the menu item. */
  badge?: 'flags' | 'approvals'
}

export const MODULES: AppModule[] = [
  { id: 'dashboard', path: '/', label: 'Dashboard', icon: LayoutDashboard, component: lazy(() => import('./dashboard/DashboardPage')), enabled: true, group: 'Navigation' },
  { id: 'clients', path: '/clients', label: 'Clients', icon: Users, component: lazy(() => import('./clients/ClientsPage')), enabled: true, group: 'Navigation' },
  { id: 'client-detail', path: '/clients/:id', label: 'Client', icon: Users, component: lazy(() => import('./clients/ClientDetailPage')), enabled: true, group: 'Navigation', hidden: true },
  { id: 'tasks', path: '/tasks', label: 'Tasks', icon: CheckSquare, component: lazy(() => import('./workspace/TasksPage')), enabled: true, group: 'Navigation' },
  { id: 'team', path: '/team', label: 'Team', icon: UserCog, component: lazy(() => import('./workspace/TeamPage')), enabled: true, group: 'Navigation' },
  { id: 'attendance', path: '/attendance', label: 'Attendance', icon: CalendarClock, component: lazy(() => import('./workspace/AttendancePage')), enabled: true, group: 'Navigation' },
  { id: 'timesheet', path: '/timesheet', label: 'Timesheet', icon: Timer, component: lazy(() => import('./workspace/TimesheetPage')), enabled: true, group: 'Navigation' },
  { id: 'leaderboard', path: '/leaderboard', label: 'Leaderboard', icon: Trophy, component: lazy(() => import('./workspace/LeaderboardPage')), enabled: true, group: 'Navigation' },
  { id: 'flags', path: '/flags', label: 'Flags', icon: Flag, component: lazy(() => import('./workspace/FlagsPage')), enabled: true, group: 'Navigation', badge: 'flags' },
  { id: 'reports', path: '/reports', label: 'Reports', icon: BarChart3, component: lazy(() => import('./workspace/ReportsPage')), enabled: true, group: 'Navigation' },
  { id: 'seo', path: '/seo', label: 'SEO', icon: SearchCheck, component: lazy(() => import('./workspace/SeoPage')), enabled: true, group: 'Navigation' },

  { id: 'agents', path: '/agents', label: 'Agents', icon: Bot, component: lazy(() => import('./agents/AgentsPage')), enabled: true, group: 'AI team' },
  { id: 'agent-kpis', path: '/agent-kpis', label: 'Agent KPIs', icon: Target, component: lazy(() => import('./agents/AgentKpisPage')), enabled: true, group: 'AI team' },
  { id: 'approvals', path: '/approvals', label: 'Approvals', icon: CheckCircle2, component: lazy(() => import('./approvals/ApprovalsPage')), enabled: true, group: 'AI team', badge: 'approvals' },
  { id: 'skills', path: '/skills', label: 'Skills', icon: BookOpen, component: lazy(() => import('./skills/SkillsPage')), enabled: true, group: 'AI team' },
  { id: 'connectors', path: '/connectors', label: 'Connectors', icon: Plug, component: lazy(() => import('./connectors/ConnectorsPage')), enabled: true, group: 'AI team' },

  { id: 'trash', path: '/trash', label: 'Trash', icon: Trash2, component: lazy(() => import('./trash/TrashPage')), enabled: true, group: 'System' },
  { id: 'settings', path: '/settings', label: 'Settings', icon: Settings, component: lazy(() => import('./settings/SettingsPage')), enabled: true, group: 'System' },
]
