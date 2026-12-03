# Production Site Studio payment readiness audit

Status: review artifact only. No Production database, Auth, Storage, secrets, or Edge Function changes are performed by this document.

Audited repository ref: `fix/razorpay-testing001-preview-cors`  
Audited application commit: `303295c459e1fee3b28273e82934dbad48818a4e`  
Production Supabase project: `gttcbcmwibafbvkebhhh`

## Current verified state

- Render static site is Live on `fix/razorpay-testing001-preview-cors`; auto-deploy remains off.
- Production Site Studio baseline is present, but the payment-order/evidence structures and payment RPCs were absent in the read-only Production inspection.
- Production Edge Functions currently include `production-owner-bootstrap` and `site-public-asset`; neither is a payment processor.
- Public asset delivery's database switch remains false. Public entitlement enforcement must not be enabled before payment, entitlement, and public-read paths are verified.
- The repository's Render build pipeline declares `test:billing-edge-runtime` and `test:billing-sql-runtime` in `prebuild`. The Render deployment is Live, but the available deployment-log evidence did not independently establish that these specific checks completed for this exact deployment. Treat the test result as unverified until the current build log is inspected. This is not an end-to-end checkout test.

## Payment implementation inventory

### Site Studio one-time payment path

- `20261127050231_site_studio_one_time_publishing_orders.sql`: marked PROPOSAL ONLY. Defines private publishing-order ledger, allowlisted INR plan amounts/durations, authenticated order creation, service-only provider-order attachment/finalization, and retry-safe request states. It modifies existing billing-account constraints/columns; existing legacy billing rows require reconciliation before applying.
- `20261130060000_split_site_publishing_payment_evidence_and_fulfillment.sql`: separates durable provider payment evidence from fulfillment. Uses owner/project/order lock ordering and preserves evidence even when entitlement fulfillment is rejected.
- `20261130093043_site_studio_payment_creation_schema_barrier.sql`: adds a fail-closed schema-installation marker and blocks new payment-order inserts until the full schema/security contract has been verified. This is distinct from publication readiness.
- `20261130094250_payment_evidence_retry_compatibility.sql`: updates both Test Mode and production payment-evidence RPC retry behavior. Must be reviewed as a whole; do not cherry-pick only one function without dependency analysis.
- `20261130040000_serialize_site_trial_claim_with_account_deletion.sql` and `20261130050000_preserve_site_payment_history_on_account_deletion.sql`: alter trial/payment-history deletion semantics and foreign-key behavior. These are coupled to account-deletion lifecycle and need explicit disposable replay coverage before inclusion.
- `20261130100000_restore_publish_active_account_write_guard.sql`: restores the active-account/deletion guard on the publish write path; preserve this guard in any release sequence.

### Test-only path (not a Production entitlement substitute)

The `site_test_payment_*` ledger, fixture lane, and Test Mode webhook functions are isolated QA machinery. The app's own contract says Test Mode is not allowed to grant real customer publishing entitlement. Do not enable Test Mode as a production checkout path.

### Exclude from Site Studio payment package

- `20261130094305_durable_payment_evidence_upload_lifecycle.sql` and `20261201090000_payment_evidence_manual_delete_lifecycle.sql` are for the separate public registration/organizer payment-evidence upload lifecycle (organizers, registrations, `public.payment_evidence`). They are not Site Studio publishing checkout migrations and must not be installed as a shortcut for it.

## Edge Function deployment set to validate

Repository contains the production-oriented functions:
- `create-site-publishing-order`
- `razorpay-order-webhook`
- `verify-site-publishing-payment`
- `reconcile-site-publishing-order`

These are not deployed to Production. Their imports, RPC signatures, JWT requirements, webhook signature validation, amount/currency checks, idempotency, and error/retry behavior must be checked against the final SQL package before any deployment. Do not deploy the Test Mode counterparts as a replacement.

## Release gates (must all pass before public publishing)

1. Reconcile every existing `site_billing_accounts` row, legacy subscription, trial timestamp, and plan/amount constraint against the proposed one-time model.
2. Replay the exact ordered SQL package on a disposable PostgreSQL/Supabase-compatible environment, including existing schema state and account-deletion tests.
3. Verify every function's EXECUTE ACL, SECURITY DEFINER search_path, caller authorization, owner/project binding, and service-role-only operations.
4. Verify webhook HMAC, raw request body handling, event deduplication, captured-payment status from Razorpay, payment/order/amount/currency matching, and reconciliation retry safety.
5. Verify cancellation, abandoned provider requests, provider timeouts, duplicate webhooks, already-paid retries, account suspension/deletion races, and preservation of captured-payment evidence.
6. Configure Razorpay Test Mode secrets only after the final function/schema contracts are accepted; never store secret keys in frontend or Render public build variables.
7. Run controlled Test Mode checkout end-to-end, with no real charge and no entitlement granted by a test-only path.
8. Independently verify production Auth provider configuration, customer signup/login, project ownership, draft save, checkout, paid entitlement, publication, unpublish/expiry, and account management.
9. Only after separate review, enable the independent schema-ready and public entitlement/public asset release switches.

## Explicitly not done

- No Production SQL or migration applied.
- No Production Edge Function deployed or replaced.
- No Auth provider setting, webhook secret, Razorpay key, or other secret changed.
- No public entitlement or asset-delivery switch enabled.
- No existing account, billing row, payment record, or customer data deleted.
- No pull request merged.

This audit is a dependency map, not an approval to install. The final ordered SQL package and its exact contents still require review and explicit approval before any Production schema write.


## Follow-up source and live-state verification (2026-12-03)

### Production read-only recheck

A fresh read-only query against project `gttcbcmwibafbvkebhhh` confirmed all of the following are still absent: `private.site_publishing_orders`, `private.site_publishing_payment_evidence`, `private.site_account_trial_claims`, `private.site_studio_schema_installation_state`, and the Site Studio order/evidence/fulfillment RPCs. A fresh Edge Function inventory returned only `production-owner-bootstrap` (ACTIVE, JWT required) and `site-public-asset` (ACTIVE, public gateway; database switch remains fail-closed). No payment function deployment was performed.

### Edge Function contract findings

