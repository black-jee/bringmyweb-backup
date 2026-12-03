# Site Studio Production release package review

**Status:** source-only readiness inventory; not an executable migration bundle.  
**Reviewed branch:** `feat/public-template-gallery` at `0710bc3f3a83904f11c8436cb1049c63780280c1`.  
**Production project:** `bringmyweb-production` (`gttcbcmwibafbvkebhhh`).  
**Testing project:** Testing001 (`vctyqqzedytovfsayqae`).  
**Scope:** documentation and source inspection only. No hosted database, Storage, Auth, Edge Function, secret, release flag, or deployment was changed.

## Executive decision

**Do not install or activate the publishing package yet.** The repository has working source for parts of the payment flow, but the account-wide trial claim, first-publication integration, publish-RPC entitlement guard, public entitlement enforcement, and private asset delivery are still stored as proposals under `supabase/validation/`. The public asset proxy is hard-disabled, and public asset delivery still lacks a distributed abuse-control design.

The timestamped payment migrations listed below are repository source. Their presence in Git is not evidence that they are installed in Production. Confirm each migration against the Production migration ledger and actual schema before proposing any installation.

## 1. Repository components: keep these categories separate

### A. Timestamped migration source — inspect and reconcile against Production

Billing foundation and lifecycle:
- `20261124091448_site_studio_billing_trial_foundation.sql`
- `20261124091631_site_studio_billing_owner_list_rpc.sql`
- `20261124092716_site_billing_razorpay_webhook_ledger.sql`
- `20261124093931_expire_site_billing_grace_periods.sql`
- `20261124094756_schedule_site_billing_grace_expiry.sql`
- `20261124102548_site_billing_agreement_audit_foundation.sql`
- `20261124102615_site_billing_agreement_immutable.sql`
- `20261124121500_preserve_expired_billing_grace_state.sql`
- `20261126104738_site_studio_entitlement_lifecycle.sql`
- `20261126105145_site_studio_entitlement_expiry_idempotency.sql`
- `20261126110925_harden_entitlement_admin_access.sql`

Test-payment and publication source:
- `20261128115000_site_test_payment_paid_order_reconciliation.sql`
- `20261128123000_site_test_payment_lane_multi_owner.sql`
- `20261128160000_site_test_payment_order_retry_reuse.sql`
- `20261128170000_site_test_payment_verified_publication.sql`
- `20261128180000_repair_verified_paid_test_order_publication.sql`
- `20261128201500_site_test_payment_active_account_guard.sql`

These must not be blindly replayed. Build a per-file matrix of Production ledger presence, exact source-body match, referenced objects/functions, grants, and actual schema effects. In particular, preserve the existing expiry worker contract from `20261126105145_site_studio_entitlement_expiry_idempotency.sql`; a proposal must not replace its function with an incompatible return type or break its scheduled caller.

### B. Proposal-only SQL — not approved for installation

- `supabase/validation/site_studio_account_trial_claim_proposal.sql`
  - Private, owner-keyed unique claim; one immutable 24-hour claim bound to one project.
  - Depends on the existing active-account write guard and billing foundation.
  - Includes the owner-scoped read-only entitlement status routine.
- `supabase/validation/site_studio_selected_site_trial_publication_integration_proposal.sql`
  - Connects first publication to the immutable account claim and billing row.
  - Handles initial publication and false-to-true transitions; must not reset a trial on later updates.
- `supabase/validation/site_studio_publish_rpc_entitlement_guard_proposal.sql`
  - Guards republish/resume in the private publish implementation.
  - Must be reconciled with the exact deployed function signature/body before any replacement.
- `supabase/validation/site_studio_public_entitlement_enforcement_proposal.sql`
  - Adds a disabled-by-default public entitlement predicate and public read/submission guards.
  - Preserves legacy-review access pending an explicit reconciliation/grandfathering decision.
  - Must not be activated before every public route and asset path is covered.
- `supabase/validation/site_studio_private_asset_delivery_proposal.sql`
  - Proposal for private object storage and secure asset delivery.
  - Must be reconciled with the live bucket name and all current frontend URL paths before use.

Proposal tests under `supabase/tests/site_studio/` and `tests/site-studio/` are source evidence only until executed against a disposable PostgreSQL/Supabase environment. No test result is implied by this document.

## 2. Required release sequence

### Gate 0 — Production snapshot and identity
1. Take and retain a fresh Production pre-installation snapshot.
2. Read the Production migration ledger and inspect actual schema, functions, triggers, grants, RLS policies, Auth configuration, Storage buckets/objects, Edge Function inventory, and scheduled jobs.
3. Confirm the Production project reference is `gttcbcmwibafbvkebhhh`; never substitute Testing001.
4. Record existing owner, billing, publication, and payment rows without changing them.
5. Produce a per-migration comparison: exact match, applied-but-source-missing, repo-only, or same-version/different-body. Stop on unexplained drift.

### Gate 1 — Reconciliation policy
1. Identify existing billing/publication rows that do not fit the new one-trial-per-account policy.
2. Decide explicitly which legacy customers/sites are grandfathered and how malformed or duplicate trial rows are handled.
3. Do not mass-grant trials, delete payment history, reset accounts, or automatically unpublish legacy sites.
4. Confirm account deletion and active-account write guards remain compatible with all new functions.

### Gate 2 — Database package review on disposable PostgreSQL
1. Build an ordered, dependency-complete migration candidate from the timestamped source and the proposal SQL.
2. Reconcile the trial claim, publication trigger, publish RPC, public entitlement predicate, and expiry worker as one coherent contract.
3. Verify exact function signatures, trigger timing, lock order, idempotency, RLS, grants/revokes, and transaction boundaries.
4. Run SQL tests and real multi-session concurrency tests on a disposable database only.
5. Verify trial claim races for two different projects under one owner: exactly one project wins; retries for that project do not extend the 24-hour window.
6. Verify a second site, expired trial, paused site, and unpaid resume are denied while a separately paid site remains isolated.

### Gate 3 — Public delivery and asset security
1. Keep public entitlement enforcement disabled until all public page, version, form, enquiry, review, and asset routes consult the same entitlement decision.
2. Resolve the current bucket-name mismatch: the editor currently references `site-studio-assets`, while one architecture contract describes `site-assets`.
3. Keep draft assets private; public delivery must expose only assets referenced by the currently published version.
4. Validate authenticated owner preview URL signing/refresh and public proxy delivery together.
5. Design and verify a shared/distributed rate limiter, trusted client-IP source, per-IP and per-project quotas, global egress ceiling, monitoring, alerting, and safe failure behavior. Do not use process-local counters or trust arbitrary forwarding headers.
6. Keep the current `site-public-asset` release gate closed until these checks pass.

### Gate 4 — Test payment lane
1. Confirm Razorpay remains in Test Mode and that order creation, provider capture verification, webhook signature verification, replay/idempotency, reconciliation, and atomic publication all use the same order ledger.
2. Confirm the required secrets and release flags by name and expected owner; do not print or copy secret values into Git or this document.
3. Test duplicate webhook delivery, delayed webhook, client return before webhook, captured-but-unreconciled order, failed/cancelled payment, and retry after reconciliation.
4. Ensure no entitlement is granted on order creation alone. Only a server-verified captured payment for the selected project may create the paid entitlement.
5. Keep real payment collection and Production checkout disabled until the authorized merchant representative, legal/business details, and explicit release approvals are confirmed.

### Gate 5 — Auth, Storage, Edge Functions, application
1. Configure Production Auth redirects and email delivery only after the Production origin is finalized.
2. Configure private Storage policies and asset delivery as a single coordinated release; do not change bucket visibility independently.
3. Deploy only the reviewed Edge Functions, with required secrets present and least-privilege access.
4. Connect the app to the new Production project only after the schema and function contract are installed and independently verified.
5. Run browser end-to-end tests for public visitor, new signup/email confirmation, existing login, owner isolation, create/edit/save, upload/preview, trial publication/expiry, paid publication, republish, and account deletion.
6. Enable customer-facing Production access only after the release gates pass.

## 3. Current known blockers

