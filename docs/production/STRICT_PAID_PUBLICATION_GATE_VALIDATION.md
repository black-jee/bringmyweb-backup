# Strict paid publication gate — validation plan

Status: historical validation plan, superseded by the current Production reconciliation addendum at the end of this document. The nine-module publishing package and separate expiry schedule are now recorded in the live Production migration ledger and independently verified. Do not replay or reinstall them. All release switches remain disabled; customer payment Edge Functions remain undeployed.

## Intended authorization rule

A customer may create a new Site Studio publication only when the billing row belongs to the authenticated owner and project and proves a currently valid one-time Razorpay payment:

- `billing_status = active`
- `currency = INR`
- `pricing_version = dimw-one-time-v1`
- exact plan/amount pair: 1 month/₹300 = 30000 paise; 3 months/₹700 = 70000 paise; 6 months/₹1200 = 120000 paise
- non-empty Razorpay order and payment references
- matching immutable `private.site_publishing_orders` row in `paid` state with the same owner, project, plan, amount, currency, Razorpay order and payment references
- matching `private.site_publishing_payment_evidence` row linked to that paid order, with the same provider references/amount/currency, a provider `event_created_at` no later than the post-lock authorization time, and `processing_status = processed` plus a non-null processing timestamp no later than that time; ingestion rejects provider timestamps more than five minutes ahead of the database statement clock to avoid accepting implausibly future-dated capture evidence
- non-null `last_payment_at` that is not later than the post-lock authorization timestamp
- non-null period start/end with `start <= checked_at < end`
- no subscription reference and no `cancelled_at`

`cancel_at_period_end = true` is intentionally allowed while the paid period remains valid. It is a scheduled cancellation, not a forfeiture of already-paid time.

The predicate's column references have now been cross-checked against the repository's canonical order-table migration (`20261127050231_site_studio_one_time_publishing_orders.sql`) and evidence/finalizer migration (`20261130060000_split_site_publishing_payment_evidence_and_fulfillment.sql`). The evidence ledger uses `provider_event_id` as its primary key, links to the order by `order_id`, and records `processing_status`/`processed_at`; the fulfillment routine calls the entitlement finalizer before marking evidence processed. A source-contract test now reads both migrations and asserts these schema/lifecycle relationships. This is static source verification only, not PostgreSQL execution. The billing row is treated as a materialized entitlement record, not standalone proof of capture. The additional paid-order and processed-evidence joins prevent an inconsistent or manually altered billing row—or a payment capture that was recorded but whose entitlement fulfillment never completed—from authorizing a publication write. The payment-evidence ingestion and fulfillment RPCs are part of the required migration package and must be present before this predicate can be installed. The ingestion RPC applies the same five-minute future-timestamp bound centrally for webhook, checkout-API, and reconciliation-API evidence, so client/Edge Function timestamp parsing cannot bypass it. This predicate is deliberately stricter than the public-serving/read entitlement predicate. Existing trial or legacy-review read behavior must not grant permission to write a new publication.

## Locking and expiry boundary

Production's `private.is_active_account_for_write()` acquires the shared owner-scoped transaction advisory lock before publication proceeds. The publication RPC must retain that first step, then resolve the draft's project association without a row lock, acquire the shared `site-test-payment:<project>` advisory mutex, and only then lock/revalidate the draft and project rows. This matches the publication/checkout/payment/expiry project-serialization protocol and avoids taking a draft row lock ahead of the project mutex. After those locks are acquired, it captures one `clock_timestamp()` value and passes that exact value into the private paid-entitlement predicate; the same value is written as `published_at`. This avoids both a stale transaction-start timestamp and a boundary mismatch between separate authorization and publication clock reads.

Source audit of the current PR #9 SQL (static inspection only):
- `20261130060000_split_site_publishing_payment_evidence_and_fulfillment.sql`: the one-time payment finalizer takes the same owner advisory lock, then the `site-test-payment:<project>` mutex, then locks the order row before changing `site_billing_accounts`. Evidence ingestion and fulfillment use the same owner-then-project lock sequence.
- `20261203130000_site_publishing_order_checkout_contract.sql`: checkout must take that same `site-test-payment:<project>` mutex immediately after the owner lock and before locking the project row; it then takes the separate `site-publishing-order:<project>` idempotency mutex. The checkout-specific mutex supplements rather than replaces the shared publication/payment/expiry mutex.
- `20261130094238_restore_publication_project_lock_protocol.sql`: the effective Production expiry worker discovers candidates without locks, then takes the owner advisory lock, project mutex, publication row, billing row, and project row before rechecking and mutating billing/publication state. The source-contract suite now asserts both the expiry-worker and payment-finalizer lock order. The publication RPC's `private.is_active_account_for_write()` call is the corresponding owner-lock entry point.
- `20261130094238_restore_publication_project_lock_protocol.sql`: the latest `expire_site_publication_entitlements` definition takes the owner lock, then project mutex, then publication, billing, and project row locks; this replaces the earlier unlocked definition from the lifecycle migration.
- **Pending-order deletion policy implemented in proposal source, not yet validated:** a new post-ledger migration replaces `prepare_account_deletion` and, while holding the same owner advisory lock used by checkout/provider claim, blocks self-service deletion when an order is `requesting`, `provider_unknown`, or `created`. If deletion wins the owner lock first, provider claim sees the durable deletion job and refuses to submit; if provider claim wins first, deletion waits and then sees the open order. A `pending` order has not been submitted to Razorpay and may remain as retained history; a `paid` order is already settled and its evidence remains retained. The open-order check runs before the existing deletion-job retry return as well, so a deletion job created by an earlier attempt cannot bypass the payment guard. The Edge Function maps this database condition to HTTP 409 with instructions to reconcile the payment before retrying deletion. This closes the identified claim-vs-deletion race by design, but only static source assertions and a mocked Edge Function unit test have been added; no concurrent PostgreSQL test has run. An ambiguous `provider_unknown` order can keep deletion blocked until support/provider reconciliation resolves it. No automatic provider-order void or refund workflow is included; support must resolve ambiguous orders before deletion can proceed.
- **Legacy Testing001-only lock gap (not part of the current Production baseline):** `20261124093931_expire_site_billing_grace_periods.sql` defines a SECURITY DEFINER, service-role-executable function that updates `site_billing_accounts` without the owner lock. `20261124094756_schedule_site_billing_grace_expiry.sql` labels itself Testing001-only and schedules it every five minutes as `dimw-expire-site-billing-grace-periods`. The later lifecycle schedule replaces the separate `site-entitlement-*` jobs, not this legacy job. Keep this historical Testing001 lane out of the Production installation package; if it remains in use in Testing001, add owner/project locking or explicitly unschedule and retire it, then test the effective cron inventory.
- **Legacy Test Mode subscription webhook (not the Production one-time checkout path):** `20261124121500_preserve_expired_billing_grace_state.sql` defines `process_razorpay_webhook_event(text)` without the shared owner lock. The repository's `supabase/functions/razorpay-webhook/index.ts` calls it using the service-role client, but that Edge Function returns 503 unless `RAZORPAY_MODE=test`. Do not delete the RPC in isolation because that breaks this test webhook. Keep the legacy Test Mode lane out of the Production package; if it is still operated in Testing001, retrofit the RPC's lock protocol and concurrency tests or retire the Edge Function and RPC together after checking provider webhook configuration.
- The current Production one-time payment finalizer in `20261130060000_split_site_publishing_payment_evidence_and_fulfillment.sql` is separate from those legacy subscription paths and does take the shared owner lock before its project mutex and order-row lock. The new Production checkout path does not invoke the legacy subscription processor.

The paid predicate receives the single `clock_timestamp()` value captured by the publication RPC after the owner and project locks. The identical timestamp is used for the period/evidence checks and the `published_at` value; a statement may wait on a lock long enough for the paid period to expire, and no earlier statement-start timestamp may extend that entitlement.

Required concurrency regressions:

1. Start publication while a competing transaction holds the owner lock; let the paid period expire before releasing the lock; publication must reject.
2. Start payment finalization and publication concurrently for the same owner; verify the shared owner lock serializes them and publication observes the committed billing state.
3. Start publication and a scheduled-cancellation update concurrently; a valid paid period remains publishable when `cancel_at_period_end = true`.
4. Start publication and an immediate cancellation/account suspension concurrently; verify lock ordering and committed state prevent an invalid write.
5. For the Production installation package, exercise every included billing mutation and prove the shared owner lock or a reviewed equivalent serialization contract. Keep the historical Testing001 grace-expiry and subscription-webhook lane excluded unless deliberately ported with the same lock protocol.
6. Race `prepare_account_deletion` against `claim_site_publishing_provider_request` for the same owner: if deletion acquires the owner lock first, it creates the durable deletion job and claim must refuse; if claim acquires it first and commits `requesting`, deletion must wait and then reject with `site_publishing_payment_pending`. Repeat with `attach_site_publishing_provider_order` and verify `created` remains deletion-blocking. Confirm no Auth deletion, Storage cleanup, or relational cleanup occurs on the 409 path.

## Checkout guard is not an entitlement proof

Static inspection of `20261203130000_site_publishing_order_checkout_contract.sql` originally found that `create_site_publishing_order` took the owner write lock and project row lock before its checkout mutex, which did not match the shared publication/payment/expiry project-mutex order. That order has now been corrected in the proposal: owner lock, shared `site-test-payment:<project>` mutex, project row lock, checkout-specific `site-publishing-order:<project>` mutex, then order/billing row locks. The routine also now classifies existing billing using the strict paid-evidence shape rather than only `billing_status = 'active'` and `billing_period_end > now()`. It validates period start, pricing version, plan/amount pair, currency, provider references, `last_payment_at`, absence of a subscription reference, and the linked paid-order/processed-evidence chain, while locking the billing row during classification.

