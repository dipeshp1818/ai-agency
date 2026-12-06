/**
 * AGENT REGISTRY
 * ---------------------------------------------------------------
 * Every agent has:
 *  - id:          fixed technical name (used in code, database, logs). Never change it.
 *  - displayName: internal nickname shown to your team (rename any time).
 *  - roleTitle:   neutral role name. Use this in anything clients can see.
 *
 * To add a new agent: copy one entry, give it a new id, set reportsTo,
 * and list the skills (folders in /skills) and connectors it may use.
 */

export type Department = 'leadership' | 'google-ads' | 'ai-seo' | 'content' | 'shared' | 'future'

/** 1 read only · 2 suggest · 3 act with approval · 4 act within limits */
export type AutonomyLevel = 1 | 2 | 3 | 4

export interface AgentDefinition {
  id: string
  displayName: string
  roleTitle: string
  department: Department
  reportsTo: string | null
  description: string
  autonomy: AutonomyLevel
  skills: string[]
  connectors: string[]
  status: 'active' | 'planned'
  /** true for agents created in the dashboard */
  custom?: boolean
}

export const DEPARTMENTS: Record<Department, { label: string; theme: string; color: string }> = {
  leadership: { label: 'Leadership', theme: 'S.H.I.E.L.D.', color: 'indigo' },
  'google-ads': { label: 'Google Ads', theme: 'Stark tech', color: 'red' },
  'ai-seo': { label: 'AI SEO', theme: 'Mystic arts', color: 'violet' },
  content: { label: 'Content', theme: 'Asgard', color: 'amber' },
  shared: { label: 'Shared services', theme: 'Avengers HQ', color: 'teal' },
  future: { label: 'Future departments', theme: 'Recruits', color: 'slate' },
}

export const AUTONOMY_LABELS: Record<AutonomyLevel, string> = {
  1: 'Read only',
  2: 'Suggest',
  3: 'Act with approval',
  4: 'Act within limits',
}