- Trial claim and first-publication integration are proposal-only.
- The publish RPC entitlement guard is proposal-only.
- Public entitlement/expiry enforcement is proposal-only and depends on legacy-row reconciliation.
- Private asset delivery is proposal-only; the public proxy remains hard-disabled.
- The storage bucket naming contract is inconsistent across source/docs.
- The public asset proxy lacks a distributed rate limiter, quotas, egress ceiling, and alerting pipeline.
- Payment Edge Functions and timestamped migrations require Production ledger/schema reconciliation; source presence is not deployment proof.
- Existing Test Mode webhook history previously showed delivery failures; the webhook secret/configuration and end-to-end reconciliation must be independently verified before enabling checkout.
- A successful code review or source-contract test does not establish successful live publication.

## 4. Explicit non-actions

This review did not:
- execute SQL or migrations on Production or Testing001;
- alter Auth users, email/SMTP settings, Storage buckets or objects;
- deploy or invoke Edge Functions;
- set secrets, environment variables, feature flags, cron jobs, or webhook settings;
- run CI, Actions, builds, browser tests, or payment tests;
- enable public publishing, trial activation, or checkout;
- merge or deploy the application.

## 5. Approval checkpoint

Before any hosted change, present a separate approval packet containing:
1. the exact ordered SQL files and full contents;
2. the Production pre-installation snapshot identifier;
3. the migration-ledger/schema-diff report;
4. the legacy billing/publication reconciliation plan;
5. the exact functions, triggers, policies, grants, buckets, and scheduled jobs affected;
6. rollback/restore steps and the independent verification queries;
7. a clear list of actions that remain disabled after installation.

**No SQL in this document is approved for execution.** Production installation, secret changes, Edge Function deployment, release-flag activation, and customer-facing launch each require their own explicit approval.


## 6. Additional source-level compatibility findings (not runtime-verified)

The following are code-review findings from reading the proposal and timestamped migration bodies. They are blockers for consolidation, not claims that a live Production defect has been observed.

### A. Paid Test Mode finalizer versus first-publication trigger

The proposed first-publication trigger requires every INSERT to satisfy:
- `new.owner_user_id = auth.uid()`;
- the referenced project belongs to that owner; and
- the referenced version belongs to that owner and project.

The timestamped Test Mode payment finalizer `complete_site_test_payment_order(text, text, integer, text)` is explicitly service-role-only and itself inserts a published row into `public.site_publications`. When the trigger is attached, that trusted server-side insert must also pass the trigger's owner-identity check. A service-role request may not have an end-user `auth.uid()` claim. The source package currently has no explicit, narrowly scoped trusted-finalizer path in the trigger contract.

**Required resolution:** design and test an authenticated-owner path and a service-role payment-finalizer path separately. The latter must prove the exact order, owner, project, verified payment ID and draft linkage inside the database transaction; do not broadly exempt `service_role` or weaken the owner checks. Verify behavior with the actual Supabase service-role JWT context on a disposable instance.

### B. The publication trigger and payment finalizer need one agreed transaction contract

The payment finalizer inserts the paid billing row, inserts the publication row, and updates the project to published in one transaction. The trial trigger also attempts to create a billing row for a first publication when no row exists. The consolidated design must explicitly specify:
- which trigger branch handles a verified paid-first-publication;
- how the trigger distinguishes that path from a free-trial first publication;
- how it validates the paid row against the verified order/payment ledger;
- how duplicate/retried finalization remains idempotent; and
- how the project/publication/billing rows roll back together on any failed check.

Do not rely only on the existence of a billing row or non-null provider IDs as proof of a paid capture. The finalizer's trusted verification evidence and the row's immutable order linkage must be the source of truth.

### C. Private asset preflight is not a complete policy reconciliation

The private-asset proposal checks for anonymous SELECT/ALL policies whose textual policy expression mentions `site-studio-assets`, then drops/replaces one specifically named owner-read policy. This is not a complete inventory of every effective Storage policy, helper function, signed-URL path, or alternate bucket access route. A policy can refer to the bucket through a helper or expression that does not contain that literal string.

**Required resolution:** inventory every policy and function on `storage.objects` and `storage.buckets`, inspect actual policy expressions and grants, enumerate all frontend upload/read URL constructors, and verify owner INSERT/UPDATE/DELETE policies independently. Do not privatize the bucket until the owner preview and published visitor proxy paths have both been proven.

### D. The public entitlement gate must be checked against every existing public surface

The proposal replaces core project/publication/version reads and adds guards for enquiries, form submissions and customer reviews. Before activation, enumerate the actual public RPCs, views, storage URLs, edge functions and direct table policies from the live schema and frontend call graph. Confirm each public response is gated by the same project entitlement and active published version. Confirm no SECURITY DEFINER function, view owner, cached response, or direct object URL bypasses the gate.

### E. Trigger semantics and migration order require a disposable replay

The trigger proposal attaches to INSERT and UPDATE OF `is_published, project_id, owner_user_id, version_id`, while the private publish RPC uses an UPSERT that updates those fields. The consolidated replay must cover:
- initial INSERT as an unpublished row;
- initial INSERT as a published row;
- false-to-true transition;
- true-to-true version update;
- true-to-false unpublish;
- immutable project/owner identity;
- owner-authenticated publish RPC;
- service-role verified-payment finalizer;
- duplicate webhook and retry after already-published result.

These are required scenarios, not test results. No replay or runtime tests were run as part of this source review.


## 7. Further exact-source findings and dependency contract (not runtime-verified)

### F. Paid-row validation in the publication trigger is not yet ledger-backed

The selected-site trigger proposal accepts an existing `active` or `grace` billing row when period timestamps, `last_payment_at`, and non-null Razorpay order/payment IDs are present. Its post-insert race-resolution branch repeats the same shape checks. It does not itself join the billing row to `private.site_test_payment_orders` and verify the matching order's owner, project, amount, currency, plan, `status = 'paid'`, `verification_status = 'verified'`, and exact provider payment ID.

The timestamped finalizer is intended to create that row only after trusted Edge Function verification, but the trigger must not treat arbitrary non-null provider references as equivalent evidence. A narrow database-side validation contract is still required for the trusted payment path, including how the Production payment ledger differs from the Preview Test Mode ledger. No broad privilege bypass is acceptable.

### G. Migration and function dependency order

Source inspection establishes this minimum dependency sequence for a future disposable replay; it is not an approved installation order:

1. Existing account/profile active-write guard and Site Studio project/version/publication/draft/package schema.
2. Billing foundation migration `20261124091448_site_studio_billing_trial_foundation.sql` (billing table, initial INSERT trigger, immutable trial timestamp guard, owner status RPC).
3. Billing lifecycle/expiry migrations, including `20261126104738_site_studio_entitlement_lifecycle.sql` and `20261126105145_site_studio_entitlement_expiry_idempotency.sql`; preserve the exact expiry worker signature and scheduled caller contract.
4. Existing Test Mode order/webhook ledger and retry/reconciliation migrations, then the verified-publication finalizer migration and its repair replacement.
5. Proposal-only account claim primitive, which depends on `private.is_active_account_for_write()`, `public.site_projects`, and the billing foundation.
6. One consolidated first-publication trigger replacement, coordinated with the payment finalizer's trusted path.
7. Publish RPC entitlement guard, public entitlement predicate/read/submission gates, expiry/unpublish integration, and finally private asset delivery only after both owner preview and visitor proxy are proven.

The ordering above is only a dependency map. Exact migration-ledger state, same-version body drift, trigger names, deployed function definitions, grants and cron job targets must be inspected before it can become executable.

### H. Existing expiry worker must remain a single compatible contract

The timestamped lifecycle migration and its idempotency follow-up both define `public.expire_site_publication_entitlements(timestamptz, integer)` as a service-role worker. The proposal also introduces expiry/unpublish behavior. Consolidation must retain one exact signature, stable return shape, bounded batch semantics, lock/skip behavior, idempotency, and the existing scheduler's invocation contract. Do not install a second worker or replace the function with a return-type-incompatible definition.

### I. Payment repair is not a second payment-verification source

The repair migration permits a legacy `paid` / `verified` order to proceed when the caller supplies the exact recorded payment ID, with a comment requiring the Edge Function to independently re-fetch and validate Razorpay's captured payment. The SQL function itself does not call Razorpay. The Edge Function must therefore enforce the provider re-fetch, captured status, order/payment/amount/currency consistency, and exact stored-ID match before invoking the service-role RPC. This requirement must be verified against the current deployed/source Edge Function contract; a database row marked `verified` alone is not independent provider proof.

