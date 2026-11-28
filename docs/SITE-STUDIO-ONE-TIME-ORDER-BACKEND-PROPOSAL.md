# One-time publishing order backend proposal

**Date:** 25 November 2026  
**Branch:** `work/dimw-universal-business-template-20261123`  
**Status:** source proposal only — not applied to any Supabase project.

## Product offer

- Free publishing trial: 24 hours, no payment method, no automatic conversion.
- 1 month: ₹300 (30 days), one-time upfront.
- 3 months: ₹700 (90 days), one-time upfront.
- 6 months: ₹1,200 (180 days), one-time upfront.
- No subscription, mandate, recurring charge or automatic renewal.

## Latest price confirmation — 25 November 2026

The user confirmed ₹700 for 90 days. This supersedes the earlier ₹600 checkpoint. The authoritative amounts are ₹300 / 30 days, ₹700 / 90 days and ₹1,200 / 180 days (30,000 / 70,000 / 120,000 paise).

## Backend proposal

`supabase/validation/site_studio_one_time_orders_proposal.sql` proposes:

1. A private order ledger containing only owner/site IDs, allowlisted plan ID, integer paise amount, currency, duration, provider order/payment references, state and timestamps.
2. An authenticated owner RPC that verifies site ownership and derives the amount/duration from the server allowlist.
3. Service-role-only RPCs to attach the Razorpay order ID and finalize a payment after server-side signature verification and captured-payment confirmation.
4. Idempotent finalization: replaying the same paid order/payment pair does not extend access a second time.
5. A paid entitlement period is extended from the later of the current paid/trial expiry or now. Saved drafts, versions and assets are not touched.

The old subscription identifier blocks new one-time orders until its legacy record has been reviewed. The proposal does not silently convert or cancel old subscriptions.

## Current source-only safeguards

- Shared plan allowlist: `supabase/functions/_shared/site-publishing-plans.js`.
- Razorpay checkout HMAC and `order.paid` payload validation: `supabase/functions/_shared/razorpay-webhook-core.js`.
- Unit tests: `tests/site-studio/billing-pricing-policy.test.js` and `tests/site-studio/razorpay-order-core.test.js`.
- Database contract tests: `supabase/tests/site_studio_one_time_orders.test.sql`.

## Not implemented yet

- The SQL proposal has not been validated against a disposable local Postgres/Supabase stack.
- There is no order-creation Edge Function, checkout client action, payment-verification endpoint or order webhook handler wired to these RPCs.
- The public website read path and direct anonymous table policies are not yet gated by trial/paid entitlement expiry.
- The account-wide one-trial-per-account rule is not yet implemented; the current legacy trial trigger is per website.
- The existing cron job only expires old subscription grace periods. It does not unpublish expired trial/paid websites.
- Razorpay test credentials and webhook secret have not been configured.

## Required validation before applying

1. Review every existing Testing001 billing row and publication before changing the schema. The proposal changes the billing amount check and the trial-window constraint.
2. Run the full Site Studio migrations plus this proposal on a disposable local Supabase stack.
3. Run all pgTAP suites and Node/Deno tests, including replay, amount mismatch, wrong owner, subscription legacy, duplicate payment and concurrency cases.
4. Build and test the order creation, verification and signed webhook Edge Functions in Razorpay Test Mode.
5. Implement and test the account-wide trial claim and public read/expiry enforcement before enabling publishing access rules.
6. Get an authorized adult merchant representative to review the merchant account, customer terms and tax treatment. Do not place live credentials in source, chat or browser code.
7. Obtain explicit approval before applying any migration or deploying payment functions to Testing001. Production remains untouched.

## Self-test approach

Before any real customer payment, use automated unit tests and a fully isolated test environment. Verify all four price choices, no payment details for the free trial, no automatic renewal, server-derived amounts, invalid-signature rejection, unpaid/uncaptured rejection, duplicate webhook idempotency, expiry/unpublish, and preservation of saved content. A live transaction is not required to test these logic paths.


## Edge Function source prepared

- `supabase/functions/create-site-publishing-order/index.ts`: authenticated owner endpoint; validates site and plan input; calls the database RPC for server-derived price; creates a Razorpay Order in Test Mode; checks the provider response; stores the provider order ID; returns only the public Key ID and order details. It is fail-closed unless explicit checkout, terms, tax and adult-representative review flags are present.
- `supabase/functions/razorpay-order-webhook/index.ts`: Test Mode only; verifies the HMAC over the exact raw request bytes; accepts only a valid captured `order.paid` event; calls the idempotent database finalizer; acknowledges only after the database commits.
- `supabase/config.toml`: checkout endpoint requires JWT; webhook endpoint disables gateway JWT only because it performs its own Razorpay HMAC verification.
- Static contract tests: `tests/site-studio/razorpay-order-edge-contract.test.js`.

These Edge Functions are committed source only. They have not been deployed to Supabase. The database proposal must be validated and approved first. No Test Mode or Live Mode secrets are configured. The adult-representative flag is only a fail-closed configuration guard, not identity verification or proof of legal approval.


