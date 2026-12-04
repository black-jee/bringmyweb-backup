# Production Edge Function deployment and payment-gate audit — 2026-12-04

Status: read-only source/configuration audit. No Edge Function was deployed or changed, no secret values were read, and no payment was initiated.

Project: `bringmyweb-production` (`gttcbcmwibafbvkebhhh`), PostgreSQL 17.12.

## Live deployment inventory

The Supabase function inventory returned exactly two active functions:

| Function | Version | JWT verification | Observed purpose |
|---|---:|---:|---|
| `production-owner-bootstrap` | 3 | enabled | One-time platform-owner bootstrap |
| `site-public-asset` | 1 | disabled | Public published-site asset delivery endpoint |

The four customer payment functions are not deployed:

- `create-site-publishing-order`
- `verify-site-publishing-payment`
- `razorpay-site-publishing-webhook`
- `reconcile-my-site-publishing-order`

## Live deployed function source review

### `production-owner-bootstrap` v3

The deployed source:
- Accepts only POST (plus OPTIONS preflight).
- Restricts CORS to the configured BringMyWeb Vercel and Render origins.
- Requires a bearer token and verifies it through Supabase Auth `getUser(jwt)` before trusting claims.
- Requires the verified subject to match the JWT subject, AAL2, a confirmed owner identity, and the configured primary-owner identity.
- Calls the atomic `claim_initial_platform_owner` RPC and fails closed if it cannot claim.
- Does not return service-role credentials.

No owner bootstrap request was sent during this audit. The hard-coded allowed-origin list should be reconciled with the eventual approved production domain before a frontend cutover; no origin was added.

### `site-public-asset` v1

The deployed source:
- Has JWT verification disabled because the route is intended for public published-site assets.
- Accepts GET only and validates project and asset identifiers.
- Requires `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` at runtime; missing values fail closed.
- Checks `site_public_asset_delivery_is_enabled` and returns 503 unless the database release switch is true.
- Checks the canonical public-site entitlement before reserving request/byte budgets.
- Requires the project to be published, the publication active, and the asset referenced by the published document.
- Reads only from the private asset bucket; no legacy public-bucket fallback.
- Applies object size, content-type, and image-signature checks and bounded request/byte budgets.
- Uses private/no-store response headers.

Production's private-asset-delivery switch remains false, so the endpoint is not released for serving customer assets. Do not enable it until the complete publication, storage, entitlement, and HTTP integration gates pass.

## Source-level payment handler gates (not deployed)

The four repository handlers were inspected at branch `fix/strict-paid-publication-gate`:

### New checkout — `create-site-publishing-order`

- Requires all five explicit server-side approvals:
  - `DIMW_BILLING_CHECKOUT_ENABLED=true`
  - `DIMW_BILLING_TERMS_APPROVED=true`
  - `DIMW_BILLING_TAX_APPROVED=true`
  - `DIMW_BILLING_ADULT_REPRESENTATIVE_VERIFIED=true`
  - `DIMW_BILLING_PUBLIC_ENTITLEMENT_RELEASED=true`
- Requires `RAZORPAY_MODE=test`.
- Requires a bearer session and verifies the user with Supabase Auth.
- Uses Supabase anon and service-role clients server-side; no browser service-role key is intended.
- Missing flags or credentials fail closed.

### Payment verification — `verify-site-publishing-payment`

- Requires the same five business/legal release flags and Test Mode.
- Requires an authenticated customer session and verifies the provider payment before recording/fulfilling evidence.
- Must be exercised against a disposable environment with synthetic Test Mode credentials before any deployment.

### Webhook — `razorpay-site-publishing-webhook`

- Requires `RAZORPAY_MODE=test`, `RAZORPAY_WEBHOOK_SECRET`, Supabase URL, and service-role key.
- Verifies the HMAC signature against the raw bounded request body.
- Records payment evidence independently of fulfillment so captured-payment evidence remains durable.
- Does not require the five new-checkout/legal flags for evidence ingestion; this is intentional for post-capture recovery and must not be changed casually.
- Uses `verify_jwt=false` in repository config; webhook authenticity is enforced by HMAC.