- `create-site-publishing-order` and `verify-site-publishing-payment` require a valid customer JWT, a server-derived order amount/plan, Test Mode credentials, and all five billing-release environment gates. They reject browser-supplied price/duration values.
- `razorpay-order-webhook` is configured with `verify_jwt = false` because it verifies HMAC over the exact raw request bytes itself. It accepts only `order.paid`, requires the order to be fully paid and the linked payment to be captured, and validates matching order/payment IDs, INR currency, and exact amount before writing evidence.
- The webhook's exact secret variable name is `RAZORPAY_WEBHOOK_SECRET` (not `RAZORPAY_TEST_WEBHOOK_SECRET`). The existing Test Mode checklist also names `RAZORPAY_WEBHOOK_SECRET`; configure that exact name if/when the approved Test Mode webhook is set up.
- `reconcile-site-publishing-order` is JWT-gated and additionally requires the service-role bearer value plus a separate high-entropy `DIMW_BILLING_RECONCILIATION_TOKEN`. It is a server-only recovery endpoint, not a customer/browser route.
- Checkout verification independently retrieves the Razorpay payment and requires `status=captured`, `captured=true`, matching order ID, amount, and currency. Evidence is persisted before fulfillment, so a deletion/suspension block does not erase proof of capture.

### Test coverage boundary

The package scripts declare Deno type checks and PGlite SQL tests. However, the one-time-order PGlite test reads `supabase/validation/site_studio_one_time_orders_proposal.sql`, not the proposal-only migration `20261127050231_site_studio_one_time_publishing_orders.sql`. The payment-evidence PGlite test does execute `20261130060000_split_site_publishing_payment_evidence_and_fulfillment.sql`, but builds a focused stub schema rather than replaying the complete Production baseline plus every migration in order. These tests provide useful focused contract coverage; they do **not** establish that the exact complete Production SQL package replays cleanly from the current Production schema.

Consequently, the exact ordered SQL package is still not approved for Production. A full disposable replay and legacy billing-row reconciliation remain release blockers.


## Production billing-row and migration-prerequisite reconciliation (2026-12-03)

A new read-only Production query returned:

| Item | Current count/state |
|---|---:|
| `public.site_projects` | 0 rows |
| `public.site_billing_accounts` | 0 rows |
| Billing rows with legacy Razorpay subscriptions | 0 |
| Billing rows already marked `legacy_review` | 0 |
| Billing rows with Razorpay order/payment references | 0 |
| `private.site_billing_agreements` | absent |
| `private.site_account_trial_claims` | absent |
| `private.site_test_payment_orders` | absent |
| `public.platform_finance_entries` | absent |

The zero-row billing result means there are no existing Production billing rows to classify today. It does **not** remove the need for a migration compatibility review: the proposed one-time-order migration changes existing billing constraints and billing columns, and the complete package must preserve the schema contract for future customer data.

### Newly confirmed prerequisite gap

The forward migrations `20261130040000_serialize_site_trial_claim_with_account_deletion.sql` and `20261130050000_preserve_site_payment_history_on_account_deletion.sql` assume objects that are absent from the current Production baseline, including `private.site_account_trial_claims`, `private.site_billing_agreements`, and `private.site_test_payment_orders`. The corresponding foundation migrations exist in the repository but are not part of the 23-entry Production migration ledger. The account-deletion migration also alters `public.platform_finance_entries`, which is absent in Production. Therefore these forward migrations cannot be applied as-is to Production.

The Test Mode ledger migration is expressly QA-only and must not be pulled into the Production entitlement path. Any production-safe account-deletion/history package must be reconstructed against the actual Production baseline, or those unrelated features must remain out of the payment release scope until their own schema foundations are deliberately approved. Do not create empty placeholder tables merely to make migrations pass.

### Current conclusion

The current Production billing data is empty, but the migration graph is **not** a self-contained Production-ready package. There is no complete ordered SQL package ready for approval yet. Keep payment checkout, public entitlement, and public asset delivery fail-closed. No Production changes were made during this recheck.


## Additional webhook-ledger prerequisite discovered (2026-12-03)

A direct Production catalog query also confirmed that `private.razorpay_webhook_events` is absent. The one-time publishing-order proposal alters this existing table (adds one-time order/payment evidence fields and webhook completion logic). The repository contains a legacy subscription-webhook ledger foundation at `20261124092716_site_billing_razorpay_webhook_ledger.sql` and later subscription-processing migrations, but that foundation is not present in the current Production catalog. Those subscription-era migrations are not a safe drop-in prerequisite: they add subscription-specific state transitions to `site_billing_accounts`, while the current product direction is one-time publishing orders.

Therefore the candidate payment package has a second hard prerequisite beyond the account-deletion dependencies: it must explicitly design and validate a minimal, one-time-payment-compatible webhook event ledger, or carefully adapt the order migration so it creates/uses its own dedicated event table. It must not blindly install the older subscription webhook state machine merely to satisfy an `ALTER TABLE` dependency.

### Updated package boundary

1. Use the actual Production baseline and Site Studio tables as the starting point.
2. Review the billing foundation already present in Production, including its status/amount/tax constraints and the existing billing release predicates.
3. Build the one-time order ledger and its RPCs without assuming the absent subscription webhook ledger.
4. Add a dedicated immutable payment-evidence/event ledger and fulfillment RPCs, retaining exact raw-body signature verification in the Edge Function.
5. Include the schema-creation barrier only after its trigger targets and all order creation paths are present.
6. Keep trial-claim, Test Mode fixture, agreement acceptance, and finance/account-deletion history migrations out of this narrowly scoped package unless a required dependency is proven and separately approved.
7. Run a complete disposable PostgreSQL replay from the exact Production schema snapshot and run adversarial ACL, idempotency, amount/currency, signature, retry, and account-deletion tests before proposing any Production SQL.

No Production SQL or runtime configuration was changed.


## Production billing-table compatibility check (2026-12-03)

A read-only catalog inspection of the actual Production `public.site_billing_accounts` confirmed these existing checks:

- `amount_minor` already permits exactly 30000, 70000, and 120000 INR minor units.
- `billing_plan_id` already permits the three publishing plan identifiers.
- The existing constraint name is `site_billing_accounts_billing_plan_id_check`.
- The proposal attempts to drop `site_billing_accounts_plan_id_check` (a different name), then creates another plan check. This is a migration defect to correct in a reviewed replacement; do not apply the proposal unchanged.
- Production's current billing status check does not include `authorized`. The older subscription webhook processor expects and writes that state, further evidence that the legacy subscription state-machine migrations should not be imported into the one-time order release.
- Production's existing `site_billing_trial_window_check` currently permits a 24-hour trial for non-legacy statuses and requires trial timestamps for non-legacy rows. The one-time order proposal deliberately broadens this for paid-only active accounts. That is a material billing semantic change and must be isolated, tested for every status, and reviewed against first-publication trial immutability before release.