A further idempotency ordering requirement was identified while implementing the correction: a previously paid order matching the same client request ID must be returned before the active-billing rejection, otherwise the successful payment itself makes the billing row active and prevents the customer from recovering the already-paid order. The proposal now resolves the matching request/open order first and returns an already-paid matching order; unpaid existing orders still pass through the strict billing classification before being resumed. The source-contract test asserts this ordering. This remains unexecuted SQL and requires runtime regression coverage. The checkout routine also stores the order lookup result in `v_has_existing_order` before selecting the billing row. This is required because PL/pgSQL's `FOUND` flag is overwritten by each subsequent SQL statement; relying on `FOUND` after the billing lookup could otherwise lose the existing-order state. A source-contract assertion covers the captured boolean, but executable PostgreSQL tests remain outstanding. The forward checkout migration also reuses the equivalent intent and one-open-order unique indexes created by the prerequisite retry-safety migration instead of creating duplicate indexes under new names; its duplicate-data preflights remain as explicit migration guards.

This is not a publication authorization bypass, because the strict publication RPC gate is separate. It is nevertheless a checkout-integrity defect: malformed or future-dated active rows can block a legitimate new checkout, while concurrent privileged billing mutations are not explicitly serialized at the row-classification point.

**Required correction to the checkout contract before package approval:**

1. Keep the owner advisory lock first, then acquire the shared `site-test-payment:<project>` mutex before any project/publication/billing row lock; after the project row lock, acquire the separate `site-publishing-order:<project>` checkout-idempotency mutex.
2. Read the matching `site_billing_accounts` row with `FOR UPDATE` after those locks. A missing row means no existing entitlement; it must not be confused with a malformed row.
3. For a subscription reference or `legacy_review` state, stop with a manual-review error; do not create a one-time order.
4. For an `active` row, classify it as already paid only if every strict predicate field above is valid at a clock value captured after the locks. An active row that fails any predicate must stop with a distinct manual-review error; it must not be silently treated as unpaid and must not authorize publication.
5. An expired, otherwise structurally valid one-time row may proceed only under an explicit, tested renewal rule. An inconsistent row (missing references, wrong plan/amount, currency, pricing version, period bounds, or payment timestamp) must go to manual review even if its period has ended.
6. Preserve the existing single-open-order uniqueness and idempotent request recovery behavior.

Required checkout-guard test matrix:
- No billing row: allow creation/resumption of a one-time order.
- Strictly valid active one-time row: reject as already active; no new order.
- Active row with future period start: manual review; no new order.
- Active row with missing/blank provider references or missing/future `last_payment_at`: manual review; no new order.
- Active row with wrong currency/pricing version or plan/amount mismatch: manual review; no new order.
- Active subscription-backed row or `legacy_review`: manual review; no new order.
- Expired but structurally valid one-time row: allow only according to the approved renewal rule.
- Expired malformed row: manual review; no new order.
- Race billing mutation against checkout classification: verify owner lock serializes it; row lock prevents a stale classification.
- Repeat same client request ID and same plan: resume the same order; different plan remains blocked.
- Concurrent checkout requests for same project: at most one open order/provider order.

The checkout SQL is now changed on the PR #10 proposal branch to acquire the owner lock, shared project mutex, project row lock, and checkout-specific mutex in that order; it then locks the billing row, captures a post-lock clock, validates active one-time payment evidence, allows only structurally valid expired one-time rows to renew, allows trial-only rows to enter checkout, and routes inconsistent/unknown/subscription-backed records to manual review. A source-contract test was added for this ordering and classification. This is an implementation proposal only: it has not been executed against PostgreSQL, and its regression test has not yet run. Confirm the base billing schema has every referenced column and run the full checkout/runtime matrix before treating this correction as verified.

A further checkout-integrity review found that the active/expired billing-row shape check validated provider references and timestamps but did not yet prove those references linked to a paid order and processed evidence. The checkout proposal now requires the same matching `site_publishing_orders` + `site_publishing_payment_evidence` chain as the publication predicate before treating a historical billing row as a valid paid entitlement. An active row without that chain routes to manual review rather than being treated as paid access; an expired malformed row likewise cannot silently renew. Added a source-contract assertion for this join. This is static-only; SQL and tests remain unexecuted.

A further timestamp-integrity check now rejects `last_payment_at` values later than the same post-lock `clock_timestamp()` used for period validation. This applies to both the strict publication predicate and checkout's active/expired billing-row classification; the source-contract test checks both. The disposable runtime matrix must include a future-dated `last_payment_at` case. This remains static-only and is not an installation approval.

A second migration-compatibility review found that the preceding retry-safety constraint permits `requesting` rows whose `provider_request_started_at` is null, while this checkout migration's replacement constraint requires that timestamp. The migration now checks for those rows before dropping/replacing the constraint and aborts with `requesting_site_publishing_orders_missing_provider_start_time_require_manual_review` rather than guessing when an external provider request began. A source-contract test asserts that this preflight precedes the constraint replacement. This is still static-only; the migration and test have not been executed.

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
| Period end at or before checked time | Reject |
| Billing row belongs to another owner/project | Reject without disclosing it |
| Valid 30-day paid row | Allow |
| Valid 90-day paid row | Allow |
| Valid 180-day paid row | Allow |
| Billing row references no matching paid order | Reject |
| Paid order exists but no linked payment-evidence row exists | Reject |
| Evidence exists only in `received` state; fulfillment did not complete | Reject |
| Linked evidence has mismatched provider order/payment ID, amount, or currency | Reject |
| Matching paid order and processed evidence match every billing field | Allow |
| Order paid timestamp, evidence provider event timestamp, or evidence processing timestamp is future-dated | Reject |
| Valid paid row with `cancel_at_period_end = true` and future period end | Allow |
| Valid paid row with `cancelled_at` set | Reject |

For every rejected call, assert that:
- no row was inserted into `public.site_versions`;
- no row was inserted/updated in `public.site_publications`;
- `public.site_projects.status` and `updated_at` are unchanged.

Also assert function ACLs: authenticated can execute the public RPC; anon cannot; API roles cannot execute the private predicate. Verify SECURITY DEFINER ownership and empty `search_path` for both functions.

## Known limitations before approval

- The SQL has only been authored from a read-only inspection of the live Production RPC and billing constraints. It has not been parsed or executed by PostgreSQL.
- The existing PR #9 PGlite fixtures are simplified and do not replay the complete Production baseline or invoke the actual publication RPC.
- Historical Testing001-only grace-expiry and Test Mode subscription-webhook paths lack the owner lock; they are not included in the current Production baseline or new one-time checkout path. Their exclusion from any Production installation package must remain explicit.
- The full Production payment package, checkout guard, webhook evidence chain, account-deletion behavior, and five legal/business release gates remain separate blockers.
- Do not install this proposal, enable public entitlement enforcement, enable private asset delivery, or deploy checkout Edge Functions based on this document.


A boundary review found that separate clock reads for the paid predicate and `published_at` could disagree if a short paid period expired between them. The proposal now captures one timestamp after the owner/project locks, passes it as `p_checked_at` to the private predicate, and stores that same value as `published_at`. The source-contract test asserts the timestamp is captured after locks and before the predicate call, and that the same variable is passed through. This is a static source correction only; SQL and tests remain unexecuted.


## Production expiry-worker and scheduler installation prerequisite

A fresh read-only inspection of Production project `gttcbcmwibafbvkebhhh` on 2026-12-04 confirmed:

- The Production migration ledger contains only the 23 `production_baseline_*` / baseline-support entries; it does not contain repository migration `20261130094238_restore_publication_project_lock_protocol`.
- The live `public.expire_site_publication_entitlements(timestamptz,integer)` definition is still the earlier CTE implementation using `FOR UPDATE SKIP LOCKED` on billing rows and updating publication/project state without the shared owner advisory lock.
- `pg_extension` has no installed `pg_cron` row, and `to_regclass('cron.job')` is null. The extension catalog lists `pg_cron` as available but not installed.

Therefore the repository's lock-corrected expiry-worker migration is not live, and the Production scheduler is not merely an unverified job list: the `pg_cron` extension itself is absent. Before any entitlement-enforcement rollout, the installation plan must explicitly review/enable the managed `pg_cron` extension, apply and verify `20261130094238_restore_publication_project_lock_protocol.sql`, and then install/inspect the intended schedule. Do not assume the lifecycle migration's `cron.schedule` calls can run against this baseline, and do not enable public enforcement while either the worker lock protocol or scheduler lifecycle remains unresolved. This was read-only verification; no extension, schema, schedule, or data was changed.

## Entitlement lifecycle migration is not Production-installable as-is

A source review of `20261126104738_site_studio_entitlement_lifecycle.sql` and `20261126105145_site_studio_entitlement_expiry_idempotency.sql` found an additional package-order hazard:

- The lifecycle migration header explicitly says it was applied only to isolated Testing001 during preview validation.
- It defines the earlier expiry worker using a billing-row `FOR UPDATE SKIP LOCKED` CTE and then updates publication/project state without the shared owner/project advisory-lock protocol.
- It directly queries `cron.job`, calls `cron.unschedule`, and schedules both reminder and expiry jobs, but neither this migration nor the expiry-idempotency migration installs `pg_cron`.
- Production currently has no installed `pg_cron` extension. Therefore applying this historical migration as-is would fail at the scheduling block; simply installing pg_cron first would make it capable of scheduling the old lock-unsafe worker.

Do not include either historical Testing001 lifecycle migration unchanged in the Production install sequence. Treat them as source/reference only. A Production-ready lifecycle package must be reconstructed deliberately against the current baseline: establish the required schema/functions, install/verify pg_cron as an explicit managed prerequisite, define only the lock-corrected expiry worker (including the shared owner/project mutex protocol), and create schedules only after the corrected worker is installed and verified. The reminder scheduler/function also needs an explicit Production dependency and permission review before scheduling. Keep public entitlement enforcement disabled until this complete sequence and its scheduler behavior have passed disposable replay and concurrency tests.

## Legacy subscription mutation paths — Production exclusion

A final repository-path audit inspected the legacy subscription grace-expiry and Razorpay subscription-webhook routines alongside the new one-time payment evidence/finalization routines.

