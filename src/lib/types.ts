export type ServiceType = 'google_ads' | 'seo' | 'content' | 'meta_ads' | 'web'

export const SERVICE_LABELS: Record<ServiceType, string> = {
  google_ads: 'Google Ads',
  seo: 'AI SEO',
  content: 'Content',
  meta_ads: 'Meta Ads',
  web: 'Website',
}

export type ClientStatus = 'onboarding' | 'active' | 'paused'

export interface Client {
  id: string
  name: string
  industry: string
  website: string
  status: ClientStatus
  created_at: string
}

export interface Project {
  id: string
  client_id: string
  name: string
  services: ServiceType[]
  goal: string
  monthly_budget: number
  status: 'active' | 'paused' | 'completed'
  created_at: string
}

export interface Location {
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
export type NewProject = Pick<Project, 'client_id' | 'name' | 'services' | 'goal' | 'monthly_budget'>
export type NewLocation = Pick<Location, 'client_id' | 'city' | 'region' | 'gbp_profile'>
export type NewTask = Pick<AgentTask, 'client_id' | 'agent_id' | 'title' | 'detail' | 'risk'>
