# Site Studio canonical Test Mode renewal state-machine design

Date: 2026-11-29  
Branch: `fix/razorpay-testing001-preview-cors`  
Status: design only — not implemented in SQL or enabled in Testing001.

## Decision

Restore the intended expired one-time paid renewal capability in the canonical Test Mode lane, but do not copy the older Nov 29 checkout/finalizer implementation wholesale. The older implementation permits renewals but lacks the new shared user/project lock protocol and exact publication-identity retry guarantees.

The canonical migration must support three explicitly separate purchase classes:

1. **First purchase** — no billing row, no publication history, draft project with registered draft.
2. **Expired trial conversion** — exact trial-only billing row and retained publication; preserve trial publication identity.
3. **Expired one-time paid renewal** — exact previously paid one-time entitlement, with no subscription, and a matching latest paid ledger order; preserve the existing publication/version identity.

All other states fail closed pending reconciliation.

## 1. Renewal eligibility (checkout and finalizer)

A paid renewal candidate must satisfy every condition below under the canonical lock protocol:

- Billing row matches the immutable project and owner association.
- Status is one of `active`, `paused`, `cancelled`, or `completed` with a verifiably expired paid period; alternatively `grace` only when its grace end has expired and its underlying paid period is valid and expired according to the established grace policy.
- `last_payment_at`, `billing_period_start`, and `billing_period_end` are non-null; period end is strictly after period start and at/before the checkout/finalization timestamp.
- `razorpay_subscription_id`, `razorpay_plan_id`, and `razorpay_subscription_status` are null. This lane is one-time payment only.
- Existing `razorpay_order_id` and `razorpay_payment_id` are non-null.
- The latest paid row in `private.site_test_payment_orders` matches billing's provider order ID and payment ID exactly, has `status='paid'`, `verification_status='verified'`, positive amount, INR currency, and a supported plan/amount/duration tuple.
- No unresolved `pending`, `requesting`, `provider_unknown`, or `created` provider order exists for the project. Reuse/reconcile that order instead of creating another payable order.
- Project owner and publication owner match the billing owner.
- Account is active, not suspended/banned, and has no deletion job.
- Preview publishing readiness and the isolated Test Mode lane gate are both true.

Do not infer renewal eligibility from status alone. Reject `legacy_review`, malformed historical rows, subscription-backed billing, missing/mismatched provider references, future periods, and inconsistent paid-order history.

Trial eligibility remains a separate exact predicate: original 24-hour `first_published_at + interval '24 hours'`, expired at the supplied timestamp, no prior payment/subscription/paid-period/grace/cancellation references, and a retained publication row. Never treat a paid row as a trial.

## 2. Lock and revalidation protocol

Every checkout and finalization path must use the same sequence:

1. Read immutable order/project/owner association without row locks only to discover lock keys.
2. Acquire per-user advisory transaction lock (same key as account-deletion preparation).
3. Recheck Auth identity, suspension/banned state, and absence of deletion job.
4. Acquire project advisory transaction lock.
5. Lock/re-read the payment order and verify project + owner association did not change.
6. Lock publication row, then billing row, then project row in the trigger-compatible order.
7. Re-read and validate the complete billing/latest-paid-order/publication state while all relevant locks are held.
8. Lock draft only for first purchase; do not require a draft for a paid renewal that preserves an existing publication.
9. Perform entitlement, publication, project, and ledger writes in the same transaction.

The expiry worker must continue to take the user lock, recheck deletion state, take project advisory lock, then lock publication -> billing -> project rows. No data-modifying sibling CTEs should be treated as an ordering primitive.

Webhook and browser verification must enter the same user/project/order lock sequence before event/order row locks. Service-role direct publication DML remains revoked; supported writers must use guarded RPCs.

## 3. Renewal publication behavior

A renewal extends the one-time entitlement; it does not create or silently substitute website content.

- If the existing publication is still published (expiry worker has not paused it), retain its exact `version_id` and original `published_at`.
- If the expiry worker has paused billing and unpublished the retained publication, restore that exact publication row/version in place. Require project status draft, publication false, matching owner, and a valid retained version. Do not select a newer draft or create a new version.
- Reject a missing publication, missing version, mismatched owner/project, project state inconsistent with the publication, or a replaced publication identity.
- Set project status to published only after the retained publication is verified/restored.
- Persist the retained `finalized_version_id` and `finalized_published_at` on the new paid order. The first successful renewal records them; exact retry requires them to match the current publication exactly.