- `public.expire_site_billing_grace_periods(p_now)` is SECURITY DEFINER and updates `public.site_billing_accounts` rows in grace state without acquiring the shared owner advisory write lock. Its historical scheduler migration is labelled Testing001-only. It must not be added to the new Production package or scheduled against the new Production project.
- `public.process_razorpay_webhook_event(p_event_id)` is SECURITY DEFINER and locks its webhook event and billing row, but does not acquire the shared owner advisory lock before changing the billing row. Its legacy Edge Function is Test Mode-only in the current source. It must not be enabled as a Production subscription webhook or run alongside the new one-time publishing checkout.
- The new one-time payment evidence path uses owner -> project -> provider-payment/order -> evidence locking, persists capture evidence independently, and marks evidence processed only after the entitlement finalizer succeeds. This is the path the strict publication predicate and checkout classifier now rely on.

These legacy functions must not be silently deleted from an existing test environment because the legacy Test Mode webhook may depend on them. If that environment remains in use, either retrofit the same owner lock and validate the complete caller/cron lifecycle, or retire the legacy Edge Function, webhook configuration, and scheduled job together. No such retrofit or retirement is included in this proposal.

Production package acceptance must include a catalog check proving the legacy subscription scheduler/function is absent or disabled, plus an audit of all SECURITY DEFINER functions that can mutate `site_billing_accounts`. This is a release exclusion/verification requirement, not a claim that the historical Testing001-only paths were fixed.


## Read-only Production catalog verification — 2026-12-03

A read-only catalog inspection was performed against the designated Production project `gttcbcmwibafbvkebhhh`. It confirmed the following live state at inspection time:

- `public.publish_site_version(uuid,bigint)` remains the pre-gate SECURITY DEFINER implementation. It checks the active account, draft/project ownership, revision, and active package release, then writes `site_versions`, `site_publications`, and project status. It does not call a strict paid-publication predicate.
- The live function initializes `v_published_at := pg_catalog.now()` before acquiring its row locks, then locks the draft row followed by the project row; it does not take the shared `site-test-payment:<project>` advisory mutex. The proposed replacement captures `clock_timestamp()` only after the owner lock, project mutex, and owned row locks, and uses the shared project lock sequence.
- The function is executable by `authenticated`; it is not executable by `anon` or `service_role` in the inspected ACL view.
- `private.site_project_has_paid_publishing_entitlement(uuid,uuid,timestamptz)`, `public.create_site_publishing_order(uuid,text)`, and `public.complete_site_publishing_order(text,text,integer,text)` are absent from Production.
- `private.site_asset_release_settings` reports `public_enforcement_enabled=false`, `preview_publishing_enabled=false`, and `private_asset_delivery_enabled=false`.
- The inspected Production database has zero rows in `public.site_billing_accounts` and zero rows in `public.site_projects`.
- The live expiry worker is SECURITY DEFINER and service-role-only, but its body selects billing rows with `FOR UPDATE SKIP LOCKED` and updates billing/publication/project rows without taking the shared owner advisory lock. The worker returns immediately while `public_enforcement_enabled=false`.

**Security consequence:** Production customer publishing must remain unavailable until the strict paid gate and its checkout/evidence dependencies are installed and independently verified. Do not flip the enforcement switches to work around the missing paid gate. The absence of customer project/billing rows is a useful clean baseline, but does not make the authenticated publication RPC safe to expose. The expiry worker's owner-lock gap must be fixed or safely excluded/disabled before any enforcement rollout that can run it concurrently with publication or payment mutations.

This was a read-only inspection. No Production schema, data, Auth, Storage, Edge Function, secret, scheduler, or release-setting changes were made. The SQL proposal remains unexecuted and is not install-ready until disposable PostgreSQL validation, including the expiry-worker concurrency cases, passes.


## Production Edge Function inventory and database advisor review — 2026-12-04

Read-only inspection of the designated Production project found exactly two deployed Edge Functions:

- `production-owner-bootstrap` — ACTIVE, version 3, JWT verification enabled. Its deployed source verifies the bearer token through Auth, requires AAL2 and a confirmed primary-owner identity, and delegates the atomic owner claim to `claim_initial_platform_owner`. Do not redeploy or alter this owner/bootstrap path as part of customer checkout work.
- `site-public-asset` — ACTIVE, version 1, JWT verification disabled because it is a public asset proxy. Its source fails closed unless `site_public_asset_delivery_is_enabled()` and `site_project_has_public_entitlement(projectId)` both authorize delivery, then checks published state, referenced asset membership, private-bucket object metadata, size/type/signature, and request/byte budgets.

The Production project does **not** currently have the PR #9 customer payment/recovery Edge Functions deployed: `create-site-publishing-order`, `verify-site-publishing-payment`, `razorpay-site-publishing-webhook`, and `reconcile-my-site-publishing-order` were absent from the deployed function inventory. This matches the current database finding that their checkout/order/evidence dependencies are not installed. Do not deploy these functions independently or ahead of the reviewed SQL package, secret inventory, and legal/business release gates. The webhook's JWT setting must be reviewed separately from customer-JWT functions; do not assume one shared setting is safe for all four.

The Production security-advisor snapshot returned:
- Nine private-schema tables with RLS enabled and no policies. These include internal ledgers, rate-limit/budget tables, notification queues, release settings, and account-deletion operations. They are not automatically defects: confirm they remain in the unexposed `private` schema, have no unintended grants, and are accessed only through reviewed privileged routines. Do not add broad policies merely to silence the advisor.
- Two anonymous-executable SECURITY DEFINER public read functions: `get_public_site_availability(text)` and `get_published_site(text)`. Catalog inspection confirmed both use an empty search_path. The availability function returns only a generic availability state and currently returns unavailable while public enforcement is disabled. The published-site function returns public site content only when publication is live and `site_project_has_public_entitlement(project.id)` succeeds. Their anon execution is part of the public-site read surface, but must remain covered by public-data/privacy tests before release.
- Eleven authenticated-executable SECURITY DEFINER routines. The two admin entitlement routines explicitly require `auth.uid()` and `private.is_platform_owner_aal2()`; customer write routines are authenticated RPCs and must retain owner/project checks. The public publication RPC remains the known paid-gate bypass until replaced. Do not revoke these grants indiscriminately; classify each routine by its intended customer/admin contract and test its authorization boundaries.
- Leaked-password protection is disabled in Auth. Treat this as an Auth hardening task to review before public signup, not as permission to change Auth configuration without a separate approved change window.

The database catalog confirms the two public read functions and the owner/admin routines are owned by postgres and use `search_path = ''`. This is useful hardening evidence, not a substitute for a complete per-function authorization test. The advisor snapshot is dated 2026-12-03; re-run after any approved schema changes.

No Edge Functions, secrets, Auth settings, extensions, schedules, database objects, or data were changed during this inspection.


## Additional Production public-write gate mismatch — 2026-12-04

A read-only catalog and function-definition audit found a customer-facing entitlement consistency issue that must be addressed before enabling public enforcement or opening public site submissions:

- Anonymous callers have EXECUTE on the public invoker wrappers `public.submit_site_enquiry(text,text,text,text,text)`, `public.submit_site_form(text,jsonb)`, and `public.submit_site_review(text,text,text,integer,text)`.
- Their private SECURITY DEFINER implementations validate the slug, published project/publication/version association, input shape, privacy snapshot/consent rules (forms), and per-project minute-window rate limits (enquiries/forms/reviews).
- However, the implementations select a project with `project.status = 'published'` and a live `site_publications.is_published = true` row; they do **not** call `public.site_project_has_public_entitlement(project.id)` or the canonical public availability predicate.
- In contrast, `public.get_published_site(text)` and `private.list_public_site_reviews(text,integer)` explicitly require `public.site_project_has_public_entitlement(project.id)`.

This means the public read/review-display path and public write/submission path do not currently share the same entitlement decision. A project whose publication row remains published after entitlement expiry (for example, while enforcement/expiry automation is disabled or delayed) could be unavailable through the canonical published-site lookup while its public enquiry, form, and review RPCs still accept submissions if the RPC is called directly. This is a real database contract mismatch, not proof that a currently live customer site is exposed; Production currently has zero site projects and zero billing accounts.

Required package correction: make all public submission entry points enforce the same canonical entitlement predicate and publication state as the public read path, using one consistent checked timestamp/locking model where needed. Preserve privacy validation, idempotency, and rate limits. Add disposable PostgreSQL tests for active entitled, expired, missing billing, paused, unpublished, and concurrent expiry/submission cases, plus direct anonymous RPC calls that bypass the website UI. Do not solve this by relying on frontend hiding, by broadening public reads, or by enabling the public enforcement switch before the corrected functions and expiry worker are installed and tested.

The public wrappers are SECURITY INVOKER and have explicit anon EXECUTE grants; their underlying private routines are SECURITY DEFINER. Both `public` and `private` currently have USAGE granted to anon/authenticated at the database privilege layer. Confirm the project's actual PostgREST exposed-schema configuration before concluding whether private routines themselves are directly REST-addressable; this does not change the finding that the public wrappers are anonymously executable.

No database changes were made.


## Production public submission entitlement audit — 2026-12-04

Read-only catalog inspection of Production project `gttcbcmwibafbvkebhhh` confirms the following six public-schema functions are executable by `anon` (and also by `authenticated`):

- `public.get_public_site_availability(text)` — SECURITY DEFINER read function.
- `public.get_published_site(text)` — SECURITY DEFINER read function.
- `public.list_public_site_reviews(text, integer)` — SECURITY INVOKER wrapper.
- `public.submit_site_enquiry(text, text, text, text, text)` — SECURITY INVOKER wrapper.
- `public.submit_site_form(text, jsonb)` — SECURITY INVOKER wrapper.
- `public.submit_site_review(text, text, text, integer, text)` — SECURITY INVOKER wrapper.