The current table also has owner/project foreign keys with cascading deletion and existing Razorpay subscription columns. Production billing-account count remains zero from the prior reconciliation, but schema changes still need to preserve the account-deletion lifecycle and future data correctness.

### Concrete source defects / risks now tracked

1. The proposal's billing-plan constraint drop name does not match Production's actual constraint name.
2. The proposal expects `private.razorpay_webhook_events`, absent in Production; the legacy table's event schema is subscription-centric and is not a safe substitute.
3. The follow-up schema barrier installs a trigger on `private.site_test_payment_orders`, which is absent in Production and belongs to the separate QA-only payment lane. A Production-only package must not require or create that Test Mode fixture table merely to install the barrier. The barrier should be adapted to guard only the Production order table(s) that are actually part of the approved package.
4. The payment-evidence retry compatibility migration replaces both Test Mode and production evidence functions. It cannot be applied as-is when the Test Mode relations/functions are intentionally absent; split the Production-only delta after reviewing semantic equivalence, rather than creating dummy Test Mode tables.
5. Account-deletion history migrations reference several absent relations, including the platform finance table and Test Mode ledger. They remain excluded from the minimal Production payment package unless a separate, fully dependency-closed lifecycle package is designed and replayed.

These are source-level findings from repository SQL and a read-only Production catalog inspection. They are not a claim that the proposed replacement package has been built or replayed. No Production schema or runtime setting was changed.


## One-time order retry and evidence function review (2026-12-03)

Further source review of the complete one-time-order proposal and evidence split confirms:

- Order creation is authenticated and derives amount/duration from a fixed three-plan allowlist. It checks active-account status and owner/project association, and rejects subscription-backed or `legacy_review` billing rows.
- Client request UUIDs are unique per owner/project; one active order per project prevents concurrent checkout intents. A stale provider request is moved to `provider_unknown`, not blindly resubmitted. This is the correct fail-closed behavior for an ambiguous network outcome.
- Provider-order attachment accepts the same ID on retry and rejects conflicting IDs. Only a definite provider rejection can move a claimed request to `failed`.
- Payment evidence is stored independently of entitlement fulfillment. The fulfillment RPC then calls the canonical finalizer, which checks account suspension and deletion jobs before granting entitlement. This separation preserves proof of capture when an account cannot receive entitlement.
- The retry-compatibility delta relaxes payload-digest equality only for API snapshots; webhook retries remain digest-strict. Immutable order/payment/amount/currency/time/source identity is still checked.
- Service-role-only RPC grants are specified for provider-order attachment, evidence recording, fulfillment, reconciliation, and finalization. Authenticated users receive only the order-creation RPC.

Additional package corrections required:

1. The one-time proposal's `site_billing_accounts_plan_id_check` drop name differs from the live `site_billing_accounts_billing_plan_id_check`. Since the live check already enforces the same three plan IDs, the proposal currently leaves the old check in place and adds a redundant second check. The corrected package should use the exact live name and verify the post-migration constraint set.
2. The proposal's webhook function and the later evidence-split design are two competing persistence paths. The Production package must choose exactly one canonical evidence ledger/RPC path; it must not install both paths or rely on the absent subscription webhook ledger.
3. The evidence-split function takes advisory locks in owner -> project -> provider-payment order before locking order/evidence rows. Its project lock key is currently named `site-test-payment:`; this is a shared lock namespace with the Test Mode lane and must be checked against every Production account-deletion and project-write lock path in the final concurrency review. Do not casually rename it in only one function.
4. The payment-creation schema barrier must be rewritten for the Production-only relation set. Its current trigger on `private.site_test_payment_orders` prevents clean installation when that QA-only relation is intentionally absent.
5. The retry-compatibility migration replaces both Test Mode and Production evidence RPCs and has a final verifier that requires both functions and both privilege contracts. It must be split into a Production-only migration and verifier; do not create placeholder QA tables/functions to satisfy it.

The payment SQL source is materially closer to a retry-safe design than the earlier broad audit alone showed, but this is still not a complete validated Production package. Full disposable PostgreSQL replay, adversarial concurrency/ACL tests, and exact Production schema diff remain outstanding. No Production database or runtime configuration was changed.


## Publication / public-entitlement enforcement review (2026-12-03)

Read-only inspection of the actual Production function definitions found a critical release dependency:

- `public.publish_site_version(uuid,bigint)` verifies authenticated active-account status, project ownership, draft revision, and active package release. It does **not** itself require a paid billing entitlement.
- `public.get_published_site(text)` delegates access to `public.site_project_has_public_entitlement(project_id)`.
- The live `site_project_has_public_entitlement` function explicitly returns `true` for structurally valid published projects whenever `private.site_asset_release_settings.public_enforcement_enabled` is false. This is the current fail-open compatibility behavior, not proof of payment.
- When enforcement is enabled, the function requires an unexpired 24-hour trial or a valid active/grace one-time paid entitlement. For active/grace it checks payment timestamps, period bounds, no subscription ID, and non-null Razorpay order/payment references.
- The Production public-enforcement switch remains disabled. Therefore it must remain a hard launch blocker: do not expose customer publishing or public site reads to unauthorised/unpaid customer traffic until the payment/entitlement path is complete and the enforcement gate is explicitly enabled after validation.
- `private.site_preview_publishing_release_ready()` is a separate predicate requiring private asset delivery, preview publishing, and the private bucket to be ready. It is not a substitute for billing enforcement.
- `public.site_public_asset_delivery_is_enabled()` is another separate switch; it checks private asset delivery and bucket readiness, not billing.

This means enabling the customer UI alone is insufficient. The production release sequence must be: complete and validate payment schema/RPCs; deploy and configure the payment Edge Functions; verify checkout/webhook/reconciliation evidence and fulfillment; verify public-asset delivery; then enable public entitlement enforcement as the final release gate. Before that point, keep the public customer publishing/payment release closed. No Production setting was changed.


## Edge Function release-gate and deployment contract (2026-12-03)

Reviewed the four Production one-time-payment Edge Function sources and `supabase/config.toml`:

- `create-site-publishing-order` and `verify-site-publishing-payment` require valid customer JWTs, allowlisted Test Mode Razorpay credentials, and all five exact server-side approval gates:
  - `DIMW_BILLING_CHECKOUT_ENABLED=true`
  - `DIMW_BILLING_TERMS_APPROVED=true`
  - `DIMW_BILLING_TAX_APPROVED=true`
  - `DIMW_BILLING_ADULT_REPRESENTATIVE_VERIFIED=true`
  - `DIMW_BILLING_PUBLIC_ENTITLEMENT_RELEASED=true`
- These are not safe to switch on just to make checkout work. Terms, tax treatment, and verified adult merchant representative are actual business/legal approval facts, not technical defaults. Until those approvals exist, both checkout creation and callback verification return a fail-closed 503.
- Both customer endpoints validate the JWT using Supabase Auth and then independently use owner-scoped RPCs. Prices are checked against the server plan allowlist and server-side order row; browser-supplied amount is ignored.
- `razorpay-order-webhook` intentionally has `verify_jwt=false` in function config because it validates the HMAC against the exact raw body with `RAZORPAY_WEBHOOK_SECRET`. It is explicitly Test Mode only and uses service-role RPCs after signature verification.
- `reconcile-site-publishing-order` is an internal recovery endpoint: it requires both the service-role bearer and a separate high-entropy `DIMW_BILLING_RECONCILIATION_TOKEN`, as well as Test Mode credentials. It must never be exposed to the browser or customer dashboard.
- The checkout Edge Functions require `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_ID`, and `RAZORPAY_KEY_SECRET`. The webhook additionally requires `RAZORPAY_WEBHOOK_SECRET`. Reconciliation additionally requires the dedicated reconciliation token.
- The webhook evidence path in the current Edge Function source calls `record_site_publishing_payment_evidence` followed by `fulfill_site_publishing_payment_evidence`. It does not call the older combined `complete_site_publishing_order_from_webhook` path. The Production SQL package must therefore implement the split evidence/fulfillment RPC contract used by the deployed source, not the legacy combined webhook path.
- The checkout callback and webhook can both report the same payment. The evidence schema must deliberately support distinct evidence event IDs for the same captured payment (for example provider webhook event ID and checkout API evidence ID), while enforcing that one provider payment cannot be assigned to two different orders. The current split evidence schema has a non-unique payment index plus an explicit cross-order collision check under a provider-payment advisory lock; preserve and test that behavior.
- `supabase/config.toml` sets customer checkout and verification to JWT-required, webhook to JWT-disabled, and reconciliation to JWT-required at the platform layer. The reconciliation function still enforces its own two-secret authorization. Keep these settings aligned with the function-level checks.

### Remaining non-technical release dependencies

The Production payment code is deliberately inert until all five approval gates are true. The terms/tax/adult-representative approvals cannot be inferred or manufactured by code review. Do not enable these flags or the public entitlement release gate without the actual approved terms, tax treatment, and verified authorized adult representative. Do not use Test Mode to simulate those approvals.

No Edge Function was deployed, no secrets were written, and no release gate was enabled during this review.


## Customer workspace payment integration gap (2026-12-03)

Inspected the actual deployed customer workspace source, `src/site-studio/SiteStudioWorkspace.jsx`, not only the Edge Function package.

### Confirmed UI wiring

- The workspace defines `SITE_TEST_PAYMENT_LANE_ENABLED` from `VITE_SITE_TEST_PAYMENT_LANE_ENABLED`.
- The plan screen disables every paid-plan button unless this Test Mode flag is true.
- The `startPaidCheckout` handler calls only `create-site-test-payment-order`.
- The checkout callback calls only `verify-site-test-payment`; recovery calls only `reconcile-site-test-payment-order`.
- Transaction history calls only Test Mode RPCs, including `get_my_site_test_payment_transactions`.
- The customer-facing plan copy explicitly says "Test Mode" and "Razorpay Test Mode".
- The production functions `create-site-publishing-order`, `verify-site-publishing-payment`, `razorpay-order-webhook`, and `reconcile-site-publishing-order` are not referenced by this workspace file.
- The Production payment functions and their SQL contract therefore exist as a disconnected server-side package; the customer checkout UI is still wired exclusively to the separate Test Mode lane.

### Impact

This explains why the customer UI can show "Test Mode setup not enabled yet" even though Production payment Edge Function source exists. Setting a Test Mode flag or deploying Production functions alone will not connect the customer UI to Production checkout.

### Required implementation before launch

1. Add a separate Production checkout client path that invokes `create-site-publishing-order`, then verifies via `verify-site-publishing-payment`, with recovery through the internal reconciliation flow only if securely authorized. The customer browser must never call the reconciliation endpoint.
2. Keep Test Mode UI isolated behind its own Preview-only feature flag and do not allow a Test Mode payment to create Production entitlement.
3. Change plan screen copy and loading/error states based on the active deployment lane; never display "Test Mode" in Production.
4. On checkout dismissal/cancel, preserve the current entitlement and return to plans without claiming payment or starting another order.
5. After verified capture, display a pending state until the server confirms fulfillment; do not ask the customer to pay again if evidence is recorded but fulfillment is pending.
6. Load transaction history from the Production order/billing RPCs only when the Production payment schema is installed and enabled; until then show a safe not-yet-available state.
7. Add tests proving Production invokes only Production endpoints, Preview invokes only Test Mode endpoints, and no browser action can reach the internal reconciliation endpoint.

No frontend code was changed in this audit. This is now the primary integration blocker after the Production SQL contract and approvals.


## Follow-up implementation status (2026-12-03)

The customer checkout integration identified above has now been implemented in draft PR #9: https://github.com/black-jee/bringmyweb-backup/pull/9

- Production deployments read `VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT` in both the auth gate and customer workspace, fixing Render's prior fallback to `development`.
- Production checkout calls `create-site-publishing-order` and `verify-site-publishing-payment`; Preview remains on its separate Test Mode endpoints.
- Production checkout UI requires the client release flag plus private asset delivery and public entitlement enforcement. The Edge Functions independently require all five server-side approvals.
- The browser never calls `reconcile-site-publishing-order`; that endpoint remains service-role/token protected.
- Captured-but-unfulfilled and fulfilled-but-not-yet-published states are kept distinct. The UI blocks another checkout while the payment is pending, preserves a session recovery marker, and offers a publish retry after the paid entitlement is active.
- The Production page no longer exposes the Preview Test Mode transaction-history route.