### Customer reconciliation — `reconcile-my-site-publishing-order`

- Requires Test Mode, Supabase URL/anon/service-role credentials, Razorpay test key ID and secret.
- Requires an authenticated owner-scoped order reference; uses the customer's JWT for the owner-scoped reconciliation context.
- Checks Razorpay test key ID format and validates provider order/payment details before evidence fulfillment.
- Recovery is intentionally not gated by new-checkout/legal flags so an existing payment can be recovered safely.

## Required secret-name presence check — not available through current connector

Required names inferred from the source (presence only; never disclose values):

- Common: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- Test payment/recovery: `RAZORPAY_MODE`, `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`
- Webhook: `RAZORPAY_WEBHOOK_SECRET`
- New-checkout approvals: the five `DIMW_BILLING_*` flags listed above.

The available Supabase connector exposes project, SQL, function inventory/source, and advisor actions, but no Edge Function secret-listing or Auth/PostgREST configuration read action. Consequently, secret presence, Auth provider/redirect configuration, leaked-password protection settings, and effective PostgREST exposed schemas remain unverified by direct configuration evidence. Do not infer presence from source code or from a function being deployed.

## Launch gate

Do not deploy the four payment functions or enable the asset-delivery/publication release switches until:
1. Required secret-name presence is verified without exposing values.
2. Auth providers, redirect URLs, MFA expectations, and leaked-password setting are verified through the supported Auth configuration surface.
3. Effective Production PostgREST exposed schemas are verified independently.
4. Disposable PostgreSQL 17 baseline + payment/entitlement regression and actual HTTP/PostgREST tests pass.
5. Success-path, duplicate-event, captured-but-fulfillment-pending, owner-isolation, and recovery tests pass.
6. Browser end-to-end customer journey is completed against a safe Test Mode environment.
7. Business/legal approvals are evidenced; flags alone are not proof of those approvals.
8. User separately approves deployment and release activation.

## Non-actions

- No Production SQL, grants, policies, Auth settings, secrets, Edge Functions, cron jobs, or release switches were changed.
- No live or Test Mode Razorpay payment was initiated.
- No deployment, merge, or workflow run was triggered.


---

## Live Production state reconciliation — 2026-12-04 11:12 UTC

The earlier pre-install state described in the historical UJJWAL checkpoint is superseded by a fresh read-only Production verification. The nine publishing modules are recorded in the live migration ledger under versions `20261204094238` through `20261204094348`; the separate expiry schedule is recorded as `20261204094657`. The order/evidence tables, paid-entitlement predicate, checkout/recovery RPCs, and evidence/fulfillment RPCs are present.

The live `publish_site_version(uuid,bigint)` definition calls `site_project_has_paid_publishing_entitlement`; authenticated EXECUTE is granted and anon EXECUTE is not. The corrected expiry worker marker is present. Exactly one active `site-entitlement-expiry` job runs every minute; the latest ten job runs succeeded. Projects and billing accounts remain zero. All three public/preview/private-asset release switches remain disabled.

The current PR branch includes mocked success-path handler tests for checkout creation, checkout payment verification, signed webhook processing, and (added in commit `d643666300ef7d6e51ca33e99557b7ca94012088`) successful customer reconciliation. The new test's workflow run `47323152134` was still in progress when this addendum was written; its result must be checked before claiming it passed.

The four customer payment Edge Functions remain undeployed. Production secret-name presence, effective PostgREST exposed schemas, Auth provider/redirect/MFA configuration, leaked-password protection setting, legal/business approvals, and browser E2E remain unverified or incomplete. No secret values were read. No payment, customer Edge Function deployment, frontend deployment, merge, or public release-switch change was performed.