The public submission wrappers delegate to private SECURITY DEFINER routines. The private routine bodies primarily validate publication state and apply input/privacy/idempotency/rate-limit logic. **A follow-up trigger-level inspection corrected the initial conclusion about missing entitlement checks:** Production has `BEFORE INSERT` triggers on `public.site_enquiries`, `public.site_form_submissions`, and `private.site_customer_reviews`. Enquiry and form triggers call `private.enforce_site_submission_entitlement()`; review inserts call `private.enforce_site_review_entitlement()`. Both trigger functions verify project ownership/publication state and call `public.site_project_has_public_entitlement(project.id)`. Thus the actual database insert path does have a canonical entitlement gate even though the private RPC bodies do not contain it directly. Do not replace these routines or add duplicate gates on the basis of the earlier source-only conclusion.

A separate release trigger, `private.guard_site_public_submission_release()`, is also installed on all three tables. The live singleton settings currently have `enquiries_enabled=false`, `forms_enabled=false`, and `reviews_enabled=false`. Therefore all three public submission classes are currently blocked at the table boundary, independently of entitlement. The public wrappers remain anonymous-executable, but a successful insert is subject to both the release trigger and entitlement trigger. Production currently has zero `public.site_projects` and zero `public.site_billing_accounts`; this audit does not show an observed customer submission bypass.

The remaining issue is **concurrency consistency**, not an absent trigger gate. The two entitlement trigger functions call the existing `public.site_project_has_public_entitlement(uuid)` predicate, which is `STABLE` and uses `statement_timestamp()`. They do not acquire the shared owner advisory lock and `site-test-payment:<project>` mutex used by the corrected expiry worker. A submission that races expiry can therefore evaluate entitlement using its statement snapshot/time while the expiry worker is changing billing/publication state. The release package must serialize submission with expiry using the same owner-then-project lock order, then evaluate entitlement using a post-lock timestamp and a fresh statement snapshot. Preserve the separate submission-release switches; do not enable them as part of this correction.

The canonical public-entitlement function itself has transitional behavior that must be considered as part of the release package:
- When `private.site_asset_release_settings.public_enforcement_enabled` is false, it returns true after structural project/publication/version checks without requiring a billing row.
- When enforcement is true, `legacy_review` currently returns true; trial and active states have their own shape/time checks, while other states deny.
- The active-state public-read check is not the strict paid-order + processed-evidence proof required by the proposed paid publication gate.

Therefore the release must not simply turn on `public_enforcement_enabled`. Before any customer project can be created/published or any public write path can be used, explicitly decide and test the grandfathering policy for `legacy_review`, align public reads and all public submission paths with the approved canonical entitlement semantics, and ensure paid-only new publication remains distinct from any approved legacy read-only allowance.

Private-schema exposure and grants were also checked:
- All 16 Production `private` tables returned by the catalog query have RLS enabled.
- None grants `SELECT`, `INSERT`, `UPDATE`, or `DELETE` directly to `anon` or `authenticated`.
- All except `private.production_baseline_installations` have FORCE ROW LEVEL SECURITY enabled; that installation ledger also has no anon/authenticated table privileges.
- PostgreSQL reports USAGE on schema `private` for anon/authenticated, but `pgrst.db_schemas` and `pgrst.db_extra_search_path` are unset in the inspected database session. This does not establish that `private` is exposed through PostgREST; dashboard/API schema configuration still requires independent confirmation. Do not claim direct REST reachability based only on schema USAGE.

Required package corrections and tests:
1. Do not add duplicate entitlement checks to the three private submission routines: the live insert triggers already call the canonical predicate. Instead, review and correct the two entitlement trigger functions so they serialize with expiry using the same owner advisory lock followed by the `site-test-payment:<project>` mutex. Resolve immutable owner/project association before locking, then revalidate publication and evaluate entitlement after the locks.
2. Avoid relying on the current `STABLE` predicate and transaction-start `statement_timestamp()` after waiting on locks. Introduce a timestamp-aware internal predicate or otherwise prove a fresh post-lock snapshot/time is used. Keep public read, review list, asset delivery, availability and submission decisions consistent.
3. Keep `enquiries_enabled`, `forms_enabled`, and `reviews_enabled` disabled until their separate release reviews pass. Do not enable these switches to test the SQL package in Production.
4. Ensure the canonical predicate policy is intentional for enforcement-off, legacy-review, trial, active, grace, paused, cancelled, completed, missing billing, malformed billing, and future-dated timestamps. Document whether legacy projects are grandfathered for public reads and whether that policy permits submissions; do not infer a legal grandfathering decision from existing code.
5. Add disposable PostgreSQL tests that invoke the actual public RPCs as `anon` directly (not the frontend), covering valid entitlement, active-but-expired, missing billing, trial expired, legacy_review policy, paused, cancelled, unpublished, stale publication after expiry, and malformed/future-dated billing. For every denied call, assert no submission row and no rate-limit counter mutation. Also assert that each release switch independently blocks its corresponding insert path.
6. Add concurrent submission-vs-expiry tests that assert owner-lock → project-mutex ordering and that a submission either commits before expiry under a valid entitlement or is denied after expiry; no stale publication snapshot may authorize a post-expiry write.
7. Verify PostgREST exposed schemas from the Supabase project configuration/dashboard and ensure `private` is not exposed unless explicitly required and separately secured. Database schema USAGE alone is not proof of API exposure.
8. Re-run the complete disposable Production-baseline migration replay and SQL runtime suite after these changes. Current PR #10 source-contract tests remain unexecuted on the latest head; no Production migration or function was changed by this audit.

## Public RPC inventory and release posture

The read-only anonymous EXECUTE inventory contained only the six public functions listed above; no other public-schema function was found executable by `anon` at the time of inspection. This inventory is a point-in-time catalog result and must be repeated after any migration. Public review submission is intentionally anonymous, but its entitlement gate is currently missing just like enquiry and form submission. Private tables' direct grants are appropriately denied in the inspected baseline; public wrappers remain the relevant controlled entry points.


## Correction to the 2026-12-04 public-submission audit

The earlier paragraph in this document that described the three public submission paths as missing an entitlement gate was based on reading the private RPC bodies and source migrations without inspecting the live table triggers. That conclusion was incomplete and is superseded by the trigger-level Production catalog inspection performed later on 2026-12-04. The live triggers and their definitions are now recorded above. The actual outstanding issue is lock/snapshot consistency during concurrent expiry, while all three submission-release switches are currently false. No Production change was made during this correction.


## Serialized public-submission entitlement proposal — 2026-12-04

A separate proposal was added after confirming the Production insert triggers already enforce public entitlement but do not serialize with the expiry worker:

- Proposal: `supabase/proposals/20261204120000_serialized_public_submission_entitlement.sql`.
- Source-contract test: `tests/site-studio/serialized-public-submission-entitlement-contract.test.js`.
- The proposal replaces the two existing trigger-function bodies in place; it does not drop/recreate the three existing table triggers or alter their release switches.
- Both trigger functions resolve the project owner, acquire the owner advisory lock `hashtextextended(owner_user_id::text, 0)`, then acquire the shared `site-test-payment:<project>` mutex, matching the corrected expiry worker's lock order.
- After both locks, each trigger revalidates project/publication ownership and evaluates entitlement through a VOLATILE timestamp-aware internal predicate using `clock_timestamp()`. The public predicate wrapper uses the same helper with `statement_timestamp()`, keeping public reads and submissions on one entitlement-state policy while avoiding pre-wait statement time in a trigger.
- The helper reads the Production release settings table `private.site_asset_release_settings`. It preserves the currently documented `legacy_review` public-read behavior; it does not authorize new publication writes.
- The proposal does not enable `public_enforcement_enabled`, `enquiries_enabled`, `forms_enabled`, or `reviews_enabled`.

**Validation status:** this is proposal-only source, not a Production migration. The new contract test has been added but has not been executed. No disposable PostgreSQL concurrency test has yet run, so the proposal is not install-ready. Before acceptance, verify the exact live table/column definitions and trigger attachment on an exact disposable Production baseline, then run two-session submission-versus-expiry tests under the supported transaction isolation level. Also test every billing state and assert denied submissions leave no submission or rate-limit side effects. No Production objects or settings were changed.

### Submission snapshot-isolation requirement

The serialized submission-trigger proposal now fails closed unless
`current_setting('transaction_isolation') = 'read committed'`. This is
intentional: after waiting for the owner/project advisory locks, the trigger
must evaluate entitlement with a fresh statement snapshot. A transaction-wide
snapshot under REPEATABLE READ or SERIALIZABLE could otherwise continue to see
pre-expiry billing/publication rows even after the expiry worker commits.
The public PostgREST submission path is expected to use READ COMMITTED; verify
that assumption against the deployed API transaction configuration before
installing the proposal. If another supported caller uses a stronger isolation
level, it must be given a separately designed retry/serialization contract
rather than silently bypassing this guard.

Required disposable PostgreSQL concurrency matrix:
1. Hold the project mutex in session A, begin submission in session B, expire
   entitlement and commit A, then release B; B must reject and create no row.
2. Hold the project mutex in session A, begin expiry in session B while the
   entitlement is still valid, commit a submission in A, then release B; expiry
   must re-read state and must not expire a renewed/valid entitlement.
3. Run submission and expiry in opposite start orders repeatedly; assert owner
   lock precedes project mutex in both code paths and no deadlocks occur.
4. Repeat for enquiry, form, and review triggers, including mismatched owner IDs.
5. Verify trialing, active, grace, paused, cancelled, completed, missing-billing,
   expired-period, and legacy_review cases against the intended public-read policy.
6. Verify each submission-release switch remains fail-closed and denied attempts
   leave no submission, rate-limit, or audit side effects.
7. Run the matrix under READ COMMITTED and assert REPEATABLE READ/SERIALIZABLE
   callers fail closed with SQLSTATE 40001.

These are acceptance tests, not claims of completed execution. The SQL remains a
proposal until exact-baseline replay and the two-session PostgreSQL matrix pass.

### Read-only Production isolation configuration check — 2026-12-04

A read-only catalog query against Production project `gttcbcmwibafbvkebhhh`
returned:

- The inspected database session reports `transaction_isolation = read committed`
  and `default_transaction_isolation = read committed`.
- `authenticator` has no explicit transaction-isolation override in
  `pg_db_role_setting`; its role settings contain only preload libraries,
  statement timeout, and lock timeout.