PR #9 is draft and unmerged. Its source-contract tests have been added and static source checks passed in this review session, but the Node test suite, browser E2E, actual Razorpay Test Mode checkout, Edge Function deployment, and Production SQL application have not been run. Production remains closed until the schema/Edge Function package and all actual business/legal release approvals are independently complete.


### Additional recovery edge case

PR #9 now stores the authenticated checkout callback references in session-scoped recovery metadata and retries the existing Production verification endpoint; it also blocks another checkout while that state is pending. However, if the browser is closed or loses the callback before it receives the Razorpay payment ID/signature, the current Production schema has no owner-scoped order-status RPC and the existing reconciliation Edge Function is intentionally internal-only. The webhook can still fulfill the order, and the billing-status RPC can reveal an active entitlement after fulfillment, but a customer cannot independently query an uncertain pre-fulfillment order from the browser. A separate authenticated, owner-scoped status/reconciliation endpoint and matching SQL RPC are still required before claiming fully resilient checkout recovery. Do not expose the internal service-role/token reconciliation endpoint to solve this.


### Customer-owned order recovery and checkout SQL contract follow-up (2026-12-03)

Draft PR #9 now includes a proposed customer recovery path:

- New `get_my_site_publishing_order_reconciliation_context(uuid)` RPC is owner-scoped with `owner_user_id = auth.uid()`; only authenticated users receive execute permission. It returns the minimal existing order metadata and never creates an order or grants entitlement.
- New `reconcile-my-site-publishing-order` Edge Function requires a valid customer JWT, the same five server-side release gates, and Razorpay Test Mode. It calls the owner-scoped RPC before using server credentials to look up the provider receipt/order. It records captured evidence and calls the existing fulfillment RPC. The internal service-role + reconciliation-token endpoint remains private.
- Customer recovery accepts only the local order UUID; price, currency, provider order ID, and receipt are loaded from database/provider state. A browser cannot nominate an amount or another customer's order.
- The frontend now persists the order UUID and idempotency key in local storage before opening checkout, so dismissal/reload can recover the same order. If the order is unpaid, it clears only the recovery prompt and resumes the same idempotent order rather than creating a second one.

A second source-contract mismatch was discovered and addressed with proposal migration `20261203130000_site_publishing_order_checkout_contract.sql`: the Production Edge Function submits `p_client_request_id` and expects `order_status` plus `provider_order_id`, while the original one-time-order migration exposed only a two-argument RPC and omitted those return fields. The new proposal adds the request-id and provider-request timestamp columns, compatible order states, an owner/project idempotency index, one-open-order-per-project guard, and a three-argument RPC matching the Edge Function. It also preflights duplicate open orders before creating the uniqueness gate.

**Important:** these migrations are proposal-only and have not been applied. The original one-time-order proposal still depends on absent Production objects and incompatible historical billing constraints. Neither the new contract migration nor the customer recovery migration is independently installable. The full migration chain still requires adaptation to the exact Production baseline and a disposable PostgreSQL replay with duplicate-order, idempotency, ownership, RLS/ACL, retry, and payment-evidence tests. The new Edge Function has not been deployed; no checkout or browser E2E has been run.


The owner-scoped recovery RPC and Edge Function also support recovery by the authenticated customer's `project_id + client_request_id`, not only by a returned order UUID. This covers the ambiguous provider-create case where Razorpay may have accepted an order but the initial Edge Function response was lost before the browser received the local order UUID. The same request ID is persisted locally and the recovery endpoint resolves the order only under `owner_user_id = auth.uid()`. The recovery migration is ordered after the checkout-contract migration because it uses `provider_request_started_at`.


The new proposal files are ordered as `20261203130000_site_publishing_order_checkout_contract.sql` followed by `20261203140000_site_publishing_customer_order_recovery.sql`; the latter depends on the former's `provider_request_started_at` column. Static source review confirms the customer recovery endpoint accepts either an order UUID or the owner's project/idempotency key, while the SQL function filters both paths by `auth.uid()`. This is a source-level contract check only, not a PostgreSQL migration replay.


## Customer recovery release-gate dependency (2026-12-03)

A focused review of PR #9's new `reconcile-my-site-publishing-order` function found that customer recovery is guarded by all five checkout/business approval flags and `RAZORPAY_MODE=test`, just like new checkout. This is fail-closed and prevents an unapproved payment lane from being used. It also means a captured-but-not-yet-fulfilled order may not be recoverable through the customer endpoint if any approval flag is later disabled, even though the captured evidence already exists. The independent `order.paid` webhook can still record and fulfill a valid payment if deployed and configured, but webhook delivery/retry must not be assumed as the only recovery mechanism.

Before deployment, validate an explicit post-capture recovery policy: preserve authenticated customer access to status/retry for already-created orders without allowing new checkout, or demonstrate that webhook retries plus a separately controlled operator recovery path are sufficient. Do not weaken payment verification, expose service-role credentials, or bypass business/legal approvals to solve this. This is a design/release test requirement, not a reason to enable the endpoint now.

The customer recovery function also requires `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_KEY_ID`, and `RAZORPAY_KEY_SECRET`; it is not deploy-ready until these server-side dependencies and its SQL RPCs are configured and independently verified. No secrets or functions were changed.


## Cross-channel payment recovery test matrix (2026-12-03)

Reviewed the new customer recovery function, Standard Checkout verifier, and `order.paid` webhook together. All three converge on the same split evidence/fulfillment RPCs, while using distinct evidence event IDs for checkout API (`c_<payment-id>`), customer reconciliation API (`r_<payment-id>`), and provider webhook event IDs. The database contract must therefore deduplicate at the provider-payment/order level as well as at the individual event-ID level; an event-ID uniqueness constraint alone is insufficient.

Before release, the disposable replay and integration suite must explicitly cover:
1. Provider order exists but remains `created`/unpaid: customer recovery reports awaiting payment and never records evidence.
2. Provider order is `paid`, but payment list has no captured payment yet: recovery remains retryable and grants no entitlement.
3. Captured payment is reported first by checkout verification, then webhook, then customer recovery (and in each alternate ordering): one provider payment is attached to one order, evidence is idempotent across source-specific event IDs, and entitlement is granted exactly once.
4. Captured evidence commits but fulfillment is blocked by account suspension/deletion: payment evidence remains durable, customer is never asked to pay again, and a permitted recovery path can retry fulfillment.
5. Provider order creation response is lost after remote acceptance: owner + idempotency-key recovery finds the unique receipt order and attaches it without creating a second Razorpay order.
6. Duplicate receipt matches, multiple captured payments, amount/currency mismatch, cross-order payment reuse, altered webhook bytes, and replayed event IDs all fail closed and surface manual-review/retry states as appropriate.
7. A customer cannot query or reconcile another owner's order by substituting either an order UUID or project/idempotency pair.

