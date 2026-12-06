/** Items that go to Trash instead of being deleted. */
export interface SoftDeletable {
  deleted_at?: string | null
  deleted_by?: string | null
}

export type ServiceType =
  | 'web'
  | 'google_ads'
  | 'seo'
  | 'local_seo'
  | 'content'
  | 'meta_ads'
  | 'social_media'
  | 'email'
  | 'cro'

/** Order here = order of the checklist in the project form. Old IDs never change. */
export const SERVICE_LABELS: Record<ServiceType, string> = {
  web: 'Website development',
  google_ads: 'Google Ads',
  seo: 'SEO / AI SEO',
  local_seo: 'Local SEO & Google Business Profile (GMB)',
  content: 'Content writing',
  meta_ads: 'Meta Ads (Facebook & Instagram)',
  social_media: 'Social media management',
  email: 'Email marketing',
  cro: 'Conversion rate optimisation (CRO)',
}

export type AgentMode = 'auto' | 'manual'

/** A data source linked to one project (GA4 property, Search Console site, GMB profile…). */
export interface ProjectConnection extends SoftDeletable {
  id: string
  client_id: string
  project_id: string | null
  location_id: string | null
  connector_id: string
  account_ref: string
  label: string
  notes: string
  status: 'pending' | 'connected' | 'error' | 'disconnected'
  last_synced_at: string | null
  last_error: string | null
  created_at: string
}

export type NewProjectConnection = Pick<ProjectConnection, 'client_id' | 'project_id' | 'location_id' | 'connector_id' | 'account_ref' | 'label' | 'notes'>

export type ClientStatus = 'onboarding' | 'active' | 'paused'

export type ContractType = 'retainer' | 'project' | 'hourly' | 'trial'

export interface Client extends SoftDeletable {
  id: string
  name: string
  industry: string
  website: string
  status: ClientStatus
  created_at: string
  contract_type?: ContractType
  monthly_retainer?: number
  account_manager_email?: string | null
  country?: string
  notes?: string
}

export type PsychologyCategory = 'pain' | 'desire' | 'fear' | 'objection' | 'trust' | 'trigger'

export const PSYCHOLOGY_LABELS: Record<PsychologyCategory, { label: string; hint: string; style: string }> = {
  pain: { label: 'Pain point', hint: 'What problem hurts them today?', style: 'bg-red-50 text-red-700 border-red-200' },
  desire: { label: 'Desire', hint: 'What outcome do they really want?', style: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  fear: { label: 'Fear', hint: 'What worries them about buying?', style: 'bg-orange-50 text-orange-700 border-orange-200' },
  objection: { label: 'Objection', hint: 'Why might they say no?', style: 'bg-amber-50 text-amber-800 border-amber-200' },
  trust: { label: 'Trust signal', hint: 'What makes them believe you?', style: 'bg-sky-50 text-sky-700 border-sky-200' },
  trigger: { label: 'Buying trigger', hint: 'What makes them act now?', style: 'bg-violet-50 text-violet-700 border-violet-200' },
}

export interface PsychologyPoint {
  id: string
  category: PsychologyCategory
  text: string
  /** Where it came from: reviews, calls, search queries, assumption… */
  source: string
}

export type ProjectStatus = 'active' | 'paused' | 'completed'

export interface Project extends SoftDeletable {
  id: string
  client_id: string
  name: string
  services: ServiceType[]
  goal: string
  monthly_budget: number
  status: ProjectStatus
  start_date: string | null
  kpi: string
  target_audience: string
  target_location_ids: string[]
  agent_ids: string[]
  agent_mode: AgentMode
  psychology: PsychologyPoint[]
  created_at: string
}

/** An agent your team created from the dashboard (stored in the database). */
export interface CustomAgent extends SoftDeletable {
  id: string
  display_name: string
  role_title: string
  department: string
  reports_to: string | null
  description: string
  autonomy: 1 | 2 | 3 | 4
  created_at: string
}

export interface Location extends SoftDeletable {
  id: string
  client_id: string
  city: string
  region: string
  gbp_profile: string
  created_at: string
}

export type TaskRisk = 'low' | 'medium' | 'high'
export type TaskStatus = 'pending' | 'approved' | 'rejected' | 'done'

export interface AgentTask {
  id: string
  client_id: string | null
  agent_id: string
  title: string
  detail: string
  risk: TaskRisk
  status: TaskStatus
  created_at: string
  decided_at: string | null
  decided_by: string | null
}

export interface ActivityItem {
  id: string
  actor: string
  action: string
  created_at: string
}

export type NewClient = Pick<Client, 'name' | 'industry' | 'website' | 'status'>
export type ProjectInput = Omit<Project, 'id' | 'created_at'>
export type NewCustomAgent = Omit<CustomAgent, 'created_at'>
export type NewLocation = Pick<Location, 'client_id' | 'city' | 'region' | 'gbp_profile'>
export type NewTask = Pick<AgentTask, 'client_id' | 'agent_id' | 'title' | 'detail' | 'risk'>
