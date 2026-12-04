# Payment entitlement implementation gap analysis

Status: read-only Preview inspection on 2026-12-04. This document records observed contracts; it does not authorize database changes, Edge Function deployment, Production access, or payment activation.

## Verified Preview contracts

Project inspected: Testing001 `vctyqqzedytovfsayqae`.

### Current order ledger

The private `site_test_payment_orders` ledger stores one order per project intent with:
- project and owner identity;
- client request UUID;
- plan, amount in paise, INR currency, duration;
- provider order/payment IDs;
- status and verification/webhook evidence timestamps;
- final publication version and timestamp.

The webhook evidence table stores provider event ID, order/payment identity, payload hash, event timestamp, delivery count, processing status, and verification source.

### Current checkout creation limitations

The deployed `public.create_site_test_payment_order(uuid,text,uuid)` RPC:
- accepts only the server allowlist: ₹300/30 days, ₹700/90 days, ₹1,200/180 days;
- requires the project to be a draft;
- requires a registered template release;
- rejects any existing publication or `site_billing_accounts` row;
- rejects a paid order requiring reconciliation;
- reuses an existing same-plan pending order;
- blocks a different plan while a pending/requesting/provider-unknown/created order exists.

This is a first-purchase flow, not an upgrade flow. It cannot calculate proration against an active entitlement.

### Current payment finalizer limitations

The deployed `public.complete_site_test_payment_order(text,text,integer,text)`:
- verifies immutable order amount/plan/duration consistency;
- serializes work with owner/project advisory locks;
- supports first purchase and narrowly constrained expired-trial conversion/repair;
- publishes the latest registered draft and creates/updates the billing row;
- activates the purchased plan for the full configured duration;
- does not accept an upgrade order against an active paid entitlement;
- does not bind a payment order to a quoted source entitlement version or proration credit.

The current finalizer is transactional and idempotent for its supported first-purchase/repair states. Preserve these safeguards rather than replacing the function with a simplified implementation.

### Current browser checkout behavior

`src/site-studio/SiteStudioWorkspace.jsx` calls:
- `create-site-test-payment-order` for Preview/Test Mode;
- `create-site-publishing-order` for the separate Production lane;
- `verify-site-test-payment` / `verify-site-publishing-payment` after checkout.

The browser already persists a client request ID and has recovery messaging. It currently tells the customer to resolve an existing Test Mode order before switching plans. Checkout dismissal does not activate a plan.

## Required implementation shape

1. Add a server-generated quote RPC for an upgrade. It must lock/read the active billing row and bind the quote to owner, project, template identity, source order/payment, source period start/end, target plan, credit, due amount, and expiry.
2. Use integer paise. Compute unused credit as floor(original paid amount × remaining eligible seconds ÷ original entitlement duration seconds). Cap credit at the target plan price; amount due cannot be negative.
3. Add explicit order intent types (initial purchase vs upgrade) and immutable quote/source references. A unique active order constraint must not prevent legitimate upgrade recovery, but must prevent multiple simultaneously payable intents for the same source entitlement.
4. On verified capture, revalidate quote expiry and source entitlement identity under the same owner/project locks. Only then replace the active entitlement with the target plan, starting the full target duration at the verified activation timestamp.
5. Failed, cancelled, stale, or unknown checkout must not reduce or replace the existing entitlement. Unknown provider state remains recoverable and blocks conflicting payable orders until reconciliation.
6. A terminal abandoned order may be released only after provider reconciliation proves it unpaid/cancelled/expired. Preserve the order and evidence rows for audit. Never infer provider failure from Razorpay modal dismissal.
7. Keep the existing first-purchase and trial flows regression-tested and behaviorally unchanged.
8. Bind the entitlement to one project/template identity. Republish must not create an order, change start/end timestamps, or extend expiry.

## Important separation

The repository contains a separate Production one-time publishing package and Production Edge Functions. Do not conflate that path with the deployed Preview Test Mode ledger. Production Supabase, live Razorpay, secrets, and deployments remain out of scope until separately approved.

## Validation still required

- Inspect the complete current Edge Function sources and frontend request/response contracts before editing.
- Build a disposable PostgreSQL 17 fixture from the repository's actual migration chain.
- Add SQL regression tests for proration boundaries, stale quotes, concurrency, order state transitions, and idempotent/delayed evidence.
- Add Edge Function tests for Razorpay status reconciliation and browser callback distrust.
- Run existing UI/unit tests and browser E2E against isolated Preview fixtures.
- Do not apply any migration to Testing001 or Production until the branch implementation and disposable replay pass review.