- `anon` and `authenticated` likewise have no explicit transaction-isolation
  override; their role settings contain only statement timeouts.
- `service_role` has no role-specific settings in the inspected catalog.

The database-level role-setting catalog contains only `app.settings.jwt_exp=3600`;
there is no database-wide transaction-isolation override. The role-specific
catalog contains only the timeout/preload settings listed above, with no
isolation override for the API login or request roles.

This confirms the database default and the absence of database-/role-level isolation
overrides for the API login/roles. It does **not** prove the isolation level of
an actual PostgREST request if the API layer or a caller changes it per
transaction. Keep the proposal's fail-closed guard and verify the deployed
PostgREST request context with an isolated diagnostic RPC/API integration test
before installation. No Production schema, role setting, or API configuration
was changed.

### Latest Production security-advisor and SECURITY DEFINER review — 2026-12-04

A fresh Supabase Security Issues snapshot completed successfully against
Production project `gttcbcmwibafbvkebhhh`. It reports:

- 2 anonymous-executable SECURITY DEFINER functions:
  `public.get_public_site_availability(text)` and
  `public.get_published_site(text)`.
- 11 authenticated-executable SECURITY DEFINER functions, including the
  customer project/draft operations, notification reads, admin entitlement
  monitor/reminder, publish, and unpublish RPCs.
- Leaked-password protection remains disabled in Supabase Auth.

Read-only catalog inspection of the relevant definitions and ACLs confirms:

- All inspected SECURITY DEFINER functions set an empty search path.
- Customer write functions `create_site_draft`, `save_site_draft`,
  `rename_site_project`, `unpublish_site`, and
  `publish_site_version` require `auth.uid()` and an active account; the
  project/draft writes are owner-scoped.
- The admin monitor and manual reminder functions explicitly require
  `private.is_platform_owner_aal2()`.
- Customer notification reads filter by `auth.uid()`; mark-read updates are
  owner-scoped.
- `get_published_site` returns only a published project/version whose
  canonical `public.site_project_has_public_entitlement(project.id)`
  predicate succeeds.
- `get_public_site_availability` returns `unavailable` while the public
  enforcement switch is off; when enabled, it reports expiry information
  rather than exposing site content.
- The live `publish_site_version(uuid,bigint)` remains the critical exception:
  it is executable by authenticated users and performs account/ownership/
  revision/package checks, but it does not check a paid entitlement before
  inserting the immutable version and setting the publication live. This is
  why customer publishing must remain blocked until the strict gate package
  is replayed and verified.

The advisor's anonymous/authenticated SECURITY DEFINER findings are not, by
themselves, proof of a vulnerability: each function needs its own intended
public API contract and authorization review. Do not mass-revoke grants or
switch functions to SECURITY INVOKER merely to silence the advisor. In
particular, retain the two public read RPCs only under their existing
entitlement/publication guards, and keep all release switches off.

The advisor snapshot is complete for Security checks. It does not validate
PostgREST exposed-schema configuration, Auth provider configuration, Edge
Function secret values, or the actual request transaction isolation. Those
remain separate verification tasks. Leaked-password protection should be
enabled before public email/password signup, but requires a separate Auth
configuration change and was not changed during this audit.

### Hosting deployment boundary re-check — 2026-12-04

A fresh Render read-only service/deploy inspection confirms the static site
`bringmyweb-backup` remains on branch
`fix/razorpay-testing001-preview-cors`, with auto-deploy disabled
(`autoDeploy= no`, trigger `off`). Its latest live deployment is still
commit `303295c459e1fee3b28273e82934dbad48818a4e` (message:
`test: enforce login-first customer homepage`). The PR #9 and PR #10 code
has not been deployed to this Render service. No deploy was triggered.

### PostgREST schema and private-table privilege re-check — 2026-12-04

A fresh read-only Production catalog inspection returned:

- `pgrst.db_schemas`, `pgrst.db_extra_search_path`, and
  `pgrst.db_pre_request` are all NULL in the inspected SQL session. These
  values do not reveal the API gateway's effective PostgREST configuration;
  therefore the exposed schema list remains **unverified**. Do not infer
  private API exposure from schema USAGE alone.
- `anon` and `authenticated` have USAGE but not CREATE on the `private`
  schema. `service_role` also has USAGE but not CREATE. `authenticator`
  has neither USAGE nor CREATE.
- All 16 Production private tables have RLS enabled. Fifteen have FORCE RLS;
  the exception is `private.production_baseline_installations`, which has
  no anon/authenticated table DML privileges.
- None of the 16 private tables grants SELECT, INSERT, UPDATE, or DELETE to
  either `anon` or `authenticated`.
- Current `private.site_asset_release_settings` row confirms
  `public_enforcement_enabled=false`,
  `preview_publishing_enabled=false`, and
  `private_asset_delivery_enabled=false`.

No grants, schema settings, release switches, or Production data were changed.
The actual PostgREST exposed-schema configuration still requires a dashboard
or management-API check before claiming that `private` is or is not exposed.

### Entitlement predicate parity and volatility compatibility review — 2026-12-04

Compared the proposed timestamp-aware helper directly with the live
`public.site_project_has_public_entitlement(uuid)` definition. The helper
preserves the live structural publication checks, release-switch behavior,
explicit `legacy_review` exception, trialing/active/grace branches, and
fail-closed handling of authorization_required/paused/cancelled/completed/
unknown states. It changes the trigger path's time source to the timestamp
captured after advisory-lock acquisition.

The review also found two live stable callers of the public predicate:
`public.get_published_site(text)` and
`private.list_public_site_reviews(text,integer)`, plus a public privacy
snapshot RLS policy. To avoid an unnecessary public API volatility change,
the proposal now keeps `public.site_project_has_public_entitlement(uuid)`
as PL/pgSQL STABLE and delegates to the new private VOLATILE helper with a
fixed `statement_timestamp()`. Only the trigger-specific helper path uses
the post-lock `clock_timestamp()`. The source-contract test now protects
both volatility contracts.

A source-test review also found over-escaped regular expressions introduced
in commit `ef3bfc5827a82bff3eae67dbc72fd874c147763f`. They were corrected in
`900af02b8580f525344016ea13fe4cf299d2148e`; the stable-wrapper assertion was
then added in `2eef0a418cbe579e254e119d9bbc20cc63197f83`. These source tests
remain unexecuted on the latest branch head.

### Historical publication-lock migration rejected as an install unit — 2026-12-04

A deeper review of `supabase/migrations/20261130094238_restore_publication_project_lock_protocol.sql`
found that it is not safe to install unchanged as the Production expiry-worker
fix:

- In addition to the corrected expiry worker, it creates
  `private.publish_site_version_internal(uuid,bigint)` and
  `private.unpublish_site_internal(uuid)`, both SECURITY DEFINER, and grants
  EXECUTE to `authenticated`.
- The internal publish routine does not enforce the new paid-order/evidence
  entitlement predicate. If `private` is exposed through PostgREST, the
  authenticated grant would create another publication path outside the
  public strict-gate RPC. The effective PostgREST exposed-schema list is still
  unverified, so this cannot be dismissed as unreachable.
- It also leaves the existing public `unpublish_site(uuid)` row-lock order
  unchanged. The live public function locks the project row before updating
  the publication row, whereas the corrected expiry worker locks publication,
  billing, then project rows. Without a shared project mutex this creates
  inconsistent ordering and potential deadlock.

Instead of installing that historical migration unchanged, added a narrower
proposal:
`supabase/proposals/20261204160000_serialized_expiry_and_unpublish_writer_protocol.sql`.
It carries forward only the corrected service-role-only expiry worker and
replaces the public unpublish RPC with owner-lock -> project-mutex -> row-lock
ordering. It does not create either authenticated-executable private writer.
A dedicated source-contract test was added at
`tests/site-studio/serialized-expiry-writer-lock-contract.test.js`.

This new proposal is still proposal-only and unexecuted. It does not install
`pg_cron` or schedule the worker. Before public enforcement, Production needs
an approved managed `pg_cron` prerequisite, an explicit reviewed schedule,
the expiry/unpublish proposal, the strict paid publication gate, and the
serialized public-submission trigger proposal — all replayed and tested
together. No Production changes were made.

### Combined package dependency, transaction, deletion, and scheduler review — 2026-12-04

The candidate installation package must be treated as a dependency-ordered set,
not just the three newest proposals:

1. Create the private one-time order ledger and replace the Production billing
   plan/trial constraint as required. The current candidate source is
   `20261127050231_site_studio_one_time_publishing_orders.sql`; it is
   historical/Testing001-derived and still requires exact Production replay.
2. Create the private payment-evidence ledger and its service-role-only
   record/fulfillment RPCs from
   `20261130060000_split_site_publishing_payment_evidence_and_fulfillment.sql`.
3. Apply the forward checkout/provider-request contract
   `20261203130000_site_publishing_order_checkout_contract.sql`.
4. Apply customer recovery
   `20261203140000_site_publishing_customer_order_recovery.sql`.
5. Apply the Production-baseline-compatible account-deletion barrier
   `20261203160000_block_account_deletion_with_open_site_orders.sql`.
6. Apply the strict paid publication gate proposal
   `20261203150000_strict_paid_site_publication_gate.sql`.
7. Apply the serialized public-submission entitlement proposal
   `20261204120000_serialized_public_submission_entitlement.sql`.
8. Apply the serialized expiry/unpublish writer proposal
   `20261204160000_serialized_expiry_and_unpublish_writer_protocol.sql`.
9. Apply the account-deletion payment-history anonymization proposal
   `20261204180000_anonymize_site_publishing_orders_on_account_deletion.sql`.
10. Only after the corrected worker is installed, apply the separate expiry
    schedule proposal
    `20261204190000_schedule_site_publication_expiry.sql`.

The old order/evidence modules are not yet cleared for Production; they need
schema/constraint parity checks against the actual Production baseline. The
order and evidence tables are absent from Production today, so checkout,
publication, webhook, and recovery RPCs cannot be deployed ahead of them.