### J. Asset conversion remains intentionally blocked

The private asset proposal only handles bucket `site-studio-assets`, checks for anonymous SELECT/ALL policies by matching literal text in policy expressions, and replaces one specifically named owner-read policy. It explicitly leaves existing owner INSERT and DELETE policies in place. Before any bucket privacy change, inspect all actual policies (including UPDATE), policy helper functions, object key layout, alternate bucket names, signed URL issuance, upload/finalize behavior, and every client-side URL consumer. The documented `site-assets` versus `site-studio-assets` mismatch remains unresolved. Keep uploads and public proxy release gates closed until the whole read/write contract is proven.


### K. Source-level payment Edge Function contract

The current repository Edge Function sources show three distinct verification routes:

- `verify-site-test-payment`: resolves the order context from the authenticated owner's order record; ignores client-supplied amounts; verifies the Razorpay checkout signature; fetches the provider payment; checks provider order ID, amount, currency, `status = captured`, and `captured = true`; only then invokes `complete_site_test_payment_order` with the service-role client.
- `razorpay-test-order-webhook`: requires `RAZORPAY_TEST_WEBHOOK_SECRET`, verifies the raw-body webhook signature, parses the supported order-paid envelope, and invokes `complete_site_test_payment_from_webhook`. This path relies on the authenticated signed provider event rather than performing a second provider API fetch in the webhook handler.
- `reconcile-site-test-payment-order`: fetches the provider order, then its payment list; requires the provider order to be paid and exactly one matching captured payment with matching amount/currency before calling the same service-role finalizer.

These source contracts are directionally consistent with server-side verification, but do not establish that the corresponding functions are deployed, that secrets are configured, or that live provider/webhook delivery succeeds. The webhook SQL finalizer must continue to bind event ID, order ID, payment ID, payload hash, amount and currency, and its duplicate-delivery behavior must be exercised in a disposable replay. The authenticated checkout, signed webhook and provider-reconciliation paths must all converge on the same narrowly authorized publication transaction.

### H. The verified-order state is written after the publication trigger fires

Both `20261128170000_site_test_payment_verified_publication.sql` and its repair replacement `20261128180000_repair_verified_paid_test_order_publication.sql` perform the following operations in this order inside the finalizer transaction:

1. insert the paid `site_billing_accounts` row;
2. insert the published `site_publications` row (which is where the proposed first-publication trigger fires);
3. update `site_projects` to published;
4. only then update `private.site_test_payment_orders` to `status = 'paid'`, set `verification_status = 'verified'`, and persist the provider payment ID.

Therefore, if the publication trigger is strengthened to verify the payment ledger (as required in finding F), it cannot observe the order as paid/verified at the moment the publication INSERT fires. The provider capture has already been verified by the Edge Function, but the durable database ledger transition has not yet occurred.

**Required resolution:** in the consolidated finalizer, persist the verified order/payment state before inserting the publication row, within the same transaction, then have the trigger validate the exact order row against owner, project, amount, currency, plan, status, verification state and provider payment ID. Any later publication failure must roll back that ledger update and billing insert together. Confirm webhook event processing and duplicate-delivery semantics remain idempotent after this reordering. This is a source-order finding, not a runtime test result.

### I. The trigger's owner-authentication check applies to every INSERT, not only publishing INSERTs

The proposal's INSERT branch checks `new.owner_user_id = auth.uid()` before it evaluates whether `new.is_published` is true. Consequently, the service-role finalizer's published INSERT is rejected by that owner-authentication check even if a separate paid-entitlement branch is added later. The trigger must distinguish an authenticated owner write from the one narrowly authorized server-side payment-finalizer write without trusting caller-supplied flags or broadly exempting the service role.

**Required resolution:** define a database-verifiable trusted-finalizer context tied to the locked payment order and exact project/owner/draft/payment tuple, and constrain that path to the intended finalizer transaction. Keep ordinary owner-authenticated publication checks unchanged. Verify both execution identities using actual JWT claims and database role context in a disposable Supabase environment before considering installation.

### J. The webhook path has a distinct provider-evidence contract that must be preserved

The current `razorpay-test-order-webhook` source verifies the HMAC over the raw request body before parsing. Its `parseRazorpayOrderPaidEnvelope` helper then requires all of the following before calling the webhook RPC: event type `order.paid`; order status `paid`; payment status `captured` and `captured = true`; matching payment/order IDs; matching order amount, amount-paid and payment amount; and INR currency on both provider entities. This is materially different from the checkout callback path (checkout HMAC plus a provider payment API fetch) and the reconciliation path (provider order plus payment-collection lookup).

**Required preservation:** a consolidated database/finalizer design must retain the separate trust boundaries and must not treat a direct RPC argument as provider evidence. The webhook RPC should remain callable only by the trusted service role, and the Edge Function must continue to acknowledge a duplicate delivery only after the durable finalizer confirms the same order is already published. These are source-contract observations; deployed configuration and runtime behavior remain unverified.

### K. The paid repair path has a separate legacy-state limitation

The repair replacement permits a `paid` / `verified` order to proceed when its matching publication is missing, but it subsequently rejects any existing billing row or published publication for that project with `test_payment_site_has_existing_entitlement_or_publication`. Thus it only repairs a narrow legacy state: the order is already marked paid/verified, the project remains draft, and there is no billing row and no published row. It does not reconcile a paid order that already has a billing row but lacks a publication. Do not broaden this repair path by deleting or overwriting billing data; define explicit evidence-based reconciliation cases and test them in disposable replay.

### L. Consolidated execution and locking contract (design requirements; no SQL authored)

The source review supports the following intended transaction boundary, but the repository does not yet contain a complete implementation satisfying it:

| Stage | Authenticated first-publication (trial) | Trusted verified-payment publication |
|---|---|---|
| Identity | Require non-null `auth.uid()`; bind project, owner, version | Require service-role-only finalizer; lock order and derive owner/project from stored order |
| Project | Verify owner and draft state; bind exact version | Lock exact project and verify stored order owner/project and draft state |
| Eligibility | Lock/read one immutable account claim; reject existing account history requiring reconciliation | Validate exact captured payment evidence passed only by trusted server path; compare stored amount, currency, plan and payment ID |
| Durable entitlement | Create one immutable 24-hour claim and trial billing row | Persist order as paid/verified and paid billing row within same transaction |
| Publication | Insert/update publication; trigger validates exact trial claim | Insert publication; trigger validates trusted finalizer context and matching verified order/billing tuple |
| Commit | Publication, claim and billing all commit or roll back together | Order, billing, version, publication and project status all commit or roll back together |

**Important boundary:** the current payment finalizer is already a single PostgreSQL transaction, so an exception in its trigger should roll back its writes. The defect is not a lack of transaction atomicity; it is that the trigger has no secure way to recognize the finalizer and the order's verified state is written after the publication INSERT. Any correction must preserve the transaction and move the verified-order state transition before publication insertion, without committing it separately.

**Locking and concurrency requirements still to prove:**
- Establish one global lock order for payment order, project, owner trial-claim row, billing row, draft and publication. The current payment finalizer locks the order then project then draft; the trial trigger locks/reads the claim and billing row. A concurrent trial and payment attempt must not deadlock or grant both entitlements.
- Serialize first publication and payment checkout/finalization for the same owner/project. A unique owner claim prevents multiple claims, but does not alone serialize a payment order against a trial publication.
- Preserve order-row `FOR UPDATE` serialization and webhook event-ID uniqueness. A duplicate event with identical event ID/payload must return the already-finalized result; a reused event ID with different order/payment/hash must fail closed.
- Keep the expiry worker's existing `expire_site_publication_entitlements(timestamptz, integer)` service-role-only signature and `FOR UPDATE SKIP LOCKED` batching behavior. It must not pause an entitlement while a payment finalizer is in the middle of its transaction.
- Treat the repair path as reconciliation, not a second payment path. A paid order with an existing billing row but no publication must be explicitly classified; never overwrite or delete that row as an automatic repair.

