# Razorpay Test Mode Delivery Checklist

**Scope:** DIMW Testing001 only. This checklist does not authorize production billing, merchant onboarding, legal acceptance, checkout enablement or live payments.

## Mandatory owner and safety gates

- [ ] An adult authorized representative of the actual merchant account holder is present and has authority to administer the Razorpay account.
- [ ] The merchant's legal/business identity, tax treatment, customer terms and agreement have been independently reviewed and approved by the appropriate adult/legal/tax representatives.
- [ ] No minor is asked to accept merchant terms, sign agreements, complete KYC, or administer the merchant account.
- [ ] The adult representative confirms that the account is in Razorpay **Test Mode** and that no live credentials or live payment instruments are being used.
- [ ] A dedicated disposable Testing001 owner and website fixture exists. Do not use any of the 24 existing Testing001 Billing accounts; none currently has a linked Razorpay subscription.

## Endpoint configuration

- [ ] Confirm the active Testing001 `razorpay-webhook` Edge Function is version 3 and `verify_jwt=false`.
- [ ] Configure the Testing001 webhook endpoint in the Razorpay Test Mode dashboard only.
- [ ] Subscribe only to the supported subscription/payment event types documented in `supabase/migrations/20261124093248_process_razorpay_webhook_events.sql`.
- [ ] Store the Test Mode webhook secret only in Supabase Edge Function secrets for Testing001. Never place it in source files, commits, logs, screenshots or chat.
- [ ] Confirm `RAZORPAY_MODE=test`; do not configure live mode.
- [ ] Confirm checkout remains disabled and the subscription preflight continues returning `canStartCheckout=false`.

## Controlled delivery tests

Run only after the dedicated disposable fixture is linked to a Razorpay Test Mode subscription and the adult account holder approves the test:

- [ ] Deliver one supported activation event and verify one ledger row and the expected account status.
- [ ] Redeliver the exact same event ID and payload; verify it is acknowledged as a duplicate and does not reapply the state change.
- [ ] Reuse an event ID with a different payload hash in a controlled test; verify collision rejection.
- [ ] Deliver events with older timestamps and equal timestamps/lower priority; verify they are ignored as stale.
- [ ] Verify a later valid event is processed after an earlier event.
- [ ] Verify non-terminal events cannot reopen a cancelled or completed subscription.
- [ ] Simulate a retryable server/database failure only in an isolated test environment; verify the handler returns 503 and the event remains eligible for provider retry.
- [ ] Verify an event received before its subscription is locally linked remains `received` with `subscription_not_linked`, returns HTTP 503, and is not permanently acknowledged as ignored.
- [ ] After the disposable fixture is linked, replay the same event ID and payload; verify the already-recorded event is processed once and its state transition is applied.
- [ ] If automatic delivery retries have ended, the adult account representative may use the provider's supported unacknowledged-event replay workflow; verify the same event ID is retained and deduplication remains active.
- [ ] Verify logs contain only bounded safe error codes and no raw payload, signature, payment details or secret.
- [ ] Confirm public website availability is unchanged by every billing state transition.

## Provider retry and recovery reference

Razorpay documents at-least-once webhook delivery, exponential-backoff retries for up to 24 hours after event creation, and webhook disablement after persistent delivery failures. Its India documentation also describes replay of eligible unacknowledged events. The local event ledger deliberately keeps an unlinked subscription event in `received` and returns 503 so the same event can be retried after the local subscription link is saved.

