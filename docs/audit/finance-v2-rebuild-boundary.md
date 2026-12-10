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

## Order foundation checkpoint
- Owner manager build: run 48509748050 success at bff6b3b2a1de097e3eaea28fa29da0100f63fdcf.
- New module supabase/proposals/finance-v2-order-foundation.sql (11c9623acadf3b27c760d6f5e512e6da3404ca84); acceptance SQL f67316baf1dce1eaa322ec884cb48fc7165d579e.
- 15/15 actual-schema rollback checks passed, including locked price, exact replay, competing order denial, stale draft, template/owner isolation, cancellation, and recovery after pilot expiry. Installed migration finance_v2_order_foundation_closed. Independent after-install read: zero V2 plans and orders, 19 legacy orders, 141 websites, release false, no pilot assigned, both new tables RLS-enabled.
- Scope limitation: reserve only, no provider submission/capture/finalizer. Catalogue remains read-only; never enable pilot until cross-generation guard, provider transport, first-purchase verification, settlement, and renewal compatibility are validated. In particular the old checkout could still create an intent after a V2 reservation until the guard is consolidated; no parallel release. Old recovery paths are not deleted. Future settlement must include V2 paid evidence in first-purchase eligibility; cancelled or merely reserved orders are not evidence of payment.
- Next implementation: one provider submission state machine and exact paid-evidence ledger, then integrate publication and renewal through reviewed existing entitlement enforcement. Never claim a local reservation is a paid purchase.
