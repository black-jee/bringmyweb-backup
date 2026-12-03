# Site Studio paid-renewal regression audit

Date: 2026-11-29  
Branch: `fix/razorpay-testing001-preview-cors`  
Scope: read-only comparison of the installed Testing001 renewal contract with the pending canonical migration and source tests.

## Decision

**Paid renewal remains a release blocker.** The pending canonical migration `20261129220000_site_test_payment_canonical_finalizer.sql` replaces a renewal-capable checkout/finalization contract with first-purchase and trial-conversion-only behaviour. Do not apply it or claim expired paid renewal is supported until the contract is restored and tested.

## 1. Existing Testing001 renewal contract

Testing001 currently has `private.site_test_payment_entitlement_renewable(uuid,uuid,timestamptz)`. Its live definition permits renewal only for tightly bounded states:

- Expired 24-hour trial/paused trial: `trial_ends_at = first_published_at + interval '24 hours'`, `trial_ends_at <= p_now`, no prior payment and no Razorpay subscription.
- Expired one-time paid term in `active`, `paused`, `cancelled`, or `completed`: non-null prior payment, valid period start/end, period end at/before now, no subscription, and existing order/payment references.
- Expired grace state: grace end at/before now, valid prior paid period and order/payment references, no subscription.

The installed `create_site_test_payment_order` calls this helper when a billing row exists and verifies the latest paid order's provider order/payment IDs match the billing row before allowing renewal. It also validates a registered draft and preserves pending-order idempotency/reconciliation safeguards.

## 2. Pending canonical migration drops paid renewal

The pending `20261129220000` checkout replacement instead:
- rejects any existing `site_billing_accounts` row;
- rejects any existing publication history;
- rejects any previous paid order;
- allows only a new draft project with no billing/publication history.

The pending finalizer only accepts:
- a new first-purchase order with no billing/publication history; or
- an exact expired trial-only billing row in `trialing` or `paused` state with every payment/subscription/paid-period/grace/cancellation reference null.

It does not contain a branch for an expired paid one-time entitlement, and it does not call `private.site_test_payment_entitlement_renewable`. Consequently, a customer whose paid 30/90/180-day one-time term expires cannot create and finalize a renewal through this canonical path.

## 3. Why this must be resolved before release

The old helper is not sufficient by itself: the renewal path must be carried forward under the new user -> project -> order -> publication -> billing -> project lock protocol. It must bind the new order to the same owner/project, validate the last paid order against the billing references, reject subscriptions and malformed/legacy-review rows, preserve exact payment evidence, and define whether renewal extends from the current time or from the expired period boundary. The period anchor must be explicit and idempotent.

The paid-order replay path must also distinguish:
- exact replay of the just-finalized order (no-op);
- a new renewal order with independently verified captured payment;
- stale/expired prior payment evidence;
- mismatched previous billing/order/payment references;
- duplicate webhook and reconciliation delivery.

Do not simply re-enable the old helper or copy the old full function body. The older implementation lacks the new lock hierarchy and publication-identity retry guarantees.

## 4. Required tests

Add PGlite coverage and execute it for:
1. eligible expired paid one-time term can create one renewal order;
2. renewal finalization updates the existing entitlement without creating a duplicate version/publication;
3. exact webhook/browser replay is a no-op and does not extend the period twice;
4. renewal period anchor follows the approved business rule;
5. active unexpired paid term cannot create another renewal order;
6. subscription-backed billing is rejected;
7. stale/mismatched last paid order or provider payment reference is rejected;
8. grace/paused/trial-only transitions remain exact;
9. duplicate order request ID and unresolved provider-order states remain idempotent/reconciliation-gated;
10. concurrent expiry vs renewal finalization serializes under the shared lock protocol.

## 5. Current verification state

- The live helper and installed checkout function were read from Testing001; no data was changed.
- The pending canonical migration was read from the PR branch.
- The webhook no-op validation defect and finalizer owner-association recheck were corrected in source commits `ffd11b60713aba0690dd567c3830b6a7948ef5d4` and `f259ea657389495a7bdfca73e88a580b3543cf12` respectively; those source changes do not restore paid renewal.
- The focused static regression test has not been run.
- No PGlite tests, disposable PostgreSQL replay, real two-session concurrency tests, CI, SQL apply, payment, or deployment was performed.

## 6. Safe next step

Design and review one canonical renewal state machine and its test matrix before editing the migration again. Then implement it in the pending source migration, test in disposable PostgreSQL/PGlite, compare against Testing001's installed live state, and seek explicit approval before any Testing001 SQL application.
