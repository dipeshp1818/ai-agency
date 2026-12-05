/**
 * CONNECTOR REGISTRY
 * To add a data source (e.g. CallRail, HubSpot): add an entry here and a matching
 * folder in supabase/functions/_shared/connectors/<id>.ts with the same interface:
 *   authenticate() · read(query) · write(action) · describe()
 */

export interface ConnectorDefinition {
  id: string
  name: string
  category: 'Analytics' | 'Advertising' | 'Search' | 'Local' | 'CRM' | 'Website'
  description: string
  status: 'available' | 'planned'
  setupDoc: string
}

export const CONNECTORS: ConnectorDefinition[] = [
  {
    id: 'ga4',
    name: 'Google Analytics 4',
    category: 'Analytics',
    description: 'Sessions, conversions, channels and landing pages.',
    status: 'available',
    setupDoc: 'https://developers.google.com/analytics/devguides/reporting/data/v1',
  },
  {
    id: 'gsc',
    name: 'Google Search Console',
    category: 'Search',
    description: 'Queries, clicks, impressions, positions and indexing.',
    status: 'available',
    setupDoc: 'https://developers.google.com/webmaster-tools',
  },
  {
    id: 'google-ads',
    name: 'Google Ads',
    category: 'Advertising',
    description: 'Campaigns, keywords, search terms, budgets. Needs an approved developer token.',
    status: 'available',
    setupDoc: 'https://developers.google.com/google-ads/api/docs/get-started/introduction',
  },
  {
    id: 'meta-ads',
    name: 'Meta Ads',
    category: 'Advertising',
    description: 'Facebook and Instagram campaigns, ad sets, creatives.',
    status: 'planned',
    setupDoc: 'https://developers.facebook.com/docs/marketing-apis',
  },
  {
    id: 'gbp',
    name: 'Google Business Profile',
    category: 'Local',
    description: 'Locations, reviews, posts and local performance.',
    status: 'planned',
    setupDoc: 'https://developers.google.com/my-business',
  },
  {
    id: 'crm',
    name: 'CRM',
    category: 'CRM',
    description: 'Leads, deal stages and lost reasons (HubSpot, Zoho, etc.).',
    status: 'planned',
    setupDoc: '',
  },
  {
    id: 'website',
    name: 'Website / CMS',
    category: 'Website',
    description: 'Crawl pages, check speed, publish drafts (WordPress etc.).',
    status: 'planned',
    setupDoc: '',
  },
]