**Package sequencing proposal (source dependency order, not an install-ready bundle):**
1. Reconcile historical project, publication and billing rows; classify legacy and ambiguous accounts before enabling a one-time trial claim.
2. Confirm baseline billing schema and lifecycle/expiry functions, including the scheduled caller, before replacing any entitlement behavior.
3. Confirm payment-order and webhook-event ledger schemas, constraints, indexes and all existing RPC grants.
4. Define one shared transaction-level paid-finalization primitive, with checkout, webhook and reconciliation entry points retaining their distinct external evidence checks.
5. Define a narrowly scoped trusted-finalizer identity/context that cannot be forged by authenticated users or by arbitrary service-role RPC parameters.
6. Replace the publication trigger only after both trial and paid paths are represented and validated; preserve immutable project/owner/version checks.
7. Add the owner-scoped publish RPC guard and all public read, submission, view, storage and Edge Function entitlement checks.
8. Integrate expiry/unpublish and private asset delivery only after visitor delivery and owner preview have been independently proven.
9. Perform disposable replay, role/ACL inspection, concurrency/deadlock tests and rollback tests before a separately approved Production snapshot and installation.

This matrix is a design target, not SQL and not a claim that the current source meets it.

### M. Publish RPC and frontend caller contract (source review; no runtime verification)

**Owner publish RPC proposal**
- `site_studio_publish_rpc_entitlement_guard_proposal.sql` replaces `private.publish_site_version_internal(uuid, bigint)`. It requires `auth.uid()`, an active account, an owner-bound draft, matching parent project ownership, and the expected draft revision.
- It locks the draft and existing billing row, checks current trial/paid/grace or explicitly grandfathered `legacy_review` state, creates a new immutable site version, UPSERTs the publication row, and marks the project published.
- A project with no billing row is allowed to proceed only if it has no publication row; the AFTER INSERT publication trigger is expected to create the first trial claim. An existing unpublished publication row cannot silently receive a new trial.
- The proposal does not itself add a payment-ledger join. Its paid entitlement predicate checks billing timestamps and non-null Razorpay references, so it must consume the same ledger-backed paid-entitlement validator as the publication trigger rather than duplicate weaker checks.
- Locking gap to resolve: this function locks draft and billing rows but does not visibly lock the parent project row or establish a shared owner/project serialization point with the payment finalizer. The payment finalizer locks payment order, then project, then draft. A single documented lock order is required across both paths; do not assume current locking avoids deadlocks or double-entitlement races.
- The proposal file replaces the private implementation only. The final package must separately verify the existing public wrapper's signature, execution grants, caller identity propagation, and whether any other callers can reach the private function. Do not infer the wrapper contract from this proposal alone.

**Observed frontend caller behavior**
- The owner Publish Plans screen calls `get_my_site_publishing_entitlement({p_project_id})` for display. It treats RPC failure or an unknown status as unavailable; this is a fail-closed UI hint, not authorization.
- The visible payment checkout path invokes `create-site-test-payment-order`, opens Razorpay only when the response is explicitly Test Mode with an INR amount matching the selected plan, and then invokes `verify-site-test-payment`. The UI reports publication success only when the server returns `ok === true` and `published === true`; otherwise it tells the user not to retry while reconciliation is pending.
- This checkout path does not call the owner publish RPC. Paid publication is performed by the server-side finalizer after independent payment verification. Keep this separation: never let a browser-supplied payment ID or a successful client callback invoke an owner publish path as proof of payment.
- The owner-facing unpublish action calls `unpublish_site({p_project_id})` and requires a literal `true` response. Its server implementation, grant list, project-owner lock and expiry interaction still need source-level confirmation in the final package.
- Creating a template calls `create_site_draft`; it does not publish. The selected-template/signup continuation must therefore remain a private draft workflow until the owner explicitly publishes through the protected path.

**UI/backend contract gaps to close**
1. Make the status RPC and publish RPC use one canonical entitlement predicate, while keeping the status RPC read-only and owner-scoped.
2. Return stable, safe error codes for expired, legacy-review, reconciliation-required, inactive-account, revision-conflict and unavailable states; ensure UI never interprets a transport failure as eligible.
3. Ensure publish is idempotent for an already-current publication, but a true-to-true version change cannot silently create a new trial or bypass expiry.
4. Ensure unpublish and scheduled expiry serialize with payment finalization and do not delete drafts, versions, assets or submissions.
5. Audit every direct table/RPC caller, including admin tooling and Edge Functions; UI checks are never the security boundary.

These are source-derived contracts and open verification items. No tests, database calls, migrations, or runtime behavior were exercised.

### N. Public visitor, direct asset, submission and expiry audit

**Public page read path**
- `SiteStudioPublicApp.jsx` loads the public page through the anonymous `get_published_site(p_slug)` RPC, then loads the renderer and resolves asset URLs. It does not call `get_public_site_availability`; unavailable/expired state is inferred from an empty/error result of the main RPC.
- The historical access-hardening migration's anonymous RLS policies expose projects with `status='published'` and `is_published=true`; the proposed canonical entitlement predicate replaces those policies and also gates `get_published_site`. Until that proposal is installed and its rollout flag enabled, the entitlement-aware public gate is not active.
- The proposal deliberately returns true for `legacy_review` and returns true for all otherwise-valid published rows while its singleton flag is false. This is an intentional staged grandfathering switch, not proof that all legacy records have been reconciled. Missing billing rows fail closed only after the flag is enabled.
- The proposed public predicate's active/grace branches still accept non-null Razorpay order/payment IDs and timestamps without joining the verified private payment-order ledger. This must be corrected before activating enforcement.

**Direct object URL exposure — release blocker**
- Historical migration `20261111022807_site_studio_public_asset_storage.sql` creates `site-studio-assets` as a public Storage bucket. Owner insert/delete policies do not make objects private; public bucket delivery bypasses row-level policies for direct object URLs.
- The public site renderer currently resolves legacy public URLs while private delivery is disabled. A visitor may therefore fetch a known asset URL directly even after the website is unpublished/expired; the proposed database page entitlement predicate cannot revoke a public Storage URL.
- The `site-public-asset` Edge Function is explicitly hard-disabled with HTTP 503. Its dormant implementation checks the current published version's referenced asset IDs and a 3 MiB object-size ceiling, but that code is not active and is not a substitute for proving private-bucket ACLs, quota reservations, abuse controls, and owner preview.
- Do not enable private delivery or change bucket visibility as an isolated fix. First inventory every storage policy, public URL constructor, upload/delete path, legacy object and owner-preview caller; prove private delivery and owner preview together; then migrate objects and switch delivery in a separately approved rollout.

**Submission and visitor interactions**
- Existing enquiry submission resolves the published project/version and has a database-side per-project per-minute counter capped at 20 requests. The proposed entitlement trigger is important because the SECURITY DEFINER internal submission function otherwise resolves only publication/project state.
- The proposal adds entitlement triggers for enquiries, structured forms and private customer reviews, and gates the public review-list implementation. Verify all three triggers, review wrapper grants, and any future/new submission table before rollout. A visitor UI check alone is not enough.
- The existing enquiry counter is a coarse project-wide limit, not distributed abuse protection by IP/device and not a global cost/egress ceiling. Public asset proxy traffic separately needs distributed quotas, concurrency limits, byte budgets and alerting.

**Expiry worker behavior and concurrency**
- The current worker selects expired trial/paid/grace/paused billing rows with `FOR UPDATE SKIP LOCKED`, marks billing paused, unpublishes the publication and changes the project to draft in one statement/transaction. It preserves drafts, versions, assets and submissions. The later idempotency migration revisits a paused row only when publication/project state still indicates incomplete cleanup.
- The scheduled cron job runs every minute. The separate earlier grace-expiry job also exists in migration history; the final package must reconcile both job names and callers so two expiry workers cannot race or apply different semantics.
- The worker's candidate predicate labels paid rows eligible based on billing status, `last_payment_at` and period timestamps; it does not verify the corresponding payment-order ledger. The comments' word “verified” is therefore stronger than the actual predicate. Require the same ledger-backed paid entitlement validator used by public reads and publishing.
- The worker locks billing rows first, then updates publication rows and project rows. Payment finalization and owner publish/unpublish paths must adopt a compatible global lock order and explicitly serialize on the same project; `SKIP LOCKED` alone does not prove the expiry/payment race safe.
- Test expiry immediately before, during and after a paid finalization; expiry concurrent with trial publication; retry after partial historical inconsistency; duplicate cron invocation; and a paused-but-still-published repair. Verify all writes roll back together and that content, versions, assets and submissions remain intact.

