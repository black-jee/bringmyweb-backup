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

## Provider checkpoint
- Full build at f67316baf1dce1eaa322ec884cb48fc7165d579e run 48510219240 passed.
- Provider foundation SQL bf90d0f1f01b4c884e53de4935e8dcc03a3146c1; rollback acceptance cf01e5a4c8159ab9102df5eba12e2e68beb3d377, 14/14 checks (six shared prior-order checks plus eight additional provider checks). Installed Testing001 migration finance_v2_provider_foundation_closed. Independent post-install: provider orders 0, captures 0, checkout and provider_ready false, 19 legacy orders and 141 websites unchanged.
- New transport and Edge endpoint finance-v2-provider; tests and Deno validation included in CI at 05ca55723cf591386a63f70efcda403f27d32634. Not deployed. No actual provider calls were performed by the database rehearsal or test fixtures.
- Explicit remaining blockers: cross-generation new-order guard and retirement of old initiation paths, deterministic recovery of unknown provider POST by receipt, safe resume of unpaid existing order, verified fulfillment/renewal and first-purchase evidence, refund/dispute and affiliate accounting, real provider and full-shell customer acceptance. The transport currently returns pending evidence, never claims publishing success. Do not enable submission flag or provider_ready until those required prerequisites are met.

## Fulfillment checkpoint
- Provider transport CI 48511143051 passed, including full application and Deno endpoint checks.
- Settlement proposal final at e9edf78ffee38f7224c7e3295fa57aa8025d6b48, acceptance fixture 9cd4f42638256019f33cfcb12e605b17c853c015. Two initial rollback failures corrected: synthetic capture timestamp aligned to earlier committed request semantics, ambiguous version_id variable renamed. No live evidence altered.
- 14/14 actual-schema rollback checks for each BioStudio and My SkillBridge (28 total, including shared previous order checks), including exact 45-day purchase, 60-day renewal appended to prior expiry, replay preserving latest expiry, first purchase consumption, billing mirror mismatch rejection and missing evidence denial. Fixture uses simulated provider evidence and adjusts recorded_at only within rollback to model separate committed requests.
- Testing001 installed finance_v2_fulfillment_closed from exact guarded package af6bdde7f7a82b994f64d2244eda1e75ddb6cb38. In-transaction comparisons preserve existing preview/public entitlement decisions. Independent postinstall: 141 sites, 19 legacy orders, 0 V2 orders/captures/settlements, all V2 release switches false, 33 preview allowed. Prior legacy paid/complimentary conversion is explicitly blocked before reservation/provider claim; must be supported via reviewed reconciliation before release, not after charging.
- Provider transport now calls settlement only after separate committed evidence; exact fulfilled order/project/expiry response, otherwise captured_publication_pending. New runtime assertions at 8c6419e1f94fbc2e956075b66c490625529d5ca2; CI pending. No Edge deployment, actual provider acceptance, old initiation retirement, refund/dispute coverage or customer replacement yet. Do not release checkout.