The current source-contract test checks lane selection, key source strings, and several UI states. It does not execute these provider/database concurrency scenarios, and the SQL package has not been replayed. Treat this matrix as outstanding release coverage, not passed tests. No Production changes were made.


## Re-check of the one-time order migration against Production (2026-12-03)

Re-read the complete 877-line `20261127050231_site_studio_one_time_publishing_orders.sql` from the customer checkout branch. It is not an isolated new order table migration. Its first statements alter `public.site_billing_accounts` (add billing plan/order/payment columns; replace amount, plan and trial-window constraints), add unique indexes over provider order/payment references, and later its webhook finalizer alters and uses `private.razorpay_webhook_events`.

This confirms two hard prerequisites for any Production package:
- The actual Production billing table's named constraints and semantics must be adapted explicitly; the proposal's `site_billing_accounts_plan_id_check` does not match the live `site_billing_accounts_billing_plan_id_check` name recorded in the prior live audit. The proposal's `DROP CONSTRAINT IF EXISTS` would therefore leave the live constraint in place and add a second constraint, not replace the live one.
- The migration cannot run as written because `private.razorpay_webhook_events` is absent in Production. It must either use a separately designed one-time order event ledger or add a reviewed minimal ledger with a precise schema and privileges. Installing the legacy subscription webhook foundation is not an acceptable shortcut because it brings subscription-specific state processing.

The first issue is a correctness problem even if all SQL statements execute; the second is a direct missing-relation failure. The migration remains proposal-only. No SQL was applied and no database state was changed.


## Live Production billing catalog re-check (read-only, 2026-12-03)

A fresh read-only catalog query against Production project `gttcbcmwibafbvkebhhh` confirms the billing table currently has these relevant checks:
- `site_billing_accounts_amount_minor_check`: amounts 30000, 70000, 120000.
- `site_billing_accounts_billing_plan_id_check`: nullable plan ID restricted to the three publishing plans.
- `site_billing_accounts_billing_status_check`: trialing, authorization_required, active, grace, paused, cancelled, completed, legacy_review.
- `site_billing_trial_window_check`: preserves the exact 24-hour trial relationship, with special active/legacy_review cases.
- `site_billing_paid_period_check`: both period endpoints null, or both present and end > start.
- `site_billing_accounts_tax_treatment_check`: unconfirmed, inclusive, exclusive.

The current 877-line proposal drops `site_billing_accounts_plan_id_check`, while Production's actual name is `site_billing_accounts_billing_plan_id_check`. Thus the proposal does not replace the live plan constraint as intended. The previous live schema notes are now grounded by this direct catalog result. Production has no billing rows as of the prior read-only count, but constraint-name mismatch remains a migration correctness blocker regardless of current row count.

The live catalog query was read-only. No Production data, constraints, functions, or secrets were changed.


## Customer webhook and post-capture recovery follow-through (2026-12-03)

The customer checkout branch now includes a dedicated `razorpay-site-publishing-webhook` Edge Function and config entry. It:
- accepts provider POSTs without JWT only because it validates Razorpay's HMAC against the exact bounded raw request bytes before parsing;
- requires `RAZORPAY_MODE=test` and `RAZORPAY_WEBHOOK_SECRET` in the current Test Mode-only release;
- records through `record_site_publishing_payment_evidence` before attempting `fulfill_site_publishing_payment_evidence`;
- does not depend on checkout/legal approval flags for capture evidence ingestion; and
- acknowledges a verified captured event when account-state policy temporarily withholds fulfillment, preserving evidence for recovery.

The one-time order proposal was also corrected to drop both the historical plan-constraint spelling and the actual Production constraint name, then recreate the Production-named check. Its dependency on `private.razorpay_webhook_events` was removed: the later dedicated `private.site_publishing_payment_evidence` migration is the single canonical evidence/fulfillment path. This avoids importing the absent legacy subscription webhook ledger.

A second important correction removes the five new-checkout business/legal release flags from the owner-authenticated recovery endpoint. Recovery is restricted to an already-created order and an owner-scoped lookup, and remains Test Mode only. It never creates a new order. This prevents turning off new checkout from stranding a payment that Razorpay already captured. The create-order and payment-verification endpoints retain their release gates.

These are source changes in draft PR #9 only. They have not been deployed, and source-contract tests have been added but not executed in this environment. No Production SQL, Edge Function deployment, secrets, checkout release flags, or public entitlement switches were changed.


## Narrow Production package boundary and migration order (2026-12-03)

The current candidate chain is deliberately narrow and must be treated as a proposal, not an approved install:
1. `20261127050231_site_studio_one_time_publishing_orders.sql` — creates the private order ledger and server-derived plan/order RPCs; now removes the legacy subscription webhook-ledger dependency and handles the actual Production plan constraint name.
2. `20261130060000_split_site_publishing_payment_evidence_and_fulfillment.sql` — creates the dedicated private evidence ledger and separates evidence ingestion from entitlement fulfillment.
3. `20261203130000_site_publishing_order_checkout_contract.sql` — adds the customer idempotency/request states and one-open-order-per-project contract.
4. `20261203140000_site_publishing_customer_order_recovery.sql` — adds the authenticated owner-scoped recovery context RPC.

Required before approval: compare every referenced table, column, constraint, function, role grant and account-deletion lock against a fresh Production snapshot; then replay this exact ordered chain on a disposable PostgreSQL 17 database seeded from the exact Production schema (with synthetic data only) and run adversarial ACL, owner isolation, duplicate payment, changed webhook bytes, amount/currency mismatch, retry, concurrent order and deletion-race tests. The replay is not available in the current tool environment, so the chain is not yet certified.