This avoids renewal being an accidental content publish and keeps retries idempotent.

## 4. Billing period anchor

For a genuinely new renewal order, start the new term at the successful verified payment finalization timestamp:

`billing_period_start = v_now`  
`billing_period_end = v_now + make_interval(days => order.duration_days)`

Do not backdate to the old expired period end: the customer should not lose days while the site is paused or payment is being reconciled. The new period is anchored once, in the same transaction as the paid ledger write. Exact retries use the new order's persisted `paid_at` and must never extend the period again.

This is a proposed business rule for the Test Mode one-time lane; confirm it against product/pricing terms before enabling real customer checkout.

## 5. Idempotency and replay matrix

| Case | Required result |
|---|---|
| New created order, verified captured payment, eligible expired paid billing | Apply one renewal; preserve publication/version |
| Same paid order + same payment ID + exact billing period + exact publication identity | Return no-op; do not extend term |
| Same order + different payment ID | Reject collision |
| Same order + altered amount/currency/plan/duration | Reject collision |
| Different new order while prior provider order unresolved | Block; reconcile existing order |
| Latest paid ledger row does not match billing provider order/payment | Block; manual reconciliation |
| Old paid order replay after a later renewal | No-op only if its own persisted finalization identity remains consistent; never overwrite current billing |
| Duplicate webhook event ID with identical evidence | Increment duplicate counters and no-op finalization |
| Duplicate webhook event ID with changed payment/hash/order evidence | Reject event collision |
| Expiry worker races checkout/finalization | Serialize on user/project locks; one coherent terminal state |
| Account deletion races renewal | User lock/deletion barrier wins or renewal commits before deletion preparation; never cross the barrier |

The old-order replay rule needs explicit SQL design: current billing may legitimately reference a later renewal, so a replay of an earlier paid order cannot be validated by requiring current billing to still reference that old order. It must instead prove the old order's persisted finalized publication identity and immutable paid evidence, then return a non-mutating result without touching the current billing row.

## 6. Required tests before migration approval

### PGlite/runtime
- eligible expired paid term checkout creates one new order;
- 30/90/180-day plan mapping remains exact;
- live-but-expired and already-paused/unpublished publication cases renew in place;
- retained version ID and published_at remain unchanged;
- no new site_versions row on renewal;
- active/unexpired paid period cannot renew;
- future or malformed period cannot renew;
- subscription-backed row cannot renew;
- latest paid order/payment mismatch blocks;
- unresolved provider request blocks;
- exact retry no-ops without extending period;
- different payment ID/amount/plan collision rejects;
- old-order replay after a later renewal is non-mutating;
- webhook duplicate and collision matrix;
- trial conversion remains separate and exact;
- account deletion/suspension gates remain effective;
- direct service-role publication DML remains revoked.

### Real PostgreSQL concurrency
PGlite does not prove advisory-lock and row-lock behavior. Use two independent sessions in a disposable PostgreSQL instance to test:
- renewal finalizer vs expiry worker;
- renewal checkout vs expiry worker;
- webhook finalizer vs browser verification;
- account deletion preparation vs renewal;
- two different renewal orders for one project;
- old-order replay vs a newer renewal.

Capture lock waits/deadlocks and final rows. No production/Testing001 test rows should be used.

## 7. Migration sequence and compatibility

- The older `20261129120000_site_test_payment_expired_entitlement_renewal.sql` adds the renewable helper and checkout renewal path, but its finalizer is superseded by `20261129220000`. Do not assume that helper's existence means canonical renewal works.
- The canonical migration should define the helper with least-privilege ACLs, include renewal eligibility in checkout, and implement the same exact state predicate again inside the locked finalizer.
- Reconcile duplicate Nov 29 migration version prefixes and the already-applied Nov 28 equivalents before choosing any forward migration identifiers. Do not rename an applied migration or replay a migration solely to make the local file inventory look aligned.
- Test a complete ordered migration set in disposable PostgreSQL, including the final canonical replacement and all repair migrations, not just the final file in isolation.

## 8. Current state and safety boundary

- This document is a design proposal only.
- No SQL migration was changed as part of this design.
- No Testing001 or Production schema/data was changed.
- No checkout, payment, webhook, trial, publication, Storage, Auth, cron, or account-deletion operation was performed.
- No CI, deployment, or merge was triggered.
- Explicit approval remains required before Testing001 SQL application, deployment, and merge.
