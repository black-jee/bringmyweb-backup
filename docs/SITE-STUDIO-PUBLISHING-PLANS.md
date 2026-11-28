# Site Studio publishing plans and billing policy

**Updated:** 25 November 2026  
**Work branch:** `work/dimw-universal-business-template-20261123`  
**Status:** customer pricing catalog and read-only Billing UI slice; checkout remains disabled.

## Confirmed customer offer

| Offer | Duration | Price | Payment |
|---|---:|---:|---|
| Free publishing trial | 24 hours | ₹0 | No payment method or payment details |
| 1 month | 30 days | ₹300 | One-time upfront |
| 3 months | 90 days | ₹700 | One-time upfront |
| 6 months | 180 days | ₹1,200 | One-time upfront |

Paid plans are non-recurring. No automatic renewal or automatic deduction is permitted. The customer must deliberately choose a paid duration and complete a new one-time payment.

The trial begins at the first eligible publication, not account creation or draft creation, and is available once per eligible account for **one selected website only**. The claim is permanently bound to that project. That website pauses after 24 hours and can resume only after a verified paid plan. Every second or later website under the same account requires its own paid plan. Republishing the first website cannot restart the trial. The existing billing foundation currently records a first-publication trial per website, so a reviewed migration must introduce the owner-keyed claim, bind it to the selected project, and safely reconcile existing billing rows before the policy can be enabled.

The existing project-scoped billing model associates an entitlement with a website. Confirm that this per-website commercial scope is acceptable before enabling checkout.

## Source implementation in this checkpoint

- `supabase/functions/_shared/site-publishing-plans.js` is the canonical client-side display catalog.
- Prices are integer paise: 30000, 70000 and 120000.
- Durations are fixed UTC durations: 30, 90 and 180 days; trial is exactly 24 hours.
- The Billing and Publish screens now state the one-free-website-per-account, 24-hour pause, paid second-site and paid-resume rules. These are UI/policy declarations only; trial activation and public entitlement enforcement are not active in the database.
- This catalog is display metadata only. A future Edge Function and database RPC must independently allowlist the plan ID and derive amount/duration server-side. Never trust a browser-supplied amount, currency, expiry, owner ID or payment status.

## Required backend design before checkout

1. Replace the subscription-based customer purchase path with a Razorpay **one-time Order** flow. Do not create Razorpay Subscriptions or mandate/recurring authorizations for these plans.
2. Create orders only server-side after authenticating the owner, verifying site ownership and account status, and validating an allowlisted plan ID. The server derives amount and currency from the canonical server catalog.
3. Verify Razorpay payment signatures on the server and process signed webhooks idempotently. A browser success callback is not proof of payment.
4. Store minimal order/payment references and immutable price/duration snapshots. Never store card, UPI PIN, bank credentials, raw payment payloads or secrets.
5. On confirmed capture, extend the site's access from the later of now or the current valid expiry; prevent duplicate webhook delivery from extending access twice.
6. Enforce entitlement at the public-site read boundary and schedule expiry cleanup. On expiry, unpublish the website while preserving drafts, versions, assets and customer-authored content.
7. A 24-hour trial must be claimed atomically once per eligible account. Concurrent first publications must not create multiple trials. A second website under the same account must not silently receive another free trial.
8. Keep legacy subscription records in a clearly separated review/compatibility state. Do not reinterpret existing subscriptions as one-time purchases.

## Safety and activation gates

- Preview and Testing001 only. Production and Production Supabase must remain untouched.
- Checkout stays disabled until the order endpoint, signature verification, webhook processing, entitlement gate, expiry job, local SQL/pgTAP tests and Preview end-to-end tests are complete.
- Tax treatment remains unconfirmed in the existing billing foundation. Customer-facing tax-inclusive/exclusive pricing must be approved before payment collection.
- The repository's Razorpay test-mode checklist requires an adult authorized representative of the actual merchant account holder to administer the merchant account and approve legal/tax/customer terms. A minor must not administer Razorpay, accept merchant terms, complete KYC or handle live credentials.
- No secrets belong in source, GitHub, chat or browser bundles.

## Verification boundary

The pricing module has focused Node regression tests. These prove catalog constants and date arithmetic only; they do not prove Razorpay connectivity, database enforcement, payment capture, publication expiry, or customer legal/tax readiness.


## Razorpay order verification primitives — source only