**Result:** the public route has a useful fail-closed page loader and the expiry worker preserves user content, but the release is not safe to unlock yet: public Storage URLs are independently reachable, the public entitlement gate is proposal-only/flagged off, and paid access is not ledger-backed in the current proposed predicate.

### O. Storage ownership, upload and owner-preview audit

**Current bucket and object ownership**
- Historical migration `20261111022807_site_studio_public_asset_storage.sql` creates `site-studio-assets` as public, with a 5 MiB object limit and JPEG/PNG/WebP/AVIF MIME metadata allowlist.
- The upload and delete RLS policies scope the first path segment to a `site_projects.id` owned by `auth.uid()`. The follow-up migration corrects the folder extraction expression. This is project-folder ownership, not an asset registry: there is no database row proving asset ID, byte size, content signature, lifecycle state or document references.
- The policies do not impose a per-user/project object-count or aggregate-byte quota. The Storage bucket cap is 5 MiB, while the private-delivery proposal lowers it to 3 MiB. The browser MIME and size checks are convenience checks and cannot constrain privileged/service-role writers or prove the uploaded bytes' actual type.
- The client generates opaque-looking `ast_` identifiers and writes directly to `{projectId}/{assetId}`; the Storage policy does not validate that filename format. `upsert:false` prevents ordinary client overwrite, but it is not a substitute for server-issued reservation/finalization and immutable metadata.

**Frontend paths and rollout mismatch**
- `site-asset-urls.js` has two distinct modes. With private delivery OFF, both public visitors and owners receive `getPublicUrl()` URLs. With private delivery ON, visitors receive the `site-public-asset` Edge endpoint and owners receive signed Storage URLs.
- Owner preview signs every extracted asset path for 3600 seconds. This is appropriate only after a private bucket is actually installed and owner SELECT RLS is verified. Signed URLs are bearer capabilities and remain usable until expiry; do not treat unpublish as immediate revocation of a previously issued owner URL.
- The `feat/public-template-gallery` branch contains a fail-closed upload guard requiring both `VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY=true` and `VITE_SITE_STUDIO_PRIVATE_ASSET_UPLOADS_RELEASED=true`. The documentation branch's current `SiteStudioWorkspace.jsx` (based on main, not that unmerged feature branch) does not contain this second guard and still performs direct Storage upload when the private-delivery flag is false. These branches are separate, unmerged work; verify the final integrated branch before relying on the guard. No environment flag was changed.
- The private-bucket proposal adds an owner SELECT policy requiring active account and project ownership, while preserving the existing INSERT/DELETE policies. Those write policies do not themselves require `private.is_active_account()`; explicitly decide and test whether inactive accounts must be denied upload/delete at the Storage boundary as well as in the UI.

**Private-delivery proposal gaps**
- The proposal preflight checks object metadata size and rejects missing/non-numeric size metadata, but does not independently download and verify every existing object's byte length or MIME signature. Treat it as a metadata preflight only; perform a read-only inventory with actual object verification before any bucket mutation.
- Its anonymous-policy check scans only `storage.objects` SELECT/ALL policy `qual` text mentioning the bucket. It does not establish the absence of all alternate public-read paths, service-role URL issuers, signed-URL issuers, other buckets, or hard-coded raw URLs. A public bucket's direct delivery is not made private merely by RLS; the bucket visibility change is the critical switch and must be staged with working owner and visitor paths.
- The proposal's owner-read policy is scoped to the project folder and active account, but does not cross-check a metadata row or prove that the asset belongs to the active draft. The current design has no per-asset metadata table or reservation/finalization RPC. Draft/owner access therefore remains broader than the stricter proposed asset-registry design in `SITE-ASSET-STORAGE-CONTRACT.md`.
- The separate `SITE-ASSET-STORAGE-CONTRACT.md` describes a new `site-assets` bucket and new asset metadata/quota service for a different event/organizer domain. It explicitly says not to reuse the payment-evidence bucket or its quota columns. It is not a Site Studio migration and must not be copied into this project as-is; Site Studio needs its own project/owner-scoped contract and explicit product limits.

**Account deletion and retention**
- The account-deletion migration adds `site_asset_paths` to the private deletion job and exposes a service-role-only preparation function that collects paths under projects owned by the target user. This captures object paths before Auth/project cascades, but the preparation function alone does not prove Storage removal completed or that retry bookkeeping cannot lose paths. Verify the downstream worker's delete ordering, per-object error handling, retry persistence and quota/accounting behavior before launch.
- Existing deletion cleanup must remain isolated to `site-studio-assets`; never broaden it to `payment-evidence`, unrelated buckets or another customer's project prefix.

**Required safe sequence**
1. Keep the current public bucket and all existing customer objects unchanged while collecting a complete read-only inventory: bucket visibility/caps, every `storage.objects` policy, object count/size/MIME, project-folder ownership, URL constructors, direct URL references, signed URL issuers, account-deletion callers and privileged writers.
2. Resolve the final integration branch first, including the PR #5 upload fail-closed guard. Keep uploads disabled until the private bucket, owner SELECT/preview, public proxy, quotas and rollback path are all verified together.
3. Decide whether to retain `site-studio-assets` and add a Site Studio-specific metadata/reservation system, or use another migration design. Do not transplant the unrelated `site-assets` event/organizer contract.
4. Validate actual object bytes and content signatures; identify unsupported/oversized objects and a non-destructive migration/repair plan. Do not delete or silently resize user images.
5. In disposable infrastructure, prove owner A cannot read/write/delete owner B's objects, inactive owner behavior, draft preview, current published visitor delivery, old-version/draft-only asset denial, unpublish/expiry behavior, signed URL expiry, failed upload cleanup and account-deletion retry.
6. Only then prepare a separately reviewed, exact Production bucket/policy/Edge package and request explicit approval before applying it.

**Result:** folder-level owner isolation exists for authenticated upload/delete, but the current public bucket bypasses visitor entitlement for direct image URLs. Private delivery is not integrated end-to-end, upload controls differ between unmerged branches, and quotas/asset metadata/actual-byte verification are not implemented as a complete Site Studio service. Do not change bucket visibility, enable uploads, or deploy the proxy yet.

### P. Edge Function identity, privilege and release-gate audit

**Site Studio payment functions — positive source-level controls**
- `create-site-test-payment-order` and `verify-site-test-payment` explicitly verify the bearer token with Supabase Auth, then use an authenticated user-scoped client for owner-bound order/context RPCs. Prices, duration and provider order references are derived from database context/server plan constants; browser-supplied amounts are not trusted.
- Checkout and verification require the test lane flag, `RAZORPAY_MODE=test`, test-key prefix and required secrets. The verifier checks checkout HMAC and independently fetches the provider payment, matching payment ID, order ID, amount, currency, captured status and captured boolean before calling the service-role finalizer.
- The test webhook has `verify_jwt=false` in repo config, as expected for a provider callback, but verifies the raw request body signature before parsing the event. It calls a service-role-only finalizer and returns success only after the database confirms durable publication; duplicates are acknowledged only after that same durable result.
- The reconciliation endpoint is not a customer endpoint: it requires both the service-role JWT bearer and a second high-entropy reconciliation token, compares both in constant time, restricts the test lane and test key, limits body/provider response sizes, fetches provider order/payment data and only then calls the finalizer. Repo config also sets `verify_jwt=true` for this function. Keep both independent checks; do not expose either credential to the browser.
- These are source-code controls only. Hosted secrets, deployed function versions, JWT gateway settings, webhook configuration and live provider behavior remain unverified.

