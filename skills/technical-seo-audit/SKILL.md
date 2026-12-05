---
name: technical-seo-audit
description: Audit a client website's technical SEO health (indexing, crawl errors, speed, canonicals, structured data) and rank fixes by impact. Use monthly or after any site change or traffic drop.
---

# Technical SEO audit

**Agent:** Ant-Man (Technical SEO) · **Owner:** SEO head · **Autonomy:** Read only

## Inputs
- Google Search Console: page indexing report, Core Web Vitals, sitemaps
- Crawl of the site (status codes, titles, canonicals, robots meta, internal links)
- List of the client's money pages (services, locations)

## Steps
1. Check money pages first: indexed? 200 status? self-canonical? no noindex? in sitemap?
2. Find site-wide problems: robots.txt blocks, redirect chains, 4xx/5xx, duplicate titles, missing H1.
3. Check Core Web Vitals for mobile on money page templates.
4. Check structured data (LocalBusiness / Organization, Service, FAQ where visible on page).
5. For multi-location clients: one indexable page per location with unique content and correct NAP.

## Output
Prioritised list: issue · pages affected · impact (high/medium/low) · fix · who fixes (dev/content/SEO).
Put money-page issues at the top regardless of count.

## Risk
Low (report only).