## Testing001 read-only discovery — 25 November 2026

The existing billing foundation migrations are already present in Testing001. This is separate from the one-time-order proposal above, which remains unapplied.

Read-only catalog and aggregate checks found:

- 93 Site Studio projects and 25 billing-account rows; 68 projects currently have no billing row.
- 22 rows are legacy_review; 3 rows are trialing.
- The 22 legacy rows include 19 currently published sites and 3 unpublished sites. The 3 trialing rows are all published.
- Six owners have billing rows; four have multiple rows, and one owner currently has more than one trialing row. The largest owner grouping has 16 billing rows.
- Current public RLS policies for site_projects, site_publications, and site_versions check only the publication pointer / is_published; they do not check billing entitlement.
- The scheduled expire_site_billing_grace_periods task changes only expired grace rows to paused. It does not unpublish a site.
- The existing first-publication trigger creates a per-project trial row. It does not atomically claim a single trial for the owner account.

These findings change the implementation requirements:

1. Do not bulk-convert or delete the 22 legacy-review rows. Preserve all 19 currently published legacy sites until an explicit, reviewed grandfathering policy exists.
2. Do not infer that the three current trial rows can simply be retained as three account-level trials. Reconcile them by owner under a documented grandfathering rule; the owner with multiple trial rows must not be silently penalized or have existing sites unpublished.
3. Account-wide trial claims must be atomic and keyed to the account owner. New claims must serialize concurrent first publications and must never reset on republish or a second site.
4. Public entitlement enforcement must be added consistently to the public slug resolver, direct anonymous RLS policies, public enquiry/form submission paths, and any asset paths that expose gated content. A UI-only gate is insufficient.
5. The expiry task must unpublish only expired trial/paid publications while preserving project drafts, versions, assets, enquiries and submissions according to the approved retention policy.
6. Classify the 68 projects without billing rows before enabling any enforcement. Missing billing rows must not accidentally make existing sites inaccessible or grant a new trial.
7. The current one-time-order proposal must be reconciled with the live Testing001 table constraints and data before local migration validation. Its proposed amount check and trial-window constraint are not ready to apply as-is.

No database writes were performed during this preflight. No migration was applied, no function was deployed, no secrets were configured and no payment was initiated. Production was not accessed or changed.


## Follow-up design review — 25 November 2026

See [Account-wide trial and entitlement design](SITE-STUDIO-ACCOUNT-ENTITLEMENT-DESIGN.md). Static review identified a constraint conflict: the proposal's replacement trial-window constraint rejects conversion of an existing trial row to active because the existing immutable first-publication/trial timestamps remain non-null. Correct this before local validation; do not clear the timestamps or remove the immutability trigger. Account-wide trial claims, legacy reconciliation, public read/form/asset enforcement and expiry unpublish remain unimplemented.


## Aggregate reconciliation follow-up — 25 November 2026

See [Testing001 billing reconciliation](SITE-STUDIO-TESTING001-BILLING-RECONCILIATION.md) for the SELECT-only project matrix, owner-level multiplicity and aggregate integrity checks. The 68 projects without billing rows are currently unpublished, but must not be granted trials automatically. One owner currently has three per-project trial rows; grandfathering and account-level policy remain unresolved.


## Review correction — 25 November 2026

Correction to the prior checkpoint: the earlier claim that the one-time-order proposal's replacement `site_billing_trial_window_check` rejects an existing trial row after it changes to `active` was a false positive. The full CHECK has an OR branch that accepts non-legacy rows retaining the immutable first-publication timestamp and matching 24-hour trial end. A separate `active` branch permits paid-only rows with NULL trial timestamps and a non-null paid period end. Keep this as a local validation case, not a confirmed blocker. The actual unresolved work remains account-wide trial uniqueness, legacy/grandfathering decisions, public entitlement enforcement, and expiry/unpublish. See the correction and entitlement-scope section in `SITE-STUDIO-ACCOUNT-ENTITLEMENT-DESIGN.md`.


## Public asset and submission entitlement audit — 25 November 2026

- SELECT-only Testing001 catalog/function inspection confirms `site-studio-assets` is a public bucket; it currently contains 4 objects across 3 project prefixes. Public Site Studio rendering uses `getPublicUrl`. Do not flip the bucket private without a compatibility migration because existing published sites may lose images.
- Live `get_published_site`, `submit_site_enquiry`, and `submit_site_form` function definitions do not reference `site_billing_accounts` or `billing_status`. Their current public flow is publication-based. Entitlement must cover these RPCs plus direct anonymous RLS reads on projects/publications/versions.
- Added asset delivery transition and public RPC enforcement requirements to `SITE-STUDIO-ACCOUNT-ENTITLEMENT-DESIGN.md`. No bucket, object, policy, function, publication or customer record changed.
- Supabase Storage public-bucket behavior: public retrieval bypasses Storage object read policies; private bucket delivery requires authorized download or signed URLs. See Supabase Storage bucket fundamentals: https://supabase.com/docs/guides/storage/buckets/fundamentals.