#### Two checkout migration defects corrected

The checkout migration had two definitions of
`public.fail_site_publishing_order(uuid)`. The later definition overwrote the
earlier lock-safe implementation with an unlocked row update. The duplicate
definition was removed in commit
`9b090306e9583308229cfe0aa0ebbd7db32bdf57`.

The same migration also had an early `COMMIT` before the provider-order
attachment/failure routines, leaving later DDL outside the intended atomic
transaction. The early commit was removed in
`69ee5686b4878e3c4b052859a6df54a72fff52bc`. Source-contract assertions now
require exactly one definition of the failure RPC, owner -> project mutex ->
row update ordering, and one BEGIN/COMMIT pair. Test additions/fixes are in
`41d8eccdb41dec6a4ac2e0ed446fdc90df9dc3d1` and
`27244705d69336a5de53896b7f25b1dd54e81b2b`. These tests are not yet run.

#### Account deletion compatibility and retained payment history

The first account-deletion proposal referenced Testing001-only legacy tables
(`organizers`, `events`, `registrations`, `payment_evidence`,
`organizer_event_access`, `audit_logs`, and `organizer_applications`).
Read-only Production inspection confirms those relations are absent. The
migration was rewritten to preserve the live Production
`prepare_account_deletion(uuid)` implementation and add only the open-order
barrier; it no longer references those legacy tables. Commit:
`a35b50b9105aa030523803fe3acaef638d1689f5`.

A second issue was found in the historical order table DDL: both
`project_id` and `owner_user_id` use `ON DELETE RESTRICT`. That would block
Auth/project cascades even for settled or failed orders, despite the account
deletion guard correctly blocking only unresolved provider orders. Added a
proposal to make those two associations nullable with `ON DELETE SET NULL`,
while retaining the order row, provider identifiers, amount, receipt, and
payment-evidence FK. A trigger prevents either cleared association from being
reassigned. This anonymization proposal does not delete financial history:
`supabase/proposals/20261204180000_anonymize_site_publishing_orders_on_account_deletion.sql`.
A dedicated source-contract test is
`tests/site-studio/site-publishing-order-account-anonymization-contract.test.js`.
Both are proposal/test only and have not been run against PostgreSQL.

#### Managed pg_cron installation — Production, 2026-12-04

The owner explicitly requested the managed scheduler be installed separately.
On Production project `gttcbcmwibafbvkebhhh` (PostgreSQL 17.12), applied the
standalone extension operation documented by Supabase:

- `CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA pg_catalog`
- grant schema usage and all cron-table privileges to `postgres`.

Read-only verification confirms extension version `1.6.4`, extension schema
`pg_catalog`, `cron.job` and `cron.job_run_details` exist, the
`pg_cron launcher` is active, scheduler database is `postgres`, and both
database/cron timezone are UTC/GMT. There are currently zero jobs and zero
recent runs. `anon` and `authenticated` have no USAGE on schema `cron`;
they cannot read or manage the scheduler tables. No schedule was created:
the live expiry function is still the older lock-unsafe worker. The corrected
worker must be installed and verified before scheduling it.

The separate idempotent schedule proposal is
`supabase/proposals/20261204190000_schedule_site_publication_expiry.sql`.
It schedules only `site-entitlement-expiry` once per minute and refuses to
run unless both `cron.job` and the corrected expiry function exist. It does
not enable public enforcement or submission switches.

#### PostgreSQL 17 replay and concurrency harness status

The current execution container has PostgreSQL 17.11 client development
metadata only (`pg_config`); it has no `postgres`, `initdb`, `psql`,
Docker/Podman runtime, Deno, PGlite package, or repository checkout. Network
DNS is unavailable, so PostgreSQL binaries, npm dependencies, or source
archives cannot be fetched. A Supabase development branch would incur hourly
compute charges and is not being created under the no-paid-infrastructure
constraint. GitHub Actions workflow dispatch is not exposed by the connected
GitHub tool.

Therefore no disposable PostgreSQL 17 replay, actual multi-session advisory
lock race test, Deno Edge Function check, or source-contract test execution is
claimed. Static review and source-contract additions are not substitutes.
Required next validation remains: replay the exact Production baseline plus
all ten ordered package components on a disposable PostgreSQL 17/Supabase
stack; run all Deno/PGlite/Node tests; and execute genuine two-session
concurrency tests for checkout, publication, expiry, submissions, and account
deletion. The existing Actions workflow can be run manually by an authorized
operator once the latest branch is ready.

#### Auth and PostgREST configuration verification — 2026-12-04

- Supabase Auth currently has 3 users, all email-confirmed; identity rows show
  3 Google and 2 email identities. Identity rows are evidence of prior
  provider usage, not proof that Google OAuth is currently enabled or that its
  redirect/client settings are correct.
- The current Supabase security issue check still reports
  `auth_leaked_password_protection` as disabled. This must be enabled before
  public email/password signup; no Auth settings were changed.
- The SQL session reports `pgrst.db_schemas`,
  `pgrst.db_extra_search_path`, and `pgrst.db_pre_request` unset. These
  session settings do not expose the gateway's effective PostgREST
  configuration. The actual exposed schema list and Google OAuth provider
  settings require Dashboard/Management API inspection; the connected
  Supabase tools do not expose those settings. Do not claim them verified.

#### Payment Edge Function / customer-journey status — 2026-12-04

Production currently has only `production-owner-bootstrap` and
`site-public-asset` deployed. The four payment functions
(`create-site-publishing-order`, `verify-site-publishing-payment`,
`razorpay-site-publishing-webhook`, and
`reconcile-my-site-publishing-order`) are not deployed. No secrets were read,
changed, or deployed.

Static source review confirms the intended JWT boundary:
customer create/verify/recovery functions use `verify_jwt = true`; the
Razorpay webhook uses `verify_jwt = false` and must authenticate by the exact
raw-body HMAC signature. The functions require
`SUPABASE_URL`, `SUPABASE_ANON_KEY`,
`SUPABASE_SERVICE_ROLE_KEY`, `RAZORPAY_MODE=test`,
`RAZORPAY_KEY_ID`, and `RAZORPAY_KEY_SECRET`; the webhook additionally
requires `RAZORPAY_WEBHOOK_SECRET`. Create/verify also fail closed unless all
five `DIMW_BILLING_*` approval/release flags are explicitly true. Those
secrets/flags are not verified as present, and must not be populated with
invented values.

The source is Test Mode only (`RAZORPAY_MODE` must equal `test`); this is
compatible with the no-live-charge constraint, but it does not prove a working
Production live-payment lane. The complete browser journey remains untested:
signup/login, project/template creation, checkout, provider callback/webhook,
reconciliation, paid publication, retry after captured-but-not-published,
unpublish, expiry, and account deletion all require real integration/E2E
validation. No payment function was deployed and no payment was initiated.

#### Production billing-constraint parity re-check — 2026-12-04

Read-only comparison of the live `public.site_billing_accounts` catalog with
the candidate order-ledger migration confirms the amount, plan, status, INR,
tax, and billing-period constraints already match the candidate's intended
values. However, Production's current `site_billing_trial_window_check` still
requires first-publication/trial timestamps for most non-active statuses. The
order-ledger migration replaces this check to support paid-only accounts with
no invented 24-hour trial history (including the intended paused/cancelled/
completed lifecycle). This replacement is a required part of the package, not
an optional cleanup. The live table currently has no billing-account rows,
but the exact constraint diff must still be replayed and tested before install.

The standalone `pg_cron` installation is recorded in the Production migration
ledger as `20261203203802 / install_managed_pg_cron`. A fresh ledger read
confirms all 23 baseline/owner migrations plus this separate extension
migration. The scheduler still has zero jobs; no expiry schedule is claimed.

The earlier `20261127050232_site_publishing_order_history_retention.sql`
proposal is explicitly superseded and excluded from the installation package.
It removed the RESTRICT foreign keys but retained the raw owner/project UUIDs.
The new `20261204180000` proposal instead preserves the order/evidence rows
while allowing Auth/project cascades to clear those associations. Do not apply
both retention approaches as independent package modules.

#### In-memory source assertion pass — 2026-12-04

Ran 28 direct in-memory source assertions across two passes against the exact current branch files
through the connected GitHub file reader (not the repository's Node/Deno test
runner). All 20 passed:

- 11 SQL package assertions: order/evidence ledger dependency, checkout atomic
  transaction and single lock-safe failure RPC, customer recovery lock order,
  Production account-deletion schema compatibility, paid evidence predicate,
  submission serialization/isolation guard, expiry owner/project/row-lock
  ordering, one-way order anonymization, and fail-closed cron schedule.
- 9 Edge Function source/config assertions: all five legal/release flags,
  Test Mode-only provider mode, customer JWT/auth boundaries, checkout
  signature verification, webhook raw-body HMAC, evidence persistence before
  fulfillment, and customer server-side reconciliation.

The first pass covered 11 SQL and 9 Edge Function/config invariants; the follow-up pass added 8 assertions for the superseded history migration, replacement anonymization proposal, updated contract tests, expiry schedule test, and checkout transaction boundaries. These checks are static string/source-contract assertions only. They do not
parse SQL, run PL/pgSQL, execute the existing Node/Deno test files, simulate
PostgreSQL advisory-lock contention, deploy Edge Functions, or exercise the
browser journey. They are not a substitute for the required disposable
PostgreSQL 17 and real Supabase integration validation.

#### Historical migration exclusions made explicit

Added prominent non-behavioral headers to the repository copies of
`20261126104738_site_studio_entitlement_lifecycle.sql`,
`20261126105145_site_studio_entitlement_expiry_idempotency.sql`,
`20261130094238_restore_publication_project_lock_protocol.sql`, and
`20261127050232_site_publishing_order_history_retention.sql`. These are
historical Testing001 or superseded implementations and must not be installed
unchanged as part of the Production package. The safe replacements are the
new serialized expiry/unpublish, order anonymization, and schedule proposals.
The payment-evidence migration now also carries a proposal-only header. These
headers do not alter live Production objects.

