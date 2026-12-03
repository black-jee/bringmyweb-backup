# Strict paid publication gate — validation plan

Status: proposal only. The companion SQL is not approved for Production installation.

## Intended authorization rule

A customer may create a new Site Studio publication only when the billing row belongs to the authenticated owner and project and proves a currently valid one-time Razorpay payment:

- `billing_status = active`
- `currency = INR`
- `pricing_version = dimw-one-time-v1`
- exact plan/amount pair: 1 month/₹300 = 30000 paise; 3 months/₹700 = 70000 paise; 6 months/₹1200 = 120000 paise
- non-empty Razorpay order and payment references
- non-null `last_payment_at`
- non-null period start/end with `start <= checked_at < end`
- no subscription reference and no `cancelled_at`

`cancel_at_period_end = true` is intentionally allowed while the paid period remains valid. It is a scheduled cancellation, not a forfeiture of already-paid time.

This predicate is deliberately stricter than the public-serving/read entitlement predicate. Existing trial or legacy-review read behavior must not grant permission to write a new publication.

## Locking and expiry boundary

Production's `private.is_active_account_for_write()` acquires the shared owner-scoped transaction advisory lock before publication proceeds. The publication RPC must retain that first step.

Source audit of the current PR #9 SQL (static inspection only):
- `20261130060000_split_site_publishing_payment_evidence_and_fulfillment.sql`: the one-time payment finalizer takes the same owner advisory lock, then the `site-test-payment:<project>` mutex, then locks the order row before changing `site_billing_accounts`. Evidence ingestion and fulfillment use the same owner-then-project lock sequence.
- `20261130094238_restore_publication_project_lock_protocol.sql`: the latest `expire_site_publication_entitlements` definition takes the owner lock, then project mutex, then publication, billing, and project row locks; this replaces the earlier unlocked definition from the lifecycle migration.
- **Legacy Testing001-only lock gap (not part of the current Production baseline):** `20261124093931_expire_site_billing_grace_periods.sql` defines a SECURITY DEFINER, service-role-executable function that updates `site_billing_accounts` without the owner lock. `20261124094756_schedule_site_billing_grace_expiry.sql` labels itself Testing001-only and schedules it every five minutes as `dimw-expire-site-billing-grace-periods`. The later lifecycle schedule replaces the separate `site-entitlement-*` jobs, not this legacy job. Keep this historical Testing001 lane out of the Production installation package; if it remains in use in Testing001, add owner/project locking or explicitly unschedule and retire it, then test the effective cron inventory.
- **Legacy Test Mode subscription webhook (not the Production one-time checkout path):** `20261124121500_preserve_expired_billing_grace_state.sql` defines `process_razorpay_webhook_event(text)` without the shared owner lock. The repository's `supabase/functions/razorpay-webhook/index.ts` calls it using the service-role client, but that Edge Function returns 503 unless `RAZORPAY_MODE=test`. Do not delete the RPC in isolation because that breaks this test webhook. Keep the legacy Test Mode lane out of the Production package; if it is still operated in Testing001, retrofit the RPC's lock protocol and concurrency tests or retire the Edge Function and RPC together after checking provider webhook configuration.
- The current Production one-time payment finalizer in `20261130060000_split_site_publishing_payment_evidence_and_fulfillment.sql` is separate from those legacy subscription paths and does take the shared owner lock before its project mutex and order-row lock. The new Production checkout path does not invoke the legacy subscription processor.

The paid predicate is evaluated after the owner lock and project row lock. It uses a materialized `clock_timestamp()` value rather than `statement_timestamp()`: a statement may wait on a lock long enough for the paid period to expire, and a statement-start timestamp must not extend that entitlement.

Required concurrency regressions:

1. Start publication while a competing transaction holds the owner lock; let the paid period expire before releasing the lock; publication must reject.
2. Start payment finalization and publication concurrently for the same owner; verify the shared owner lock serializes them and publication observes the committed billing state.
3. Start publication and a scheduled-cancellation update concurrently; a valid paid period remains publishable when `cancel_at_period_end = true`.
4. Start publication and an immediate cancellation/account suspension concurrently; verify lock ordering and committed state prevent an invalid write.
5. For the Production installation package, exercise every included billing mutation and prove the shared owner lock or a reviewed equivalent serialization contract. Keep the historical Testing001 grace-expiry and subscription-webhook lane excluded unless deliberately ported with the same lock protocol.

## Checkout guard is not an entitlement proof

The current checkout contract migration's duplicate-checkout guard classifies an existing row as active using only `billing_status = 'active'` and `billing_period_end > now()`. It does not validate the paid predicate's period start, pricing version, plan/amount pair, currency, Razorpay references, or payment timestamp. This check does not itself grant publication access, but malformed/future-dated legacy rows can block a legitimate new checkout. The final package must distinguish a strictly valid paid entitlement from an inconsistent billing row and route the latter to manual review rather than treating it as paid or silently allowing a duplicate charge.

Required checkout-guard cases:
- Valid active one-time entitlement: reject duplicate checkout as already active.
- Active row with future period start, missing/blank provider references, missing payment timestamp, wrong currency/pricing version, mismatched plan/amount, or subscription reference: manual review; do not classify as valid paid access.
- Expired active row: allow a new checkout only under the reviewed renewal rules.
- Legacy-review or subscription-backed row: manual review; do not start a one-time order.

## Required disposable Production-baseline regression cases

Run as authenticated users through the real `public.publish_site_version(uuid,bigint)` RPC, not merely by calling the private predicate:

| Case | Expected |
| --- | --- |
| No billing row | Reject |
| Trial-only row | Reject |
| `legacy_review` row | Reject |
| Subscription-backed active row | Reject |
| Unknown or mismatched pricing version | Reject |
| Plan/amount mismatch for each plan | Reject |
| Currency other than INR | Reject |
| Missing/blank Razorpay order reference | Reject |
| Missing/blank Razorpay payment reference | Reject |
| Missing `last_payment_at` | Reject |
| Missing period start or end | Reject |
| Period start in the future | Reject |
| Period end at or before checked time | Reject |
| Billing row belongs to another owner/project | Reject without disclosing it |
| Valid 30-day paid row | Allow |
| Valid 90-day paid row | Allow |
| Valid 180-day paid row | Allow |
| Valid paid row with `cancel_at_period_end = true` and future period end | Allow |
| Valid paid row with `cancelled_at` set | Reject |

For every rejected call, assert that:
- no row was inserted into `public.site_versions`;
- no row was inserted/updated in `public.site_publications`;
- `public.site_projects.status` and `updated_at` are unchanged.

Also assert function ACLs: authenticated can execute the public RPC; anon cannot; API roles cannot execute the private predicate. Verify SECURITY DEFINER ownership and empty `search_path` for both functions.

## Known limitations before approval

- The SQL has only been authored from a read-only inspection of the live Production RPC and billing constraints. It has not been parsed or executed by PostgreSQL.
- The existing PR #9 PGlite fixtures are simplified and do not replay the complete Production baseline or invoke the actual publication RPC.
- Historical Testing001-only grace-expiry and Test Mode subscription-webhook paths lack the owner lock; they are not included in the current Production baseline or new one-time checkout path. Their exclusion from any Production installation package must remain explicit.
- The full Production payment package, checkout guard, webhook evidence chain, account-deletion behavior, and five legal/business release gates remain separate blockers.
- Do not install this proposal, enable public entitlement enforcement, enable private asset delivery, or deploy checkout Edge Functions based on this document.
