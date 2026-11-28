# Razorpay one-time order retry and recovery review

**Date:** 25 November 2026  
**Branch:** `work/dimw-universal-business-template-20261123`  
**Status:** review finding; checkout remains disabled; no database or payment changes.

## Verified source behavior

The current `create-site-publishing-order` Edge Function:

1. Calls `create_site_publishing_order`, which always inserts a new local pending order and creates a fresh receipt.
2. Sends a Razorpay Orders API request with a 12-second timeout.
3. On any thrown provider request error, calls `fail_site_publishing_order` and returns a generic provider-unavailable response.
4. On a successful provider response, attaches the provider order ID to the local order.
5. If attaching fails, it attempts to mark the local order failed.

The SQL proposal supports safe retry of attaching the **same** provider order ID to a local order already in created/paid state. It does not currently make local order creation idempotent or reuse an existing pending order for the same customer intent.

## Failure window

A timeout or connection interruption does not prove that Razorpay rejected the request. The provider may have created an order while the application did not receive its response. The current catch path marks the local order failed. A later customer retry creates a new local order and a new receipt.

This does not itself grant access or expose checkout after the failed request, but it can leave an orphaned provider order and makes reliable reconciliation harder. The same ambiguity exists if Razorpay creates an order but the local provider-order attachment fails.

## Required correction before checkout

- Introduce a client-generated idempotency key for a single publish/plan intent, validated and uniquely constrained by owner + project + intent key in the database.
- Make the authenticated create-order RPC return the same live pending/created local order for a repeated intent key instead of inserting another row.
- Persist a stable provider receipt per local order. Add a documented reconciliation path for ambiguous provider outcomes; do not assume a network timeout means provider-side failure.
- Separate definite provider rejection from ambiguous timeout/transport failure. Do not mark an ambiguous order failed until reconciliation proves no usable provider order exists or an explicit safe expiry policy is applied.
- Make provider-order attachment and retry behavior deterministic; reject conflicting provider IDs and preserve already-paid orders.
- Add tests for duplicate client requests, concurrent requests, provider timeout after remote acceptance, attachment failure, retry after timeout, repeated webhook delivery, and payment collision.
- Keep all retry state private and never trust a browser-supplied amount, owner, payment status or expiry.

## Other verified blockers remain

- SQL proposal has not been validated with disposable PostgreSQL/pgTAP.
- Proposed order ledger and account trial ledger are absent from Testing001.
- Proposed create-order and order-paid webhook functions are not deployed.
- Account-wide one-trial-per-account reconciliation is not integrated.
- Public site reads, forms/enquiries and asset delivery are not all gated by entitlement.
- Expiry unpublishing is not implemented end-to-end.
- Test Mode credentials and webhook secret are not configured.
- Tax, terms and merchant-authority gates remain unapproved.

## Safety boundary

No SQL was applied. No Testing001 or Production writes were made. No Edge Function was deployed. No credentials were read or changed. No Razorpay order or payment was created. Checkout remains disabled. Production remains untouched.

## Next engineering sequence

1. Design the idempotency key and pending-order state machine.
2. Add local SQL and Edge Function tests for duplicate/concurrent/retry/ambiguous outcomes.
3. Validate on an isolated disposable Postgres/Supabase environment.
4. Only then integrate publish-time plan choice and continue with account trial and entitlement enforcement.
5. Keep Test Mode checkout disabled until all gates and an authorized adult merchant representative's approvals are in place.

## Implemented source-level retry safeguards — 25 November 2026

The proposal and Edge Function source now include a conservative idempotency state machine:

- Each publish/plan intent supplies a UUID `clientRequestId`; the database binds it to owner + project and rejects reuse with a different plan.
- A partial unique index permits only one active local publishing order per project.
- A service-role-only claim RPC atomically moves one pending order into `requesting`; concurrent requests cannot each call Razorpay.
- Replays for an already-created order return the same stored provider order ID instead of creating another provider order.
- A timeout, transport error, provider 5xx, malformed provider response, or failed provider-order attachment moves the order to `provider_unknown`. It is not automatically resubmitted.
- A provider 4xx is treated as a definite rejection and can mark the claimed order failed.
- A stale `requesting` claim older than two minutes is converted to `provider_unknown` when the same intent is retried. This avoids assuming a crashed request was rejected.
- Provider-order attachment accepts a retry from `requesting` or `provider_unknown`, and still treats attaching the same provider ID as success.
- The pgTAP proposal tests now cover the new RPC privileges and unique-index invariants. Node source-contract tests cover request IDs, atomic claim, replay behavior and ambiguous outcomes.

### Important remaining limitation

This does **not** automatically discover a Razorpay order after a timeout where the provider accepted the request but the response was lost. Such an order remains `provider_unknown` and requires a secure reconciliation procedure before it can be resumed or failed. This is deliberately safer than blindly creating a second order. A future reconciliation worker/admin process must query provider-side order records by the stored receipt using server credentials, validate amount/currency/receipt, and attach the one matching provider order; zero or multiple matches must remain blocked for review.

### Validation boundary

These are committed source/proposal changes only. The SQL has not been applied, and neither Node tests nor pgTAP have yet been run in this chat. Render's build pipeline is the next automated check for source-contract tests and static build. No Razorpay calls, DB writes, migrations, function deployments, secrets or Production changes were made. The browser publish UI still does not generate or pass `clientRequestId`; checkout remains disabled.

## Preview source-test verification — 25 November 2026