#### Latest PostgreSQL 17 replay and real concurrency results — 2026-12-04

The repository now has a repeatable GitHub Actions workflow:
`.github/workflows/site-publishing-pg17-validation.yml`.

Successful run: https://github.com/black-jee/bringmyweb-backup/actions/runs/47294194704  
Validated commit: `e0b784c11cf10181be05ef95c644236cd377cb51`  
PR #10 remains open, draft, and unmerged.

The workflow performed the following in an isolated local Supabase stack using PostgreSQL 17:

1. Replayed the frozen 20-module Production baseline.
2. Applied all nine dependency-ordered proposed Site Publishing SQL modules.
3. Verified the paid-entitlement predicate, paid-gated publication RPC, payment-evidence RPC, corrected expiry-worker marker, privileges, and fail-closed release settings.
4. Executed five actual two-session payment-fulfillment-versus-expiry races. Each race ran the real `fulfill_site_publishing_payment_evidence` path against the real `expire_site_publication_entitlements` worker. All five completed without deadlock and left a paid order, processed evidence, active billing, and a future billing-period end.
5. Executed six actual two-session public-submission-versus-expiry races against the existing enquiry, form, and review BEFORE INSERT trigger chains: submit-first and expiry-first for each submission type. In submit-first cases the submission committed before expiry; in expiry-first cases the trigger rejected the submission after the worker unpublished the site. All six passed.
6. Temporarily enabled only the three submission release flags inside the disposable database to exercise those triggers, then restored all three to false. The public-enforcement, preview-publication, and private-asset-delivery switches remained false throughout.
7. Installed and verified the one-minute expiry schedule only inside the disposable database, after the concurrency tests. This did not create a Production cron job.
8. Ran all 48 targeted Node source-contract tests: 48 passed, 0 failed.
9. Stopped the disposable Supabase stack and completed cleanup successfully.

The earlier statement in this document that no disposable PostgreSQL 17 replay, actual advisory-lock race test, or source-contract test execution had been run is superseded by this successful run. The old Testing001-only concurrency scripts were not used; the new scripts are:
- `scripts/test-site-publishing-renewal-expiry-concurrency.sh`
- `scripts/test-site-public-submission-expiry-concurrency.sh`

#### Remaining validation and Production gates

The disposable PostgreSQL 17 replay, 20 concurrency races, Deno type-check, handler tests and source-contract suite pass. They do not complete launch readiness or authorize an immediate Production installation.

Still outstanding:
- Success-path integration tests for the four payment handlers against a disposable/local Supabase instance and a mocked Razorpay provider. The new handler tests exercise six fail-closed paths (checkout flags, Test Mode, and missing credentials); they do not prove successful checkout creation, signature verification, webhook evidence, recovery, or fulfillment end to end.
- Browser E2E of signup/login, template selection, editing, checkout, verified callback/webhook, reconciliation, publication, retry after captured-but-not-published, unpublish, expiry, and account deletion.
- Production verification of the four customer payment Edge Function secret names/presence and the five legal/business release approvals. No secrets were read or changed. The five explicit flags remain a separate gate: checkout enabled, terms approved, tax treatment approved, adult representative verified, and public entitlement release approved.
- Dashboard/Management API verification of effective PostgREST exposed schemas, Google OAuth settings, and leaked-password protection. SQL inspection did not reveal a configured `pgrst.db_schemas` setting, but the effective PostgREST runtime configuration still needs confirmation.
- A fresh exact Production pre-install snapshot immediately before installation, confirming migration ledger, object inventory, row counts, ACLs and release switches have not drifted from the reviewed baseline.

The owner has explicitly approved the exact nine-module package listed in the pinned manifest below, conditional on these remaining gates. No further approval is needed for those exact file contents once the gates pass; any change to a pinned SQL file requires renewed approval.

Production has not received any of the nine proposed Site Publishing SQL modules. No Production expiry schedule was created, no customer payment Edge Function was deployed, no payment was initiated, and no publication/submission/asset release switch was enabled. The separately approved Production pg_cron extension remains installed with zero jobs. Render auto-deploy remains off and no deployment was triggered.

#### Latest full replay, 20 concurrency races, signed webhook handler test, and cleanup — 2026-12-04

Successful workflow: https://github.com/black-jee/bringmyweb-backup/actions/runs/47301892274  
Validated commit: `8ff48774623ff217ecc386d3441c2b031f94d88f`.

This run repeated the frozen 20-module Production baseline replay on PostgreSQL 17, applied the complete nine-module proposed Site Publishing package in dependency order, checked catalog/privileges/fail-closed switches, installed and verified the expiry schedule only in the disposable database, ran all 20 concurrency races, type-checked all four customer payment Edge Functions, passed 34 Deno tests (including eight handler-specific subtests), passed all 48 targeted Node source-contract tests, and completed disposable Supabase cleanup.

It ran **20 real two-session PostgreSQL concurrency races** against the actual database functions/triggers:

- **5 payment fulfillment versus expiry races:** real `fulfill_site_publishing_payment_evidence` versus `expire_site_publication_entitlements`; each left paid order/evidence and active future billing, with no deadlocks.
- **1 checkout creation versus payment finalization race:** `create_site_publishing_order` ran concurrently with `fulfill_site_publishing_payment_evidence` for the same client request. Both lock orders completed without deadlock; the request remained idempotent with exactly one order, processed evidence and active paid billing.
- **6 public submission versus expiry races:** enquiry, form and review trigger chains, each tested submit-first and expiry-first. Submit-first committed before expiry; expiry-first rejected the submission after unpublishing. Temporary submission release switches were restored to false.
- **4 provider claim/attachment versus account-deletion races:** claim-first blocks deletion; deletion-first prevents claim; attach-first blocks deletion; deletion-first rejects while an already-requesting provider order is open and allows attachment to finish afterward.
- **4 paid publication versus expiry races:** an expired paid period rejected publication in both lock orders; a still-valid paid period remained publishable in both lock orders even when the expiry worker's initial candidate timestamp was deliberately advanced by 31 days. The worker's post-lock wall-clock recheck correctly avoided expiring the still-valid entitlement.

All release switches were left fail-closed in the disposable database. The Production public-enforcement, preview-publication and private-asset-delivery switches were not enabled. No Production expiry schedule or proposed Site Publishing SQL module was installed. The only Production change remains the separately approved pg_cron extension installation, with zero scheduled jobs.

This successful 20-race run supersedes the earlier 11- and 19-race addenda. The workflow now runs on relevant pull-request changes (plus manual workflow dispatch); path filters exclude documentation-only commits and the duplicate branch-push trigger remains removed to conserve Actions minutes.

#### Read-only Production pre-install snapshot — 2026-12-04

Project `gttcbcmwibafbvkebhhh` (`bringmyweb-production`) was confirmed `ACTIVE_HEALTHY` in `ap-south-1`, PostgreSQL `17.12`.

| Check | Observed Production state |
|---|---|
| Migration ledger | 24 rows |
| `pg_cron` | 1.6.4 installed |
| Scheduled cron jobs | 0 |
| Public enforcement / preview publishing / private asset delivery | `false / false / false` |
| `private.site_publishing_orders` | Absent |
| `private.site_publishing_payment_evidence` | Absent |
| Paid-publishing entitlement predicate | Absent |
| Payment-evidence RPC | Absent |
| Current expiry worker | Existing legacy implementation only; corrected serialized worker not installed |
| Site Studio projects | 0 |
| Site billing accounts | 0 |

The two deployed Production Edge Functions remain:
- `production-owner-bootstrap`, ACTIVE version 3, JWT verification enabled.
- `site-public-asset`, ACTIVE version 1, JWT verification disabled and fail-closed behind the asset-delivery switch.

None of the four customer payment Edge Functions is deployed. The Render static site remains on branch `fix/razorpay-testing001-preview-cors`, with auto-deploy disabled; the latest live deployment is still base commit `303295c459e1fee3b28273e82934dbad48818a4e`. No deployment was triggered by this validation work.

This snapshot is read-only evidence, not approval to install the proposed SQL package. Production still has no Site Publishing order/evidence schema, paid gate, corrected expiry worker, or expiry schedule. The nine-module proposal package still requires separate explicit Production installation approval after the remaining launch gates are resolved.

#### Conditional Production installation approval — 2026-12-04

The project owner explicitly approved installation of the exact nine-module Site Publishing SQL package into Production, **conditional on completion of the remaining validation and release gates documented above**. This approval does not authorize installing a changed package, deploying customer Edge Functions, enabling release switches, initiating payments, or deploying the frontend. If any of the nine SQL modules changes after this approval, obtain renewed approval for the revised package.

Approved package file manifest (Git blob SHA-1 pins the exact file contents):
1. `supabase/migrations/20261127050231_site_studio_one_time_publishing_orders.sql` — `5a31764b0ef19a206992673a46e6e31984dd4b63`
2. `supabase/migrations/20261130060000_split_site_publishing_payment_evidence_and_fulfillment.sql` — `b0cd1f283711121cb173929a9b74f349a0c0df6d`
3. `supabase/migrations/20261203130000_site_publishing_order_checkout_contract.sql` — `d4fa7db8e168c3773e65dc3583c32bf58391e861`
4. `supabase/migrations/20261203140000_site_publishing_customer_order_recovery.sql` — `e8da0d5f44ebfcffbd140975b780df7ce63be3b3`
5. `supabase/migrations/20261203160000_block_account_deletion_with_open_site_orders.sql` — `ec9f9084ca595213e8543ad252e638325c8dc842`
6. `supabase/proposals/20261203150000_strict_paid_site_publication_gate.sql` — `3e012240a72cfd6049aa5531782b0e80632f0e91`
7. `supabase/proposals/20261204120000_serialized_public_submission_entitlement.sql` — `b3b131748982ec1c022fe4e74f90b2bd3c8ca253`
8. `supabase/proposals/20261204160000_serialized_expiry_and_unpublish_writer_protocol.sql` — `7d0eb98f4db9543c583f49ec01ecf565a5b24b9a`
9. `supabase/proposals/20261204180000_anonymize_site_publishing_orders_on_account_deletion.sql` — `083d69a1199ed2ed408a7f20b3e8630a7f243da3`