**Public Edge Functions — deliberate fail-closed states**
- `site-public-asset` is configured `verify_jwt=false` because public visitor image requests cannot require a user JWT. The handler currently validates the request shape and then unconditionally returns HTTP 503 before any service-role query or Storage read. Do not remove this hard gate until entitlement, request/byte reservations, private bucket and owner preview are released as one tested unit.
- `submit-website-problem-report` is also configured `verify_jwt=false`, but source requires an exact allowlisted canonical HTTPS Origin, an explicit release flag, service-role configuration, Turnstile, a 32-byte rate-limit pepper, bounded body and database-side rate limiting. It fails closed while any configuration is absent. Confirm the final allowed public origin and keep the intake flag off until the abuse controls and privacy notice are approved.
- The older `request-consultation` and `register-esports` endpoints use service-role clients and are public-facing routes. They have origin checks and database rate-limit calls, but must remain in the legacy-site scope; do not copy their broad service-role data-access pattern into Site Studio. Confirm their deployed routes are not accidentally exposed from the new Production project.

**Privileged owner/account functions — must be explicitly reconciled**
- `production-owner-bootstrap` requires a confirmed active owner identity, checks the signed JWT assurance claim for `aal2`, restricts the email identity in source, and calls the one-time `claim_initial_platform_owner` RPC. This is a high-impact service-role endpoint; its allowed Origin is currently one fixed Vercel host. Confirm that is the intended final owner console origin before enabling it, and explicitly set its JWT gateway policy in the final function config rather than relying on an implicit default.
- `bhavishya-owner-initial-setup` is a separate legacy first-setup endpoint tied to a Render preview Origin. It verifies the Auth user and checks the owner profile/Google identity, then uses the service-role Auth Admin API to replace the account email with an internal username address and set a password. Unlike the newer bootstrap function, this source does not require `aal2`, a fresh `auth_time`, or a database-backed one-time setup claim. It must be disabled/retired or formally redesigned before Production; do not deploy both owner bootstrap mechanisms as competing ways to mutate the primary owner identity.
- `manage-user-accounts` verifies the actor's JWT, active-account status and owner profile before listing, suspending, restoring or deleting non-owner users. It protects the actor and owner target, requires exact email confirmation for target actions and uses the shared deletion routine. Its CORS behavior allows requests with no Origin (non-browser clients), so the owner JWT/profile authorization—not CORS—is the security boundary. Review the final role/permission policy and audit logging before enabling it.
- `delete-account` verifies the user JWT and requires a recent `auth_time` within ten minutes, exact DELETE/email confirmation and rejects self-service deletion of the platform owner. It invokes shared deletion logic. Confirm the shared worker's full Storage cleanup/retry contract described above before release.
- `view-payment-evidence` and `delete-payment-evidence` use service-role access but verify the user token, active account, platform role, evidence record and owning organizer before issuing a short-lived signed URL or deleting an object. These are legacy payment-evidence operations, not Site Studio asset endpoints; preserve their separate bucket and ownership boundary.

**JWT gateway configuration and environment drift**
- `supabase/config.toml` explicitly sets `verify_jwt=false` for webhooks, public asset and problem-report endpoints, and `verify_jwt=true` for checkout, verification and reconciliation endpoints. Several privileged owner/account functions are not explicitly listed and therefore rely on the platform/config default. Add explicit entries for every function in the release package so the intended boundary is reviewable.
- The config file's `project_id` is `company-001`, and its Auth URLs are localhost. Treat this as local CLI configuration, not proof of the new Production project's hosted settings. Before any Production link/push/deploy, reconcile the local project binding, hosted Auth redirect URLs, allowed Origins and exact target ref; never infer target identity from the file's label.
- Repo configuration alone does not establish deployed gateway JWT behavior. The final release packet must record the exact deployed function inventory, per-function `verify_jwt` setting, code commit, target Supabase ref, secrets-presence checks (never secret values), allowed Origins and smoke-test evidence.

**Release decision**
- Keep the Test Mode payment functions isolated and gated; do not merge their secrets or flags into live billing.
- Retire or redesign the legacy owner initial-setup endpoint before Production.
- Keep public asset proxy and problem-report intake disabled until their release gates are met.
- Explicitly enumerate JWT settings and deploy only the approved functions to the new Production project. Do not deploy the entire functions directory as a shortcut.
- No Edge Function was deployed, invoked against Production, or otherwise changed during this source audit.

### Q. Frontend-to-backend integration audit

**Critical environment-binding mismatch**
- The reviewed frontend's `src/site-studio/deployment-environment.js` hard-codes `vctyqqzedytovfsayqae` (Testing001) as the only allowed Supabase ref for Preview and Production. Production is intended to be the separate project `gttcbcmwibafbvkebhhh`. Consequently, a Production build pointed at the new Production URL will fail closed with `production-target-mismatch`; a build pointed at Testing001 will be contrary to the intended Production data separation. Replace the hard-coded shared ref with explicit, environment-specific approved project bindings and verify the actual Vercel/Render environment values before enabling access. Do not change hosted env vars as part of this source review.
- `supabase/config.toml` independently still names `company-001`; local CLI binding and frontend environment allowlist must be reconciled together. Neither value proves which project a hosted deployment currently uses.

**Signup confirmation continuation — branch integration blocker**
- On the Production review branch, `SiteStudioAuthExperience.jsx` calls `supabase.auth.signUp` with display-name metadata but does not set `emailRedirectTo`. It also tells users with no immediate session to confirm email and then sign in. The return target is held in browser sessionStorage and the `next` query parameter, but that does not guarantee the email confirmation link returns to the intended website/template.
- The separate public-gallery branch contains the missing `emailRedirectTo: origin + "/studio?next=" + encodeURIComponent(returnTo)` change. Its public gallery's template CTA correctly builds `/studio?page=template-preview&template=<package>` and sends visitors to `/signup?next=...`. This fix is not present on the reviewed Production release branch. Merge/rebase integration must preserve this confirmation callback fix and its regression test before the public gallery can be considered complete.
- OAuth callback redirects to `/studio`; the stored return target is restored after the authenticated profile check. The return-to validator intentionally permits only same-origin `/studio` paths, which is compatible with the template-preview continuation URL. Verify this exact flow for both immediate-session signup and email-confirmation signup, Google login, existing-account login and expired confirmation links.
- On the current review branch, `signUp` success without a session leaves the user on the signup screen with a confirmation message; there is no explicit resend-confirmation action. Ensure the actual confirmation email is delivered by the configured provider and the callback reaches the correct deployment origin.

**Public visitor and customer data path**
- Public website rendering uses the anonymous `get_published_site(p_slug)` RPC and then resolves asset URLs. Enquiry, structured-form and optional review submission use separate anonymous RPCs. This clean separation is appropriate only if every RPC independently checks the canonical active publication/entitlement and applies input validation, abuse limits and retention rules. Frontend route access is not an authorization boundary.
- The public renderer catches asset URL resolution failures and falls back to an empty asset map; this can render a site with missing images rather than failing the entire page. Confirm that the public proxy path is not enabled until the private asset release gates are satisfied.
- The visitor renderer calls `list_public_site_reviews` only when the public-review feature constant is enabled. Keep the feature off until moderation, consent, rate limits and data minimization are verified.

**Workspace ownership and inbox query hardening**
- My Sites project and draft reads explicitly filter by `owner_user_id = user.id`; project restoration also filters the project by owner. Draft load/save is delegated to owner-scoped RPCs. These are useful frontend guardrails, but RLS and RPC-side owner checks remain mandatory.
- Two structured-submission reads in `SiteStudioWorkspace.jsx` filter by project ID but do not also add `owner_user_id = user.id`: the dashboard count query and inbox restore query. The status update filters by submission ID and project ID, but not owner ID. The owning project is checked before inbox restoration; still add explicit owner filters and confirm RLS/UPDATE policy binds the submission to the same authenticated owner and project. Never rely on a client-supplied project ID as authorization.
- Some customer inbox and enquiry paths are direct table operations while other public writes use RPCs. Reconcile SELECT/UPDATE/DELETE grants and RLS for `site_enquiries` and `site_form_submissions` so customers can only read/update their own site's records, including when a malicious client changes project/submission IDs.

**Template selection and publication flow**
- Template creation calls `create_site_draft`, creates a private draft and enters the editor; it does not publish. Publishing is a separate action, and the public visitor app resolves only published sites by slug. This is the intended product boundary.
- The gallery/preview route is implemented on PR #5's feature branch, not yet present in the PR #6 review branch. The final integration branch must include public `/` and `/templates` routes, SPA rewrite, template preview, palette selection and signup continuation together. Keep unauthenticated gallery browsing separate from account/workspace initialization and Production readiness gating.
- PR #5 and PR #6 currently represent different branches/bases. Do not assume that documentation branch contains PR #5's upload guard or signup callback fix. Reconcile both changes in one reviewed branch and inspect the final diff before any merge.

