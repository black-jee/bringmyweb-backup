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
- non-null period start/end with `start <= now < end`
- no subscription reference and no `cancelled_at`

`cancel_at_period_end = true` is intentionally allowed while the paid period remains valid. It is a scheduled cancellation, not a forfeiture of already-paid time.

This predicate is deliberately stricter than the public-serving/read entitlement predicate. Existing trial or legacy-review read behavior must not grant permission to write a new publication.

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
| Period end at or before now | Reject |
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

Also assert function ACLs: authenticated can execute the public RPC; anon cannot; API roles cannot execute the private predicate. Verify SECURITY DEFINER ownership and empty search_path for both functions.

## Known limitations before approval

- The SQL has only been authored from a read-only inspection of the live Production RPC and billing constraints. It has not been parsed or executed by PostgreSQL.
- The existing PR #9 PGlite fixtures are simplified and do not replay the complete Production baseline or invoke the actual publication RPC.
- The full Production payment package, checkout guard, webhook evidence chain, account-deletion behavior, and five legal/business release gates remain separate blockers.
- Do not install this proposal, enable public entitlement enforcement, enable private asset delivery, or deploy checkout Edge Functions based on this document.
