---
name: search-terms-review
description: Review Google Ads search terms for a client and propose negative keywords for terms that spend without converting. Use for weekly search-term hygiene or when cost per lead rises.
---

# Search terms review

**Agent:** Friday (Search terms) · **Owner:** Google Ads head · **Autonomy:** Suggest

## Inputs
- Search terms report for the last 7–30 days (term, campaign, ad group, cost, clicks, conversions)
- Client profile: services offered, locations served, services NOT offered
- Existing negative keyword lists

## Steps
1. Drop terms with fewer than 10 clicks unless cost is above 2× the target cost per lead.
2. Flag a term as a negative candidate when ANY is true:
   - Cost ≥ 1.5× target cost per lead and 0 conversions
   - Intent is clearly wrong (jobs, courses, free, DIY, competitor brand the client cannot serve)
   - Location is outside the client's service area
3. Do NOT flag terms that converted at least once in the last 90 days.
4. Choose match type: phrase match by default; exact match when the term's words also appear in good converting terms.
5. Group negatives into: campaign-level, account-level list.

## Output
A table: term · cost · clicks · conversions · reason · match type · level.
End with total weekly spend saved if all are added.

## Risk
Low (adding negatives). Mark **medium** if more than 50 negatives or if any term had conversions in the last 180 days.

## Good example
"dental college admission pune" · ₹1,240 · 31 clicks · 0 conv · wrong intent (education) · phrase · account list

## Bad example (do not do this)
Adding "dentist near me" as a negative because it had 0 conversions this week. It is core intent; check tracking instead.
