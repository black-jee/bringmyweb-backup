# Site Studio legacy publishing finalizer — Testing001 audit

**Audit date:** 2026-11-29  
**Environment:** Supabase Testing001 only (`vctyqqzedytovfsayqae`)  
**Method:** Read-only inspection of live PostgreSQL function definitions/ACLs and deployed Edge Function source. No data or configuration was changed.

## Verified live database behavior

The installed `public.complete_site_publishing_order(text,text,integer,text)` function is a SECURITY DEFINER function with EXECUTE granted to `service_role` and `postgres` only (not `anon` or `authenticated`).

Its current lock/write sequence is:

1. Validate provider order/payment references, amount and INR currency.
2. Lock the matching `private.site_publishing_orders` row with `FOR UPDATE`.
3. For an already-paid replay, compare payment ID, amount and currency, then read the billing period end.
4. For a first finalization, mark the private order paid.
5. Insert or upsert `public.site_billing_accounts`, setting/advancing the one-time entitlement period.

It does **not** acquire the per-user deletion advisory lock, the project-scoped `site-test-payment:` advisory lock, or publication/project row locks. It does not publish a site itself. The webhook wrapper locks its webhook event row and then calls this same finalizer, so it inherits the finalizer's missing user/project serialization.

The installed `public.create_site_publishing_order(uuid,text,uuid)` function does take the per-user active-account/deletion guard, then locks the project row, then locks/inserts the private order row. It does not use the shared project advisory lock used by the newer Test Mode lane.

## Verified deployed Edge callers

The following Testing001 Edge Functions are ACTIVE:

- `verify-site-publishing-payment` v14, JWT verification enabled. It authenticates the user, obtains checkout context through the owner-scoped RPC, verifies the Razorpay checkout signature, fetches the provider payment, checks order/payment/amount/currency and captured status, then invokes `complete_site_publishing_order` with the service-role client. Its handler is fail-closed unless all of these environment gates are exactly true: `DIMW_BILLING_CHECKOUT_ENABLED`, `DIMW_BILLING_TERMS_APPROVED`, `DIMW_BILLING_TAX_APPROVED`, `DIMW_BILLING_ADULT_REPRESENTATIVE_VERIFIED`, `DIMW_BILLING_PUBLIC_ENTITLEMENT_RELEASED`; it also requires `RAZORPAY_MODE=test`. The audit did not inspect secret values and therefore does not claim these gates are currently open.
- `razorpay-order-webhook` v10, JWT verification disabled as expected for a provider webhook. It requires `RAZORPAY_MODE=test`, validates the webhook and calls `complete_site_publishing_order_from_webhook`, which calls the legacy finalizer.
- `reconcile-site-publishing-order` v11, JWT verification enabled at the platform layer and additionally requires the service-role bearer plus a separate reconciliation token, and `RAZORPAY_MODE=test`. It invokes the legacy finalizer after provider reconciliation.
- `create-site-publishing-order` v13, JWT verification enabled. It requires the same five billing approval gates and Test Mode before creating/reusing an order.

The database ACL and deployed callers establish that this is an installed legacy path, but do not establish that customer checkout is currently enabled. No secrets, payment data, orders, or customer records were read.

## Assessment

**Release blocker for any future activation of the legacy publishing lane.** The newer pending canonical Test Mode migration does not replace this legacy finalizer or the legacy order-creation lock protocol. The migration therefore cannot be described as establishing one unified lock hierarchy across every installed payment writer.

This finding is distinct from the expiry-worker lock inversion documented in the preceding audit. The legacy finalizer does not itself update publication rows, so this audit does not claim that it reproduces the publication-trigger deadlock. Its missing per-user serialization remains a deletion-race concern; its order-first/billing-second sequence also remains outside the documented user → project → publication → billing → project-row protocol.

## Required remediation before enabling the legacy lane

1. Decide whether the legacy one-time publishing lane is still required. If retired, keep its checkout/webhook/reconciliation gates closed and document a controlled retirement plan; do not delete historical payment evidence.
2. If retained, replace the finalizer with an owner/project-scoped guarded RPC that derives the owner/project from the private order row, takes the per-user deletion lock first, rechecks the Auth/deletion barrier, takes the shared project advisory lock, then locks rows in the canonical order.
3. Bring legacy order creation, provider-request claim/attach/fail/unknown helpers, webhook finalization and reconciliation under one reviewed lock protocol. Do not blindly reuse the Test Mode function without validating the legacy ledger's state model.
4. Add disposable PostgreSQL tests for concurrent account deletion vs finalization, duplicate webhook delivery, finalization vs order reconciliation, and finalization vs expiry. Add real two-session PostgreSQL concurrency tests; static checks/PGlite alone do not prove lock behavior.
5. Reinspect live ACLs and deployed callers after an approved migration. Do not apply SQL or deploy changes without explicit approval.

## Change record

- Read-only SQL and deployed Edge source inspection only.
- No migration applied; no Edge Function deployed; no environment variable changed.
- No Razorpay API call, payment, refund, order, subscription, or webhook replay initiated.
- No CI run, deployment, or PR merge initiated.
- PR #2 remains draft/open/unmerged.