## One-time payment finalizer hardening — 25 November 2026

- Static review found that the finalizer's currency guard used `p_currency <> 'INR'`. In PostgreSQL, a NULL comparison yields NULL, which does not make a PL/pgSQL `IF` condition true; a NULL currency could therefore pass that guard if the RPC were called directly by its privileged caller.
- Hardened the proposal to use `p_currency IS DISTINCT FROM 'INR'`, which rejects both NULL and non-INR values.
- Added a focused Node source-contract test for the currency guard, expiry extension from the later of the current entitlement end/trial end/now, and service-role-only finalization.
- The customer flow supports choosing a paid plan at publishing rather than being forced to take the free trial. If an eligible trial is already running for that same site, the proposal extends paid access from the later of the trial end or current time, so paid days are not consumed during the remaining trial.
- This remains source-only. It has not been applied to Testing001 or Production; local Postgres/pgTAP validation and full integration testing remain required.


## Billing period boundary correction — 25 November 2026

- Corrected the proposed paid-period start as well as its end. Both now use the later of the existing paid expiry, the existing trial expiry, or the verified payment time.
- This prevents the Billing screen from retaining an old period-start date when a site buys an extension, and prevents an inconsistent row with both a paid expiry and trial expiry from shortening the queued entitlement.
- Added a regression contract test for the matching start/end boundary calculations.
- Source-only proposal; no database migration or live billing update was applied. PostgreSQL integration validation remains required.


## Durable one-time webhook event ledger — 25 November 2026

The existing Testing001 webhook ledger was confirmed read-only to support subscription events only; its event-type constraint and recorder do not accept `order.paid`. The one-time order proposal now extends that ledger allowlist and adds a service-role-only atomic finalizer that stores the provider event ID, captured payment reference, event timestamp and SHA-256 digest of the exact verified raw bytes. It serializes duplicate event IDs, rejects event-ID/payload collisions, and commits ledger acknowledgement in the same transaction as entitlement activation. The one-time webhook Edge Function now calls this RPC after raw-body HMAC verification. No raw webhook body or secrets are stored. This is source-only; the proposal is not applied and the function is not deployed. pgTAP and disposable PostgreSQL concurrency validation remain mandatory.


## Checkout signature verification and Test Mode guard — 25 November 2026

A new source-only Edge Function, `verify-site-publishing-payment`, now covers the Razorpay Standard Checkout callback. The create-order response includes the local `orderRecordId`. The verifier requires an authenticated owner, reads the provider order ID and expected amount/currency through the owner-scoped `get_site_publishing_order_checkout_context` RPC, validates the Razorpay checkout HMAC using the server-held key secret, fetches the payment from Razorpay, checks payment ID/order ID/amount/currency, and only calls the entitlement finalizer when the provider reports the payment as captured. Pending capture returns HTTP 202; failed or mismatched payments do not activate an entitlement. It never trusts a browser-supplied amount or plan.

All three Razorpay API callers (order creation, callback verification and reconciliation) now require both `RAZORPAY_MODE=test` and a `rzp_test_` key ID, in addition to the existing fail-closed approval flags. The new function is registered with JWT verification and included in the Render Deno type-check script. Render Preview build for commit `9f2256fef0ca8bc246f5a60911b356d1d49174dd` passed and is live. These changes remain source-only: no Edge Function deployed, no SQL applied, no credentials configured, no checkout UI enabled.

## Isolated PostgreSQL test environment candidate — 25 November 2026

The current free hosted option worth evaluating is Neon Free: its current official documentation states 100 projects, 10 branches per project, 100 compute-hours per project per month and 1 GB of Postgres storage per project. A dedicated throwaway project/branch would be isolated from both Supabase projects. Before relying on it for pgTAP, verify that `CREATE EXTENSION pgtap` is supported; otherwise use the same database with equivalent SQL assertions or a Postgres runtime that includes pgTAP. Neon does not reproduce Supabase Auth/Storage automatically, so the database test harness must stub the minimum `auth` schema/roles and must not import production data. Supabase's experimental native runtime can run the local Supabase stack without Docker on supported Linux amd64/arm64 and macOS Apple silicon, but it is not an Android/Termux runtime and is experimental. No Neon project has been created and no SQL tests have been run yet.



## Offline provider mock harness — 25 November 2026

The shared `_shared/razorpay-provider-core.js` transport accepts an injected `fetchImpl`. Production defaults to the platform fetch and remains restricted to `rzp_test_` key IDs; automated tests supply a deterministic fake provider and never make network requests. `tests/site-studio/razorpay-provider-mock.test.js` verifies mock order creation, captured-payment lookup, Basic-auth construction using a test-only placeholder, rejection of live-key IDs/unsupported paths, and provider HTTP/JSON failure handling. This validates the transport boundary only; it does not claim that a real Razorpay Test Mode transaction was performed.

