---
name: policy-check
description: Check ads, landing pages and posts against Google/Meta ad policies and India's CCPA dark-pattern guidelines before anything goes live.
---

# Policy and dark-pattern check

**Agent:** Hawkeye (QA and policy) · **Owner:** QA lead · **Autonomy:** Read only

## Check every piece for
1. **Dark patterns** (CCPA Guidelines for Prevention and Regulation of Dark Patterns, 2023): false urgency, basket sneaking, confirm shaming, forced action, subscription traps, interface interference, bait and switch, drip pricing, disguised ads, nagging, and the other specified patterns.
2. **Ad policy**: no implying knowledge of personal attributes (health, finances, etc.), no misleading claims, healthcare/finance/real-estate restrictions.
3. **Claims**: every number, ranking or "best" claim has a source the client can show.
4. **Brand rules**: client's banned words and tone.

## Output
Pass / fix-needed / block, with the exact line and the reason.

## Rule
When unsure, mark "fix-needed" and explain. Never pass something just because it converts.
