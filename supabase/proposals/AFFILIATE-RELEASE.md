# Affiliate financial release boundary

The financial package is a closed candidate, not a deployment authorization.

- Fresh candidate: `python scripts/assemble-affiliate-financial-package.py`.
- Existing enrollment-only candidate: add `--transition-enrollment` only to a verified Live-shaped disposable database or explicitly approved target. Never convert Testing001 or move its referral records into Production.
- Each package runs in a single transaction, requires PostgreSQL 17 and the Live publishing/upgrade/refund schema, rejects duplicate installation, and checks closed flags, RLS, and API privileges.
- No scheduled worker, provider authentication, trusted identity onboarding, or provider transfer execution is installed. Do not grant private routine access to application roles.
- Before real operations: verify complete Live refund/dispute coverage, authenticate provider event processing, verify beneficiary identity, ensure transfer evidence is independent, validate concurrent transactions and actual user sessions, then obtain explicit Production approval.
- Testing001 enrollment is intentionally unable to accrue money or create withdrawals. Use the disposable database fixture for financial simulations.

## Worker entry point

The one-shot runner is `node scripts/run-affiliate-worker.mjs batch [cursor]` or `payment <payment-id>`. It refuses unapproved targets and missing TLS/live credentials. No credentials are stored in Git. A dedicated restricted database login, deployment environment and external scheduler are still prerequisites. Persist the next cursor externally only after successful execution and repeat a complete sweep to catch late adjustments. Do not enable the provider coverage flag until actual merchant-account acceptance. The runner does not send money.

Accrual command: `node scripts/run-affiliate-worker.mjs accrue [json-cursor]`. Each inspected order commits independently; a database failure stops the pass rather than returning a cursor that skips it. Retrying from the previous stored cursor is idempotent. No scheduled production execution is authorized.

## Signed event receiver

The explicit loopback-only listener is `node scripts/run-affiliate-webhook.mjs payment` or `payout`. Each process uses its own provider credentials, webhook secret, merchant account ID, dedicated DB login and allowed role. The listener is not deployed; an approved TLS proxy, public URL, provider registration, identity-bound destination onboarding and actual signed-event acceptance are prerequisites. It records evidence only; owner settlement remains separate. Do not start it on Testing001 or expose it before approval.

## First-launch manual UPI model

Razorpay collects customer payments; the owner pays affiliates externally. The manual lane remains off by default. UPI submission, manual beneficiary review, pre-transfer clearance, an immutable owner-attested bank reference and ledger updates are separate from provider-confirmed transfers. Never treat manual evidence as provider-verified. The owner must independently check bank history before recording a successful payout. No RazorpayX subscription is required for this lane, but live incoming payment and refund/dispute verification still must be authorized and validated. No activation in Testing001 or Production is included.

Manual release permission package: `affiliate-manual-release-grants.sql`. Applies only to a closed Live-shaped financial package; grants exactly eighteen customer/owner wrappers to authenticated, excludes provider settlement and old provider queue. Tests exercise actual authenticated role, disabled flags and AAL1 denial on disposable PostgreSQL. Does not activate flags. Do not install on Testing001 or Production without separate authorization.

## Hosted reconciliation candidate

`affiliate-reconciliation-worker` uses the existing Supabase Edge runtime with an isolated database login (bmw_affiliate_runner, provision explicitly with NOINHERIT membership of bmw_affiliate_worker), exact Production project lock, certificate validation, a dedicated 64-character lowercase hex scheduler secret and separate Live payment credentials. The schedule state keeps one lease and persists one accrual and payment cursor per successful invocation. The function is not deployed or scheduled. Never install the financial package on Testing001. Configure Vault and Cron only after worker login, live provider access, capacity, signed webhook delivery, and Production authorization have been verified. Start at a measured cadence; all cleared balances require a scan within 15 minutes, so backlog/capacity must be monitored. No provider coverage flag is implied by deployment.