- The Render Preview pipeline for commit `18f6219e1a9db708ceaa875a18152392ad4096df` completed successfully and is LIVE as deployment `dep-dc2vikajnfac73d84bqg`.
- Render build logs reported `951` tests, `951` passed, `0` failed; Vite production build and Render static-route preparation also completed.
- The first test run exposed an outdated source-contract assertion after the success response was refactored into a helper. The test expectation was corrected, then the next Preview build passed.
- This is Node/source-contract + frontend build verification only. It does not execute the SQL proposal, pgTAP tests, Supabase Edge Functions, Razorpay Test Mode, checkout, webhook or expiry behavior.

## Receipt-based reconciliation source implementation — 25 November 2026

The repository now contains a server-only recovery path for an ambiguous provider order:

- `supabase/functions/_shared/razorpay-reconciliation-core.js` parses the minimal fields from a receipt-filtered order collection and captured-payment collection. It requires exactly one receipt match and exactly one captured payment for the exact order; validates order ID, receipt, amount, currency, paid amount and payment/order relationship; and returns no customer or payment-instrument fields.
- `supabase/functions/reconcile-site-publishing-order/index.ts` accepts only a local order UUID. It requires a valid Supabase service-role JWT **and** a separate high-entropy internal reconciliation token, checks Test Mode, reads only the minimal private order context, and queries Razorpay by the stored unique receipt. If the provider order ID is already attached, it fetches that exact order ID instead.
- The function attaches only the single exact provider order. If Razorpay reports the order as paid, it separately fetches that order's payments and calls the existing idempotent finalizer only when exactly one captured payment matches the full amount and INR currency. Merely seeing `status=paid` on an order is not enough to grant access.
- Zero receipt matches remain pending for retry; multiple matches or mismatches require manual review. Provider/payment lookup failures leave the order linked and awaiting the signed `order.paid` webhook. Database finalizer errors return 503 and do not acknowledge success.
- `get_site_publishing_order_reconciliation_context(uuid)` is added to the inert SQL proposal, returns minimal order metadata, and is executable only by `service_role`.
- `supabase/config.toml` registers the function with JWT verification enabled. Node tests cover exact receipt matching, duplicate matches, price/currency/state mismatch, paid amount, captured payment matching and internal endpoint source contracts. pgTAP proposal checks cover the service-role-only context RPC.

### Safety / deployment boundary

This is source-only. The reconciliation SQL is not applied, the function is not deployed, and the internal token / Test Mode credentials are not configured. No provider request was made and no order/payment was created. The existing checkout approval gates remain false/unconfigured; the new endpoint independently requires Test Mode and two server-only credentials. It must not be invoked from a browser or shipped with either secret in a client bundle.

The Node test/build pipeline must pass before treating this source checkpoint as validated. pgTAP and actual Test Mode behavior still require an isolated disposable Supabase environment and an authorized adult merchant representative's approvals. Production and Testing001 remain untouched.


### Follow-up source fix — 25 November 2026

- A follow-up review found the internal reconciliation endpoint's Bearer-token regular expression was over-escaped, which would have rejected ordinary `Authorization: Bearer <token>` headers. The pattern is corrected to parse whitespace after `Bearer`.
- Added a source-contract assertion that locks the exact Bearer header parser in place.
- Render Preview deployment `dep-dc2vrap3lhoc73dem4sg` for commit `855e1c4594a8def2b8f3d89fb9a32ebc1c77d259` is confirmed LIVE. The build ran the repository prebuild checks and completed the frontend build. This does not type-check/deploy the Supabase Edge Function or validate SQL/pgTAP.
- No database was accessed or changed; no Razorpay request/order/payment was made. Checkout remains disabled.

- Added `test:billing-edge-runtime` to the Preview prebuild: Deno 2.9.6 successfully type-checked `reconcile-site-publishing-order/index.ts`.
- The same deployment completed 3/3 existing Deno runtime tests and 963/963 Site Studio Node tests (0 failures), alongside the release checks and Vite build.


## Billing Edge Function type-check and webhook contract — 25 November 2026

- Expanded `test:billing-edge-runtime` to Deno-check all three one-time publishing functions: create order, Razorpay order webhook and receipt reconciliation.
- Added a webhook execution-order source contract: POST/Test Mode guard, bounded raw-body read, HMAC verification before JSON parsing, then the service-role payment finalizer.
- Render Preview deployment `dep-dc30660429is73foetk0` for commit `d5f7fb49a5d6b596052d0eb9d04d2fc129ce10ec` is **LIVE**.
- Build logs report **966 tests passed, 0 failed**, and successful Vite build/static-route preparation. The prebuild invoked Deno 2.9.6 type-check for all three billing Edge Functions.
- This remains source/build validation only. No Supabase function was deployed, no SQL/pgTAP was executed, no credentials were configured, and no Razorpay request/payment was made.


## Latest Preview verification — 25 November 2026

- Latest Preview deployment: `dep-dc307n26bj7c73cfstk0`, commit `55c37c39b3aab19bb0de34209013328aed3f5b8c`, LIVE.
- Render build: 966 tests passed, 0 failed; Deno type-check for create-order, order-webhook and reconciliation Edge Functions; Vite build/static routes succeeded.
- Account-trial claim proposal now has idempotent retry ordering, active-account validation, fail-closed legacy-history handling and a dedicated pgTAP proposal test.
- No SQL/pgTAP execution, Supabase Edge Function deployment, secrets, Razorpay requests/payments, or Production changes occurred.
