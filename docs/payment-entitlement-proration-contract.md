# Site Studio payment entitlement and checkout recovery contract

Status: implementation specification for Preview work only. This document does not authorize a database migration, deployment, Production change, or payment activation.

## Product rules

- A paid purchase or eligible 24-hour trial is bound to exactly one website and its selected template identity.
- During the entitlement window, the owner may edit and republish that same website/template without a per-publish charge or publish-count limit.
- Republishing never creates a new order, charges the customer, changes the entitlement start, or extends the expiry.
- An entitlement cannot be transferred to another website or used to switch templates. A different template requires its own eligible trial or purchase.
- The trial follows the same website/template lock and unlimited-republish rules for 24 hours. Trial eligibility remains one per eligible account.
- Expiry blocks new publication/republishing according to the existing enforcement policy, but does not delete website data.

## Paid plan upgrade and proration

- Upgrades apply to the same website/template only.
- The backend calculates unused value from the active entitlement; client-supplied prices, remaining days, credits, and totals are never trusted.
- Formula: unused credit = floor(original plan price in minor currency units * remaining eligible seconds / original entitlement duration in seconds).
- Amount due = max(0, target plan price - unused credit). Use integer paise throughout; never floating-point currency.
- The quote is bound to the customer, website, source entitlement/version, target plan, calculated credit, amount due, and a short expiry. Revalidate all source state atomically when creating/finalizing the upgrade.
- If the authoritative amount returned for the reserved Razorpay order differs from the earlier displayed quote, show the exact order amount and the credit locked into that order, then require explicit customer confirmation before opening Checkout. If declined, preserve and resume that same order; do not create another payable order.
- The existing entitlement remains effective unless and until the upgrade payment is verified. A failed, cancelled, expired, or unpaid upgrade must not reduce or replace the existing entitlement.
- On verified successful upgrade payment, activate the target plan for its full configured duration from the upgrade activation timestamp. Republish does not alter this timestamp or expiry.
- Duplicate and delayed provider events must be idempotent. A payment for a stale quote must not overwrite a newer entitlement; reconcile or refund/escalate rather than silently granting inconsistent access.
- Do not infer or implement downgrade, stacking, or cash refund behaviour from this upgrade rule; those require a separate explicit product policy.

## Abandoned checkout and plan switching

- Closing/dismissing the checkout UI is not proof that the provider order is unpaid.
- Before an order is marked abandoned/released, the server must query or reconcile the provider order/payment state and process any verified success.
- Razorpay's documented Orders API states are `created`, `attempted`, and `paid`: `created` remains until a payment is attempted; `attempted` remains until a payment is captured; `paid` prevents further payment requests. The documented order lifecycle does not provide a customer-cancelled or expired order state.
- Therefore, once a Razorpay order exists in `created` or `attempted`, checkout dismissal or zero amount paid is not enough to mark it abandoned or release the plan lock. Preserve the same provider order and let the customer resume/check that order. Do not offer a different payable plan while the old order may still accept payment.
- A new plan selection may create a new order only before a provider order exists, or after a definitive provider rejection proves no provider order was created. If the provider later adds a documented terminal cancellation/expiry operation, review and test it before using it to release the lock.
- Repeated clicks for the same active checkout request must not create duplicate provider orders.
- If provider status is unknown or unavailable, retain a recoverable pending/unknown state and offer retry/status refresh; do not release the order or create a conflicting payable order until reconciliation resolves the ambiguity.
- Preserve every local order for audit; never delete an order to make another plan selectable.

## Required verification

1. Active entitlement permits repeated publish/republish for the same website/template, with no payment order and no expiry change.
2. Another website/template is denied under that entitlement.
3. Expired entitlement denies publication while preserving saved website data.
4. Proration calculations cover zero, partial, near-full, exact-expiry, rounding, and credit-greater-than-target-price cases.
5. Successful upgrade grants the full new duration from activation; failed/cancelled upgrade preserves old entitlement.
6. Concurrent upgrade attempts and stale quotes cannot double-spend unused credit.
7. Checkout dismiss/cancel, definitive provider failure, unknown provider status, delayed success, duplicate webhook, and plan switching are tested.
8. Existing paid orders and the free-trial flow remain unchanged unless explicitly covered by regression tests.
9. All database and Edge Function tests run against disposable PostgreSQL/isolated Preview fixtures before any Preview migration is considered.

## Release boundaries

- Target branch: `feat/payment-entitlements-proration`.
- Preview/Testing001 only after review and disposable regression tests.
- Production Supabase, Production credentials, live Razorpay, and Production deployment remain untouched.
- Existing PR #11 remains draft, open, and unmerged.
