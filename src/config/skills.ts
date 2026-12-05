/**
 * SKILL LIBRARY INDEX
 * Each skill is a folder in /skills containing a SKILL.md (Agent Skills open format).
 * Add a folder + an entry here to make it visible in the dashboard.
 */

export interface SkillEntry {
  id: string
  name: string
  department: string
  owner: string
  version: string
  status: 'live' | 'draft'
  path: string
  summary: string
}

export const SKILLS: SkillEntry[] = [
  {
    id: 'search-terms-review',
    name: 'Search terms review',
    department: 'Google Ads',
    owner: 'Google Ads head',
    version: '0.1.0',
    status: 'draft',
    path: 'skills/search-terms-review/SKILL.md',
    summary: 'Find search terms that spend without converting and propose negative keywords.',
  },
  {
    id: 'technical-seo-audit',
    name: 'Technical SEO audit',
    department: 'AI SEO',
    owner: 'SEO head',
    version: '0.1.0',
    status: 'draft',
    path: 'skills/technical-seo-audit/SKILL.md',
    summary: 'Check indexing, crawl errors, speed, canonicals and structured data; rank fixes by impact.',
  },
  {
    id: 'content-brief',
    name: 'Content brief',
    department: 'Content',
    owner: 'Content head',
    version: '0.1.0',
    status: 'draft',
    path: 'skills/content-brief/SKILL.md',
    summary: 'Turn a keyword and audience profile into a brief the writer can follow.',
  },
  {
    id: 'audience-profile',
    name: 'Audience profile',
    department: 'Shared',
    owner: 'Strategy lead',
    version: '0.1.0',
    status: 'draft',
    path: 'skills/audience-profile/SKILL.md',
    summary: 'Build a per-location audience profile from reviews, queries, calls and CRM notes.',
  },
  {
    id: 'policy-check',
    name: 'Policy and dark-pattern check',
    department: 'Shared',
    owner: 'QA lead',
    version: '0.1.0',
    status: 'draft',
    path: 'skills/policy-check/SKILL.md',
    summary: 'Check ads and pages against ad policies and India CCPA dark-pattern guidelines.',
  },
]