**Payment return and customer feedback**
- The paid checkout path calls `create-site-test-payment-order`, opens Razorpay in Test Mode, then invokes `verify-site-test-payment`; the browser only reports success after the server response explicitly says `ok=true` and `published=true`. Provider callbacks are independently verified server-side. This is the correct trust boundary; browser redirects or a success screen alone must never grant publication.
- The UI states that trial activation is disabled in Preview and the free-trial button is disabled. Paid checkout remains hidden/disabled unless the test-lane frontend flag is enabled. Ensure Production UI does not accidentally inherit Preview-only Test Mode controls or Test Mode flags; live billing needs a separately reviewed flow and provider credentials.
- A timeout or ambiguous payment finalization must continue to show a reconciliation-pending state and instruct the customer not to pay again. Do not convert a browser retry into a second provider order or duplicate entitlement.

**Integration release blockers (source-only)**
1. Replace Testing001-only frontend environment binding with explicit Preview/Production project identities and validate hosted values.
2. Integrate PR #5's email confirmation `emailRedirectTo` fix and regression test into the final branch.
3. Add owner predicates to structured submission count/read/update queries and verify matching RLS/UPDATE policies.
4. Verify public RPC entitlement gates, form/review/enquiry abuse controls, retention and moderation from SQL source and disposable tests.
5. Integrate public gallery routes, template preview, SPA rewrites and upload fail-closed guard into the same branch; reconcile branch divergence.
6. Verify all email confirmation, OAuth, password reset, template continuation, workspace isolation, payment return and visitor-publication flows on a non-Production disposable environment before a separately approved release.
- No frontend code was changed, no tests/builds/Actions were run, and no hosted environment, database, secret or deployment was modified during this audit.

### R. Consolidated review candidate — integration status

A review-only candidate branch `review/site-studio-integrated-release-candidate` was created from the exact PR #5 head `0710bc3f3a83904f11c8436cb1049c63780280c1`, then this Production release review document was carried into it from PR #6. This consolidates the public gallery/signup work and the accumulated Production review in one draftable diff; it does **not** mean the release blockers above have been fixed.

**Verified candidate contents**
- Public homepage and `/templates` gallery/preview with category/tier filters and palette choices.
- Template CTA retains the selected template through `/signup?next=/studio?page=template-preview&template=...`.
- Signup confirmation callback in this candidate includes `emailRedirectTo` preserving the same-origin `/studio?next=...` continuation.
- Fail-closed image upload guard requires both private asset delivery and explicit upload-release flags.
- Public route and upload-release regression test source files are present (not executed).
- Production release review document includes the database, payment, publication, asset, Edge Function and frontend integration findings.

**Still blocking this candidate from launch**
1. `deployment-environment.js` still treats Testing001 (`vctyqqzedytovfsayqae`) as the sole allowed Supabase project for both Preview and Production. The intended separate Production project is `gttcbcmwibafbvkebhhh`. This is a confirmed source-level mismatch; no hosted environment values were changed.
2. `render.yaml` still declares branch `experiment/familiar-flow-full-site-20261120`, not the currently configured Render branch `fix/razorpay-testing001-preview-cors`. Its SPA rewrites include `/templates`, but this branch declaration is stale. Do not use this file to reconfigure Render automatically.
3. The Production project readiness and publishing/asset release gates remain unapproved. No migrations, flags, Storage visibility, secrets or functions should be changed as part of this candidate creation.
4. Structured submission queries still need explicit owner filters and database-policy verification.
5. The public asset proxy is still hard-disabled; private delivery is not ready to enable.
6. The older owner initial-setup Edge Function still requires retirement or redesign.
7. The candidate has not been built, tested, deployed or exercised end-to-end. Do not describe it as launch-ready.

**Branch and pull-request handling**
- PR #5 and PR #6 remain open, draft and unmerged; neither was modified or closed.
- This candidate is an additive review branch based on PR #5, with PR #6's documentation carried over. It does not merge either pull request or alter `main`.
- Next safe engineering tasks are to design explicit Preview/Production project binding, fix the Render manifest branch mismatch after confirming the intended service configuration, and harden owner-scoped submission queries. Each code change should be reviewed before any tests/builds/deployments, which remain deferred.

### S. Follow-up source changes on the integrated candidate

The candidate now contains source-level fixes for two previously identified frontend blockers:

1. **Environment-to-database pairing corrected in source.** `deployment-environment.js` now permits Testing001 (`vctyqqzedytovfsayqae`) for Preview and local development, and the separate Production project (`gttcbcmwibafbvkebhhh`) for Production only. Production remains fail-closed unless `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY=true`. Production pointed at Testing001, Preview pointed at Production, the legacy backup, malformed URLs and unknown environments all fail closed.
2. **Deployment status copy corrected.** The Production pending screen now describes the separate Production project rather than incorrectly claiming Production is connected to Testing001.
3. **Structured submissions now have explicit owner filters in the browser.** Dashboard counts, inbox restoration, inbox refresh and status updates filter by both project and `owner_user_id = user.id`. The migration already defines `owner_user_id` on `site_form_submissions` and owner-bound SELECT/UPDATE RLS policies. These client filters are defense-in-depth, not a substitute for those database policies.

A matching deployment-environment regression test was updated to cover Preview/Production separation, the Production schema gate and malformed/lookalike URLs. **No tests were run**, per the current instruction to defer validation.

**Remaining work:** Render's `render.yaml` branch declaration is still stale. Do not sync or apply that manifest until the intended Render service/branch mapping is confirmed; changing a Blueprint can affect service configuration even when auto-deploy is off. Also verify the hosted Production and Preview environment variables (URL and publishable key) independently before enabling any deployment. No hosted environment settings were changed, no Production schema-ready flag was enabled, and no database or deployment was touched.

## 20. Active gallery package IDs do not match the checked-in release registrations

A source-only comparison of `src/site-studio/packages/registry.js`, the package manifests, and every Site Studio/template-release migration in this candidate found two packages marked `metadata.status: "active"` in the gallery registry:

- DIMW Universal Business: `tpl_dimw_universal_business_v1`, version `1.0.0`, schema version `1`.
- LeadFlow Digital Agency: `tpl_leadflow_digital_agency_v1`, version `1.0.0`, schema version `1`.

The checked-in release-registration migrations register Solstice Roastery, Bhavishya Residences, Imported Website, and Vibe Card. The foundation migration initially inserts Serene Studio, which the current registry marks retired. No checked-in migration in this candidate registers either of the two active package IDs above.

The workspace's `createSite` path calls `public.create_site_draft`; the database function checks `site_package_releases` for an exact active package/version/schema tuple and raises `site_package_unavailable` when it cannot find one. Therefore the two active gallery entries cannot be treated as provisionable based on this repository's migration history alone. This is a source-level finding, not proof of the live Production or Testing001 table contents.

The workspace now converts that exact server error into a clear, non-destructive message instead of exposing the raw RPC error. This is a UX safeguard only; it does not activate a package or alter any database.

**Release action required:** reconcile each package tuple against the target database's actual `site_package_releases` rows and migration ledger. If a release registration is missing, prepare the exact candidate SQL and disposable replay evidence for separate review and explicit approval. Do not execute a migration or flip a release flag as part of this source-only PR.


## 21. Customer authentication and Bhavishya Dashboard are separate authorization domains

The release-candidate source now removes the `profiles.platform_role` lookup from the customer Site Studio authentication path. A valid Supabase Auth user is the customer identity boundary; the frontend does not require a platform-owner profile row to sign in or to pass the customer identity check. Customer data isolation still depends on the actual Production RLS policies, owner-scoped RPCs, and `auth.uid()` predicates; this source change is not proof that those database controls are installed or correct.

The private Bhavishya Dashboard remains separately guarded in `src/site-studio/BhavishyaDashboardApp.jsx`: it checks the dedicated owner identity and separately requires `profiles.platform_role = 'owner'`. The customer Site Studio auth path does not import or reuse that dashboard authorization.