The approval is recorded; installation has **not** started. Before applying any module, the operator must:
1. Complete and pass the checkout-creation versus payment-finalization concurrency race and re-run the full disposable PostgreSQL 17 validation on the exact approved commit.
2. Complete handler-specific payment Edge Function tests and the customer browser journey, including recovery after payment capture/publication failure.
3. Verify Production secret names/presence and the five legal/business release approvals without exposing secret values; obtain the separate legal/business confirmations where still absent.
4. Verify PostgREST exposed schemas, Auth provider/redirect configuration, and leaked-password protection.
5. Take a fresh exact Production pre-install snapshot and confirm the migration ledger, object inventory, row counts, ACLs, and release switches still match this documented baseline.
6. Apply the nine modules in the reviewed dependency order under a controlled, separately monitored Production change window; independently verify every object, ACL, trigger, constraint, and fail-closed switch before any customer payment or publication release.

The separately approved `pg_cron` extension remains installed. The one-minute expiry schedule is not part of the nine-module approval and remains unscheduled until the corrected expiry worker is installed and verified; treat scheduling as a distinct controlled action.

## Production migration timestamp reconciliation — 2026-12-04

The approved nine-module SQL body is unchanged, but its five original `supabase/migrations/` filenames predated Production's latest migration-ledger entry (`20261203203802`). To keep future `supabase db push` ordering deterministic, the nine installable modules are now materialized under later, unique migration versions `20261204100000` through `20261204100800`. Each new migration contains the original module SQL from `BEGIN` through `COMMIT`; only the file timestamp and leading proposal header were changed. The four original `supabase/proposals/` drafts remain as review history.

Canonical Production install order:

1. `20261204094238_site_studio_one_time_publishing_orders.sql`
2. `20261204094255_split_site_publishing_payment_evidence_and_fulfillment.sql`
3. `20261204094303_site_publishing_order_checkout_contract.sql`
4. `20261204094311_site_publishing_customer_order_recovery.sql`
5. `20261204094318_block_account_deletion_with_open_site_orders.sql`
6. `20261204094325_strict_paid_site_publication_gate.sql`
7. `20261204094333_serialized_public_submission_entitlement.sql`
8. `20261204094341_serialized_expiry_and_unpublish_writer_protocol.sql`
9. `20261204094348_anonymize_site_publishing_orders_on_account_deletion.sql`

The separate expiry schedule proposal remains `supabase/proposals/20261204190000_schedule_site_publication_expiry.sql`; it is not one of the nine modules and is not installed by this package. pg_cron is already installed separately, but the schedule remains absent until the corrected worker is present and separately verified.


## Production installation and scheduler verification — 2026-12-04 (supersedes earlier proposal-only status)

The owner approved the exact nine-module Production SQL package. Those nine modules have now been applied to Production in the dependency order recorded in the live migration ledger:

- `20261204094238` site-studio one-time publishing orders
- `20261204094255` payment evidence and fulfillment
- `20261204094303` checkout contract
- `20261204094311` customer order recovery
- `20261204094318` open-order account-deletion guard
- `20261204094325` strict paid publication gate
- `20261204094333` serialized public-submission entitlement
- `20261204094341` serialized expiry and unpublish writer protocol
- `20261204094348` order anonymization on account deletion

A separate expiry-scheduler migration was applied twice by the migration tool, producing two ledger rows with the same name at versions `20261204094657` and `20261204094911`. The repository now contains matching idempotent migration files for both recorded versions. Both scripts require the corrected worker marker and replace the job by name, leaving one scheduler job. This is a migration-history duplication, not a duplicate active job; do not remove or rewrite either applied ledger row.

Fresh read-only Production verification:
- Migration ledger: 34 rows (24 pre-install rows + nine package modules + one separate expiry-schedule migration).
- Corrected expiry worker carries marker `site-studio-expiry-lock-protocol-v1`.
- Exactly one active `site-entitlement-expiry` cron job exists, every minute, executing `select public.expire_site_publication_entitlements();` as postgres in the postgres database.
- The scheduler has completed a successful run (`cron.job_run_details.status = succeeded`).
- `public.site_projects` count: 0; `public.site_billing_accounts` count: 0.
- The payment-evidence ingestion and fulfillment routines are executable by `service_role`, not by anon or authenticated.
- `publish_site_version(uuid,bigint)` remains authenticated-only (not anon/service_role) and its installed body checks the private paid-publishing entitlement after the shared locks.
- Public enforcement, preview publishing and private asset delivery remain `false / false / false`.
- No customer payment Edge Functions were deployed. The two existing Production functions remain unchanged.
- Render auto-deploy remains disabled and no frontend deployment was triggered.

The full disposable PostgreSQL 17 workflow passed on the exact pre-ledger-reconciliation PR #10 head `e7d58226fb694deafa07224099cfc5a276386fa3`: https://github.com/black-jee/bringmyweb-backup/actions/runs/47309643041. It replayed the frozen baseline and complete package, passed catalog/privilege/fail-closed checks, all 20 real concurrency races (including checkout/finalization and paid publication/expiry), Deno type-checks, Deno unit tests, targeted source-contract tests, and disposable-stack cleanup. The current branch then received commit `59f5bbf4f6935fecc216887f5a61b465e3ed9f99` adding the two ledger-matching scheduler migration files; a validation run for that new head is required before treating the repository head itself as green.

Remaining release gates are unchanged: deploy/test the four customer payment Edge Functions only after verifying the required secrets and legal/business flags; verify effective PostgREST and Auth configuration; complete browser E2E; review the SECURITY DEFINER advisor findings function-by-function. Do not enable public release switches or deploy the frontend until these gates pass.


---

## Current Production and validation reconciliation — 2026-12-04 11:20 UTC

This section supersedes the historical pre-install statements above. A fresh read-only inspection of Production project `gttcbcmwibafbvkebhhh` (ACTIVE_HEALTHY, PostgreSQL 17.12, ap-south-1) confirms:

- The nine publishing modules are recorded in the live migration ledger at versions `20261204094238` through `20261204094348`.
- The separate expiry schedule is recorded at `20261204094657`.
- Order/evidence tables, paid-entitlement predicate, checkout and recovery RPCs, evidence recording and fulfillment RPCs exist.
- The live `public.publish_site_version(uuid,bigint)` calls `site_project_has_paid_publishing_entitlement`; authenticated EXECUTE is allowed and anon EXECUTE is denied.
- The expiry worker carries `site-studio-expiry-lock-protocol-v1`.
- Exactly one active `site-entitlement-expiry` cron job runs every minute as `postgres` against database `postgres`; the job role can execute the worker. The latest ten executions succeeded; 87 executions were recorded in the last 24 hours with zero failures.
- The public-submission tables have both release-gate triggers and entitlement-gate triggers. The entitlement trigger functions acquire owner and project advisory locks, then recheck the canonical entitlement after locks using `clock_timestamp()`. The separate enquiry/form/review release switches are all false.
- Production has zero Site Studio projects, billing accounts, publishing orders, and payment-evidence rows.
- Public enforcement, preview publishing, and private asset delivery remain false.

The repository contained two byte-identical expiry scheduler migration files, `20261204094657` and unrecorded `20261204094911`. The live ledger records only `20261204094657`; the duplicate unrecorded executable migration `20261204094911` has been removed from the PR branch to prevent a redundant scheduler ledger entry.

## Latest disposable validation result

Workflow [47323406851](https://github.com/black-jee/bringmyweb-backup/actions/runs/47323406851) completed successfully for the current payment-handler recovery test and reconciliation documentation commit:

- Frozen 20-module Production baseline replayed into disposable PostgreSQL 17.12.
- All nine publishing modules applied in dependency order to the disposable database.
- Catalog/ACL/fail-closed switch verification passed.
- 20 real two-session concurrency races passed: 5 renewal/expiry, 1 checkout/finalization, 6 enquiry/form/review-versus-expiry, 4 provider claim/attachment-versus-account-deletion, and 4 paid-publication-versus-expiry.
- Corrected expiry scheduler installed and verified in the disposable database after the worker marker check.
- All four customer payment Edge Functions type-checked.
- Deno tests: 34 passed, 0 failed, 11 steps. This includes mocked success paths for create-order, checkout verification, signed webhook evidence/fulfillment, and the new successful reconciliation recovery path.
- Node source-contract tests: 48 passed, 0 failed.
- Disposable Supabase stack cleanup succeeded.

This is strong disposable database/concurrency and mocked-handler evidence. It does not prove Production Auth/PostgREST configuration, secret presence, a real Razorpay Test Mode provider session, or browser E2E.

## Remaining hard release gates

1. Effective Production PostgREST exposed schemas remain unverified. SQL shows `private` schema USAGE for anon/authenticated, but that alone does not prove it is exposed. No `pgrst.db_schemas` setting was visible in the database role settings; the effective API setting must be read through the supported Supabase project configuration surface.
2. Auth provider/Google OAuth redirect URLs, MFA/AAL2 configuration, and leaked-password protection remain unverified or incomplete. The Security Advisor reports leaked-password protection disabled.
3. Presence of required Edge Function secret names remains unverified; never read or disclose their values. The current Supabase connector has no Edge Function secret-listing action.
4. Five independent business/legal approvals remain required before setting any `DIMW_BILLING_*` flags: checkout, terms, tax treatment, adult representative, and public entitlement release.
5. Browser E2E in a safe Test Mode environment remains outstanding: signup/login, project/template editing, checkout, callback/webhook, reconciliation, publication, captured-but-unpublished retry, unpublish, expiry, and account deletion.
6. The four customer payment Edge Functions remain undeployed. Vercel Production remains held and Render auto-deploy remains disabled.

Do not merge PR #10, deploy the customer payment functions, deploy the frontend, initiate a payment, or enable any public/preview/private-asset/submission release switch until the above gates pass and the user separately approves deployment/release actions. Do not replay the already-recorded Production migrations.
