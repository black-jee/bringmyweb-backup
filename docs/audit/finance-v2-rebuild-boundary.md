# Finance V2 rebuild — retirement boundary

Base 049aff7427cf3765d0f93c6fcf85636108706afd; isolated work/finance-v2-rebuild-20261210.
No Production changes, no deployment until coherent replacement tested.

## Decisions
- Empty new catalogue; owner selects prices, durations and available plans. Existing fixed template scope (BioStudio and My SkillBridge). First purchase optional, partner commission policy recorded but not paid yet. Initial implementation bounds INR 10–100000, 1–3650 days, 0–50% commission; review these before release.
- One active plan per template and duration; immutable revisions; no automatic renewal. Owner MFA.
- Future checkout must freeze the plan revision, verify provider capture, issue validity exactly once, recover the same order, and use the existing one-site binding and publication enforcement. Renewals extend validity; no new prorated upgrade feature.
- Do not delete old order/receipt/capture/refund/commission/publication history or entitlements. Retire old *new-purchase* entrypoints only at atomic cutover after outstanding order recovery and entitlement compatibility. No destructive drops.
- Inventory legacy hardcoded publish_1_month/3_months/6_months, commercial fixed/monthly/flex checkout, upgrades, personal offers, passes, affiliate accounting, refund and dispute paths. Keep existing interfaces for outstanding historical reconciliation until migrated.
- Remaining: unified quote/order/settlement and renewal, offers and passes, affiliate accounting and refund/dispute evidence, customer Publish replacement and full-shell duplicate render investigation, browser and provider Test Mode acceptance. Old customer flow and Growth Studio are not retired yet.
- New catalogue SQL rehearsed 11/11 in rollback transaction; installed closed-checkout on Testing001, independently confirmed 0 plans/revisions, 19 old payment orders, 141 websites unchanged.
