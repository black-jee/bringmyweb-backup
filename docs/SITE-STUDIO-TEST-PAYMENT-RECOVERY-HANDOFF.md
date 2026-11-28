# Test Mode payment recovery and webhook handoff

**Scope:** Bring My Web, Testing001 (\`vctyqqzedytovfsayqae\`) and Vercel Preview only. Production is excluded.

## Current code contract

- Customer checkout calls \`create-site-test-payment-order\`.
- The browser creates a fresh request ID for each click. The database reuses the existing same-plan \`created\` provider order after Checkout is dismissed, rather than creating a second payable order.
- \`requesting\` and \`provider_unknown\` are ambiguous provider states. They must be reconciled before a new order is allowed.
- A \`paid\` ledger row with missing publication is a recovery state, not permission to create another payable order. The recovery migration adds the paid row to the service-role-only reconciliation context and allows the attach RPC to confirm only the exact same provider order ID without downgrading \`paid\`.
- The order-creation Edge Function now returns only an allowlist of known database error codes. The UI explains reconciliation-pending, paid-order-recovery, plan-conflict and existing-billing states without exposing raw database details.
- Publishing remains fail-closed: only the trusted finalizer reached after provider verification can create the entitlement and publication.

## Razorpay Test Mode webhook configuration

The Razorpay dashboard must be configured by an eligible adult project/merchant administrator. Use the **Test Mode** dashboard, not Live Mode.

Webhook URL:

\`\`\`
https://vctyqqzedytovfsayqae.supabase.co/functions/v1/razorpay-test-order-webhook
\`\`\`

Expected event: \`order.paid\`.

The webhook signing secret configured in the Test Mode dashboard must match the Testing001 Edge Function secret named:

\`\`\`
RAZORPAY_TEST_WEBHOOK_SECRET
\`\`\`

This is distinct from \`RAZORPAY_KEY_SECRET\` and from the Live webhook secret. Do not put any secret value in chat, GitHub, source files, screenshots, or client-side environment variables. The function is configured with \`verify_jwt = false\` because Razorpay sends the webhook without a Supabase user JWT; it independently verifies the raw-body Razorpay HMAC signature before processing.

The generic endpoint \`/functions/v1/razorpay-order-webhook\` is not the Test Mode endpoint and must not be used for this lane.

## Privileged reconciliation handoff

The internal recovery endpoint is:

\`\`\`
https://vctyqqzedytovfsayqae.supabase.co/functions/v1/reconcile-site-test-payment-order
\`\`\`

It is not a customer/browser endpoint. It requires both:
- the Testing001 service-role bearer authorization; and
- the private \`DIMW_TEST_PAYMENT_RECONCILIATION_TOKEN\` header.

The handler also requires \`DIMW_TEST_PAYMENT_LANE_ENABLED=true\`, \`RAZORPAY_MODE=test\`, Test Mode API credentials, and a matching provider order/payment. The endpoint fetches the Razorpay order and captured payments itself, validates the exact receipt/order/amount/currency/payment, then invokes the atomic finalizer. It never trusts a client-supplied payment status or grants access from an unverified event.

Only the adult project administrator should configure or invoke this privileged recovery path. Never ask a user to paste either credential into chat.

## Required verification sequence

1. Confirm Testing001 has the current recovery migration applied and the three Test Mode functions deployed from the same reviewed branch head.
2. Adult administrator privately verifies the Test Mode API key pair, Test Mode webhook URL/event/secret, and reconciliation token configuration.
3. Reconcile the existing paid/verified ledger row by re-fetching its exact Razorpay order and captured payment. Do not create another order or payment for that website.
4. Confirm the existing order is still the same paid order, the entitlement/publication is created atomically, and the public URL loads.
5. On a separate disposable owner and draft, verify opening Checkout, dismissing it, and reopening it reuses the same provider order ID.
6. Test a second independent draft, another authorized owner, and every registered package/version with distinct order IDs per website.
7. Test invalid webhook signatures, duplicate event delivery, failed/pending payments, mismatched amount/currency/order/payment IDs, and webhook retries after transient database errors.
8. Confirm no entitlement or publication is created for any unverified, failed, pending, mismatched, or cross-owner event.

## Evidence boundary

A passing PGlite test validates SQL behavior against a synthetic PostgreSQL-compatible fixture; it is not proof of hosted Testing001 configuration, actual Razorpay webhook delivery, real browser checkout, or production safety. A Vercel Preview marked READY proves the Preview build/deployment only. Record live provider, database, and browser checks separately. Production must remain untouched.


## Verification checkpoint — 28 November 2026 (latest recovery changes)

- Final source SHA at this checkpoint: `d30835de22964a97c7b991d4f22dda7c660f498d`. PR #314 remains open, draft and unmerged. No Production branch/resource was changed.
- Vercel Preview deployment `dpl_HHeYvXJRtPBGAZUvfdhgP8vXj4ik` is **READY** for that exact SHA: https://bringmyweb-1h7ojwd0i-bhavishyacodzs-projects.vercel.app
- Build evidence: Node Site Studio suite **1,085 passed / 0 failed**; the new webhook/reconciliation core tests are included. The Test Mode ledger PGlite test executed the paid-row recovery migration and passed, including same-reference reconciliation, conflicting-reference rejection, no paid-status downgrade, and blocking a second order. Billing Edge Function Deno type-check passed; Vite build and postbuild completed; deployment completed.
- Applied the recovery migration to Testing001 as migration version `20261128120551 / site_test_payment_paid_order_reconciliation`. Read-only verification confirms the reconciliation context now returns the existing `paid/verified` ₹700 order and its provider-order reference. The two `created/pending` orders and one `paid/verified` order remain the only three ledger rows; no new order/payment was created.
- Deployed `create-site-test-payment-order` to Testing001 at version **8**, ACTIVE, JWT verification enabled. The other lane functions remain ACTIVE: `verify-site-test-payment` v8, `razorpay-test-order-webhook` v7 with JWT verification disabled, and `reconcile-site-test-payment-order` v7 with JWT verification enabled.
- Webhook delivery is **still not connected**: recent logs show repeated POST 503 deliveries to the generic `/razorpay-order-webhook` endpoint and only a GET 405 probe to the dedicated `/razorpay-test-order-webhook` endpoint. There is no confirmed POST delivery to the dedicated Test Mode handler. The adult administrator must configure the Test Mode Razorpay webhook URL and `order.paid` event, and privately verify `RAZORPAY_TEST_WEBHOOK_SECRET` matches. The reconciliation endpoint also requires the service-role bearer and private `DIMW_TEST_PAYMENT_RECONCILIATION_TOKEN`; no secret values were accessed or exposed.
- The existing paid order is now discoverable by the reconciliation RPC, but has **not** been provider-reconciled, repaired, or published. No entitlement was manually granted. No new payment was requested or created.
- Remaining live gates: adult-admin Test Mode webhook/secret confirmation; adult-admin privileged reconciliation of the exact existing order; confirm its paid entitlement/publication/public URL; then browser-level dismiss/reopen and disposable multi-account/multi-template checkout checks plus real webhook negative/duplicate delivery tests. The current tests are synthetic/source-level, not proof of a live Razorpay round trip.


## Follow-up audit — 28 November 2026

- PR #314 head is now `1f28563033080753cd9ef34304626cf9e60e40c7`; the commit after the deployed application checkpoint is documentation-only. The application source remains the deployed `d30835de22964a97c7b991d4f22dda7c660f498d` checkpoint.
- Vercel deployment `dpl_HHeYvXJRtPBGAZUvfdhgP8vXj4ik` remains READY for that application SHA. GitHub's two Vercel status contexts on the newer docs-only head report failure with a Vercel team-invite URL; this is a Vercel integration/team association check, distinct from the manually-created READY Preview deployment. Do not call the newer head fully status-green.
- Fresh read-only Testing001 query still returns exactly three payment rows: one `paid/verified` order with webhook `not_received`, and two `created/pending` orders on separate projects. The original ₹700 project is still `draft`, with no billing account or publication row. No payment or order was created during this audit.
- Four relevant Testing001 Edge Functions remain ACTIVE: `create-site-test-payment-order` v8, `verify-site-test-payment` v8, `razorpay-test-order-webhook` v7 (JWT disabled for provider webhook signature verification), and `reconcile-site-test-payment-order` v7.
- Current blocker is unchanged: no safe access to merchant dashboard configuration or privileged reconciliation authorization from this chat. The adult merchant administrator must confirm the Test Mode webhook configuration and privately execute the provider-fetching reconciliation path. Do not send secrets or request another payment.


## Follow-up runtime trace — 28 November 2026, 12:25 UTC

- The latest PR head before this note was `8ae30f29c76ad8bfea8f19dc4756a1d6c233b236`; it remains draft/open/unmerged. The PR compares 541 commits ahead, 0 behind, across 53 files (7,776 additions / 317 deletions) against `integration/main-plus-bravo-20261127`. This is a large integration surface and must not be merged without a separate full diff/base review.
- Vercel deployment `dpl_HHeYvXJRtPBGAZUvfdhgP8vXj4ik` was re-read directly and remains READY for source SHA `d30835de22964a97c7b991d4f22dda7c660f498d`. It is not the later documentation-only PR head.
- Corrected migration-history check: Testing001 has the four relevant migrations recorded as applied: `site_test_payment_lane_multi_owner` (`20261128091203`), `site_test_payment_order_retry_reuse` (`20261128093339`), `site_test_payment_verified_publication` (`20261128101213`), and `repair_verified_paid_test_order_publication` (`20261128101404`), plus `site_test_payment_paid_order_reconciliation` (`20261128120551`). The earlier limited query used a later timestamp cutoff and therefore omitted four already-applied migrations; that earlier interpretation was incomplete.
- A read-only `pg_get_functiondef` inspection confirms Testing001's live `create_site_test_payment_order` function includes same-plan reuse of an existing unpaid provider order, blocks plan changes and uncertain in-flight orders, and blocks a new order when a paid order awaits reconciliation. The live payment finalizer also includes the verified-paid publication-repair path. These definitions match the intended migrations; no SQL was changed in this audit.
- The last 24-hour Edge logs show several POST 503 responses from `create-site-test-payment-order` on deployed function version 6, followed by POST 200 responses on that same older version. They do not include the response JSON, so the exact 503 cause cannot be determined from access logs alone. Current deployed function is v8; there are no later logged checkout requests proving v8 browser behavior. No confirmed POST to the dedicated Test Mode webhook appears; the observed dedicated-endpoint request remains a browser GET 405. The generic webhook continues to receive POST 503s.
- The payment ledger still has exactly three rows: one paid/verified order with webhook `not_received`, and two created/pending orders. All three projects remain drafts in the latest project check; the ₹700 paid project has no billing or publication row. No new payment/order was created.
- The observed 503→200 sequence is consistent with retry/reuse being exercised on the older Edge Function, but it does not prove cancel/reopen succeeds in the current v8 Preview or that a second Razorpay order was not created remotely. Do not ask for another payment. Next safe validation is browser-level cancel/reopen using a disposable eligible draft and confirming the same provider order ID is reused; keep this on hold until the existing paid order is safely reconciled by the adult administrator.


## Independent review of additional Testing001 audit — 28 November 2026, 12:35 UTC

Read-only cross-check of the supplied Claude audit against Testing001 and current branch source. No schema, Auth, Edge Function, Razorpay, or production settings were changed.

### Confirmed
- `private.is_platform_owner_aal2()` is currently just `select private.is_platform_owner()`; it does not check `auth.jwt()->>'aal'`. Existing organizer application review and organizer event access policies rely on this helper. Finance and storage policies use `private.is_platform_owner()` directly.
- `authenticated` has TRUNCATE, TRIGGER, and REFERENCES grants on `platform_finance_entries`, `platform_storage_settings`, and `organizer_event_access`, as well as ordinary DML grants. This requires a carefully scoped privilege review; RLS does not protect against TRUNCATE.
- `organizer_applications` has an INSERT policy `applications_submit_own_autoactivated` whose WITH CHECK requires only `applicant_user_id=auth.uid()` and `status='approved'`. This defeats manual approval if manual approval is the intended policy.
- Supabase security advisor reports leaked-password protection disabled. Performance advisor reports 11 unindexed foreign keys.
- `bhavishya-owner-initial-setup` remains ACTIVE (v9) in Testing001.
- Test Mode Edge Functions are still explicitly Test-only: the create-order function requires `DIMW_TEST_PAYMENT_LANE_ENABLED=true`, `RAZORPAY_MODE=test`, and an `rzp_test_` key; generic publishing-order code also rejects non-test mode. Live-mode support is a separate pre-launch project, not a Preview defect.
- Current Testing001 Edge Function list confirms `razorpay-order-webhook` v10 and `razorpay-test-order-webhook` v7 are both ACTIVE with JWT verification disabled. Source inspection confirms generic handler calls `complete_site_publishing_order_from_webhook`, while the dedicated test handler calls `complete_site_test_payment_from_webhook` and reads `RAZORPAY_TEST_WEBHOOK_SECRET`.
- Read-only RPC privilege check confirms core Test Mode mutation/finalization RPCs are not executable by anon/authenticated; `create_site_test_payment_order` is authenticated by design and derives owner from `auth.uid()`. Two read-only owner-scoped reporting/context RPCs (`get_my_site_test_payment_transactions`, `get_site_test_payment_checkout_context`) are executable by authenticated and are SECURITY DEFINER; their bodies enforce ownership. Therefore the blanket statement that every payment RPC is server-only is inaccurate, although the privileged mutation/finalization functions are restricted.
- Supabase Edge logs show repeated POST 503 deliveries to the generic `razorpay-order-webhook`, including an application log `razorpay_order_webhook_finalize_failed { code: P0002 }`. The generic source indeed finalizes against the legacy publishing-order RPC, so a Test Mode order in `site_test_payment_orders` is not found there. Newer access logs also include a POST 401 to that generic endpoint. A GET 405 to the dedicated test endpoint is only a method probe, not a webhook delivery. Dashboard destination and secret configuration remain unverified from this chat.
- Test Mode lane settings still contain a fixture project/owner pair, but the live `create_site_test_payment_order` function does not enforce that fixture pair. It enforces authenticated ownership, draft status, and registered package/version/schema. Given the project requirement to support eligible drafts across authorized accounts and registered templates, this is intentional multi-owner behavior; the fixture fields are now stale/misleading configuration, not proof of unauthorized cross-account access.

### Findings requiring qualification or further evidence
- Two `created` Test Mode rows exist, but the current RPC deliberately reuses an existing created provider order for the same plan and blocks plan changes. Automatically expiring a local row is unsafe: the underlying Razorpay order may remain payable. Do not add a cron that marks created orders expired unless the provider order is independently confirmed closed/expired and the transition is atomic. Safer recovery is provider reconciliation or an explicit provider-side cancellation confirmed by an authorized adult merchant admin.
- The supplied report's 22 `legacy_review` / 19 published site counts, nine expired trial rows, 31 unconfirmed tax rows, and exact five billing flags were not independently re-queried in this follow-up; keep them as supplied audit claims, not newly verified facts.
- Generic webhook should not be changed to blindly return 200 for every unknown order. That would acknowledge and potentially discard a legitimate payment if the event is misrouted. First correct the Test Mode dashboard destination to the dedicated test endpoint and confirm its signature secret; then consider an explicit, logged, idempotent acknowledgement policy for signed unknown events with adult merchant approval.
- Live-mode support and production CORS must remain disabled until a separately reviewed production release. Do not mix live keys/origins into Testing001.
- Removing the one-time owner setup function and enabling leaked-password protection require a planned admin change window and validation of setup dependencies / Auth behavior. Do not delete or change these remotely in this audit.

### Recommended remediation order
1. Adult project administrator: correct Razorpay Test Mode webhook destination to `https://vctyqqzedytovfsayqae.supabase.co/functions/v1/razorpay-test-order-webhook`, configure `order.paid`, and verify its secret privately matches `RAZORPAY_TEST_WEBHOOK_SECRET`. Never share the secret in chat.
2. In a reviewed migration on the work branch: implement a real AAL2 predicate; update every privileged policy/function that is meant to require MFA; remove unnecessary table-level TRUNCATE/TRIGGER/REFERENCES grants and review remaining DML grants.
3. Replace self-approved organizer application INSERT with a pending-only submission path and an owner-only review transition.
4. Enable leaked-password protection through the authorized Auth admin workflow after user-impact review.
5. Review stale owner setup function dependencies before removal; inspect billing legacy/trial/tax rows separately before any data migration.
6. Keep created Test Mode orders non-expiring until provider state is confirmed. Test same-plan reopen/reuse and plan-change conflict on a disposable draft without initiating another payment.
7. Add a separate, gated live-mode design/release plan; do not enable live mode in Testing001.

Production remains untouched. Existing ₹700 paid/verified Test Mode order remains blocked pending provider reconciliation; do not create another payment.


## Exact authorization dependency trace — 28 November 2026

A second read-only PostgreSQL pass enumerated every RLS policy expression that calls either platform-owner helper, plus the organizer-application INSERT policy and the three affected table grants. This was a dependency inventory only; no database changes were made.

### AAL2 helper consumers

The current `private.is_platform_owner_aal2()` body is still only a wrapper around `private.is_platform_owner()`. Policies directly depending on the AAL2 helper are:

- `profiles.profiles_read_self_or_owner`
- `events.events_create_for_approved_organizer_or_owner`
- `events.events_read_published_or_owner_or_organizer`
- `events.events_update_own_or_owner`
- `audit_logs.audit_logs_read_owner_only`
- `audit_logs.audit_logs_insert_owner_only`
- `consultation_requests.consultation_requests_owner_read`
- `consultation_requests.consultation_requests_owner_update`
- `organizer_applications.applications_read_applicant_or_owner`
- `organizer_applications.applications_review_owner_only`
- `organizer_event_access.organizer_event_access_insert_owner`
- `organizer_event_access.organizer_event_access_select`
- `organizer_event_access.organizer_event_access_update_owner`
- `organizer_event_access.organizer_event_access_delete_owner`
- `organizers.organizers_create_owner_only`
- `organizers.organizers_read_own_or_owner`
- `organizers.organizers_update_own_profile`

### Non-AAL2 owner-helper consumers

The following policies call `private.is_platform_owner()` directly and therefore do not inherit MFA enforcement from the AAL2 helper:

- `platform_finance_entries`: owner SELECT, INSERT, UPDATE, DELETE
- `platform_storage_settings`: owner SELECT and UPDATE
- `events.events_delete_own_or_owner`
- Organizer-facing exclusion checks on `registrations`, `payment_evidence`, and Storage `objects` (these use `NOT is_platform_owner()` to keep platform owners out of organizer-only reads; do not mechanically replace these expressions with AAL2 logic).

This distinction matters: correcting the AAL2 helper alone will not secure finance/storage owner operations. Those policies need an explicit product decision and a separately reviewed change to use AAL2 if MFA is required for those actions. The organizer exclusion predicates must remain semantically distinct.

### Grants and application submission

- Live Testing001 catalog inspection confirms `authenticated` has `TRUNCATE`, `TRIGGER`, and `REFERENCES` on each of `platform_finance_entries`, `platform_storage_settings`, and `organizer_event_access`. The exact three privileges can be revoked independently; retain DML only where an explicit policy/application use case requires it.
- The INSERT policy `applications_submit_own_autoactivated` currently checks only `applicant_user_id = auth.uid()` and `status = 'approved'`. A pending-only policy must be designed alongside the application creation workflow and the owner review transition, not changed in isolation.

### PR state rechecked

PR #314 is still draft, open, and unmerged. Current head is `4f7214b8dcecd64e0851c06d7dfce08e70406192`; comparison metadata reports 545 commits ahead, 0 behind, 53 changed files, and GitHub currently reports `mergeable=false`. This is not a merge-ready security patch. No merge, deployment, migration, Auth setting, Edge Function, or Razorpay setting was changed during this pass.

### Safe next implementation boundary

Before writing a hardening migration, review the complete creation history and intended access contract for the finance, storage-settings, event-access, event-delete, and organizer-application policies. Then add SQL contract tests for:
1. owner with `aal1` is denied each action explicitly designated AAL2;
2. owner with `aal2` is allowed those actions;
3. non-owner remains denied;
4. organizer-only exclusion behavior remains unchanged;
5. authenticated cannot TRUNCATE, create triggers, or add references on the three tables;
6. an applicant can submit only a pending application and cannot self-approve; an authenticated platform owner can review it under the documented password-only owner model.

Do not apply this migration to Testing001 until the policy contract and tests have been reviewed by the project administrator. Production remains out of scope.


## Organizer auto-activation trigger discovery — 28 November 2026

A further read-only Testing001 inspection found an important dependency that changes the remediation plan. The organizer application INSERT policy is not the only auto-approval mechanism.

- `public.organizer_applications` has a BEFORE INSERT trigger named `organizer_applications_auto_activate`.
- It calls `public.auto_activate_organizer_application()`, a SECURITY DEFINER trigger function.
- That function unconditionally overwrites each inserted row's status to `approved`, clears review metadata, writes an auto-activation decision note, and inserts or activates an approved organizer workspace.
- The function comment says organizer approval is temporarily disabled.

Therefore, simply changing `applications_submit_own_autoactivated` to require `status='pending'` would not restore manual approval: the BEFORE INSERT trigger would still rewrite the row to approved and provision the organizer. This is a critical implementation dependency.

### Corrected application remediation boundary

Do not change the INSERT policy alone. If the product owner confirms manual approval should now be active, a reviewed migration must be atomic and cover all of the following:

1. Drop or replace `organizer_applications_auto_activate` and retire or safely redefine `auto_activate_organizer_application()` after checking all trigger/function dependencies.
2. Replace the self-approved INSERT policy with an applicant-owned pending-only policy.
3. Preserve `review_organizer_application(...)` as the owner review path; it checks the trusted owner-role helper, active-account state, and pending status, then performs organizer provisioning plus audit logging transactionally. The helper's AAL2 suffix is historical: the selected owner model is password-only and does not enforce MFA.
4. Add regression tests proving applicant INSERT cannot produce an approved application or organizer workspace, and that only an authenticated platform owner can approve/reject a pending application under the documented password-only owner model.
5. Verify existing approved applications and organizer workspaces are not downgraded or modified.

The live trigger comment indicates auto-activation may be an intentional temporary product decision. No change should be made until the project owner confirms that the temporary auto-approval period has ended. This discovery was read-only; no trigger, function, policy, or data was changed.



## Correction: owner login is intentionally password-only — 28 November 2026

The proposed branch-only AAL2 migration and its test were withdrawn before application. The checked-in migration `20261125192728_restore_password_only_owner_login.sql` explicitly restores the chosen password-only owner model and documents that `private.is_platform_owner_aal2()` is a legacy compatibility name, not an MFA/AAL2 check. Testing001's migration history includes this later migration.

Do not change the helper to require JWT `aal2` without explicit product approval and a complete authentication UX/security review. Existing policies and review RPCs that call the helper currently enforce trusted owner-role identity (and their separate active-account checks), not MFA. Older notes describing this path as AAL2-gated are inaccurate and must be read with this correction.

The separately observed excess `TRUNCATE`, `TRIGGER`, and `REFERENCES` grants on three tables remain a read-only finding. No privilege-revocation migration has been retained or applied; first review actual application dependencies and prepare/test a narrowly scoped least-privilege change through the normal Supabase migration workflow.

The withdrawn proposal files were deleted from the feature branch. No Testing001 or Production schema, Auth setting, deployment, payment, or data was changed.



## Testing001 SECURITY DEFINER RPC review — 28 November 2026

Read-only review of the 14 functions named by Supabase Security Advisor finding `authenticated_security_definer_function_executable` (observed 2026-11-28 12:55 UTC). This is the advisor's public-schema RPC set, not a count of all SECURITY DEFINER functions in the database.

### Common controls verified

- All 14 functions have `search_path = ''`.
- None is executable by `anon`; all are explicitly executable by `authenticated`.
- No blanket grant revocation or SECURITY INVOKER conversion is appropriate: several functions intentionally access private tables and perform owner-scoped operations.

### Function-by-function assessment

| Function | Authorization observed | Assessment |
|---|---|---|
| `admin_list_site_entitlement_monitor` | `auth.uid()` + `private.is_bhavishya_platform_owner()` | Owner-only admin read; helper also checks active account |
| `admin_send_site_expiry_reminder` | Same owner/active-account guard; inserts a notification for the selected project owner | Owner-only admin action; no direct email send in this function |
| `create_site_publishing_order` | Authenticated user, active-account-for-write check, project owner row lock, request/plan idempotency | Owner-scoped write with account-state guard |
| `create_site_test_payment_order` | Authenticated user, Test Mode lane enabled, project owner + draft check, registered template, billing/publication history guard, one unresolved order and paid-order reconciliation guard | **Review gap:** unlike the generic publishing-order function, it does not call `private.is_active_account_for_write()` or `private.is_active_account()`. A still-valid JWT for a suspended/deletion-pending account may reach this Test Mode order-intent RPC. Add a server-side active-account write guard and regression test in a new migration created through the normal Supabase CLI workflow. Not changed in Testing001. |
| `get_my_site_entitlement_notifications` | Authenticated user; filters notifications by `owner_user_id = auth.uid()`; limit 1–100 | Owner-scoped read |
| `get_my_site_test_payment_transactions` | Authenticated user; verifies project ownership and filters ledger by owner/project | Owner-scoped read |
| `get_site_publishing_order_checkout_context` | Authenticated user; order ID plus `owner_user_id = auth.uid()`, only created/paid rows with provider ID | Owner-scoped read |
| `get_site_test_payment_checkout_context` | Same owner/order filter for Test Mode orders | Owner-scoped read |
| `mark_my_site_entitlement_notification_read` | Updates only unread notification where `owner_user_id = auth.uid()` | Owner-scoped write |
| `provision_business_starter_draft` | Authenticated active account, non-owner, organizer profile, strict payload allowlist/size/field validation, idempotent request slug; verifies trusted definer owner | Constrained organizer self-service provisioning |
| `provision_organizer_template_draft` | Same active-account/organizer/allowlist/idempotency checks; only `esports-001` template | Constrained organizer self-service provisioning |
| `review_event_publication` | Owner helper + active-account check; only pending-review events; audit log | Owner-only review action under the documented password-only owner model |
| `review_organizer_application` | Owner helper + active-account check; only pending applications; transactional organizer creation and audit log | Owner-only review action; actual application auto-activation trigger remains a separate product behavior |
| `review_registration_payment` | Authenticated non-platform-owner; `is_organizer_owner` (which checks active account) + approved workspace ownership; evidence and no-downgrade checks; audit log | Organizer-owned payment review, not platform-owner action |

### Related RLS-without-policy advisor finding

A separate advisor warning reports 14 RLS-enabled tables without policies. Catalog inspection confirms no direct `SELECT` or `INSERT` privilege for `anon` or `authenticated` on any of these tables:

- Private schema (11): account deletion jobs, business enquiry rate limits, Razorpay webhook events, site billing agreements, site enquiry rate limits, site entitlement notifications, site form rate limits, site publishing orders, Test Mode lane settings, Test Mode orders, and Test Mode webhook events. Their table ACLs are owner-only.
- Public schema (3): demo request limits, demo sites, and demo submissions. Their table ACLs are postgres/service-role only.

These 14 warnings are currently consistent with deliberately non-client-accessible tables; do not add permissive RLS policies merely to silence the advisor. Confirm the intended service/function access model if future code grants direct client table privileges.

### Outcome

- No evidence from these 14 findings justifies blanket revocation of authenticated EXECUTE.
- One concrete candidate gap is recorded: missing active-account write guard in `create_site_test_payment_order`.
- No Testing001 SQL, grants, Auth configuration, payment state, Edge Function, or Production resource was changed during this review.
- Supabase advisor snapshot and catalog review are read-only. The review does not replace real authenticated-session integration tests.


## Testing001 table-privilege dependency review — 28 November 2026

Read-only dependency review of `platform_finance_entries`, `platform_storage_settings`, and `organizer_event_access`.

### Confirmed

- RLS is enabled on all three tables.
- Existing authenticated DML privileges (SELECT/INSERT/UPDATE/DELETE) correspond to owner-only RLS policies and must be preserved for current direct application paths.
- `organizer_event_access` has owner-only INSERT/UPDATE/DELETE policies and a SELECT policy for platform owners or the matching `user_id = auth.uid()`. The user/event/grantor foreign keys and user/event indexes support the access panel.
- Finance entries have platform-owner-only SELECT/INSERT/UPDATE/DELETE policies. INSERT and UPDATE additionally bind `recorded_by` to `auth.uid()`.
- Storage settings have platform-owner-only SELECT/UPDATE policies; UPDATE binds `updated_by` to `auth.uid()`.
- None of the three tables has a user-defined trigger or dependent view.
- No foreign key in another table references any of these three tables. Their own foreign keys reference organizers, profiles, events, and auth users.
- `authenticated` currently has TRUNCATE, TRIGGER, and REFERENCES on all three. These are not required by the current policies or observed schema dependencies. TRUNCATE bypasses RLS, so this is the highest-risk excess grant.
- `service_role` also has broad table privileges; this is a separate trusted-server role and was not changed.

### Safe proposed boundary

Revoke only `TRUNCATE`, `TRIGGER`, and `REFERENCES` from `authenticated`; preserve SELECT/INSERT/UPDATE/DELETE. A rollback-only local validation proposal has been added:

- `supabase/validation/platform_table_ddl_privilege_review_proposal.sql`

The file performs the proposed revokes inside a transaction, asserts the three privileges are absent and all four DML privileges remain, then rolls back. It is **not a migration** and has not been executed. Because a local Supabase CLI/repository environment is not available in this session, no migration was generated with `supabase migration new`, and no Testing001 grant was changed.

### Separate Test Mode account-state gap

The function-by-function review found `public.create_site_test_payment_order` does not call `private.is_active_account_for_write()`, unlike `public.create_site_publishing_order`. This is a concrete candidate gap for suspended/deletion-pending accounts with an unexpired JWT. Add the same account-state guard and an integration regression test in a new migration after local CLI setup; do not patch an already-applied migration in place.

No Testing001 or Production privileges, data, Auth settings, payment state, or deployment were changed.


## Testing001 unindexed foreign-key review — 28 November 2026

Supabase Performance Advisor reports 11 foreign keys without a covering index (observed 2026-11-28 13:04 UTC). Catalog checks confirmed no matching left-prefix index for any of the 11 constraints.

### Eight useful candidate indexes

A rollback-only validation proposal was added at `supabase/validation/unindexed_foreign_key_review_proposal.sql`. It creates and verifies these eight candidate indexes inside a transaction, then rolls back:

1. `private.site_customer_reviews(moderated_by)`
2. `private.site_customer_reviews(owner_user_id)`
3. `private.site_customer_support_internal_notes(author_user_id)`
4. `private.site_customer_support_ticket_events(actor_user_id)`
5. `private.site_test_payment_orders(project_id)`
6. `private.site_test_payment_webhook_events(order_id)`
7. `public.platform_finance_entries(organizer_id)`
8. `public.platform_finance_entries(recorded_by)`

### Three low-value singleton-table cases

- `private.site_test_payment_lane_settings.fixture_owner_user_id`
- `private.site_test_payment_lane_settings.fixture_project_id`
- `public.platform_storage_settings.updated_by`

The first table currently has one row and its fixture fields are legacy configuration; the storage settings table also has one row. These indexes would add write/storage overhead for negligible current benefit. Reconsider if either table stops being singleton or the fixture model is reactivated.

Current observed row counts: reviews 0, support notes 0, support events 0, lane settings 1, Test Mode orders 3, Test Mode webhook events 0, finance entries 0, storage settings 1. Counts are a point-in-time snapshot, not a guarantee about future growth.

The advisor also reports 32 unused indexes. Do not remove them based on this short-lived Preview workload; index usage statistics may not reflect a representative production workload.

No index proposal has been executed. The file is validation-only, not a migration. No Testing001 or Production schema was changed.


## Preview and PR status checkpoint — 28 November 2026 18:24 IST

- Latest confirmed Vercel Preview deployment for this branch remains READY: `dpl_HHeYvXJRtPBGAZUvfdhgP8vXj4ik`, source SHA `d30835de22964a97c7b991d4f22dda7c660f498d`, URL `https://bringmyweb-1h7ojwd0i-bhavishyacodzs-projects.vercel.app`.
- This deployment predates the latest docs-only commits and is not evidence that PR head `1d87c1069300267be90b191119a30c52937d1720` was built.
- GitHub commit statuses for the latest head report both Vercel contexts failed with the target `upgradeToPro=build-rate-limit`. This is a build-rate-limit gate, not a reported source compilation/test failure. No fresh deployment was created.
- PR #314 remains draft/open/unmerged. Latest head at checkpoint: `1d87c1069300267be90b191119a30c52937d1720`; comparison against `integration/main-plus-bravo-20261127`: 570 commits ahead, 0 behind, 55 changed files, 8,182 additions / 317 deletions.
- GitHub PR REST currently reports `mergeable=true` but `mergeable_state=unstable`; the compact PR connector returned `mergeable=false`. Treat merge readiness as unresolved while required Vercel checks fail and the comparison remains unusually large. Do not merge.
- No production deployment or production resource was changed.



## Claude payment audit cross-check and active-account fix — 28 November 2026

The supplied Claude audit was checked against the current feature branch source. It appears to describe an earlier checkout state and conflates the generic/live publishing path with the isolated Test Mode path.

### Corrections verified in current branch source

1. **Checkout UI exists for Test Mode.** `SiteStudioWorkspace.jsx` loads Razorpay Checkout JS, calls `create-site-test-payment-order`, opens Checkout with the server-returned Test Mode order, calls `verify-site-test-payment` from the callback, and returns to My Sites only when the server confirms `published: true`. The plan button is disabled unless build-time `VITE_SITE_TEST_PAYMENT_LANE_ENABLED=true`. This is source verification, not proof that the currently deployed Preview has the flag or that browser checkout has passed end-to-end QA.
2. **Two order paths were conflated.** The generic `site_studio_one_time_orders_proposal.sql` / `create-site-publishing-order` path remains separately gated and is not the UI's current Test Mode order path. Test Mode has its own private ledger, migrations, order RPC, verifier, dedicated webhook, and reconciliation function. Do not describe the Test Mode ledger as existing only in the generic proposal.
3. **Live mode is intentionally blocked.** The generic publishing Edge Function remains fail-closed behind approval gates. Do not remove those gates or enable live mode from this Preview task.
4. **CORS description was incomplete.** `site-publishing-cors.js` permits two explicit Render Preview origins plus a constrained Vercel Preview hostname pattern. Production origins are intentionally not included. Do not replace this with a wildcard or assume a production domain is allowed.
5. **Legacy subscription code remains isolated.** `billing-subscription-preflight` is read-only/fail-closed and `razorpay-webhook` is the legacy subscription event path. `RAZORPAY_PLAN_ID_TEST` belongs to that legacy preflight. Do not delete the legacy functions or subscription columns until existing records, webhook history, and dependencies have a separate migration/compatibility review. New customer plans remain one-time, no-auto-renewal.
6. **Refund/dispute lifecycle is not implemented in the Test Mode order webhook.** The dedicated Test Mode handler currently accepts signed `order.paid` events. Refund/reversal/dispute events and access-revocation policy remain launch blockers for a future real-money product; no automatic entitlement revocation has been added here.
7. **Reconciliation exists but is not scheduled.** `reconcile-site-test-payment-order` is an internal, service-role + private-token protected endpoint. No cron/automatic caller was found in the reviewed source. The existing ₹700 Test Mode order must not be paid again; adult merchant/project administration is required for provider dashboard routing and privileged reconciliation.
8. **Auto-capture is not proven by source.** The verifier accepts only captured payments and returns pending for non-captured states. There is no capture call in the reviewed Test Mode order path. An adult merchant administrator must verify the Test Mode capture setting privately; do not assume it is enabled.
9. **Receipts/tax/email remain incomplete.** Internal order receipts and billing records are not a substitute for a reviewed GST invoice/tax receipt or payment-success email. Tax/legal/merchant readiness must be reviewed separately before any live launch.
10. **Pricing duplication is fail-closed but remains a maintenance risk.** The shared JS plan catalog, SQL checks, and RPC amount/duration mapping must stay aligned. Existing mismatch checks stop checkout rather than accepting a browser-supplied amount; add/retain source contract tests when plans change.

### Active-account guard added

- New migration: `supabase/migrations/20261128201500_site_test_payment_active_account_guard.sql`.
- Replaces `public.create_site_test_payment_order(uuid,text,uuid)` with the existing serialized `private.is_active_account_for_write()` check, returning `account_unavailable` for inactive/deletion-pending accounts.
- Edge Function now allowlists this safe error and maps it to HTTP 403.
- Workspace now shows a clear account-unavailable message rather than a raw database code.
- `tests/site-studio/test-mode-payment-ledger-pglite.test.ts` simulates an inactive account and asserts order creation is rejected.
- `tests/site-studio/test-mode-publish-flow-contract.test.js` asserts the migration, Edge Function response mapping, and UI handling.

### Validation/deployment status

- These new tests and migration have **not** been executed. No local Supabase CLI/Docker runtime is available in this session. The rollback-only validation SQL files are not migrations and must be run only against a disposable local database.
- Do not apply this migration to Testing001 until the PGlite/pgTAP suite passes and the full migration diff is reviewed. Production remains untouched.
- Vercel team plan is Hobby. Latest PR-head checks currently fail with Vercel target URLs containing `upgradeToPro=build-rate-limit`. No deployment was attempted after this discovery.
- The latest confirmed READY Preview is still source SHA `d30835de22964a97c7b991d4f22dda7c660f498d`, which predates the active-account patch.
- Earlier Vercel build logs show an older source-test assertion failure in the publish-flow contract; a subsequent commit `9f80b7f` passed and produced READY deployment. That historical code failure is distinct from the current plan-level build-rate-limit status.

No Testing001 database, Auth, Edge Function, Razorpay dashboard, payment, or Production resource was changed during this checkpoint.


## Latest continuation checkpoint — 28 November 2026 20:28 IST

- Added focused npm command `npm run test:payment-validation`, combining payment Edge Function Deno type-check, PGlite ledger tests, Razorpay core tests, and publish-flow contract tests.
- Added `docs/LOCAL-SUPABASE-PAYMENT-VALIDATION.md` with isolated local Supabase/Docker workflow and rollback-only proposal execution steps. It explicitly forbids remote push/link commands.
- Current Testing001 was rechecked read-only: `private.is_active_account_for_write()` exists, but the deployed `create_site_test_payment_order(uuid,text,uuid)` function does not yet call it. Latest relevant applied migration is `20261128120551`; the new `20261128201500` migration is not applied.
- The existing ₹700 Test Mode order remains `paid/verified`, webhook `not_received`; its project remains `draft`, with no billing account and no publication. No payment was repeated and no entitlement was granted.
- The PGlite test and source contract now cover inactive-account rejection, but **neither has been executed in this session**. The local Supabase CLI/Docker/Postgres runtime is unavailable here.
- Latest PR #314 head: `7695b81c3d7e8d2e00c7446506a90252104a808a`; 581 commits ahead, 0 behind, 57 changed files, 8,517 additions / 317 deletions; draft/open/unmerged, mergeable=false.
- Both current Vercel status checks fail with `upgradeToPro=build-rate-limit`. Team plan is Hobby. Latest READY Preview remains `d30835de22964a97c7b991d4f22dda7c660f498d`, before the new guard. No deployment was attempted.
- Reconciliation remains an adult merchant/project administrator action. They must privately correct the Test Mode webhook destination and execute the authorized reconciliation flow; do not pay again or share secrets in chat.
- No Testing001 mutation, Razorpay dashboard change, payment action, or Production change occurred.
