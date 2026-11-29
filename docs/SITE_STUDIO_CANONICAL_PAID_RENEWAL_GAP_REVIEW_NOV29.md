# Site Studio canonical paid-renewal gap: source review

Date: 2026-11-29  
Repository: `black-jee/bringmyweb-backup`  
Branch: `fix/razorpay-testing001-preview-cors`  
Scope: source-only review. No SQL, database, payment, deployment, or readiness changes.

## Decision

Do not install `20261129220000_site_test_payment_canonical_finalizer.sql` as-is. It has materially stronger lock ordering and replay identity than the earlier renewal migration, but the replacement removes expired one-time paid renewal. Do not restore the older functions wholesale.

## Exact source behavior

### Canonical checkout

In `supabase/migrations/20261129220000_site_test_payment_canonical_finalizer.sql`, `public.create_site_test_payment_order`:

- locks the project using the shared `site-test-payment:<project-id>` advisory key;
- requires a draft project and a registered draft/package release;
- rejects any existing published publication or billing row;
- rejects any prior paid ledger row with `test_payment_paid_order_reconciliation_required`.

That is a deliberate first-purchase-only checkout predicate. It does not call the older `private.site_test_payment_entitlement_renewable` predicate.

### Canonical finalizer

The replacement `public.complete_site_test_payment_order`:

- recognizes an already-paid order as a retry only when its provider payment ID, verified state, and paid timestamp match;
- returns a no-op only when the current active billing period and publication exactly match the order's persisted `finalized_version_id` and `finalized_published_at`;
- rejects an expired paid order when `paid_at + duration` is no longer in the future;
- for an incomplete paid-order repair, only accepts no-billing/no-publication draft state or exact trial-only billing states;
- for existing billing, validates the exact trial-only predicate and otherwise raises `test_payment_site_has_unreconciled_billing_history`;
- creates a new version from the latest registered draft for first purchase, or restores the retained publication for paused trial conversion.

There is no paid-renewal branch that validates the previous paid order and extends an expired paid entitlement while retaining the exact current publication/version identity.

### Earlier renewal migration

`supabase/migrations/20261129120000_site_test_payment_expired_entitlement_renewal.sql` adds `private.site_test_payment_entitlement_renewable` and replaces checkout/finalizer with a paid renewal route. Its eligibility predicate is materially weaker than the canonical requirements:

- it checks billing state, period bounds, and non-null provider references, but does not itself prove that the latest paid ledger row exactly matches billing's provider order/payment;
- the checkout later compares one latest paid row, but the old finalizer's trust boundary and lock protocol are not equivalent to the canonical implementation;
- it locks project/billing rows directly without the canonical shared per-user -> project advisory lock protocol;
- its finalizer locks the project before the canonical publication -> billing -> project sequence;
- it selects the latest registered draft and creates a new `site_versions` row, then upserts the publication to that new version. That is not a safe renewal behavior because renewal must not silently replace existing published content.

The canonical migration supersedes these old function definitions, so the helper's presence in the database does not mean the canonical functions support paid renewal.

## Required canonical renewal contract

A future reviewed forward migration should add a third purchase class while preserving first purchase and exact trial conversion behavior.

1. **Eligibility under lock:** active account; no suspension or deletion job; immutable billing owner/project match; expired one-time paid period; no subscription identifiers; coherent paid period; provider references present; latest paid ledger row exactly matches billing order/payment and is verified; supported plan/amount/duration tuple; no unresolved provider order; publication owner/project/version consistency.
2. **Shared lock sequence:** per-user deletion advisory lock; Auth/suspension/deletion recheck; project advisory lock; payment order lock and immutable association recheck; publication row, billing row, project row; revalidate all eligibility after locks. Keep expiry, checkout, browser finalization, webhook finalization, and deletion on compatible lock order.
3. **Preserve content identity:** do not require or read a newer draft for paid renewal; do not insert a new version; retain the same publication `version_id` and original `published_at`. If expiry paused the site, restore that exact publication row only after validating its retained version.
4. **Anchor once:** start the renewed period at the verified finalization timestamp and persist it with the paid ledger update in the same transaction.
5. **Replay safety:** persist the exact finalized publication identity on each paid order. Same-order retry is a no-op. A replay of an older paid order after a later renewal must never overwrite current billing or publication state.
6. **Fail closed:** reject malformed periods, subscription-backed billing, mismatched/missing ledger evidence, unresolved provider orders, missing/replaced publication identity, and ambiguous legacy rows.

## Required tests

### PGlite/runtime regression tests

- first purchase remains unchanged;
- expired trial conversion and paused-trial restoration remain exact;
- eligible expired paid renewal for all supported durations;
- active/unexpired and future/malformed periods reject;
- subscription-backed and legacy-review billing reject;
- billing/latest-paid-ledger provider order/payment mismatch rejects;
- unresolved provider order blocks a second order;
- renewal preserves publication ID, version ID, and original `published_at`;
- renewal inserts no new `site_versions` row;
- paused paid publication restores only the exact retained version;
- same-order retry does not extend the term;
- old-order replay after a newer renewal is non-mutating;
- payment ID, amount, currency, plan, and duration collisions reject;
- webhook duplicate and collision behavior remains correct;
- account deletion/suspension barrier and service-role publication ACL remain correct.

### Real PostgreSQL concurrency tests

Use two independent sessions in a disposable PostgreSQL instance. PGlite alone does not prove advisory-lock/row-lock behavior. Exercise renewal finalization against expiry, checkout against expiry, browser verification against webhook, account deletion against renewal, two renewal orders for one project, and old-order replay against a newer renewal. Record lock waits, deadlocks, and final rows.

## Migration and release boundary

- Reconcile duplicate Nov 29 migration version prefixes and live/source drift before assigning any new forward migration version.
- Replay the complete ordered migration set in a disposable PostgreSQL database; do not test only the canonical file in isolation.
- Inventory all legitimate service-role publication writers before applying the canonical publication-table DML revocation.
- Keep the Production setup gate false until a server-side schema-installation readiness contract covers all Site Studio write boundaries.
- Keep the Testing001 Test Mode lane setting unchanged; schema readiness must be a separate gate.
- No Testing001 or Production SQL application, Storage copy, payment, trial, publication, Auth/cron operation, CI run, deployment, or merge is authorized by this source review.

## Status

This is a review artifact only. No source SQL was changed by this review, and no live system was modified.