Reference: [Razorpay webhook delivery, retry and replay guidance](https://razorpay.com/blog/payment-gateway-webhooks-india).

## Evidence and sign-off

Record the date, Test Mode confirmation, fixture identifier, event IDs (not payloads or secrets), expected/actual statuses, HTTP response codes, ledger counts and test result. Keep screenshots free of customer data and credentials.

**Stop conditions:** any live-mode indicator, missing adult authorization, unapproved legal/tax state, unexpected customer data, production project reference, checkout enablement, or a test that would mutate a non-disposable account. Stop and investigate; do not retry against production.


### Expired grace preservation — 24 November 2026

- Found a webhook/scheduler interaction: a delayed `payment.failed`, `subscription.pending`, or `subscription.halted` event could reuse an already-expired `grace_ends_at` while setting `billing_status='grace'`. The five-minute scheduler would pause it again, but the account could briefly re-enter grace.
- Added migration `20261124121500_preserve_expired_billing_grace_state.sql`. These failure/pending/halted transitions now compare the preserved or newly derived three-day deadline with transaction time: expired deadlines result in `paused`; only unexpired deadlines result in `grace`. Successful payment/activation still clears the grace deadline, and the grace-expiry scheduler still changes billing status only.
- Applied to Testing001 and verified the deployed function body. Privileges remain restricted: `anon=false`, `authenticated=false`, `service_role=true`.
- Added a source regression test covering both pending/failed and halted event branches. Render Preview deployment `dep-dc2nsi9l8j1s73cqmje0` reached **LIVE** on commit `ca24e10f97d26c478c53aa86d91dc2eb4a21445f`. Render logs confirm **882 tests passed, 0 failed**, all 7 Site Studio theme-isolation checks passed, and Supabase Edge Function origin/authorization contracts passed. This remains source-level/static regression coverage, not linked-account integration or genuine Razorpay delivery.
- No billing account, project, Auth user, webhook event, subscription, checkout, payment, or publication row was changed. No genuine Razorpay delivery was performed. Production and `main` remain untouched; checkout remains disabled.

### Billing security and fixture checkpoint — 24 November 2026

- Rechecked Testing001 billing RPC privileges. `record_razorpay_webhook_event`, `process_razorpay_webhook_event`, `record_site_billing_agreement`, and `expire_site_billing_grace_periods` are SECURITY DEFINER with an empty search_path. `anon` and `authenticated` cannot execute them; `service_role` can.
- Rechecked table boundaries: `public.site_billing_accounts` has RLS and only an owner-read policy; its only direct table grant among anon/authenticated/service_role is authenticated SELECT, constrained by RLS. The private webhook ledger and agreement table have RLS enabled, no client policies, and no direct client table grants.
- Grace-expiry cron remains active every five minutes; latest observed run succeeded with 0 rows. No grace accounts were available for a natural transition test.
- Supabase reports no existing database branches for Testing001. Connected Supabase tools expose no Auth-user creation operation. We did not insert into `auth.users`, borrow an existing owner/project, create a paid branch/project, or modify existing customer billing rows. A genuine linked-account lifecycle integration test therefore remains blocked pending a separately authorized disposable test owner/project provisioned through a supported Auth/admin workflow or a cost-approved isolated branch.
- Supabase's broader security advisor also reports unrelated pre-existing findings: leaked-password protection disabled and five authenticated-callable SECURITY DEFINER functions in legacy organizer/business workflows. Private tables with RLS and no policies are intentional private-schema boundaries, not a reason to add client policies. No unrelated auth settings or legacy functions were changed.
- Preview remains LIVE at `https://dimw-stack-preview-20261123-p0rm.onrender.com/studio`; the latest code and documentation checkpoint is commit `2d19cce6a38f92cfe27386826ed459a7e54e8028`, deployment `dep-dc2nthtbedkc73b8qhfg`. Billing checkout remains disabled; no real gateway delivery or payment was performed. Production and `main` remain untouched.

### Follow-up: authenticated SECURITY DEFINER advisor findings reviewed

- Manually inspected all five functions flagged by Supabase. The two self-service provisioning RPCs require `auth.uid()`, an active account, a non-platform-owner account, and an organizer profile; the template provisioning RPC also allowlists the template key.
- The two platform review RPCs require an active platform-owner session with AAL2.
- Registration-payment review requires an active approved organizer owner for the registration, excludes platform-owner accounts, and enforces evidence and state-transition checks.
- These checks explain why the advisor reports API-callable SECURITY DEFINER functions; the warning is not by itself proof of an authorization bypass. No grants or function definitions were changed. Keep this as a reviewed finding, and revisit if any guard/helper changes.


### Zero-cost billing verification checkpoint — 24 November 2026

- Chose the no-additional-infrastructure route because the user has no budget for paid Supabase branches. No branch, project, service, or paid resource was created.
- Rechecked Testing001 (`vctyqqzedytovfsayqae`) using read-only SQL: 24 Billing accounts remain unchanged (22 `legacy_review`, 2 `trialing`), zero Razorpay subscriptions are linked, and the grace-expiry cron is active every five minutes. Applied migration history includes `20261124111323` and `20261124120810`.
- Found a source regression gap: `tests/site-studio/billing-migration-history.test.js` did not include the already-applied expired-grace preservation migration (`20261124121500_preserve_expired_billing_grace_state.sql`). Added the migration to the canonical list and a focused test that checks its paused-vs-grace transition guard and both pending/failed and halted branches.
- Existing verified baseline before this added test: Render Preview LIVE, 882 tests passed, 0 failed. The new test is committed to the work branch; its Render build/test result must be verified before claiming the new count.
- Free route: keep using the existing Testing001 project with read-only audits, transaction-rollback synthetic tests, and source regression coverage. Do not create paid Supabase branches or projects, insert into `auth.users`, borrow customer accounts, or mutate existing Billing rows.
- Genuine authenticated linked-account lifecycle and genuine Razorpay Test Mode delivery remain unverified. No supported disposable Auth owner/project fixture is currently available through connected tools. These tests must wait for a supported free fixture path and an authorized adult merchant representative; do not bypass the gate.
- Checkout remains hard-disabled; `billing-subscription-preflight` remains read-only and returns `canStartCheckout: false`. No gateway credentials, provider delivery, checkout, or payment was used.
- Production and `main` remain untouched. Preview URL: https://dimw-stack-preview-20261123-p0rm.onrender.com/studio.

**Next:** verify the auto-triggered Render Preview deployment and its complete prebuild test output. Then continue no-cost webhook contract and billing UI/read-only security coverage. Revisit linked-account integration only if a genuinely free, supported disposable Auth fixture becomes available.

### Zero-cost checkpoint — Preview verification result

- The added expired-grace migration-history regression test passed in Render Preview: **883 tests passed, 0 failed**.
- All seven Site Studio theme-isolation release checks passed; Supabase Edge Function origin/authorization contract checks passed; Vite production build completed.
- Code test deployment `dep-dc2o5q60tbcc73892jhg` reached LIVE for commit `1ad234fb19883f3e11abec9d41c64f0a5004670d`.
- The subsequent documentation deployment `dep-dc2o5tjiu1ls73f585b0` reached LIVE for commit `110fc54a13be440c91254ee43e580a11729c944f`.
- Preview URL remains https://dimw-stack-preview-20261123-p0rm.onrender.com/studio. This is an automated release/build result, not authenticated browser E2E, real Razorpay delivery, or linked-account integration.


### Read-only Billing audit refresh — 24 November 2026

- Current Testing001 state rechecked: 22 `legacy_review`, 2 `trialing`, 24 total; zero linked subscriptions; zero grace accounts; zero webhook-ledger rows.
- Grace expiry cron remains active every five minutes. No natural grace transition can be demonstrated while no grace account exists.
- Deployed function versions remain webhook v3 ACTIVE (`verify_jwt=false`) and subscription preflight v3 ACTIVE (`verify_jwt=true`). The webhook source digest remains `7b6b845cb98c448eb74218785d9f59651113902a19dd39e840dbe76848e8e8fa`.
- Billing SECURITY DEFINER function metadata confirms empty search_path. Advisor INFO findings for RLS-enabled private webhook/agreement tables with no policies are intentional private-schema boundaries; do not add client policies. Previously reviewed legacy organizer/business function warnings and leaked-password protection warning remain out of this Billing scope.
- Billing UI review confirms status-only display and mobile card stacking. It explicitly says Billing pause does not enable Preview access controls and that unpublishing and subscription cancellation are separate.
- Latest pre-documentation Render deployment `dep-dc2o6ejifros73co80d0` was LIVE with 883 tests passed, 0 failed, seven theme-isolation checks passed, Supabase Edge Function origin/authorization contracts passed, and Vite build succeeded.
- No provider deliveries, customer-account changes, webhook ledger writes, payments, checkout, migrations, or production operations occurred in this audit.

**Remaining:** disposable authenticated owner/website fixture, genuine Razorpay Test Mode event delivery, natural grace-expiry transition, adult-authorized merchant/legal/tax approval, and authenticated browser QA. These are not complete and must not be bypassed.

### Latest webhook processor source coverage — 24 November 2026

- Processor behavior tests now target the latest applied Testing001 processor migration 20261124121500_preserve_expired_billing_grace_state.sql for row-lock ordering, stale-event handling, terminal-state protection, and deferred unlinked events. Foundational schema and service-role privilege assertions remain tied to the migration that declares those grants and columns.
- A first Preview run failed due to the test incorrectly expecting the replacement function migration to repeat service-role GRANT statements. The test was corrected; no Billing implementation or database change was made.
- Final Render Preview dep-dc2ocvc9v7es73bcpkrg reached LIVE on commit 6341a514d3e362d94d872f85d544ce1209d75a2a; 883 tests passed, 0 failed, seven Site Studio theme-isolation checks passed, Supabase Edge Function origin/authorization checks passed, and Vite build completed.
- This verifies source-level regression coverage only, not genuine event concurrency or Razorpay delivery. No account, webhook, subscription, migration, payment, checkout, or production data was changed.

Next: assess equal provider timestamp and equal event-priority tie-break semantics before changing ordering behavior. Keep checkout disabled.

### Equal-timestamp ordering review — 24 November 2026

- Razorpay's official webhook guidance warns that events may arrive out of order: https://github.com/razorpay/markdown-docs/blob/master/webhooks/best-practices.md
- The active processor's current rule is first-committed-wins for equal provider timestamps and equal event priorities. Event IDs are used for deduplication only; they are not documented chronological sequence values.
- Some event types share priorities despite different meanings (cancelled/completed = 80; charged/payment-captured = 50). Do not invent lexical event-ID ordering or arbitrary event-type precedence. A future behavior change requires trusted provider sequence/version metadata or authoritative subscription-state reconciliation and controlled integration evidence.
- A source regression contract was added for the current behavior. No migration, account, webhook event, subscription, checkout, payment, or production data was changed. This does not replace live concurrency or Razorpay Test Mode delivery.

### Authoritative subscription-state reconciliation research — 24 November 2026

- Razorpay documents an authenticated server-side `GET /v1/subscriptions/:id` endpoint that returns the current subscription record, including status and billing-period/lifecycle timestamps. References: https://github.com/razorpay/markdown-docs/blob/master/api/payments/subscriptions.md and https://razorpay.com/docs/api/payments/subscriptions/fetch-subscription-id/
- A webhook contains an event-time snapshot. It must not be treated as a guaranteed current-state read. In particular, a payment entity's `status` does not replace the subscription entity's `status`. Reference: https://hdfcbank-collectnow-docs.razorpay.com/payments/subscriptions/plugins/woocommerce/webhook-events/
- Added a parser regression test to ensure a subscription snapshot status is preserved and not replaced by a payment status. Commit `f4f8f13854a2edd07af77e860e5322148866766c`; Render Preview deployment `dep-dc2ohuu0tbcc7389m5lg` verified **885 tests passed, 0 failed** and Vite build success; source-level only.
- Future reconciliation must run server-side only, use the locally linked subscription ID, keep Test Mode credentials server-side, verify the returned subscription ID, and apply an explicit allowed-status mapping under a race-safe database lock. Never reconcile from a browser request or let an older event snapshot overwrite a newer authoritative read.
- No provider API call was made because no disposable linked Test Mode subscription exists. No database, account, subscription, checkout, payment, or Production data was changed. Checkout remains disabled.
- Before any implementation: define how fetched state is ordered against concurrent webhook events, how terminal states are protected, and how unknown/expired provider statuses are handled. Verify only against a dedicated disposable Testing001 fixture with authorized adult account-holder oversight.

#### Reconciliation API and race-safety findings — 24 November 2026

- Official current-subscription lookup is `GET /v1/subscriptions/:id` with HTTP Basic Auth. Documented response contains ID, entity, status, current billing period and ended timestamp, but no monotonic update timestamp or provider sequence. Source: https://razorpay.com/docs/api/payments/subscriptions/fetch-subscription-id/
- Documented fetch statuses: `created`, `authenticated`, `active`, `pending`, `halted`, `cancelled`, `completed`, `expired`. Current webhook processor also has a `paused` path not listed in the fetch endpoint's documented status values. Do not infer a mapping for `expired` or `paused` discrepancies.
- A safe implementation requires a service-only, account-row-locked apply RPC, a reconciliation generation/watermark, pending-event handling, and race-safe event-time comparisons. Provider event timestamps are integer seconds; same-second fetch/event races cannot be ordered reliably and must defer for another fetch, not use event IDs as sequence values.
- No provider call or database/function change was made. Before implementation, decide the `expired`/missing-`paused` policy and verify concurrency with a disposable Testing001 Test Mode subscription. Checkout remains disabled.

#### Razorpay status-list clarification — 24 November 2026

- `paused` is a supported provider state even though the Fetch Subscription response-field enumeration omits it: Razorpay's pause API examples return it and its webhook docs define `subscription.paused`. Sources: https://razorpay.com/docs/api/payments/subscriptions/pause-subscription/ ; https://razorpay.com/docs/webhooks/subscriptions/
- The already-applied canonical migration `20261124093248_process_razorpay_webhook_events.sql` permits internal `authorized` and `completed` states, along with `paused`. No duplicate migration required.
- Provider `expired` means authentication was not completed by the configured start time and the subscription cannot be used again. Do not map it to internal `paused` automatically; decide replacement-subscription handling first.
- Added source regression tests for the full internal status constraint and paused webhook state. No DB/provider changes.


## Razorpay snapshot status validation — 24 November 2026

- Hardened `supabase/functions/_shared/razorpay-webhook-core.js`: provider subscription snapshots now accept only the known lifecycle states `created`, `authenticated`, `active`, `pending`, `halted`, `paused`, `cancelled`, `completed`, and `expired`. Unknown strings, empty values, and non-string status values are rejected as `invalid_webhook_subscription_status`; absent status remains allowed for payment-only payload shapes.
- Added regression coverage for every accepted state and malformed/unknown states in `tests/site-studio/razorpay-webhook.test.js`.
- Verification on the exact deployed Preview commit `da0abf75063bdb9bc7313165e0971dbf0dcfc6cf`: Render deployment `dep-dc2omucfvijc73arjmvg` is **LIVE**. The configured build ran release contracts, all Site Studio tests and Vite build; Node reported **888 tests passed, 0 failed**, release checks passed, and Vite built successfully.
- The preceding source commit `837b07eca37d97758e86bf67c94779f64bf996cd` contains the parser hardening. The test commit above includes it and the regression tests.
- This is source-level and Preview verification only. It is not a genuine Razorpay delivery or linked subscription integration test. The race-safe fetch/reconciliation workflow remains intentionally unimplemented until a dedicated disposable Testing001 owner/site fixture and approved Test Mode subscription exist; same-second fetch/webhook races require a durable generation/watermark policy and concurrency tests.
- No existing Billing account, customer data, Auth user, production project, live credential, checkout, payment, or publication was changed. Checkout remains disabled. Any merchant legal, tax, KYC, or provider-account administration remains an adult authorized representative's responsibility.


### Webhook subscription-reference integrity — 24 November 2026

- Hardened `supabase/functions/_shared/razorpay-webhook-core.js` so a webhook is rejected when its subscription entity ID conflicts with the payment entity's `subscription_id`.
- Subscription lifecycle events now require the subscription entity's own ID; they cannot be accepted using only a payment-level fallback reference. Payment-only subscription events retain the supported fallback.
- Added two regression tests for conflicting IDs and malformed subscription-event shape.
- Render Preview verification for test commit `d7e37139a4456abc15311b20c88103276f5b6b0c`: release checks passed, **890 tests passed, 0 failed**, and Vite build completed. Deployment `dep-dc2ooftafris73dt2rug` was still in its deploy phase at the time this note was written; verify its final status before calling the latest checkpoint LIVE.
- This is parser/source-level verification, not genuine Razorpay delivery or linked-subscription integration. Race-safe authoritative reconciliation remains blocked pending a disposable authenticated Testing001 fixture and approved adult-authorized Test Mode setup. Checkout remains disabled.
- No database, Billing account, webhook ledger, Auth user, subscription, payment, publication, production project, or `main` branch was changed.


### Subscription reference type validation — 24 November 2026

- Tightened webhook parsing once more: a present subscription ID or payment `subscription_id` must be a string. Numeric or otherwise malformed references are rejected before the event reaches the private ledger.
- Added a focused regression test for a numeric payment subscription reference.
- Final source/test commit `287bb01ad0a0d027adce038058874ee6ed479c9b` is **LIVE** on Render Preview as deployment `dep-dc2op6gs92vc73806a4g`. The exact deployed build reports **891 tests passed, 0 failed**, all seven Site Studio theme-isolation checks passed, Supabase Edge Function origin/authorization checks passed, and Vite build completed.
- These remain automated source/release checks. They do not establish real Razorpay delivery, authenticated linked-account integration, or race-safe authoritative reconciliation. Checkout remains disabled pending the documented external prerequisites.
- No Supabase database, Billing account, webhook ledger, Auth user, provider subscription, payment, publication, production project, or `main` branch was changed.


### New customer billing model — one-time Orders only (25 November 2026)

The subscription-specific checklist above records the earlier billing experiment and remains useful only for understanding legacy subscription rows and the existing subscription webhook ledger. It does **not** authorize or describe the new customer purchase flow.

The approved product direction is now:

- Free 24-hour publishing trial, with no payment method or payment details.
- One-time upfront publishing purchases: ₹300/30 days, ₹700/90 days, ₹1,200/180 days.
- No Razorpay Subscriptions, mandates, automatic renewals or automatic deductions for these plans.
- Use the Razorpay Orders API; create each order server-side from an allowlisted plan ID and derive amount/currency/duration on the server.
- Use only the server-stored order ID for checkout-signature verification. Verify the returned payment signature server-side and separately confirm the payment is captured before granting access.
- Subscribe to the signed `order.paid` event for durable recovery. Validate the raw webhook body HMAC before parsing, deduplicate by provider event ID, and compare order ID, payment ID, amount and currency with the local pending order.
- Never grant access from a browser success callback alone. A repeated webhook must not extend the same paid period twice.
- Keep the existing subscription webhook and subscription rows isolated for legacy review. Do not create new subscription plans or link a new customer purchase to a legacy subscription ID.

Source helpers added in this checkpoint:
- `verifyRazorpayCheckoutSignature` and `parseRazorpayOrderPaidEnvelope` in `supabase/functions/_shared/razorpay-webhook-core.js`.
- Focused tests in `tests/site-studio/razorpay-order-core.test.js`.

These are validation primitives only. There is no order-creation Edge Function, payment-verification endpoint, one-time order ledger, entitlement migration, checkout UI action, or live/test gateway configuration yet. Checkout remains disabled. All adult merchant-authority, customer terms and tax approval gates above remain mandatory before any Test Mode account administration or payment test.


### One-time Orders implementation and live Testing001 gap audit — 25 November 2026

This checkpoint supersedes the older statement above that the one-time Order handlers do not exist in source. The implementation is now present on the work branch, but it is **not deployed or enabled**.

Verified against Testing001 (`vctyqqzedytovfsayqae`) using read-only project/function/migration/SQL inspection:

- Testing001 reports `ACTIVE_HEALTHY`.
- The applied migration history currently ends at `20261124120810_preserve_expired_billing_grace_state`. The one-time Orders SQL remains in `supabase/validation/site_studio_one_time_orders_proposal.sql`; it has not been applied as a Testing001 migration.
- A read-only `pg_proc` lookup returned no rows for the required one-time order lifecycle RPCs, including `create_site_publishing_order`, `claim_site_publishing_provider_request`, `attach_site_publishing_provider_order`, `complete_site_publishing_order`, and `complete_site_publishing_order_from_webhook`.
- The deployed Testing001 Edge Function inventory contains the legacy `razorpay-webhook` (v3) and `billing-subscription-preflight` (v3), but does not contain `create-site-publishing-order`, `verify-site-publishing-payment`, `razorpay-order-webhook`, or `reconcile-site-publishing-order`.
- Source implementations now exist for the order-creation, checkout-verification, order-paid webhook and reconciliation handlers. They fail closed unless Test Mode and the documented billing approval gates are satisfied.
- The order creation handler requires `RAZORPAY_MODE=test`, `RAZORPAY_KEY_ID`, and `RAZORPAY_KEY_SECRET`, plus the explicit checkout, terms, tax and adult-authorized-representative gates. The webhook separately requires `RAZORPAY_WEBHOOK_SECRET`.
- The user reports that an adult account holder generated Razorpay Test Mode API credentials. This does **not** establish that the credentials or webhook secret have been stored in Testing001 Edge Function secrets. Never request or record credential values in chat, source, GitHub, Render, logs or screenshots.
- Supabase connector access used for this audit does not expose a safe secret-value/status listing operation. Credential configuration must be performed by the adult authorized account holder in the Testing001 project dashboard; do not infer that secrets exist.
- The current Preview service remains on branch `work/dimw-universal-business-template-20261123`; the last recorded successful Render deployment is commit `2481268bdd17b1a31dd41da51ee2125a08e1bb9c`, with 1,012 Node tests passing and 0 failures. This verifies the source/Preview build only, not a live Razorpay transaction.
- Do not deploy the new Edge Functions before the prerequisite SQL migration is reviewed, applied only to Testing001 with explicit authorization, and the exact function dependencies/configuration are checked. Do not use production project `zkzgkovwktljfuuuhivk`.
- No database migration, Edge Function deployment, secret mutation, checkout enablement, payment, customer row, Auth user, production resource or production branch was changed during this audit.

**Next safe sequence:** finish a final SQL/function contract review; obtain explicit authorization before applying the one-time Orders migration to Testing001; have the adult account holder configure Test Mode API and webhook secrets in Testing001; deploy the four new handlers to Testing001 only; run non-chargeable handler checks; then arrange a supervised Razorpay Test Mode checkout using a dedicated disposable test owner/site. Checkout remains disabled until the entire sequence is verified.

### One-time Orders pre-deployment source and schema review — 25 November 2026

Read-only follow-up after the adult account holder reported adding the three Test Mode API secrets. Secret values and secret-presence metadata are not exposed by the connected Supabase tools, so their presence has not been independently verified.

Testing001 (vctyqqzedytovfsayqae) was rechecked:

- Project remains ACTIVE_HEALTHY.
- The one-time Orders migration remains unapplied; no new order table or lifecycle RPCs exist.
- The four one-time Edge Functions remain absent from the deployed function inventory. No deployment was attempted.
- Current billing account distribution is 30 rows: 22 legacy_review and 8 trialing; every row currently has amount_minor=30000. None was used as a test fixture or modified. This supersedes the older 24-row snapshot recorded above.
- The existing private webhook ledger has the required event ID, event type, payment ID, event timestamp, payload hash, processing status and timestamp columns. signature_verified_at is NOT NULL but has a now() default, so the new webhook ledger insert can omit it safely.
- The proposed one-time event-type constraint explicitly adds order.paid; the currently deployed constraint does not yet allow it. This is another reason the webhook handler must not be deployed before the migration.
- Reviewed order creation, checkout verification, webhook parsing/finalization and reconciliation source. Server-side plan allowlisting, Test Mode key-prefix checks, checkout signature verification, provider-side captured-payment lookup, webhook HMAC validation, event-ID deduplication, order/payment/amount/currency matching, and ambiguous-provider-request reconciliation are present in source.
- The reconciliation handler additionally requires a separate DIMW_BILLING_RECONCILIATION_TOKEN; the webhook requires RAZORPAY_WEBHOOK_SECRET. Neither should be placed in chat, source, GitHub, client code or logs. The webhook secret is distinct from the three API credentials.
- The SQL proposal remains proposal-only. It has not been executed against Testing001. No disposable Auth owner/site fixture is available, so no customer or existing Billing account was borrowed for testing.
- Supabase security advisor findings were reviewed: nine RLS-enabled/no-policy private or demo tables, five legacy authenticated-callable SECURITY DEFINER functions, and leaked-password protection disabled. These are existing findings outside the one-time order change; no unrelated grants, Auth settings or policies were modified.

Current release decision: source review is progressing, but this is not deployment approval. Do not apply the migration or deploy the four functions until the complete SQL has been exercised on a disposable PostgreSQL/Supabase environment, the adult authorized representative has confirmed merchant/test administration and required approvals, and a dedicated disposable owner/site fixture is available. Checkout remains disabled. No real charges, Testing001 schema changes, Edge Function deployments, secret mutations, customer data changes, or production operations occurred in this review.
### Zero-cost embedded SQL execution validation — 25 November 2026

- Added an isolated PGlite runtime test using the exact current one-time Orders SQL proposal. It runs in-memory inside the existing Render Preview build; no database service, Supabase branch, Docker daemon, or Termux commands are needed.
- The first execution exposed two genuine PostgreSQL errors in the finalizer: an ambiguous output-column conflict target and a reference to the base table name after assigning an INSERT alias. Corrected these to use the verified site_billing_accounts_pkey constraint and the billing alias in the owner predicate.
- The embedded SQL test now passes on Preview and exercises proposal DDL/function creation, 90-day and 30-day pricing/duration mapping, same-request idempotency, plan/request conflict, one-worker provider claim, provider-order attachment, payment finalization, repeat-finalization no-op, payment-ID collision rejection, signed-event ledger processing, duplicate-event no-op, payload-hash collision rejection, and period extension.
- The SQL test uses a synthetic in-memory schema fixture. It is meaningful SQL execution coverage but is not the complete Supabase platform, does not validate real RLS/Auth integration, and cannot prove genuine multi-session concurrency or race behavior. Existing source concurrency-contract tests remain static guards.
- A separate read-only Testing001 compatibility query confirmed all 30 existing Billing rows currently satisfy the proposal's amount and trial-window checks: 0 invalid amount rows and 0 trial-window violations. No rows were changed.
- Render Preview deployment `dep-dc3b765bedkc73dgigj0` is **LIVE** on commit `ddae10fe37834bfd80fec3f742bd3cce93ba1ce2`. The complete configured build passed: Node `1012 passed / 0 failed`, Deno runtime `6 passed / 0 failed`, the PGlite SQL execution test `1 passed / 0 failed`, billing Edge Function type-check completed, seven Site Studio theme-isolation checks passed, and Vite production build succeeded.
- No Testing001 migration, Edge Function deployment, secret mutation, customer/account mutation, checkout enablement, provider API call, payment, or Production operation was performed.

**Next:** finish the full Preview build verification, then strengthen synthetic failure/legacy-state coverage. A separate genuine multi-session PostgreSQL run remains desirable but is no longer a blocker to catching basic SQL execution errors. Keep checkout disabled and do not deploy until the adult authorization and dedicated disposable owner/site fixture gates are met.
### Legacy-state and trial-upgrade SQL coverage — 25 November 2026

- Extended the isolated PGlite test with synthetic trialing, legacy-review, and subscription-linked billing accounts.
- Verified the order-creation RPC allows a normal 24-hour trial account to create a plan order, then applies the paid entitlement while preserving the exact original `first_published_at` and `trial_ends_at` timestamps. The paid period begins no earlier than trial expiry and extends by the selected 90-day plan.
- Verified order creation is rejected with `legacy_billing_review_required` for both a `legacy_review` account and an account with a linked legacy Razorpay subscription. This prevents the new one-time flow from silently taking over old subscription accounts.
- The first synthetic fixture run failed because its fake subscription-linked row was marked `active` without the required paid-period end. Corrected the fixture to represent a valid `trialing` account with a valid 24-hour window; no production code or real account was changed to address this fixture-only error.
- Verified Render Preview deployment `dep-dc3ba35bedkc73dgli10` is **LIVE** on commit `d3f9a1f09d8153942e78c21daafad273d58d8569`. Logs confirm the PGlite SQL execution test **1 passed / 0 failed**, Deno runtime tests **6 passed / 0 failed**, Node suite **1,012 passed / 0 failed**, all seven Site Studio theme-isolation checks passed, Supabase Edge Function origin/authorization contracts passed, and Vite production build succeeded.
- This is synthetic SQL execution coverage only. It is not genuine multi-session concurrency, full Supabase Auth/RLS integration, authenticated browser E2E, or live Razorpay Test Mode delivery.
- Testing001 remains read-only and unchanged. The SQL proposal remains unapplied; new payment Edge Functions remain undeployed; checkout remains disabled; Production and `main` remain untouched.


## Razorpay Test Mode manual-test readiness audit — 27 November 2026

Read-only audit checkpoint for PR #314. Working branch `feature/payment-mechanism-preview-20261127`; HEAD `25aae6d16feeff2a4c39a447a83b2282ea82f662`; base `integration/main-plus-bravo-20261127` at `d4423b605991b0e603d96762787201e9c2c5a13d`. GitHub comparison: 278 commits ahead, 0 behind. PR #314 is open, draft, and unmerged.

**Live Testing001 findings (project `vctyqqzedytovfsayqae`, read-only):**
- Project status: `ACTIVE_HEALTHY`.
- Migration history includes `20261127050231 / site_studio_one_time_publishing_orders`.
- Private ledger `private.site_publishing_orders` exists.
- Public RPC signatures confirmed: `create_site_publishing_order(uuid,text,uuid)`, `claim_site_publishing_provider_request(uuid)`, `attach_site_publishing_provider_order(uuid,text)`, `get_site_publishing_order_checkout_context(uuid)`, `complete_site_publishing_order(text,text,integer,text)`, `complete_site_publishing_order_from_webhook(text,text,text,integer,text,timestamp with time zone,text)`, and `get_site_publishing_order_reconciliation_context(uuid)`.
- Four one-time Edge Functions are ACTIVE at version 3: `create-site-publishing-order`, `verify-site-publishing-payment`, `razorpay-order-webhook`, and `reconcile-site-publishing-order`. Their deployed status is confirmed; this does not prove their secrets or runtime approval flags are configured.
- The account-wide trial-claim table and `get_my_site_publishing_entitlement(uuid)` RPC are absent. The broader public entitlement gate must remain a separate release blocker.
- The applied migration version is not represented by a same-named file under this branch's `supabase/migrations/` tree; the branch contains the SQL under `supabase/validation/site_studio_one_time_orders_proposal.sql`. Treat this as migration-source/reproducibility drift to reconcile before future migrations, not as permission to reapply SQL.

**Source audit:**
- Order creation derives the plan amount/duration server-side, authenticates the owner, checks order ownership through RPCs, uses client-intent idempotency, claims provider requests once, and marks ambiguous provider outcomes for reconciliation.
- Checkout verification uses the server-held secret for HMAC verification, fetches the provider payment, matches payment/order/amount/currency, and finalizes only when status is captured.
- The order webhook validates the raw-body HMAC and uses a durable event ID/payload-hash ledger finalizer. Reconciliation is separately guarded by service-role authorization, a private reconciliation token, and Test Mode.
- All payment paths retain Test Mode guards; the browser checkout and trial activation remain explicitly disabled in the current Site Studio UI.
- Secret presence cannot be inspected safely through the connected tools. Do not infer that API, webhook, reconciliation, or Supabase secrets exist. No secret values were requested or exposed.

**Build/check status at this HEAD:**
- Vercel `bringmyweb` and `bringmyweb-preview` statuses fail because Git author `bhavishyacodz` lacks access to the Vercel project/team; no Vercel build is evidenced.
- Cloudflare Workers Builds check for `company-001` is failed. It is not a successful Bring My Web Preview deployment.
- No current Node, PGlite, PostgreSQL multi-session, Deno, browser, or live Razorpay test was run in this audit. The repository contains a PGlite test source and scripts, but that is not evidence of execution on this HEAD.
- No Razorpay order/payment was created. No database write, SQL application, Edge deployment, secret/flag change, checkout enablement, Preview deployment, merge, Production access, or `main` change occurred.

**Manual-test release gates still open:**
1. Adult authorized merchant representative independently completes any required Razorpay account administration and confirms applicable legal/business/tax approvals. A minor must not administer the merchant account, complete KYC, or accept merchant terms.
2. Adult representative privately configures and verifies Test Mode-only credentials/secrets in Testing001; no values in chat, source, screenshots, or GitHub.
3. Reconcile and commit a reproducible migration source for the already-applied Testing001 order migration without reapplying it blindly.
4. Complete the missing account-wide trial-claim and public entitlement enforcement design/validation; do not enable publication checkout while public access can bypass entitlement.
5. Prepare a disposable owner and website fixture isolated from every existing customer/billing account. No fixture is currently evidenced.
6. Execute the current PGlite/Node/Deno checks on an authorized zero-cost runner, then genuine disposable PostgreSQL concurrency/rollback and hosted Storage-cap checks as applicable. Do not use a billable sandbox.
7. Obtain separate explicit authorization before any further Testing001 changes, Edge deployment, secret configuration, checkout enablement, Preview deployment, or payment test.

This checkpoint supersedes earlier checklist statements that the one-time migration and four Edge Functions were absent. It does not authorize any deployment or activation.


## Follow-up source/test coverage clarification — 27 November 2026

A second source review narrows the earlier readiness findings:

- The shared CORS module is `supabase/functions/_shared/site-publishing-cors.js` (JavaScript, not `.ts`). It allows exactly two HTTPS Preview origins: `https://bringmyweb-razorpay-test.onrender.com` and `https://bringmyweb-unified-platform-preview.onrender.com`. It does not allow a wildcard or Production origin. The current branch's create-order and verify-payment handlers import this shared module. The deployed verifier source inspected from Testing001 still contains the old hardcoded origin and does not import the shared module. This is confirmed deployed-source drift; do not resolve it by broadening CORS.
- The three missing entitlement components are not absent from the repository: validation proposals exist for the account-wide trial claim, public entitlement enforcement, and publish-RPC entitlement guard. The `entitlement-pglite.test.ts` fixture loads these proposals and tests them against synthetic PGlite state. The live Testing001 audit nevertheless found the trial-claim table and owner entitlement RPC absent, so these proposals are not confirmed deployed.
- The one-time-order PGlite test executes the SQL proposal and covers order intent reuse, plan conflict, provider-request claiming, provider-order attachment, successful finalization, replay/collision handling and webhook idempotency. Its provider-claim calls are sequential in one PGlite instance. It is **not** a real multi-session PostgreSQL concurrency test and does not establish transaction isolation under competing connections.
- The public-asset budget PGlite test accepts the exact configured 3 MiB reservation and rejects a reservation one byte over the limit. This is a synthetic SQL test, **not** verification of the hosted Supabase Storage service's actual upload cap or bucket configuration.
- No explicit rollback test or real PostgreSQL two-session concurrency test was found in the one-time-order PGlite test. These remain separate test tasks. No test execution is claimed by this source inspection.

No runtime, hosted configuration, secret, database, deployment, checkout or Production changes were made during this follow-up.
