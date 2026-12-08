# Template-specific billing candidate (not installed)

Four explicit pricing catalogues preserve current approved prices, durations and plan IDs. Catalogue releases are append-only in the proposed contract; a new revision never rewrites past prices. The example alternative price in tests is fictional, not a product decision.

## Required coordinated backend work
- Server resolves exact package from project and unique owned draft (and published version for upgrades), never from request body. Reject unknown or conflicting package identity.
- Add authoritative private catalogue and activation pointer scoped to package and payment mode. Preserve immutable release rows and snapshot package, revision, plan, amount, currency and duration in base and upgrade order records. Keep a historic mapping for legacy orders; verify against evidence before backfill. No inference for ambiguous records.
- Existing production baseline 009 limits billing amounts to 30000/70000/120000. The live base create/fulfill functions and upgrade quote/constraints also hard-code these amounts; Edge base handler independently checks the shared JS allowlist, upgrade handler checks fixed days. Do not relax only one layer. Replace exact amount checks atomically with immutable catalogue/snapshot checks, including Test lane, reconciliation, renewal, refunds and upgrade proration.
- Verify Razorpay provider order against recorded snapshot, not current catalogue. Preserve old plan terms, remaining-credit rules, captured evidence, unique fulfillment and release gates. Separate Test/Live activation.
- UI must retrieve trusted project-scoped offers and show exact server-confirmed amount and duration; no frontend-only price override. Existing trial eligibility remains account-wide and one project/template.
- Test old payments after catalogue revision, cross-template substitution, wrong-mode lookup, stale quotes, concurrent activation and retry, unknown catalogue, price/duration mismatch, refund and account closure. Run disposable full PostgreSQL replay and Edge tests before hosted Testing001 integration.
- Current files are proposal-only. No schema or current payment engine is changed. No new prices or durations are approved.