- Added `verifyRazorpayCheckoutSignature(orderId, paymentId, signature, keySecret)`. It computes HMAC-SHA256 over the exact `order_id|payment_id` message and compares the hex digest in constant time.
- Added `parseRazorpayOrderPaidEnvelope(rawBodyText, providerEventId)`. It accepts only `order.paid`, requires a paid order and captured payment, matches the payment's order reference, and checks integer amount, full amount paid and INR currency.
- The webhook parser must be called only after verifying the HMAC against the original raw request bytes. It intentionally returns minimal identifiers and monetary fields, not personal payment data.
- Focused tests: `tests/site-studio/razorpay-order-core.test.js`.
- Official API contract references: [Create Order](https://github.com/razorpay/markdown-docs/blob/master/api/orders/create.md), [Checkout signature verification](https://hdfcbank-collectnow-docs.razorpay.com/payments/server-integration/python/integration-steps/), [Order-paid webhook payload](https://d6xcmfyh68wv8.cloudfront.net/docs/webhooks/payloads/orders/), and [Webhook validation](https://hdfcbank-collectnow-docs.razorpay.com/webhooks/validate-test/).

These helpers are not yet connected to a checkout or webhook endpoint. They do not activate a billing account or prove a real/test transaction.
## UI placement and interaction status

- The customer-facing plan catalog is currently inside the authenticated Site Studio workspace under the **Billing** navigation item. It is not part of the public marketing homepage or the BHAVISHYA private owner dashboard.
- The Billing page shows all four offers and the per-website billing status. It is a read-only catalogue/status view; the plan cards are not selectable controls.
- The existing `publish` handler in `src/site-studio/SiteStudioWorkspace.jsx` calls `publish_site_version` directly and does not accept a selected plan ID. Therefore a customer cannot yet choose a paid duration from the publish action.
- Do not describe the plan cards as a working checkout or claim that a plan selection changes entitlement. The preview notice correctly states that checkout is disabled.
- Next UI integration must add a pre-publish plan decision, but the paid options must remain clearly unavailable until server-priced one-time order creation, payment verification, account-wide trial eligibility, and end-to-end entitlement enforcement are validated. The free trial must not be represented as account-wide until the owner-keyed claim is integrated and reconciled with existing rows.


## Review and UX polish — 25 November 2026

- Restructured the read-only plan catalogue so the free 24-hour trial is presented separately from the three paid durations. The paid choices use a clear three-column desktop layout, responsive tablet/mobile layout, and explicit one-time/no-renewal language. The six-month option is marked through its savings information, not presented as an active purchase button.
- This is still a display-only Preview catalogue. No selectable checkout or publish-time plan choice has been added before its backend is ready.
- Additional static SQL review found that the proposed order-creation and finalization routines blocked legacy subscription IDs but did not also block a row marked `legacy_review` when it had no subscription ID. The proposal now blocks both cases until that site's legacy billing state has been reviewed. A source-contract regression test covers the guard.
- This is a source-only correction. Disposable Postgres/pgTAP validation is still required; no SQL was applied and no Edge Function was deployed.
- Remaining blockers: account-level trial integration/reconciliation, entitlement enforcement for public reads/forms/assets, expiry unpublishing, complete local database validation, Test Mode end-to-end testing, and adult merchant/legal/tax approval.


## Live Testing001 recheck — 25 November 2026

A fresh read-only check against Testing001 (project ref `vctyqqzedytovfsayqae`) confirms:

- The existing `public.site_billing_accounts` table still has the legacy subscription-oriented fields; the new one-time order identifiers/plan fields are not present.
- The private `site_billing_agreements` table exists, but the proposed `private.site_publishing_orders` ledger and owner trial-claim ledger are not present.
- The only deployed billing-related Edge Functions are `billing-subscription-preflight` and the legacy `razorpay-webhook`. The proposed `create-site-publishing-order` and `razorpay-order-webhook` functions are not deployed.
- The Test Mode order/webhook source must therefore remain undeployed and checkout disabled until a disposable database validation path and an approved migration plan exist.
- Supabase security advisors also returned existing warnings for unrelated SECURITY DEFINER routines and Auth leaked-password protection. These were recorded as separate review items; no unrelated database permissions or Auth settings were changed.

The Razorpay connector exposed read operations for orders, payments, refunds and payment links, but no merchant-account, API-key, webhook-settings or activation controls. Do not treat connecting the read-only account connector as proof that the application's Test Mode API credentials are configured.


## Order retry and recovery review — 25 November 2026

- Reviewed the actual order-creation Edge Function, webhook handler, SQL proposal and source-contract tests.
- Found that the authenticated create-order RPC inserts a new local order for every call; it does not reuse an order for the same customer intent.
- The Edge Function marks the local order failed on any provider request exception, including timeout/transport ambiguity. A timeout does not prove Razorpay rejected the request; the provider may have created an order while the response was lost.
- The SQL proposal's retry-safe provider-order attachment only covers retrying attachment of the same known provider order ID. It does not solve idempotent order creation or ambiguous provider outcomes.
- Added detailed finding and required remediation in [Order retry and recovery review](SITE-STUDIO-ORDER-RETRY-RELIABILITY-REVIEW.md).
- This is a review/documentation checkpoint only. No code, database, payment, secret, function deployment or Production changes were made. Checkout remains disabled.

## Idempotent order-intent safeguards — 25 November 2026

- The proposed order ledger now includes a client request UUID unique to owner + project, plus a partial unique index that permits only one active order per project.
- An authenticated RPC reuses the existing order for the same intent and rejects reuse of the same intent UUID with a different plan.
- A service-role-only claim RPC ensures only one concurrent request can call the Razorpay Orders API for an order.
- The Edge Function returns an existing provider order for an already-created intent. It does not send a second provider request while the order is requesting or provider_unknown.
- Provider timeout, transport failure, 5xx, malformed success response or attachment failure are treated as ambiguous and moved to provider_unknown, never automatically failed/retried. Definite provider 4xx responses can fail the claimed order.
- Stale requesting claims are conservatively converted to provider_unknown on a later same-intent retry.
- Node source-contract tests and pgTAP proposal checks were extended for these invariants.

This is not a complete reconciliation implementation. A provider-accepted order whose response was lost remains blocked until a secure server-side receipt lookup/reconciliation process can prove the exact matching Razorpay order. The publish UI does not yet generate/pass the client request UUID. SQL remains proposal-only and unvalidated on disposable Postgres; no payment functions were deployed. Checkout remains disabled.

## Preview verification — 25 November 2026

Render Preview deployment `dep-dc2vikajnfac73d84bqg` for commit `18f6219e1a9db708ceaa875a18152392ad4096df` is LIVE. Its build log reports 951 tests passed and zero failed, followed by a successful Vite production build and Render route preparation. This validates source-contract tests and the static frontend build only; it does not validate SQL/pgTAP, deployed Edge Functions, Razorpay connectivity or any payment transaction.

## Receipt reconciliation source checkpoint — 25 November 2026

- Added `reconcile-site-publishing-order`, an internal-only Test Mode recovery endpoint protected by both a verified service-role JWT and a separate high-entropy server environment token.
- It retrieves a local order's minimal receipt context through a service-role-only RPC, finds exactly one Razorpay order by receipt (or fetches the already attached provider order by ID), and validates exact receipt, order ID, INR currency, amount and state.
- It attaches the recovered provider order idempotently. For an order reported paid, it separately requires exactly one captured payment for the exact order and full amount before calling the existing payment finalizer. A paid order status alone never grants entitlement.
- Zero matches remain retryable. Duplicate receipt matches, multiple captured payments or mismatched references/amount/currency are blocked for manual review. Temporary payment lookup failures remain eligible for the signed webhook retry.
- Added strict parser tests, endpoint source-contract tests, SQL proposal RPC and pgTAP privilege checks.
- The SQL remains unapplied; function remains undeployed; server secrets remain unconfigured. No Razorpay API request, order or payment was made. Checkout remains disabled.


## Trial scope decision — approved 25 November 2026

Option A is approved: one selected website receives the account's single 24-hour free trial. A retry for that same website must return the original claim; a different website under the same account must be rejected. The trial does not grant an account-wide publication entitlement. Paid plans remain per-website, one-time purchases. This product decision does not authorize applying SQL, deploying Supabase functions, enabling checkout, or changing Production/Testing001.


## Selected-site publish-trigger integration — proposal only

An inert SQL proposal now connects first publication to the owner-keyed trial claim and writes the per-site trial row with the claim's immutable timestamps. It is not applied and does not activate the trial. The current public slug/RLS path still checks publication state rather than entitlement, and the site asset bucket is public. Therefore the trigger integration must remain disabled until public read/form/asset enforcement and expiry unpublishing are complete and tested. See `supabase/validation/site_studio_selected_site_trial_publication_integration_proposal.sql` and `tests/site-studio/selected-site-trial-publication-integration.test.js`.


## Public entitlement and expiry design — proposal only

A canonical public entitlement predicate and bounded expiry/unpublish worker are drafted in `supabase/validation/site_studio_public_entitlement_enforcement_proposal.sql`. The private rollout flag defaults OFF, legacy-review sites remain accessible until grandfathering is approved, and both legacy enquiry and unified-form inserts are guarded. The expiry worker preserves drafts, versions, assets and submissions. This is source-only and not deployed. The public asset bucket remains public, so the enforcement flag must not be enabled until private-bucket signed-URL delivery is implemented for both editor and public rendering. See `docs/SITE-STUDIO-PUBLIC-ENTITLEMENT-AND-EXPIRY.md`.