Explicit exclusions from this narrow package:
- `20261130093043_site_studio_payment_creation_schema_barrier.sql`: currently couples to Test Mode objects and cannot be applied as-is to the Production-only order/evidence schema.
- `20261130094250_payment_evidence_retry_compatibility.sql`: combines Test Mode and Production function replacements and its verification block requires Test Mode functions. The current Production checkout/recovery code hashes a canonical immutable capture identity, so this combined migration is not a safe prerequisite; if a future compatibility case is proven, split and test a Production-only replacement.
- `20261130040000_serialize_site_trial_claim_with_account_deletion.sql` and `20261130050000_preserve_site_payment_history_on_account_deletion.sql`: assume trial-claim, billing-agreement, Test Mode order, fixture and finance objects absent from the Production baseline. Do not create placeholder tables to satisfy them.
- `20261128190550_site_studio_account_trial_claim.sql` and `20261128190727_site_studio_selected_site_trial_publication_integration.sql`: Testing001 trial integration proposals, not prerequisites for paid one-time checkout.
- `20261130100000_restore_publish_active_account_write_guard.sql`: only include if a fresh Production function-definition comparison proves the baseline publish RPC lacks the active-account/deletion guard; do not replace a working Production function speculatively.
- Public registration/organizer payment evidence lifecycle migrations remain unrelated and excluded.

This boundary prevents a narrow Site Studio publishing release from importing Test Mode fixtures, the legacy subscription state machine, trial behavior, finance objects, or unrelated payment products.


## Order-history retention is a required dependency (2026-12-03)

A further account-deletion dependency was identified in the one-time order table itself. Its initial definition uses RESTRICT foreign keys from `owner_user_id` to `auth.users` and from `project_id` to `public.site_projects`. Leaving those constraints in place would cause account/project deletion to fail after any customer had an order, including unpaid/failed orders, and would conflict with the requirement to preserve captured-payment history without retaining active account rows.

PR #9 now carries a narrowly scoped proposal migration, `20261127050232_site_publishing_order_history_retention.sql`, which removes only those two foreign keys from `private.site_publishing_orders`. It does not delete or rewrite order/evidence rows and does not alter the account-deletion workflow, other tables, RLS, or grants. The payment-evidence table continues to reference the order with ON DELETE RESTRICT, preserving evidence-to-order linkage. Historical owner/project UUIDs remain attribution only, not authorization; customer RPCs still require `auth.uid()` ownership while the private ledger remains inaccessible directly.

Updated candidate migration order:
1. `20261127050231_site_studio_one_time_publishing_orders.sql`
2. `20261127050232_site_publishing_order_history_retention.sql` — drop only the order table's owner/project FKs immediately after creating the historical order ledger.
3. `20261130060000_split_site_publishing_payment_evidence_and_fulfillment.sql`
4. `20261203130000_site_publishing_order_checkout_contract.sql`
5. `20261203140000_site_publishing_customer_order_recovery.sql`

The broad `20261130050000_preserve_site_payment_history_on_account_deletion.sql` remains excluded because it also alters absent trial, agreement, Test Mode fixture and finance objects. The new narrow migration is a proposal and still requires exact Production-snapshot replay and an account-deletion test with unpaid, paid, and evidence-pending orders.


## Render customer entry environment fix (2026-12-03)

The currently deployed customer branch reads only `__VERCEL_ENV__` in both `SiteStudioApp.jsx` and `SiteStudioWorkspace.jsx`. Render does not provide Vercel's environment marker, even though the Render service already has `VITE_SITE_STUDIO_DEPLOYMENT_ENVIRONMENT=production`. Consequently the current deployed bundle can classify the Render Production deployment as `development`; because it is connected to the separate Production Supabase project rather than Testing001, the fail-closed deployment pairing rejects the workspace route.

PR #9 changes both modules to prefer the explicit Vite environment setting and fall back to `__VERCEL_ENV__` only when absent, and adds a source-contract test. The public root route remains signup-first. This is a source-level fix only: Render auto-deploy remains off and no deployment was triggered. The fix must be included in an approved deployment before the Render `/studio` route can correctly identify itself as Production.


Follow-up: the same Render environment mismatch also existed in `SiteStudioPublicApp.jsx`, the separate entry used by `/site/:slug` published websites. PR #9 now reads the explicit Vite deployment environment there as well, and the public-entry contract test checks all three customer-facing app surfaces: authentication gate, workspace, and published-site renderer. Without this third change, the dashboard could open while published customer websites remained fail-closed on Render.


## Customer signup role provisioning (read-only Production check, 2026-12-03)

A read-only Production catalog inspection confirmed the `auth.users` insert trigger `on_auth_user_created_provision_site_studio_profile` calls `private.provision_site_studio_profile()`. The function treats user metadata only as display text and inserts `platform_role = 'member'`; it does not grant the platform-owner role based on signup metadata. This matches the customer-first requirement: ordinary new customers should enter their own member-scoped Site Studio workspace and should not depend on the deferred Bhavishya dashboard or owner bootstrap. No user records were queried or changed.


## Test-to-migration fidelity correction (2026-12-03)

A source audit found that `tests/site-studio/one-time-orders-pglite.test.ts` was executing `supabase/validation/site_studio_one_time_orders_proposal.sql`, not the timestamped order migration proposed for Production. That validation copy still carried the old subscription webhook-ledger implementation and could not validate the actual Production candidate. PR #9 now changes the PGlite test to execute `20261127050231_site_studio_one_time_publishing_orders.sql` directly and removes all legacy subscription-webhook fixture/assertion dependencies from that test. The divergent validation copy is now an intentional fail-closed deprecation guard.

A dedicated `site-publishing-order-history-retention-pglite.test.ts` was added and included in `test:billing-sql-runtime`. It executes `20261127050232_site_publishing_order_history_retention.sql`, verifies the order's owner/project foreign keys are removed, deletes a synthetic owner (cascading the project), and checks that the order and payment-evidence relationship remain while direct table grants stay absent. These are test definitions only: no PGlite execution or Actions run has been performed in this environment, so no test is claimed as passing.


## Paid-only billing lifecycle constraint correction (2026-12-03)

While aligning the PGlite test with the actual order migration, the test exposed a constraint defect: the replacement `site_billing_trial_window_check` required non-active statuses to carry trial timestamps, which rejected a legitimate paid-only account (no trial ever claimed) when it was later paused or cancelled. The candidate migration now permits an empty trial history only for the paid-only terminal/paused states `paused`, `cancelled`, and `completed`; `trialing` and other lifecycle states still require the original first-publication timestamp and exact 24-hour trial expiry. The PGlite test asserts both that paid-only cancellation preserves null trial timestamps and that the same row cannot be changed to `trialing` without valid trial history.