Production readiness remains a distinct gate. When the Production schema flag is false, the application permits sign-in, signup/recovery routes, and session restoration, but still renders the Production setup-pending screen instead of opening the workspace. This is intentional: opening workspace queries before the reviewed schema, RLS, RPCs, and package releases are verified would not be a safe customer launch.

**Verification status:** source inspection only. The customer-auth regression tests were added but have not been executed. No hosted Production schema/RLS inspection, browser signup/login test, cross-account isolation test, build, CI run, or deployment is claimed by this update.


## 22. Customer workspace query inventory — frontend filters are not an RLS proof

A source-only pass over `src/site-studio/SiteStudioWorkspace.jsx` found direct customer workspace access to `site_projects`, `site_drafts`, `site_enquiries`, `site_form_submissions`, and `site_package_releases`, plus owner-scoped RPC calls for support, billing, notifications, and publishing entitlements. The direct project, draft, enquiry, and form-submission queries inspected include `owner_user_id = user.id` filters; project lookups also constrain the project ID. Form-submission status updates constrain the submission ID, project ID, and owner ID. This is useful defense-in-depth in the client, but it is not a security boundary: a modified client can remove those filters.

The RPCs that return `my`/`public` data and the `create_site_draft`/`unpublish_site` mutations require server-side authorization review. `site_package_releases` is release metadata rather than customer-owned data and is queried by active package IDs.

**Blocking evidence gap:** this source pass did not inspect the complete Production `pg_policies` inventory, table grants, RLS enable/force state, SECURITY DEFINER function bodies and ACLs, or Storage policies. Therefore it cannot certify tenant isolation or authorize opening customer workspaces. Before launch, capture those objects from the exact Production project and test two independent customer identities against reads, inserts, updates, deletes, RPCs, and asset access. Every owner-scoped RPC must derive the caller from `auth.uid()` (or use a narrowly justified trusted service path) and reject caller-supplied owner IDs that do not match.

**Verification status:** frontend source inspection only; no hosted database query or cross-account test was performed.


## 23. Read-only Production database verification — 2026-12-03

The Production Supabase project `gttcbcmwibafbvkebhhh` was reachable and reported `ACTIVE_HEALTHY` on PostgreSQL 17. Read-only catalog inspection returned the following live facts:

- `private.production_baseline_installations` contains exactly 20 numbered modules (1–20), with 20 distinct SHA-256 values. The latest recorded baseline module timestamp is 2026-12-03 05:46:03 UTC. The Supabase migration ledger contains 23 entries: the 20 baseline modules plus three later setup/owner-access entries.
- All 11 inspected public Site Studio tables (`profiles`, projects, drafts, enquiries, submissions, billing, releases, privacy snapshots/config, publications, versions) have both RLS enabled and `FORCE ROW LEVEL SECURITY` enabled. Each has at least one policy. Project, draft, enquiry, billing, publication, and version read policies bind `owner_user_id` to `auth.uid()` and check active-account state; form-submission policies also verify the parent project belongs to the caller, and the update policy has both `USING` and `WITH CHECK` ownership predicates.
- `storage.objects` has RLS enabled. Its inspected policies permit authenticated owner reads and inserts only in `site-studio-assets-private`, with owner and parent-project checks. The bucket is private, restricted to JPEG/PNG/WebP/AVIF and 3 MiB per file; it currently has zero objects.
- The two active package-release rows are DIMW Universal Business 1.0.0/schema 1 and LeadFlow Digital Agency 1.0.0/schema 1.
- The singleton release settings currently have `public_enforcement_enabled=false`, `private_asset_delivery_enabled=false`, and `preview_publishing_enabled=false`. These are deliberate closed gates, not a signal to enable them automatically.

### Live RPC compatibility gaps

A direct catalog existence check found that the current candidate frontend calls two RPCs that do not exist in this Production database:

- `get_my_site_publishing_entitlement(uuid)` — called when the customer opens the publishing-plans screen. The current Production schema therefore cannot supply that screen's entitlement status.
- `get_my_site_test_payment_transactions(uuid)` — called when the customer opens the Test Payments screen. This screen cannot load its transaction history against the current Production schema.

The owner-scoped billing and notification RPCs checked do exist. The missing functions are not required for basic Supabase sign-in, but they are release-blocking for the corresponding customer workspace features. Their exact definitions and dependencies must be reconciled against the intended source migrations before any SQL is proposed; no guessed function body should be installed.

### Security-advisor interpretation

The live Security Advisor reported nine RLS-enabled/no-policy findings, all on `private` internal tables, plus two anonymous-executable `SECURITY DEFINER` public read endpoints (`get_published_site` and `get_public_site_availability`), eleven authenticated-executable `SECURITY DEFINER` functions, and disabled leaked-password protection. The inspected public read endpoints return only published/entitled public-site data or availability state. The inspected customer write functions (`create_site_draft`, `save_site_draft`, `publish_site_version`, `rename_site_project`, and `unpublish_site`) derive identity from `auth.uid()`, check active-account state, and constrain the target rows to that owner. The initial-owner claim function is not executable by `anon` or `authenticated` and requires the service role plus the verified primary owner email.

The advisor findings still require a full per-function and private-schema exposure review; this summary is not a blanket approval of every privileged function. Leaked-password protection remains a separate Auth hardening item.

**Launch decision:** the live database baseline and core RLS posture are substantially present, but Production is not ready to open customer workspaces yet. The release-setting gates remain false, private asset delivery remains disabled, and the two RPC compatibility gaps must be resolved and verified. No database writes, flag changes, Auth changes, Storage changes, or deployments were made during this audit.


## 24. Primary-owner bootstrap state — 2026-12-03

A read-only Production identity check for the previously designated primary owner found: the Auth identity exists, is email-confirmed and not banned; a matching `public.profiles` row exists with `platform_role='member'`; no profile currently has `platform_role='owner'`; the identity is not an SSO identity. No identity values or credentials were changed.

The deployed `production-owner-bootstrap` Edge Function is ACTIVE (version 3), requires a verified bearer JWT with `aal='aal2'`, a confirmed non-banned primary-owner identity, and an allowed production origin. It then calls `claim_initial_platform_owner`, which is service-role-only, atomically locks the initial-owner claim, checks the exact primary-owner email, requires no existing owner, and promotes only the existing `member` profile. The Edge Function is configured with JWT verification enabled. Therefore the database is ready for the intended one-time owner claim, but the claim has not happened yet; the owner must first complete authenticator-based AAL2 sign-in, then invoke the guarded bootstrap flow from an allowed app origin. Do not bypass AAL2, invoke the service-only RPC directly as a customer, or weaken the one-time claim guard.

This owner bootstrap is separate from ordinary customer login. The confirmed customer Auth identity can sign in, but customer workspace access remains subject to the closed Production schema/release gate. No owner claim, database write, Auth setting, secret, or deployment was changed in this audit.


## 25. Private asset bucket integration correction — 2026-12-03

A source-to-live comparison found that Production's only inspected Site Studio bucket is `site-studio-assets-private`, with authenticated owner/project-scoped read and insert policies, while the PR #7 workspace upload constant, private owner-preview resolver, and the disabled public-asset Edge Function still referenced the legacy `site-studio-assets` bucket. If the private-asset release flags were ever enabled in that state, uploads/previews/public proxy reads would target the wrong bucket and fail against the verified Production policy layout.

Corrected the PR branch source only: workspace uploads now target `site-studio-assets-private`; owner private previews sign URLs from `site-studio-assets-private`; and the currently hard-disabled public proxy's metadata/download path also targets `site-studio-assets-private`. The legacy public URL fallback remains unchanged while private delivery is disabled. Extended `site-asset-urls.test.js` to assert the private owner-preview bucket selection. The public proxy's explicit 503 hard release gate remains intact; no flag was enabled and no Edge Function was deployed. Tests were not executed in this turn, so the code change is committed but not claimed as test-passing.

The two customer-facing RPCs `get_my_site_publishing_entitlement(uuid)` and `get_my_site_test_payment_transactions(uuid)` remain absent from Production's public function catalog. They were not found in the inspected billing/entitlement/test-payment migrations; the candidate app calls them for the publish-plans and Test Payments screens respectively. No replacement SQL has been invented or applied. The exact source definitions still need recovery from the complete historical migration/source archive before proposing any Production DDL.