export const AGENTS: AgentDefinition[] = [
  // Leadership
  {
    id: 'agency-orchestrator',
    displayName: 'Nick Fury',
    roleTitle: 'Agency orchestrator',
    department: 'leadership',
    reportsTo: null,
    description: 'Sees every client. Routes requests and alerts, sets priorities, tracks deadlines and team workload.',
    autonomy: 2,
    skills: ['task-routing'],
    connectors: [],
    status: 'active',
  },
  {
    id: 'project-manager',
    displayName: 'Captain America',
    roleTitle: 'Project manager',
    department: 'leadership',
    reportsTo: 'agency-orchestrator',
    description: 'One per client. Holds goals, budgets, locations and brand rules; turns goals into tasks for each department.',
    autonomy: 2,
    skills: ['client-planning'],
    connectors: ['ga4', 'gsc', 'google-ads'],
    status: 'active',
  },

  // Google Ads
  {
    id: 'google-ads-manager',
    displayName: 'Iron Man',
    roleTitle: 'Google Ads manager',
    department: 'google-ads',
    reportsTo: 'project-manager',
    description: 'Owns Google Ads strategy and SOPs. Reviews specialist output before it reaches a human.',
    autonomy: 2,
    skills: ['google-ads-audit'],
    connectors: ['google-ads', 'ga4'],
    status: 'active',
  },
  {
    id: 'keyword-research',
    displayName: 'Jarvis',
    roleTitle: 'Keyword research',
    department: 'google-ads',
    reportsTo: 'google-ads-manager',
    description: 'Finds and groups keywords by intent, location and expected cost.',
    autonomy: 2,
    skills: ['keyword-research'],
    connectors: ['google-ads', 'gsc'],
    status: 'planned',
  },
  {
    id: 'search-terms',
    displayName: 'Friday',
    roleTitle: 'Search terms',
    department: 'google-ads',
    reportsTo: 'google-ads-manager',
    description: 'Reviews search terms daily and proposes negative keywords for wasted spend.',
    autonomy: 2,
    skills: ['search-terms-review'],
    connectors: ['google-ads'],
    status: 'active',
  },
  {
    id: 'ad-copy',
    displayName: 'Star-Lord',
    roleTitle: 'Ad copy',
    department: 'google-ads',
    reportsTo: 'google-ads-manager',
    description: 'Writes responsive search ad variants using the audience profile.',
    autonomy: 2,
    skills: ['ad-copy'],
    connectors: [],
    status: 'planned',
  },
  {
    id: 'bids-budget',
    displayName: 'War Machine',
    roleTitle: 'Bids and budget',
    department: 'google-ads',
    reportsTo: 'google-ads-manager',
    description: 'Tracks budget pacing and suggests bid and budget changes.',
    autonomy: 3,
    skills: ['budget-pacing'],
    connectors: ['google-ads'],
    status: 'planned',
  },
  {
    id: 'tracking-qa',
    displayName: 'Happy Hogan',
    roleTitle: 'Tracking QA',
    department: 'google-ads',
    reportsTo: 'google-ads-manager',
    description: 'Checks conversion tracking and tags; raises alerts when tracking breaks.',
    autonomy: 1,
    skills: ['tracking-audit'],
    connectors: ['google-ads', 'ga4'],
    status: 'planned',
  },

  // AI SEO
  {
    id: 'seo-manager',
    displayName: 'Doctor Strange',
    roleTitle: 'AI SEO manager',
    department: 'ai-seo',
    reportsTo: 'project-manager',
    description: 'Owns the SEO strategy and long-term plan for each client and location.',
    autonomy: 2,
    skills: ['seo-strategy'],
    connectors: ['gsc', 'ga4'],
    status: 'active',
  },
  {
    id: 'technical-seo',
    displayName: 'Ant-Man',
    roleTitle: 'Technical SEO',
    department: 'ai-seo',
    reportsTo: 'seo-manager',
    description: 'Audits crawling, indexing, speed, redirects and structured data.',
    autonomy: 1,
    skills: ['technical-seo-audit'],
    connectors: ['gsc', 'website'],
    status: 'active',
  },
  {
    id: 'on-page',
    displayName: 'Wong',
    roleTitle: 'On-page SEO',
    department: 'ai-seo',
    reportsTo: 'seo-manager',
    description: 'Improves titles, headings, internal links and page content.',
    autonomy: 2,
    skills: ['on-page-seo'],
    connectors: ['gsc', 'website'],
    status: 'planned',
  },
  {
    id: 'local-gbp',
    displayName: 'Black Panther',
    roleTitle: 'Local SEO and GBP',
    department: 'ai-seo',
    reportsTo: 'seo-manager',
    description: 'Manages Google Business Profiles per location: posts, reviews, categories.',
    autonomy: 2,
    skills: ['local-seo'],
    connectors: ['gbp'],
    status: 'planned',
  },
  {
    id: 'ai-search',
    displayName: 'Scarlet Witch',
    roleTitle: 'AI search (GEO)',
    department: 'ai-seo',
    reportsTo: 'seo-manager',
    description: 'Tracks how clients appear in AI answers and improves their visibility.',
    autonomy: 1,
    skills: ['ai-search-visibility'],
    connectors: [],
    status: 'planned',
  },
  {
    id: 'rank-tracking',
    displayName: 'Falcon',
    roleTitle: 'Rank tracking',
    department: 'ai-seo',
    reportsTo: 'seo-manager',
    description: 'Watches rankings by keyword and location; flags big movements.',
    autonomy: 1,
    skills: ['rank-tracking'],
    connectors: ['gsc'],
    status: 'planned',
  },

  // Content
  {
    id: 'content-manager',
    displayName: 'Thor',
    roleTitle: 'Content manager',
    department: 'content',
    reportsTo: 'project-manager',
    description: 'Runs the content calendar and serves requests from SEO and Ads.',
    autonomy: 2,
    skills: ['content-planning'],
    connectors: [],
    status: 'active',
  },
  {
    id: 'content-briefs',
    displayName: 'Heimdall',
    roleTitle: 'Content briefs',
    department: 'content',
    reportsTo: 'content-manager',
    description: 'Researches the search results and audience, then writes the brief.',
    autonomy: 2,
    skills: ['content-brief'],
    connectors: ['gsc'],
    status: 'active',
  },
  {
    id: 'writer',
    displayName: 'Loki',
    roleTitle: 'Writer',
    department: 'content',
    reportsTo: 'content-manager',
    description: 'Drafts articles and pages from an approved brief in the client voice.',
    autonomy: 2,
    skills: ['article-writing'],
    connectors: [],
    status: 'planned',
  },
  {
    id: 'editor',
    displayName: 'Odin',
    roleTitle: 'Editor',
    department: 'content',
    reportsTo: 'content-manager',
    description: 'Checks facts, structure and clarity before human review.',
    autonomy: 2,
    skills: ['editing'],
    connectors: [],
    status: 'planned',
  },
  {
    id: 'social-copy',
    displayName: 'Valkyrie',
    roleTitle: 'Ad and social copy',
    department: 'content',
    reportsTo: 'content-manager',
    description: 'Writes short-form copy for ads, posts and GBP updates.',
    autonomy: 2,
    skills: ['social-copy'],
    connectors: [],
    status: 'planned',
  },
  {
    id: 'brand-check',
    displayName: 'Frigga',
    roleTitle: 'Brand check',
    department: 'content',
    reportsTo: 'content-manager',
    description: 'Checks every piece against the client brand voice and rules.',
    autonomy: 1,
    skills: ['brand-review'],
    connectors: [],
    status: 'planned',
  },

  // Shared services
  {
    id: 'analytics',
    displayName: 'Vision',
    roleTitle: 'Analytics',
    department: 'shared',
    reportsTo: 'agency-orchestrator',
    description: 'Pulls GA4, GSC and ads data; spots anomalies and trends.',
    autonomy: 1,
    skills: ['anomaly-detection'],
    connectors: ['ga4', 'gsc', 'google-ads', 'meta-ads'],
    status: 'active',
  },
  {
    id: 'qa-policy',
    displayName: 'Hawkeye',
    roleTitle: 'QA and policy',
    department: 'shared',
    reportsTo: 'agency-orchestrator',
    description: 'Checks ad policies, dark patterns, facts and brand rules before anything goes live.',
    autonomy: 1,
    skills: ['policy-check'],
    connectors: [],
    status: 'active',
  },
  {
    id: 'reporting',
    displayName: 'Bruce Banner',
    roleTitle: 'Reporting',
    department: 'shared',
    reportsTo: 'agency-orchestrator',
    description: 'Builds weekly and monthly client reports with a written summary.',
    autonomy: 2,
    skills: ['client-report'],
    connectors: ['ga4', 'gsc', 'google-ads'],
    status: 'active',
  },
  {
    id: 'client-comms',
    displayName: 'Pepper Potts',
    roleTitle: 'Client comms',
    department: 'shared',
    reportsTo: 'agency-orchestrator',
    description: 'Drafts client emails and updates for account managers to send.',
    autonomy: 2,
    skills: ['client-email'],
    connectors: [],
    status: 'planned',
  },
  {
    id: 'audience-psychology',
    displayName: 'Black Widow',
    roleTitle: 'Audience psychology',
    department: 'shared',
    reportsTo: 'agency-orchestrator',
    description: "Builds each client's audience profile from reviews, queries, calls and CRM notes.",
    autonomy: 2,
    skills: ['audience-profile'],
    connectors: ['gsc', 'gbp', 'crm'],
    status: 'planned',
  },

  // Future departments
  {
    id: 'web-dev',
    displayName: 'Spider-Man',
    roleTitle: 'Web development',
    department: 'future',
    reportsTo: 'project-manager',
    description: 'Landing pages, speed fixes and CRO tests.',
    autonomy: 2,
    skills: [],
    connectors: ['website'],
    status: 'planned',
  },
  {
    id: 'meta-ads-manager',
    displayName: 'Captain Marvel',
    roleTitle: 'Meta Ads manager',
    department: 'future',
    reportsTo: 'project-manager',
    description: 'Meta audiences, creative testing and Conversions API health.',
    autonomy: 2,
    skills: [],
    connectors: ['meta-ads'],
    status: 'planned',
  },
  {
    id: 'automation',
    displayName: 'Shuri',
    roleTitle: 'Automation',
    department: 'future',
    reportsTo: 'agency-orchestrator',
    description: 'Builds new workflows and schedules.',
    autonomy: 1,
    skills: [],
    connectors: [],
    status: 'planned',
  },
  {
    id: 'integrations',
    displayName: 'Rocket',
    roleTitle: 'Connectors and integrations',
    department: 'future',
    reportsTo: 'agency-orchestrator',
    description: 'Keeps data connections healthy and adds new ones.',
    autonomy: 1,
    skills: [],
    connectors: [],
    status: 'planned',
  },
]