The Production catalog was checked read-only: the live constraint is named `site_billing_trial_window_check`, the billing-plan constraint is `site_billing_accounts_billing_plan_id_check`, and the table's current columns match the fields used by the proposal. No Production rows or schema were changed. The revised migration and PGlite test have not been executed yet.


## Production dependency catalog confirmation (read-only, 2026-12-03)

A further read-only Production catalog check confirms `private.is_active_account_for_write()` exists with zero arguments, returns boolean, and is SECURITY DEFINER, matching the exact signature called by the one-time order and fulfillment proposals. The Production counts remain 0 `site_projects`, 0 `site_billing_accounts`, and 3 Auth users. No account/project/billing data was modified. This narrows the candidate SQL dependency uncertainty but does not replace full disposable replay or ACL/race testing.


## Checkout retry response contract correction (2026-12-03)

A frontend/server contract comparison found one remaining mismatch: `create-site-publishing-order` returns `payment_order_not_retryable`, while the Production customer workspace was checking for `publishing_order_not_retryable`. The generic fallback remained fail-closed, but the intended customer explanation was unreachable. PR #9 now checks the exact server response and adds a source-contract assertion that prevents the names drifting again. No payment or order state was changed.


## Unpaid-order recovery visibility correction (2026-12-03)

A customer-flow review found that the workspace persisted a `created` order marker after checkout was dismissed (and rehydrated that phase after a page reload), and the retry handler already knew how to reconcile it, but the visible recovery action only rendered for `verification` and `fulfillment`. A customer could therefore be left with a saved unpaid order but no visible way to check/resume that same order. PR #9 now includes `created` in the visible pending-order action, and a source-contract test asserts both the visible phase and the recovery handler phase sets. This resumes the same order and does not create another payable order. No provider request or payment was made.


## Cross-channel fulfillment idempotency test strengthened (2026-12-03)

The existing PGlite evidence test already proved that checkout verification and webhook ingestion can record separate immutable event IDs for the same provider payment, and that the same payment cannot be attached to another order. It did not call fulfillment for the second channel's event. PR #9 now also fulfills that second event and asserts `applied = false` and that the existing billing-period end is unchanged. This specifically tests that webhook + checkout/recovery confirmation cannot grant or extend one captured payment twice. The test has been authored but not executed.


## Customer recovery SQL isolation test added (2026-12-03)

PR #9 now includes a dedicated PGlite test that executes the actual proposed `20261203140000_site_publishing_customer_order_recovery.sql` migration. The fixture checks authenticated owner lookup by opaque order UUID and by project + client request ID, verifies a different owner's order/project returns no rows, rejects ambiguous references and unauthenticated calls, checks function execute grants, and verifies a stale `requesting` row is changed to `provider_unknown` rather than blindly retried. This is a test definition only; it has not been executed and does not establish full Production migration compatibility.


## Production-only migration exclusions confirmed by source inspection (2026-12-03)

A direct source review of the remaining candidate migrations confirms two additional files must stay outside the Production install chain in their current form:

- `20261130093043_site_studio_payment_creation_schema_barrier.sql` creates the shared schema-ready marker and installs a trigger on both `private.site_publishing_orders` and `private.site_test_payment_orders`. The Production baseline does not contain the Test Mode order table. Applying this migration unchanged would fail when creating the second trigger. Do not create a placeholder Test Mode table; if a barrier is still required, author a Production-only trigger migration targeting only the actual Production order table after its creation, and include the marker's privileged write/verification path in the review.
- `20261130094250_payment_evidence_retry_compatibility.sql` replaces both Test Mode and Production evidence RPCs and its final verification block resolves and checks the Test Mode function and table contract. Those Test Mode objects are absent from Production. This combined migration is not installable on the Production baseline unchanged. Keep it excluded unless a specific Production compatibility defect is demonstrated; any needed replacement must be split into a Production-only migration with its own ACL and retry tests.

The narrow candidate order remains the five migrations listed above (order ledger, order-history retention, Production evidence/fulfillment, checkout contract, customer recovery). The schema-readiness barrier is not silently folded into that chain: it needs a separate Production-specific design and must fail closed without referencing absent Preview objects. This is based on source inspection, not a live migration attempt. No Production changes were made.


## Unclaimed versus in-flight customer recovery (2026-12-03)

A customer-flow review found that the recovery endpoint previously returned the same `order_creation_pending` response for both a never-claimed `pending` database order and a `requesting` provider call. Those states require different customer actions: a never-claimed order can safely resume using the same client idempotency key, while a provider request in flight must not be retried. PR #9 now returns `order_creation_pending` with `resumable=true` only for the first state, and `request_in_progress` with `resumable=false` for the second. The workspace clears only the recovery banner for the resumable case and preserves the original request key so the next explicit plan action reuses the same order. A source-contract test was added. This is source-level work only; the test has not been executed and no Production resources were changed.


## Definite provider rejection must be confirmed in the order ledger (2026-12-03)

The customer Edge Function previously ignored the result of the service-only `fail_site_publishing_order` RPC after a definite Razorpay 4xx response. That could cause the browser to discard its client idempotency key even if the database remained in `requesting`. PR #9 now returns the terminal rejection response only when the RPC confirms `failed`; an RPC error or false result returns the reconciliation-pending response so the browser retains the original key. A source-contract test was added. This has not been runtime-tested; no Production resources were changed.


## Failure RPC is restricted to in-flight provider requests (2026-12-03)

The definite-rejection helper now transitions only `requesting → failed`. A `pending` row has not been sent to Razorpay, and a `created` row already has a provider order that remains payable; neither is a valid target for this pre-order rejection helper. The canonical PGlite test now executes the checkout-contract migration and asserts an attached `created` order is not failed. This test is authored but not executed; no Production changes were made.


## Customer retry after a confirmed provider rejection (2026-12-03)

The create-order Edge Function now returns the exact `payment_order_not_retryable` terminal code after its failure RPC confirms the `requesting → failed` transition. The workspace already handles that code by retiring the failed local idempotency key and explaining that a fresh explicit attempt is safe. This avoids an unnecessary second click caused by the previous response-code mismatch. Source-contract coverage updated; not runtime-tested.


## Completed publish recovery clears stale checkout intent (2026-12-03)

When a customer retries publication after payment entitlement has already been granted, the workspace now clears both the pending recovery marker and the plan-specific client idempotency key after the publish RPC confirms success. This prevents a completed paid order reference from lingering into a later checkout attempt. Source-contract coverage added; not runtime-tested.