export const getAgent = (id: string) => AGENTS.find((a) => a.id === id)

/** Name to show: nickname for your team, role title for client-facing views. */
export const agentName = (id: string, useNicknames: boolean) => {
  const a = getAgent(id)
  if (!a) return id
  return useNicknames ? a.displayName : a.roleTitle
}

/** Agents every project gets in auto mode. */
export const BASE_PROJECT_AGENTS = ['project-manager', 'reporting', 'qa-policy']

/**
 * Which agents work on each service. Ticking a service in a project (auto mode) assigns these agents.
 * Edit freely: add custom agent ids too.
 */
export const SERVICE_AGENTS: Record<string, string[]> = {
  web: ['web-dev', 'technical-seo', 'brand-check'],
  google_ads: ['google-ads-manager', 'keyword-research', 'search-terms', 'ad-copy', 'bids-budget', 'tracking-qa'],
  seo: ['seo-manager', 'technical-seo', 'on-page', 'ai-search', 'rank-tracking', 'content-briefs'],
  local_seo: ['seo-manager', 'local-gbp', 'rank-tracking'],
  content: ['content-manager', 'content-briefs', 'writer', 'editor', 'brand-check'],
  meta_ads: ['meta-ads-manager', 'social-copy', 'audience-psychology'],
  social_media: ['content-manager', 'social-copy', 'brand-check'],
  email: ['content-manager', 'writer', 'client-comms'],
  cro: ['web-dev', 'analytics', 'audience-psychology'],
}

/** Which services pulled an agent into the project (for "from Google Ads" labels). */
export function servicesForAgent(agentId: string, services: string[]): string[] {
  return services.filter((s) => SERVICE_AGENTS[s]?.includes(agentId))
}
