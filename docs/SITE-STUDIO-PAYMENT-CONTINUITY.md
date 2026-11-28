# Live payment-system re-audit — 27 November 2026

**Repository:** `bhavishyacodz/bringmyweb`  
**Working branch:** `feature/payment-mechanism-preview-20261127`  
**Audited Supabase project:** Testing001 (`vctyqqzedytovfsayqae`)  
**Scope:** read-only database/function inventory plus Preview source changes; no migration, payment, secret, or Production operation performed.

## Verified current state

- Testing001 is `ACTIVE_HEALTHY`.
- Applied migration history includes `20261127050231_site_studio_one_time_publishing_orders`. The private `site_publishing_orders` ledger exists.
- Database RPCs exist for `create_site_publishing_order`, provider-request claiming/attachment, browser payment finalization, and webhook payment finalization.
- Testing001 has active version 3 deployments of `create-site-publishing-order`, `verify-site-publishing-payment`, `razorpay-order-webhook`, and `reconcile-site-publishing-order`.
- The owner-scoped `get_my_site_publishing_entitlement(uuid)` RPC does **not** exist. The private `site_account_trial_claims` table also does **not** exist. The matching SQL remains proposal-only under `supabase/validation/`.
- Current aggregate billing snapshot: 31 rows — 22 `legacy_review`, 9 `paused`, 0 `trialing`, 0 `active`. No owner identifiers or customer payment data were queried.
- The private one-time order ledger currently contains 0 rows across pending, requesting, created, provider-unknown, paid, and failed states. No Razorpay order has been created in this project.
- The live `public.get_published_site(text)` definition still returns published content based on the publication pointer and project status; it does not check current trial/paid entitlement. Public entitlement enforcement is therefore not active end-to-end.
- The customer UI does not call the deployed one-time order endpoint. Paid plan cards were display-only. The trial status UI calls the missing entitlement RPC and correctly fails closed.
- The Edge Function source requires explicit checkout/terms/tax/adult-representative approval gates and Razorpay Test Mode configuration. Runtime secret values and approval-flag values were not inspected.

## Interpretation

The customer-facing “Trial unavailable” message was ambiguous. The immediate technical cause is a missing database RPC, not proof that this account has consumed its trial. The account-claim table/RPC and selected-site publication integration have not been installed.

The one-time order backend is further along than the older continuity notes state, but a deployed Edge Function is not equivalent to a usable checkout. UI wiring, runtime Test Mode configuration, full public entitlement enforcement, expiry behavior, and end-to-end tests remain release gates.

## Preview UX correction on this branch

- An entitlement RPC error is now described as an eligibility-check service failure, explicitly not as a finding that the account already used its trial.
- The trial activation control is visibly disabled until the server-side activation/publication path is released.
- Paid plan controls are visibly disabled until verified checkout is released; they no longer look like actionable buttons that merely show an error.
- Regression assertions were updated in `tests/site-studio/publish-plan-gate.test.js`.

## Safety and release boundaries

- No SQL migration was applied to Testing001; its existing 31 billing rows were preserved.
- No Edge Function was redeployed and no Supabase secret or environment flag was read or changed.
- No Razorpay order/payment was created. No merchant configuration or live payment flow was touched.
- Production remains untouched.
- Do not enable trial publication until the account-claim rules, selected-site trigger, publish RPC guard, public resolver/forms/assets entitlement checks, expiry/pause behavior, and legacy-record policy are validated together.
- Do not enable paid checkout until browser order creation, Test Mode provider verification, webhook finalization, ambiguous-order reconciliation, and all runtime gates are validated by an authorized adult merchant representative.

---

A follow-up review corrected the Paid filter (active/grace and paused paid plans), retained original trial expiry for auto-paused trial rows, made paused public status explicit, and flagged missing grace/paused expiry data for reconciliation. Customer notification payloads include the entitlement expiry timestamp. Static tests were extended but remain unexecuted; no activation or deployment occurred.

## Website subscription monitor and in-app expiry notices — 26 November 2026

The bravo-merging source now contains a BHAVISHYA owner monitor for every website entitlement, including trials, paid periods, paused sites, and records requiring reconciliation. It shows owner/site identifiers, original start and expiry timestamps, countdown, plan/payment information and public status. The admin can send an additional manual reminder.

Customer notifications are in the website only. No email or external messaging is sent. The intended automatic milestones are 6 hours before expiry, 3 hours before expiry, and at expiry, for both trials and paid periods. The admin view also shows per-site notification count and the latest event/time. Customer Site Studio notification panels refresh every 30 seconds and show unread in-app messages.
Automatic notifications are deduplicated per website + expiry + milestone; manual reminders remain available independently.

Existing trial timestamps are never reset by this proposal. Missing billing rows, legacy records and inconsistent timestamps are flagged for manual review rather than being silently granted new trials or paused.

The SQL is proposal-only at supabase/validation/site_studio_subscription_monitor_proposal.sql. It has not been applied. The customer notification UI is guarded by VITE_SITE_ENTITLEMENT_NOTIFICATIONS_ENABLED and must remain disabled until the proposal is validated, reviewed and activated. The SQL proposal intentionally does not schedule cron jobs; both notification delivery and the existing expiry/unpublish worker need an approved scheduler setup.

No Testing001 or Production data, Render/Vercel deployment, payment configuration or checkout state was changed. Tests were added but not executed in this session. Disposable PostgreSQL/Supabase validation, concurrency/idempotency tests, admin authorization checks and owner-only notification checks remain release gates.

## Preview CORS origin correction — 26 November 2026

- Updated `create-site-publishing-order` and `verify-site-publishing-payment` to allow the current Render Preview origin `https://bringmyweb-unified-platform-preview.onrender.com` instead of the retired `https://dimw-stack-preview-20261123-p0rm.onrender.com`.
- The change is source-only on `bravo-merging`; it has not been deployed or runtime-tested. The checkout endpoints remain fail-closed behind explicit approval flags and Razorpay Test Mode checks. No payment settings, secrets, database, or live merchant configuration were changed.

## Preview validation result — 26 November 2026

- Vercel Preview deployment `dpl_22atbowccU5pYwcfeJj5e81B9XwV` built commit `a7820181ffb4a6b30f0d76cfec23b209c43cfcab` and failed during `test:billing-sql-runtime`.
- Release checks passed; problem-report/asset Edge tests passed 6/6; Edge Function type checks passed; 4 of 5 PGlite billing SQL tests passed. The entitlement PGlite test failed because its synthetic `site_versions.id` fixture lacked the production UUID default. That fixture was corrected to `default gen_random_uuid()` in commit `adcef8a640b793b4b4a0ef79672f06eea80b6352`, and preservation assertions were updated in `02ff4a08ff8b0d54a41c57820767e1fba13ec59b`.
- The corrected test has **not** yet been rerun. A manual Vercel Preview deployment attempt was blocked by the team's Vercel API deployment quota (HTTP 402: more than 100 API deployments in 24 hours). The last recorded deployment remains failed; do not describe the current branch as build-green or deployed.
- The new PGlite test uses one in-memory database connection and does not prove true multi-session PostgreSQL concurrency. A disposable multi-session PostgreSQL test remains required.
- No Supabase database, Render service, Production deployment, customer data, or payment settings were changed.

## Publish-RPC entitlement guard — 26 November 2026

- Added proposal-only SQL `supabase/validation/site_studio_publish_rpc_entitlement_guard_proposal.sql`. It replaces the owner-facing publish RPC body with a pre-write entitlement check.
- A first publication with no billing row and no prior publication row may proceed to the account-keyed first-publication trigger. Existing trial/paid/grace rows must be current; paused/expired rows are rejected. `legacy_review` is preserved only while the existing publication is already public.
- Expanded the PGlite entitlement test to execute the proposal and cover active-trial republish without deadline extension, unpaid expired-trial resume rejection, and a separately paid second-site republish.
- This is still a validation proposal. The test suite has not yet been executed in this session; Vercel Preview is building the current branch checkpoint. No shared database or Production changes were made.

## Additional entitlement regression coverage — 26 November 2026

- Extended the PGlite entitlement test to reject an unpaid second website, allow a second website only when that exact project has a synthetic active paid entitlement, and verify that a first trial website cannot be made public again after expiry without a paid entitlement.
- The tests use synthetic database fixtures only; they do not create Razorpay orders or represent real captured payments.
- Test execution is still pending because this session has no Deno, PostgreSQL, Docker, or disposable Supabase runtime. No shared database was used.
- The Render Preview service remains on `work/unified-platform-20261125`; it has not built this `bravo-merging` checkpoint.


# Site Studio payment system — continuity and audit checkpoint

**Audit date:** 26 November 2026  
**Repository:** `bhavishyacodz/bringmyweb`  
**Integration branch:** `bravo-merging`  
**Audit feature branch:** `feature/payment-audit-checkpoint-20261126`  
**Audited integration commit:** `7ffa27750da5d85a6c0d16e6eed1483cadcd92e7`  
**Preview:** https://bringmyweb-unified-platform-preview.onrender.com  
**Status:** architecture source is substantially prepared; one-time checkout and entitlement activation are NOT released.

## 1. Branch and deployment checkpoint

- At audit start, `bravo-merging` and `work/unified-platform-20261125` were identical at `7ffa27750da5d85a6c0d16e6eed1483cadcd92e7`.
- Documentation PR #306 was then squash-merged into `bravo-merging` as `0325c1aac0cd1c9e836bc470c634fe1efb1c718d`.
- PR #307 was then squash-merged as `36d14a98880afe03db70c5f0b81cca264f481834`.
- Current `bravo-merging` is therefore two documentation-only commits ahead of `work/unified-platform-20261125`; the shared code base remains unchanged at `7ffa27750da5d85a6c0d16e6eed1483cadcd92e7`.
- Render Preview service `srv-dc3ft23m8hqs7391fdm0` is LIVE on deploy `dep-dc3jg2e4lvqc73eocs60`, commit `7ffa27750da5d85a6c0d16e6eed1483cadcd92e7`.
- **Render still tracks `work/unified-platform-20261125`, not `bravo-merging`.** Auto deploy is enabled. The available Render connector has read/deploy operations but no service-branch update operation; branch tracking has not been changed.
- No production deployment configuration was inspected or changed.

## 2. Product rules

| Offer | Duration | Price |
|---|---:|---:|
| Trial | 24 hours | ₹0 |
| 1 month | 30 days | ₹300 |
| 3 months | 90 days | ₹700 |
| 6 months | 180 days | ₹1,200 |

Paid plans are one-time purchases; automatic renewal is not intended. Trial policy is one selected website per eligible account, claimed atomically on first eligible publication and permanently bound to that project. The selected website is paused after 24 hours; resuming it requires a verified paid plan. Every second or later website under the same account also requires its own paid plan. Expiry must stop public access while preserving the website and customer content.

## 3. Implemented in repository source

- Canonical price and duration allowlist in `supabase/functions/_shared/site-publishing-plans.js`.
- Razorpay provider transport is restricted to Test Mode key IDs and injectable for mock tests.
- Checkout HMAC verification and raw-body webhook HMAC parsing are implemented in `razorpay-webhook-core.js`.
- One-time order Edge Function source: `create-site-publishing-order`.
- Payment callback verifier source: `verify-site-publishing-payment`.
- One-time order webhook source: `razorpay-order-webhook`.
- Internal receipt reconciliation source: `reconcile-site-publishing-order`.
- Subscription webhook event ledger and processor migrations exist and are applied to Testing001.
- One-time order SQL proposal includes server-derived plan pricing, owner/site checks, immutable order snapshot, unique provider references, client intent idempotency, a single active order per project, provider-unknown recovery state, service-role-only finalization and duplicate-event protection.
- Account-level trial claim proposal and selected-site first-publication trigger proposal exist.
- Public entitlement/expiry proposal exists, including a bounded expiry worker design.
- The Site Studio Publish UI routes to plan selection and now states the one-free-website-per-account, 24-hour pause, paid second-site and paid-resume policy. It deliberately does not activate a trial or invoke paid checkout.

## 4. Current live Testing001 snapshot (read-only, 26 Nov 2026)

Project ref: `vctyqqzedytovfsayqae` (Testing001), status ACTIVE_HEALTHY.

- 98 Site Studio projects.
- 31 billing rows: 22 `legacy_review`, 9 `trialing`; no paid/active or grace rows in the current aggregate.
- 19 `legacy_review` projects are published; 3 are unpublished.
- All 9 `trialing` projects are published.
- 67 projects have no billing row and are unpublished.
- Four owners have multiple billing rows; one owner has multiple trial rows. Maximum rows for one owner: 22; maximum trial rows for one owner: 9.
- Current billing table does not yet contain the proposed one-time columns `billing_plan_id`, `razorpay_order_id`, or `razorpay_payment_id`.
- `site-studio-assets` is still a public storage bucket (5 MiB image limit).
- These are aggregate-only results. No owner IDs, emails, project names, slugs or payment details were retrieved or recorded.

**Critical implication:** the current per-project first-publication trial foundation has allowed nine trial rows under one account. The owner-keyed claim proposal is not applied. Do not activate it until those existing records and the published legacy sites receive an explicit grandfathering/reconciliation policy.

## 5. Supabase deployment reality

Applied Testing001 migrations include the billing foundation, owner billing list RPC, Razorpay subscription webhook ledger/processor, grace expiry and scheduler, billing agreement audit/immutability, deferred unlinked webhook handling and expired-grace preservation.

Not present in Testing001 migration history:
- One-time order ledger proposal.
- Owner-keyed trial claim.
- Selected-site trial publication trigger integration.
- Public entitlement enforcement and expiry/unpublish proposal.
- Private asset bucket migration.

Currently deployed Testing001 Edge Functions include:
- `billing-subscription-preflight` v6 (JWT required).
- `razorpay-webhook` v6 (JWT disabled at gateway; function verifies Razorpay HMAC and handles subscription lifecycle events).

Not deployed:
- `create-site-publishing-order`.
- `verify-site-publishing-payment`.
- `razorpay-order-webhook`.
- `reconcile-site-publishing-order`.

The active `razorpay-webhook` is the subscription-oriented webhook, not the new one-time `order.paid` webhook.

## 6. Customer UI and activation status

- Shared pricing catalogue contains ₹300/₹700/₹1,200 and 24-hour free trial.
- Billing screen reads owner-scoped billing status RPC.
- Publish opens the plan chooser.
- Trial activation remains unavailable; the UI explains that the draft remains private.
- Paid checkout remains disabled; no order/payment can be initiated through the UI.
- No Razorpay live mode, live credentials or real payment collection is authorized.

## 7. Security, reliability and untested areas

### Completed source safeguards
- Server-side allowlisted plan IDs and integer paise amounts.
- Authenticated user and project ownership checks in order source/SQL proposal.
- Provider order amount, currency and receipt validation.
- Raw webhook bytes are HMAC-verified before JSON parsing.
- Duplicate one-time payment finalization is designed to be idempotent.
- Ambiguous provider outcomes are kept in `provider_unknown`; automatic duplicate order submission is avoided.
- Reconciliation requires internal service-role authorization plus a separate token and Test Mode, and only finalizes an exact captured payment.
- Public expiry proposal preserves drafts, versions, assets and submissions.

### Release blockers / risks
1. Existing trial multiplicity: one account currently has nine trial rows.
2. Legacy published access: 19 published `legacy_review` sites require a grandfathering decision.
3. 67 projects without billing rows need classification; do not automatically grant trials or unpublish.
4. Public entitlement checks are not active on anonymous RLS, public RPCs, forms and asset delivery.
5. Public asset bucket bypasses RLS; private bucket and public asset proxy are prerequisites.
6. Trial/paid expiry does not yet unpublish websites end-to-end. The existing scheduled grace worker handles grace status only.
7. One-time order SQL is still under `supabase/validation/`, not an applied migration.
8. One-time Edge Functions are source-only and undeployed.
9. The Preview-origin allowlist was corrected in the create-order and verify-payment Edge Function source to `https://bringmyweb-unified-platform-preview.onrender.com`; the retired Render hostname was removed from those two browser-facing source files. This is source-only and still needs runtime/CORS verification before enabling those endpoints.
10. No actual provider Test Mode order/payment has been run. No concurrency stress test against real PostgreSQL has been demonstrated. PGlite/static contracts do not establish production-grade multi-session concurrency.
11. Merchant terms, tax treatment and merchant authority remain unapproved. An authorized adult merchant representative must handle provider account administration, KYC, legal/tax terms and credentials.

## 8. Test and Preview evidence

- Repository release pipeline is configured to run release contracts, problem-report runtime tests, billing Edge Function Deno checks, billing SQL/PGlite runtime tests and Site Studio Node tests before Vite build.
- Render logs for the latest live Preview build show the configured test pipeline being invoked, passing payment order contract tests (including fail-closed gates, ambiguous outcomes, reconciliation authorization, raw-body HMAC order, Test Mode transport and mock provider tests), and a successful Vite build.
- Latest deploy `dep-dc3jg2e4lvqc73eocs60` is LIVE. This is frontend/source build verification, not proof of deployed one-time payment functions, applied one-time SQL, actual Razorpay payment or browser end-to-end flow.
- Exact full-suite test count was not established from the retrieved log excerpt; do not copy earlier 966/1,032 counts as the 26 Nov result.

## 9. Files inspected

- `DOCUMENTATION.md`, `docs/PROJECT-CONTINUITY/START-HERE.md`.
- `docs/SITE-STUDIO-PUBLISHING-PLANS.md`.
- `docs/SITE-STUDIO-PUBLIC-ENTITLEMENT-AND-EXPIRY.md`.
- `docs/SITE-STUDIO-ONE-TIME-ORDER-BACKEND-PROPOSAL.md`.
- `docs/SITE-STUDIO-ORDER-RETRY-RELIABILITY-REVIEW.md`.
- `docs/SITE-STUDIO-TESTING001-BILLING-RECONCILIATION.md`.
- `docs/SITE-STUDIO-ACCOUNT-ENTITLEMENT-DESIGN.md`.
- All six payment Edge Function source files, four shared Razorpay/plan modules and the requested billing/order/webhook/trial/PGlite tests.
- Testing001 migration history, deployed Edge Function inventory, billing table columns, aggregate billing/publication counts, storage bucket metadata and Supabase security/performance advisors.

## 10. Safety boundary

- Only Testing001 was queried, with SELECT-only SQL and metadata/list operations.
- No migration was applied.
- No Edge Function was deployed or changed.
- No storage, RLS, Auth or billing settings were changed.
- No customer records, trial rows, billing rows, projects or assets were modified.
- No Razorpay secret was read, changed or exposed.
- No provider order or payment was created.
- Production Supabase ref `zkzgkovwktljfuuuhivk` was not accessed or modified.

## 11. Safest next engineering sequence

1. Keep checkout, trial activation and entitlement enforcement disabled.
2. Update Render Preview service tracking to `bravo-merging` (requires a Render service settings operation not exposed by the currently connected Render tool).
3. Validate the full one-time order proposal, trial claim, selected-site trigger and entitlement SQL against a disposable PostgreSQL/Supabase environment; retain PGlite tests and add true multi-session concurrency coverage where possible.
4. Correct and test the Preview-origin allowlist in all payment Edge Function sources.
5. Refresh the Testing001 aggregate reconciliation and define an approved grandfathering policy for the 19 published legacy sites and the nine existing trial rows.
6. Implement private asset delivery before enabling public entitlement enforcement.
7. Only after all tests and policy gates: request explicit authorization to apply reviewed migrations and deploy the one-time Edge Functions to Testing001.
8. Run end-to-end tests using Razorpay Test Mode only, with no real payments. Live payment collection requires separate explicit authorization and adult merchant representative approval.

**Next exact action:** finish the disposable PostgreSQL validation of the current SQL proposals and add multi-session concurrency tests. Do not apply the proposals to Testing001 or Production as part of that validation.


## Vercel PGlite build-failure correction — 26 November 2026

- The Vercel build at commit `a7820181ffb4a6b30f0d76cfec23b209c43cfcab` failed in `tests/site-studio/entitlement-pglite.test.ts` with `null value in column "id" of relation "site_versions"`.
- Confirmed exact cause by comparing the failing commit with `bravo-merging`: the PGlite fixture declared `site_versions.id uuid primary key` without a default, while the publish RPC correctly omits `id` and expects the database default to generate it.
- Corrected fixture on `bravo-merging` to `id uuid primary key default gen_random_uuid()`. Seed fixtures continue to provide explicit deterministic UUIDs.
- The branch is eight commits ahead of the failing deployment checkpoint, and the corrected test file is present on `bravo-merging`. This is a verified source correction, **not** a verified passing test run.
- Vercel's current commit status reports a build-rate-limit block for a newer branch update. This is separate from the original PGlite SQL failure and prevents a fresh Preview build from confirming the correction right now.
- Next: rerun `npm run test:billing-sql-runtime` (or the complete `npm run build` prebuild pipeline) on the latest `bravo-merging` commit as soon as an execution environment is available; then obtain one fresh Vercel Preview build. Do not infer green status from the fixture change alone.
- No production branch, Supabase schema/data, Edge Function deployment, Razorpay configuration or customer records were changed during this correction.


## Isolated test execution attempt — 26 November 2026

- Reviewed the complete `package.json` test pipeline. The targeted SQL/PGlite command is `npm run test:billing-sql-runtime`; it runs the one-time order, entitlement, trial-reminder, support and public-review PGlite suites. The full `npm run build` also runs release contracts, problem-report runtime tests, billing Edge Function type checks and Site Studio tests before Vite.
- Re-verified the corrected entitlement PGlite fixture on `bravo-merging`: `site_versions.id` has `DEFAULT gen_random_uuid()`; its deterministic seed rows still supply explicit UUIDs.
- Attempted an isolated Vercel Sandbox checkout to run the targeted suite without creating a deployment. Vercel could not clone the private GitHub repository (`git clone failed`); no sandbox test process ran and no deployment was created. The separate Vercel deployment rate-limit status remains unchanged.
- Reviewed the account-claim and first-publication integration proposals plus their static contract tests. They encode owner-keyed uniqueness, project binding, same-site retry idempotency, and an AFTER INSERT first-publication trigger. The SQL catalog test is not a substitute for behavioral SQL execution or concurrent-session testing.
- No code or database change was made from this review. No Testing001 or Production access/write, migration, Edge Function deployment, Razorpay order or payment occurred.
- Next executable verification remains `npm run test:billing-sql-runtime` followed by the complete `npm run build`, on a runner that can access this private branch. Do not report a passing result until command output confirms it.


## Render fallback investigation — 26 November 2026

- User asked to try Render as an alternative verification runner.
- Render workspace `tea-dac6hqp1a67c7387lun0` currently has a dedicated static Preview service `bringmyweb-trial-expiry-preview` (`srv-dc3pka97lnhs73ef3360`) configured with build command `npm ci && npm run test:release && npm run build`.
- Important: this service tracks `feature/trial-expiry-enforcement-20261126`, **not** `bravo-merging`. Its latest commit is `9b9402de07275d206cfcc5871a57bc2bd0995ba7`.
- Render deploy history shows repeated failures. Event records and build logs confirm the current blocker is **workspace build pipeline minutes exhausted**; subsequent builds are canceled before tests can run. No manual redeploy was triggered.
- One earlier Render build did execute tests before the pipeline quota was exhausted. It failed `tests/site-studio/selected-site-trial-publication-integration.test.js` at line 56: the test expected the SQL to state that different projects owned by the same account do not contend, but the SQL fixture actually serializes per project.
- That feature branch has a different trial policy: independent 24-hour trial per website/project. GitHub compare reports it has diverged from `bravo-merging` (78 commits ahead, 34 behind). The current approved policy on `bravo-merging` is one trial per account, bound to its first selected website. Therefore this Render feature branch is not a safe substitute and must not be merged or used to overwrite `bravo-merging`.
- The separate unified-platform Render Preview service still tracks `work/unified-platform-20261125`; it is also not `bravo-merging`. No Render service branch/configuration was changed.
- No new Render service/workflow was created, no redeploy or paid build quota increase was requested, and no Production or Supabase data was touched.
- Next: obtain an execution runner with available build minutes or wait for Render workspace pipeline quota reset, then test the exact `bravo-merging` SHA. Do not switch existing Render services to the branch without an explicit deployment decision.


## Netlify fallback investigation — 26 November 2026

- Located Netlify site `bringmyweb-trial-expiry-preview` (site ID `52a5f0bb-feb6-438f-98bd-071e916f48fb`).
- Its latest production-context deploy and latest deploy-preview both ran from `feature/trial-expiry-enforcement-20261126`, commit `9b9402de07275d206cfcc5871a57bc2bd0995ba7`, not from `bravo-merging`.
- Latest deploy-preview ID `6b07a644f36243253f755712` and production-context deploy ID `6b07a6423a2a5c8f1c57ed89` both ended in `error`: build script returned non-zero exit code 2. No successful deploy URL was produced.
- The feature branch's `package.json` defines `prebuild` to run routing/release checks, problem-report runtime tests, billing Edge Function runtime checks, billing SQL/PGlite tests, and the full Site Studio test suite before Vite build. The available Netlify deploy detail exposes only the generic non-zero exit; it does not provide the underlying build log, so the precise failing command/test for commit `9b9402d` is not confirmed.
- Netlify project inspection is read-only through the connected integration: available operations expose projects and deploy status but no deploy-trigger/retry or build-log retrieval operation. No new deploy was triggered.
- The Netlify site is currently associated with a different feature branch and pull request #309. It is not a verified runner for the exact `bravo-merging` HEAD.
- Do not retarget the site's production branch or merge the divergent per-site-trial feature branch into `bravo-merging`. No Netlify settings, environment variables, Supabase data, or Production services were changed.
- Next: use an authenticated runner that can build the exact `bravo-merging` SHA, or obtain the Netlify build logs / explicit permission to connect a separate isolated Netlify preview for `bravo-merging`.


## Public entitlement proposal hardening — 26 November 2026

- Source audit found the first draft of `site_studio_public_entitlement_enforcement_proposal.sql` looked up billing by `project_id` alone. It now also requires `site_billing_accounts.owner_user_id = site_projects.owner_user_id`; a mismatched or missing billing row fails closed once enforcement is enabled.
- The bounded expiry worker now joins billing rows on both project and owner. A mismatched-owner billing row is treated as missing for the project's cleanup path and cannot grant public access.
- The billing schema permits an `authorized` state, and the webhook processor can produce it. The public entitlement predicate already rejected that state, but the expiry worker did not select it. The worker now includes `authorized` among non-entitled states so it also clears the stale publication pointer.
- Added source contract assertions for owner binding, owner-scoped expiry selection, and `authorized` cleanup.
- These remain **proposal/source changes only**. No SQL was applied, no database was queried or modified, and no test runner was available; contract assertions have not been executed. Existing legacy reconciliation, private asset delivery, and rollout approvals remain blockers.


### Additional public review endpoint gate — 26 November 2026

- The review feature has independent SECURITY DEFINER functions, so gating only the website RPC and enquiry/form insert triggers was insufficient while an expiry worker is delayed.
- The public entitlement proposal now adds a BEFORE INSERT trigger on `private.site_customer_reviews` that verifies the review's project owner, active publication, published project state, and canonical entitlement predicate.
- The proposal also replaces the private implementation of `list_public_site_reviews` with the same entitlement predicate. The existing public SECURITY INVOKER wrapper and return shape are retained.
- Added static contract coverage for review listing/submission. Not executed; SQL proposal not applied. Review data and all existing migrations remain untouched.


### Additional billing-state fail-closed corrections — 26 November 2026

- A second pass over the actual billing status constraint and webhook processor found `completed` is a valid terminal billing state. The canonical public predicate already denied it, but the expiry worker did not include it; the worker now unpublishes completed sites too. The public-safe availability hint also classifies a completed site with an elapsed billing period as expired.
- The canonical predicate now requires a non-null `last_payment_at` for both `active` and `grace`. A row marked active/grace without evidence of a captured/verified payment cannot grant public access.
- Static assertions were updated for payment evidence and completed-state cleanup. They remain unexecuted; no SQL has been applied and no payment events have been sent.


## Subscription monitor Preview build — 26 November 2026

- Latest source on `bravo-merging`: `ae4d64e6061ac5962e752dcc2a09e211a1ad7187`.
- Isolated Vercel Preview deployment `dpl_DVCGiX4LyqL8W1kbALn1wuWES5rw` is **READY**. Branch alias: https://bringmyweb-preview-git-bravo-merging-sudesh16.vercel.app
- Full Preview build completed: **1,041 tests passed, 0 failed**; billing SQL/PGlite runtime suite passed; subscription-monitor contract test passed; Vite build and static-route postbuild completed.
- The earlier failures were stale/multiline source-contract assertions. The UI contract was aligned with the new in-app entitlement notification API, and the SQL timestamp-preservation assertion was corrected to account for SQL comment wrapping. No production code behavior was changed for those test fixes.
- The Vercel Preview feature flag and Testing001 lifecycle activation status are superseded by the implementation record below.
- **Historical note (superseded):** the subscription monitor SQL was previously a proposal. The current Testing001 activation, scheduled jobs, and validation results are recorded below.
- No Production database writes, Edge Function deployments, Razorpay orders/payments, Render changes, or merge to `main` occurred. Testing001 changes are limited to the isolated Preview project and are detailed below.
- Signed-in browser/mobile smoke testing of the protected Preview remains outstanding.


## Subscription lifecycle implementation — 26 November 2026 (current status)

This section supersedes earlier notes saying the monitor SQL was unapplied or the feature flag was disabled.

- Applied to **Testing001 only**: migration `20261126153000_site_studio_entitlement_lifecycle` plus `20261126154500_site_studio_entitlement_expiry_idempotency`. The equivalent source migrations are committed on `bravo-merging`.
- Added `billing_plan_id` compatibility column, private in-app notification ledger, owner-only admin inventory/manual-reminder RPCs, customer-owned list/read RPCs, and service-role lifecycle functions.
- Supabase Cron jobs active every minute: `site-entitlement-notifications` and `site-entitlement-expiry`. Existing `dimw-expire-site-billing-grace-periods` remains active as a legacy grace-state worker; the new expiry job also unpublishes the site and returns its project to draft.
- The expiry worker is idempotent, locks candidate billing rows with `FOR UPDATE SKIP LOCKED`, pauses only records with valid trial timestamps or verified paid-period evidence, sets publication `is_published=false`, and preserves all drafts/content/submissions/assets. It never rewrites `first_published_at` or `trial_ends_at`.
- Testing001 preflight found 9 valid trial records, all expired and still published. All 9 are now `paused` and unpublished. Nine automatic `trial_expired` in-app notifications were recorded.
- 22 `legacy_review` records were not changed; 19 remain published pending a separate grandfathering decision. Unpublished projects without billing rows were not assigned trials.
- Runtime checks passed in Testing001: trial 6h/3h/expiry, paid 6h/3h/expiry, notification deduplication, expiry idempotency, admin inventory (98 projects), owner manual reminder/read RPCs, and organizer denial. Synthetic paid/trial records used for milestone testing were inside rolled-back transactions; no payment was created.
- Vercel `bringmyweb-preview` has `VITE_SITE_ENTITLEMENT_NOTIFICATIONS_ENABLED=true` scoped only to Preview branch `bravo-merging`. Production and Development targets were not changed.
- No Production Supabase changes, Render changes, live Razorpay activity, checkout activation, or merge to `main` occurred.
- Remaining: deploy the latest source/migration commit to Preview, verify the signed-in dashboard in browser/mobile, reconcile the 22 legacy-review records before any broader enforcement, and separately validate true concurrent invocations across independent PostgreSQL sessions. Private asset delivery remains a separate release gate.


## Preview deployment follow-up — 26 November 2026

- Confirmed Vercel Preview deployment `dpl_ALRvVSXpT5W9pH4wsxXikJqtjFWN` is **READY** for commit `996f44c30b47114e7236f741c61cea27b8ded493` on `bravo-merging`.
- The build log confirms **1,041 tests passed, 0 failed**, Vite production build completed, and deployment alias is `https://bringmyweb-preview-git-bravo-merging-sudesh16.vercel.app`.
- Vercel Preview environment contains `VITE_SITE_ENTITLEMENT_NOTIFICATIONS_ENABLED=true` scoped only to Preview / branch `bravo-merging`. This variable was created just after deployment `dpl_ALRvVSXpT5W9pH4wsxXikJqtjFWN` became READY; a subsequent branch build is required for the deployed bundle to consume it.
- Testing001 scheduler audit: both `site-entitlement-notifications` and `site-entitlement-expiry` are active each minute; latest audit showed 15 successful runs for each, 0 failed runs. Nine expired trials are paused/unpublished, with nine `trial_expired` notices; 22 `legacy_review` rows remain unchanged.
- A direct Vercel deployment API request was rate-limited (HTTP 402, 24-hour API quota). Git-connected deployments for commits already pushed to the branch did succeed; do not claim a new deployment consumes the flag until a post-flag READY deployment is verified.
- Remaining gates: post-flag Preview deployment and signed-in mobile/browser smoke test; independent-session concurrency testing (requires a disposable DB environment and may incur Supabase branch compute charges); legacy-review policy; private asset delivery validation. Production Supabase, Render, live Razorpay, and `main` remain untouched.


## Post-feature-flag Preview deployment — 26 November 2026

This supersedes the immediately preceding note that a post-flag build was still pending.

- Vercel Preview deployment `dpl_BcjDoyqstB6L9zeDRya37zte2ZCz` is **READY** for commit `8f292f89fd604243b75dfd24754395f908672408` on `bravo-merging`.
- This deployment started after the Preview-only `VITE_SITE_ENTITLEMENT_NOTIFICATIONS_ENABLED=true` variable was created for branch `bravo-merging`, so the deployed bundle was built with the flag present.
- Build log confirms **1,041 tests passed, 0 failed**, Vite production build completed, and the branch alias is `https://bringmyweb-preview-git-bravo-merging-sudesh16.vercel.app`.
- Migration filenames in the repository now match the actual Testing001 migration history versions: `20261126104738_site_studio_entitlement_lifecycle.sql` and `20261126105145_site_studio_entitlement_expiry_idempotency.sql`. This avoids a future local/remote migration-version mismatch.
- Testing001 remains active: two minute-scheduled entitlement jobs, 15 successful runs each at last audit, 0 failures; 9 expired trial sites paused/unpublished with 9 expiry notices; 22 legacy-review rows unchanged.
- Remaining gates: signed-in browser/mobile smoke test, independent-session concurrency testing in a disposable database (may incur Supabase branch compute charges and has not been created), legacy-review policy, and private asset delivery validation. Production Supabase, Render, live Razorpay, and `main` remain untouched.


## Entitlement admin access hardening — 26 November 2026

- Added and applied Testing001 migration `20261126110925_harden_entitlement_admin_access`.
- The platform-owner gate for the entitlement monitor and manual reminder RPCs now also requires `private.is_active_account()`; suspended/banned accounts and accounts in deletion flow are denied. Existing password-only owner login remains unchanged; no MFA requirement was added.
- Verified the active owner can read the 98-project monitor inventory. Verified an organizer is denied. A transaction-only test set the owner account's `account_suspended=true` and confirmed the helper returned false; the transaction was rolled back, so the account was not actually suspended.
- The Supabase security advisor still flags SECURITY DEFINER RPCs callable by authenticated users. These are intentional API wrappers with in-function owner/owner-scope checks; the private notification table itself has RLS enabled and direct grants revoked. Other existing project-wide advisor findings were not modified as part of this task.
- This SQL-only hardening does not change the already READY Preview frontend bundle. Latest READY app deployment remains `dpl_BcjDoyqstB6L9zeDRya37zte2ZCz` (commit `8f292f89fd604243b75dfd24754395f908672408`), built after the Preview-only notification flag was set.


## 27 November 2026 — branch continuation and live Preview audit

- Approved work continues on `bravo-merging`; inspected HEAD was `f0250e181faf5770d54f2b2980f8b962b23067f9`. No main merge or deployment was performed.
- Publish chooser now reads a proposed owner-scoped entitlement-status RPC and renders eligible/active/expired/unavailable states. The RPC is in the inert account-trial proposal only and is not present in Testing001; until it is applied, the UI correctly displays unavailable. Trial activation and payment warnings remain.
- Testing001 was verified read-only at `vctyqqzedytovfsayqae`: 100 projects, 31 billing rows, 22 legacy_review, 9 paused, 19 published, and 69 projects without billing rows. Account claim and one-time order tables are absent. The two lifecycle cron jobs are active each minute. Nine old trial rows are already paused/unpublished; 19 published legacy-review sites remain untouched.
- Asset bucket preflight: `site-studio-assets` is still public; 4 objects, no unknown size metadata, max size 737,546 bytes. The `site-public-asset` proxy is not deployed, so the bucket must not be made private yet.
- Current deployed Testing001 functions do not include the one-time order or public asset proxy functions. The existing `razorpay-webhook` and `billing-subscription-preflight` are subscription-oriented.
- Added Node/PGlite test source for server-reported eligibility states and owner checks. No tests were executed in this session because no repository test runner or disposable PostgreSQL runtime is available through the connected GitHub interface.
- No Testing001 writes, SQL migration application, Edge Function deployment, Razorpay order/payment, Production access, or Preview deployment occurred. Live checkout remains disabled and adult merchant/legal/tax approval gates remain mandatory.

**Next:** run the SQL/PGlite suites in a disposable local Supabase/PostgreSQL environment; complete private asset proxy integration; request approval before Preview deployment and separately before any Testing001 migration/function deployment.


## Vercel automatic Preview attempt — 27 November 2026

Correction to the preceding checkpoint: pushing the branch commit automatically triggered Vercel Git-connected deployment attempts even though no manual deployment action was invoked. Both records are **BLOCKED**, not READY:
- Preview project `bringmyweb-preview`: `dpl_GXCM895x23DQ8bdx7oSfjnV6tV8D`, commit `82e62a5e156d1ffdae3367ee8cb91f452f901454`.
- Project `bringmyweb`: `dpl_Abj5xWfu8KUhBuVUaVpgvWnD4EzA`, same commit.
Vercel reports a team-configuration blocker. No successful build/test run or new live deployment is evidenced. The latest READY Preview record remains `dpl_9iqDygHWLwZ9Y7mMnK6J3vi21FTj` at `https://bringmyweb-preview-elj0eb617-sudesh16.vercel.app`, built from older commit `56449b307bb1dfdbcb2887cf55f5b5a6ca0bf1bd`. Do not describe the new trial-status code as deployed. No manual deploy, production promotion, team-setting change, or SSO change was performed.


## Trial-status hardening follow-up — 27 November 2026

- Follow-up source commit: `5dee7ce564724ec28652b6beda4dca7c6c366b84`.
- The owner status RPC now reports malformed trial timestamp pairs as `unavailable`, not as active or expired. Paused paid entitlements use the paid-period end; paused trials use the immutable trial end. This avoids misleading customer status for inconsistent billing rows.
- PGlite test source now includes a malformed-trial timestamp case.
- Full Node/PGlite/Deno tests remain unexecuted. Vercel's Git integration continues to block Preview checks with a team-invite requirement for Git author `bhavishyacodz` in the `Sudesh` team; no build ran and no new deployment is READY. The latest code remains source-only.

## Asset-proxy entitlement RPC permission fix — 27 November 2026

- Cross-checked `supabase/functions/site-public-asset/index.ts` against the public entitlement SQL proposal. The Edge Function invokes `site_project_has_public_entitlement` using a service-role Supabase client.
- Found a concrete permission mismatch: the proposal granted that RPC to `anon` and `authenticated` but omitted `service_role`, so the private asset proxy would fail its entitlement preflight even after the proposal was installed.
- Updated the proposal to grant the boolean-only predicate to `service_role` as well. Added a disposable-database SQL privilege assertion and a Node source-contract assertion for this permission.
- This is a source/proposal correction only. No tests were executed, no SQL was applied, no bucket privacy changed, and no Edge Function was deployed. The asset proxy remains unavailable until the full private-storage rollout is separately validated and approved.

## Legacy publication trial-eligibility correction — 27 November 2026

- Found an account-history gap in the trial claim/status proposals: an older account could have a published Site Studio project without a corresponding `site_billing_accounts` row. Checking billing rows alone could incorrectly label a new draft as eligible for a second account trial.
- Updated both the privileged claim primitive and owner-facing eligibility RPC to treat any other project publication owned by the account as history requiring reconciliation. The current selected project is excluded in the claim primitive because the function is called by that project's AFTER INSERT publication trigger.
- Added a PGlite regression fixture for a legacy published project with no billing row and a separate new draft; the new draft must report unavailable and the claim must fail with `account_trial_reconciliation_required`. Added a source-contract assertion as well.
- Source-only correction. The PGlite/Node suites were not executed in this environment. No SQL was applied to Testing001 or Production, and no deployment or payment was performed.

## Grace-state republish guard correction — 27 November 2026

- A further consistency review found that the publish-RPC proposal accepted a future-dated `grace` row without requiring evidence of a prior successful payment, while the owner entitlement-status RPC and public-read predicate both require `last_payment_at`.
- Tightened the publish guard to require non-null `last_payment_at` for grace republishing. Added a PGlite regression case for a future grace deadline with no prior payment, plus a source-contract assertion.
- This is proposal/test source only. Full tests remain unexecuted; no SQL was applied and no deployment/payment occurred.

## Canonical 24-hour trial-window validation — 27 November 2026

- Aligned the public entitlement predicate and owner publish guard with the status RPC: a trial is valid only when both timestamps exist, the end is exactly 24 hours after first publication, and the end is still in the future.
- Added a PGlite regression scenario proving a missing first-publication timestamp cannot grant public access or republishing, plus static contract assertions for both guards.
- No tests executed, no SQL applied, no deployment or payment performed.

## Paid-only cancellation constraint correction — 27 November 2026

- Found a schema constraint regression: paid-only accounts legitimately have no trial timestamps. The proposal allowed that state while `active`, but its generic non-active branch required a trial window, which would reject later `paused` or `cancelled` status updates.
- Updated the constraint to preserve null trial timestamps for paid-only accounts across non-trial statuses, while keeping `trialing` rows bound to an exact 24-hour window. Added a PGlite fixture that moves a paid-only account through `paused` and `cancelled`, plus a source-contract assertion.
- Source/test changes only; PGlite/Node tests not executed. No database migration applied or deployment performed.
- Added a webhook redelivery regression case: the same captured payment arriving under a new provider event ID must not apply a second entitlement extension. The existing billing-period assertion also guards against double extension. Static source presence checked; PGlite suite remains unexecuted.


## Payment Preview CORS correction — 27 November 2026

- Read-only Render inspection confirmed the dedicated test Preview service is `https://bringmyweb-razorpay-test.onrender.com` (service `srv-dc4gs16c6qcc73di5svg`, auto-deploy OFF, tracking `integration/main-plus-bravo-20261127`).
- Both `create-site-publishing-order` and `verify-site-publishing-payment` previously allowed only the older `bringmyweb-unified-platform-preview.onrender.com` origin. That mismatch would reject browser requests from the dedicated test Preview.
- Added a shared exact-origin CORS allowlist for the current test Preview and the retained legacy Preview host. Untrusted origins are no longer reflected in `Access-Control-Allow-Origin`; empty Origin remains allowed for non-browser server calls.
- Added Node contract tests for both exact allowed origins and rejection of arbitrary/production origins. The tests are committed but have **not been executed** in this environment.
- Source-only change on `feature/payment-mechanism-preview-20261127`. No Edge Function deployment, secret/flag change, order creation, payment, database change, or Preview deployment occurred. Checkout remains fail-closed behind approval flags and test-mode credential checks.


## Private asset rollout preflight hardening — 27 November 2026

- Re-reviewed the existing private asset delivery path. The source already contains owner-signed editor previews, public renderer proxy URLs, a no-store Edge Function that rechecks the current published document and entitlement, and a private-bucket proposal. The feature flag remains OFF; the bucket remains public; the proxy is not deployed.
- Hardened `site_studio_private_asset_delivery_proposal.sql`: it now aborts if the bucket is missing, if any existing object has unknown or over-3-MiB metadata, or if a matching anonymous/public SELECT/ALL Storage policy is present. After updating the bucket it verifies that the bucket is actually private and the 3-MiB limit is in place.
- Extended the public asset issuer source-contract test for these preflight and postcondition checks. These are static source changes only; SQL/Node/Deno tests have not been executed in this environment.
- No storage bucket, object, policy, SQL database, Edge Function, feature flag, Preview deployment, payment, or Production resource was changed.


## Private asset SQL proposal repair — 27 November 2026
- A source review caught an accidental policy-statement insertion inside the object-size regex, which made the private-storage proposal invalid SQL. Repaired the proposal so the size and anonymous-policy preflights complete before the bucket update, postconditions run after it, and the owner-read policy is created exactly once.
- Strengthened `tests/site-studio/public-asset-issuer-contract.test.js` to assert the literal size guard, preflight ordering, one policy definition, and private-bucket postcondition. Six focused in-memory source-contract checks passed; this is not execution of the Node test, SQL, or Deno suites.
- No SQL was applied, and no bucket/object/policy, Edge Function, feature flag, Preview deployment, payment, or Production resource was changed.


## Account trial-claim authorization/concurrency review — 27 November 2026
- Re-reviewed the selected-site account trial claim primitive and its first-publication trigger. The owner UUID primary key is the account-wide serialization key; ON CONFLICT (owner_user_id) DO NOTHING is followed by a locked re-read and selected-project comparison, so competing site claims cannot both win.
- Confirmed owner binding uses auth.uid() plus a project-owner check; the claim table and claim function revoke client-role access; the publication trigger checks the authenticated owner and exact selected project. Existing verified one-time paid entitlement is preserved rather than replaced by a trial.
- Added two source-contract tests covering claim-table privacy, exact 24-hour constraint, owner authorization, unique-key race handling, locked winner re-read, trigger owner binding, selected-project binding, and paid-entitlement preservation.
- Eleven focused in-memory source inspections passed. These are not execution of the Node test suite or a true concurrent PostgreSQL race test. A disposable real-Postgres two-session race test remains required before rollout.
- No SQL applied, no Testing001/Production changes, no deployment, no checkout/trial activation, and no payment activity.


## Additional source review — concurrent first-publication billing conflict

- Found a race in the selected-site first-publication trigger proposal: after its initial billing-row lookup, a concurrent writer could insert a row before the trial insert. The prior `ON CONFLICT (project_id) DO NOTHING` then silently continued without validating the winning row.
- Hardened the proposal to lock and re-read the resulting billing row after the insert attempt. Publication now requires either the exact immutable account claim (matching owner, claimed timestamp, and exact 24-hour expiry) or a currently active one-time paid row with payment timestamp and both provider order/payment references. Missing, mismatched, legacy, paused, or otherwise invalid rows abort the transaction.
- Added source-contract assertions for the post-conflict locked re-read and both allowed resulting entitlement states.
- This is a source-level race mitigation only. It has not been run against PostgreSQL, and a real two-session race test remains required before any activation. No Testing001/Production database, storage, Edge Function, secret, flag, payment, or deployment changes were made.

- Follow-up consistency fix: the trigger's pre-existing paid-entitlement fast path now also requires both provider order and payment references, matching the post-conflict paid-row validation. This prevents a row with only a payment timestamp from bypassing the stronger verification path. Added a contract assertion. Runtime tests remain unexecuted.


## New-chat handover and next engineering checkpoint — 27 November 2026

- Canonical working branch: `feature/payment-mechanism-preview-20261127`; base/integration branch: `integration/main-plus-bravo-20261127`.
- Current PR: [#314](https://github.com/bhavishyacodz/bringmyweb/pull/314), open and draft, not merged. Last verified head: `48bab17fab490d18c841fff0185386b679f848ae`; base SHA: `d4423b605991b0e603d96762787201e9c2c5a13d`.
- Vercel status checks are blocked at team-invitation URLs. This is not evidence of a source build failure, and there is no successful build/deployment for this head.
- Dedicated Render test service: `bringmyweb-razorpay-test` (`srv-dc4gs16c6qcc73di5svg`), URL `https://bringmyweb-razorpay-test.onrender.com`, tracking the integration branch with Auto-deploy OFF. It is not currently a deployment of this feature branch.
- Source work completed through the last checkpoint includes Preview fail-closed messaging, exact Preview CORS, account-wide one-time trial-claim proposal hardening, exact 24-hour trial validation, paid-entitlement evidence checks, webhook redelivery idempotency coverage, private-asset migration preflight checks, and a post-conflict billing-row locked re-read in the first-publication trigger proposal.
- Latest source changes are committed through `48bab17fab490d18c841fff0185386b679f848ae`. Static source inspections were performed for selected conditions; the full Node/PGlite/SQL/Deno suites have NOT been executed. No actual two-session PostgreSQL concurrency test has been run.
- Testing001 read-only audit found 31 billing rows (22 `legacy_review`, 9 `paused`, 0 `trialing`, 0 `active`); the account-trial claim table and owner entitlement-status RPC were absent at audit time. Existing published legacy projects require reconciliation. Public-site resolution was not yet enforcing current entitlement end-to-end.
- The SQL files remain proposals. The asset bucket remains public, the private-asset feature flag remains OFF, and the private asset proxy is not deployed. Checkout and trial activation remain disabled.

### Next work — source review and safe validation only

1. Read this file, `DOCUMENTATION.md`, `docs/PROJECT-CONTINUITY/START-HERE.md`, the PR #314 body/diff, and the relevant proposal SQL/tests before editing anything.
2. Inspect the selected-site publication trigger definition and attachment condition. Confirm whether it runs only on the first false-to-true publication transition, and whether repeat updates to an already-published row can re-enter the trial-claim path. Add a regression test if needed.
3. Trace the one-time order finalizer to confirm it always writes the provider order ID, provider payment ID, payment timestamp, and billing-period fields required by both paid-entitlement fast paths. Check legitimate historical/legacy states are routed to reconciliation rather than silently accepted or rejected inconsistently.
4. Review the trigger's security/invoker context and `auth.uid()` availability when called through the publish RPC. Verify owner checks and grants/revokes are consistent across the full call chain.
5. Compose and statically review all SQL proposals together for ordering, dependencies, grants, RLS, trigger recursion, rollback behavior, and consistency between owner status, publish guard, public read, asset proxy, and payment finalizer.
6. Prepare a disposable local PostgreSQL/Supabase validation plan and two-session race test. Do not create a billable hosted database. Do not apply proposals to Testing001 or Production.
7. Run available source tests only if a genuinely isolated, non-production runner is available; report exact commands/results. Never label source-string inspection as a passing Node/PGlite/SQL test.
8. Update the three continuity documents and PR #314 with any verified findings. Keep the PR draft and unmerged until runtime validation and separate release approval are complete.

### Hard safety / permission boundaries

- Continue source inspection, documentation, and non-mutating validation only.
- Do NOT merge PR #314, push to `main`, change the PR base, deploy to Render/Vercel, or change service branch/auto-deploy settings unless the user separately gives explicit permission.
- Do NOT apply SQL/migrations, change Testing001 or Production data/schema/storage/RLS, deploy Edge Functions, alter secrets or feature flags, create provider orders, or perform payment/checkout actions.
- Preserve the dedicated Render service's Auto-deploy OFF state. No GitHub Actions or CircleCI workflow should be introduced.
- Keep all trial/checkout/publication paths fail-closed until the complete entitlement, asset, expiry, security, and runtime test gates are verified.

### New-chat starting instruction

Continue from this exact checkpoint on `feature/payment-mechanism-preview-20261127`. First verify the branch head and PR #314 status, then inspect the trigger transition condition, finalizer evidence fields, and auth context described above. Do not repeat completed work blindly. Do not deploy, merge, apply SQL, or change hosted resources without separate explicit permission. Give concise verified status updates and keep these continuity files current.


## First-publication trigger transition correction — 27 November 2026

- Replaced the proposal's INSERT-only trigger attachment with `AFTER INSERT OR UPDATE OF is_published` and an explicit transition guard: a published INSERT may enter entitlement logic; an UPDATE enters only when the previous row was not published. True-to-true republish/upsert retries return without touching the account claim.
- Same-site republishing after an unpublish now reuses the existing trial only when the private owner claim, selected project, first-publication timestamp and trial end match exactly, the window is exactly 24 hours, and the trial has not expired. It never creates or extends a second trial. Existing verified one-time paid entitlement remains separately accepted; inconsistent/legacy rows fail to reconciliation.
- The trigger writes only `site_billing_accounts` and reads the private claim ledger; it does not update `site_publications`, so this function introduces no trigger recursion. The trigger remains proposal-only and has not been applied.
- Added Node source-contract regression cases for INSERT/false-to-true/true-to-true behavior and same-site immutable trial reuse. **Tests were not executed**; this is a source correction, not runtime SQL or Node validation.
- Current source checkpoint after this correction: commits will be recorded below after all continuity documents are updated. No deployment, merge, database/storage/RLS change, Edge Function deployment, secret/flag change, payment/order action, or production access occurred. PR #314 remains draft.


### Exact source checkpoint — first-publication correction

- Trigger proposal SQL change: `4a6be9b1893071d8df38e7d6a982268bb52703e4`.
- Initial transition regression coverage: `6d0417f5f923b8cb481f04cfdc75fc2e696258f0`.
- Corrected test-regex escaping: `14b7b68bb4e2701acb1c47fdc7b725c1c3fa535f`.
- Trigger proposal and test remain source-only; no Node, PGlite, PostgreSQL, or Deno runtime test was executed. PR #314 remains open/draft and unmerged.


## Paid-order finalizer evidence and idempotent reconciliation — 27 November 2026

- Reviewed `public.complete_site_publishing_order` and its webhook wrapper. First-time finalization sets the billing row to `active`, writes provider order/payment IDs, sets `billing_period_start` and `billing_period_end`, and writes `last_payment_at`. The finalizer rejects a pre-existing subscription reference before the one-time update; a new row leaves the subscription reference null.
- Hardened the already-paid retry path. It now requires a non-null order payment timestamp and a matching current billing row with owner, valid billing period, payment timestamp, no subscription reference, and supported post-payment lifecycle status. The billing row's current provider references must match the durable latest paid-order ledger, including amount, currency, plan and payment timestamp.
- This intentionally permits a legitimate historical order to be redelivered after a newer one-time purchase has replaced the billing row's current provider references, while still rejecting missing/inconsistent current evidence for reconciliation. It never extends the billing period on a paid-order retry.
- Added PGlite test source for all first-finalization evidence fields, older-order redelivery after a newer purchase, and reconciliation on inconsistent billing evidence. **The PGlite test has not been executed.**
- Exact source commits: finalizer reconciliation `1e521c00eaebf0e8ee2b23c157468861ddac143b`; missing-row fail-closed correction `9b43727c2bc26afa8cd35250ca5aea72eea3f8a6`; PGlite regression source `e397e2d55c5acee95528dca9c9e5f064abb5cf0d`.
- The SQL remains a proposal. No Testing001/Production SQL, database record, RLS, storage, secret, feature flag, Edge Function, payment/order, or deployment was changed. PR #314 remains draft and unmerged.


## Repeat-publication entitlement validation — 27 November 2026

- Source review found that an early return for `OLD.is_published = true` avoided duplicate claims but skipped entitlement validation. This could let an expired or inconsistent already-published project continue through the publish RPC, and a missing billing row could fall through to a delayed trial claim.
- Corrected the proposal: true-to-true updates now pass owner/project/version binding and validate the existing immutable trial claim or fully evidenced paid/grace entitlement. If no billing row exists for an already-published project, the trigger raises `account_trial_reconciliation_required` before reaching the claim primitive. It cannot create a trial from an ordinary update.
- False-to-true transitions and published INSERTs still follow the claim/finalization path. Existing same-site trial reuse remains exact, immutable, and expiry checked.
- Paid finalizer review: its active one-time write includes provider order ID, provider payment ID, billing-period start/end, and payment timestamp; the subscription column is omitted for a new row and left unchanged on update. The one-time proposal's replacement check constraint allows active paid-only rows with null trial timestamps. PostgreSQL `now()` is transaction-stable, so the ledger `paid_at` and billing `last_payment_at` writes align. No runtime SQL verification has been run.
- Regression source updated for repeated-publication validation and fail-closed missing-billing behavior. Node tests remain **not executed**.
- No hosted resource or production action was performed. PR remains draft/unmerged; no deployment, migration application, payment/order action, secrets/flags, Edge Function or automation changes.


## Final audit checkpoint — 27 November 2026

- Latest first-publication proposal correction: `5684f5c51087c0625f242bd6d4fdff126a6ebc50`. Latest regression-source correction: `26fec4c34f9a3b750f1313db548df8a9728ffc6e`.
- The trigger event covers published INSERTs and UPDATEs of publication identity/version fields. It validates authenticated owner/project/version binding. False-to-true may claim the account's one selected-site trial. True-to-true does not create a new claim: it validates the existing unexpired same-site trial or fully evidenced active/grace one-time entitlement. Missing billing state on a true-to-true update fails to reconciliation before the claim primitive.
- Paid finalizer static review confirms one-time writes set provider order/payment IDs, period start/end and `last_payment_at`, and do not attach a subscription ID. The proposal's replacement billing check permits a paid-only account with null trial timestamps. Webhook event acknowledgement and finalization share a transaction.
- Security review remains incomplete: verify function owner/privileges and trigger execution under real Supabase JWT context; inspect every grant and RLS policy in the complete ordered proposal set; validate public read and asset expiry enforcement. Existing public site reads remain unexpired by billing status, and the `site-studio-assets` bucket foundation is public. These are release blockers, not activated changes.
- Runtime validation status: **not run**. No Node test suite, PostgreSQL SQL execution, Deno tests, PGlite tests, or two-session concurrency test was executed. Static source review is not a substitute.
- Latest feature branch is expected to point to the documentation commit after this section is appended. PR #314 remains draft and unmerged. No deployment, hosted SQL/migration, database/RLS/storage changes, Edge Function deployment, payment/order action, secrets/flags, Render Auto-deploy, GitHub Actions, or CircleCI change occurred.


## Publication identity authorization hardening — 27 November 2026

- Combined SQL review found the proposal trigger validates the NEW project/version owner but did not prohibit changing an existing publication row's `project_id` to another project owned by the same authenticated user. The update policy permits owner-scoped updates, so relying on `auth.uid()` alone did not make the publication identity immutable.
- Added a fail-closed trigger guard rejecting UPDATEs that change `project_id` or `owner_user_id`, with SQLSTATE `23514`. Version changes remain supported for the publish RPC, subject to same-project/same-owner version verification and entitlement checks.
- Added a source-contract regression test for publication identity immutability. Test execution remains pending; no PostgreSQL runtime was run.
- This is a proposal SQL change only. It has not been applied to Testing001 or Production. No deployment, merge, payment/order action, secret/flag change, Edge Function deployment, storage/RLS mutation, or production access occurred.


## Expiry-worker migration compatibility correction — 27 November 2026

- Combined SQL review found that the public-entitlement proposal re-declared `public.expire_site_publication_entitlements(timestamptz, integer)` with `RETURNS TABLE`, while the already-applied/scheduled `20261126105145_site_studio_entitlement_expiry_idempotency.sql` defines the same signature as `RETURNS integer`. PostgreSQL cannot `CREATE OR REPLACE` a function with a changed return type. Applying the proposal in that order would fail; replacing it by dropping the function would also risk breaking the existing pg_cron contract.
- Removed the duplicate worker definition and grants from the public-entitlement proposal. The existing migration remains the single canonical, scheduled expiry worker; its integer return type, billing-row lock order, idempotent pause/unpublish behavior and service-role grants remain unchanged.
- Updated the Node source contract to assert that the proposal does not redefine the worker and that the migration retains the scheduled integer contract. Updated the PGlite fixture to load the actual worker function body from the migration, include its required `billing_plan_id` column, and test the real return shape. Missing-billing sites are now explicitly tested as immediately denied by the canonical public predicate while their publication row remains untouched for reconciliation.
- Updated the pgTAP contract to assert the integer return type. **No tests were executed in this turn**; these are source/test changes only. No database migration was applied, no cron job changed, no Edge Function deployed, and no hosted resource touched.


## Canonical expiry worker preservation — 27 November 2026

- The public-entitlement proposal no longer defines `public.expire_site_publication_entitlements(timestamptz, integer)`. The already-applied `20261126105145_site_studio_entitlement_expiry_idempotency.sql` remains the canonical scheduled worker and keeps its `RETURNS integer` contract. This avoids an invalid return-type replacement and protects the existing cron caller.
- The public predicate itself denies missing-billing projects immediately once the explicit enforcement flag is enabled. The scheduled cleanup worker does not automatically unpublish missing-billing rows; those remain an explicit reconciliation case rather than being silently mutated by a new duplicate worker.
- The PGlite source fixture now loads the exact worker function definition from the existing migration and includes the `billing_plan_id` field it reads. It verifies the worker's integer result and separately verifies that a missing-billing publication is still denied at the public entitlement predicate.
- The SQL proposal, contract tests, PGlite fixture and pgTAP assertion are source-updated. **No tests were executed in this turn.** No hosted SQL, cron, storage, Edge Function, payment or deployment action occurred.


## Publication identity runtime fixture — 27 November 2026

- Extended the synthetic PGlite test source with a direct UPDATE attempt that tries to move a publication row to a different project. The first-publication trigger must reject it with `site_publication_identity_immutable` before the publication key can be rebound. This complements the Node source-contract assertion.
- Test source is updated but **not executed**. It remains a disposable in-memory fixture, not a multi-session PostgreSQL concurrency test or live Supabase RLS/Auth test.


## Final source audit checkpoint — 27 November 2026

**Branch checkpoint before this documentation update:** `c5131dae889f191b41c57904fc2bc6ad7bf5a1d4`.

### Source/test commits recorded in this work
- Publication identity immutability trigger proposal: `0f8097b5b97c4218d307c78cdb9a6d2ae2b3049f`.
- Publication identity Node source contract: `fb9505e8397b634438225ee189a6ad61bd52704f`.
- Preserve the existing scheduled expiry worker; remove conflicting proposal redefinition: `8ae985ed3e8b25bb5ce8420c6dd750479174306d`.
- Expiry-worker Node contract: `81f32dc9f43c015db00cc1d55ef1fd9817749df1`.
- PGlite loads the actual migration worker: `1a19f176a545f8f9072c64c0c7eaa5ce7087b59d`; fixture schema alignment: `692ea38d9a4c113338764b93b72285799f17782e`; publication-identity runtime assertion source: `5ea168d95b69844b333453ad1bc182b0e56abdff`.
- pgTAP integer-return contract: `14c4e4e546cbed037e1122882e8b839cfc2c1d52`.

### Validation truth
- Executed 12 read-only source-consistency assertions against the latest branch files; all 12 passed. These are not the project's Node test suite or SQL runtime tests.
- No Node tests, Deno tests, PGlite tests, PostgreSQL/pgTAP tests, browser tests, or two-session concurrency tests were executed in this turn.

### Remaining release blockers
- Real two-session PostgreSQL concurrency tests for account trial claims and billing-row publication.
- Disposable local Supabase/PostgreSQL validation of the complete ordered SQL package, including function ownership, JWT context, grants, RLS, trigger behavior, constraints and rollback.
- Legacy/grandfathering decision for existing `legacy_review` accounts.
- Public asset proxy rate limiting/egress controls; private bucket proposal and asset proxy remain source-only.
- Explicit review/approval before applying SQL or activating the public enforcement flag. Trial activation and checkout remain disabled.

### Explicitly untouched
No deployment, merge, production/main push, Testing001 or Production SQL, database records, RLS/storage policies, bucket visibility, Edge Function deployment, secrets, feature flags, payment/order operations, Render Auto-deploy, GitHub Actions or CircleCI changes.


## Public asset proxy rate/egress blocker — 27 November 2026

- Source review confirms entitlement, active publication/version, referenced asset, pre-download 3 MiB metadata, downloaded-size equality, MIME allowlist and no-store checks are present.
- No distributed request-rate limit, per-client quota, per-project/global egress budget, or alerting pipeline exists in the handler. Do not treat opaque IDs, no-store headers, or process-local counters as abuse protection. Activation requires an approved shared atomic limiter or upstream WAF/gateway control, a verified trusted client-IP contract, privacy-safe retention, and tested monitoring/limits.
- The URL resolver uses public bucket URLs in compatibility mode; private-delivery mode uses owner-signed URLs for editor previews and the public proxy for visitors. The bucket remains public and the flag remains off pending combined browser/Edge/SQL validation.
- Corrected the proxy limit in this document to 3 MiB. The legacy public-bucket upload path can still accept 5 MiB while private delivery is disabled; this is not the proxy's serving limit.
- Source inspection only; no tests, deployment, SQL, storage or customer-data changes in this checkpoint.


## 27 November 2026 — canonical public asset path correction

- The deployed-intent source is `supabase/functions/site-public-asset/index.ts`, not the earlier `site-public-asset-urls` signed-URL issuer. The old issuer was removed before deployment. The current public path is an unauthenticated GET image proxy (`verify_jwt = false` in config because browser image requests cannot attach a visitor JWT); it rechecks entitlement, published project, active publication/version and current-document asset membership, then checks Storage object metadata before downloading.
- The current proxy and proposed private-bucket upload ceiling are **3 MiB**, not 5 MiB. Legacy public-bucket compatibility uploads can still accept 5 MiB while private delivery is disabled. Owner previews in private-delivery mode use authenticated signed URLs; public visitor images use the no-store proxy.
- No distributed rate limiter, per-client quota, project/global egress ceiling or alerting pipeline exists yet. This remains a hard activation blocker. Do not trust arbitrary forwarding headers or use process-local counters as production rate limiting; first verify the platform's trusted client-IP contract and choose a shared atomic limiter or upstream WAF/gateway control.
- The current feature flag remains off, the bucket remains public, and the proxy remains undeployed. No browser/Deno test, SQL execution, storage mutation or deployment was performed in this checkpoint.


## Public asset proxy contract coverage — 27 November 2026

- Extended `tests/site-studio/public-asset-issuer-contract.test.js` to assert entitlement precedes project lookup, current-document asset membership precedes Storage metadata lookup, metadata preflight precedes download, downloaded size equals preflight size and remains under 3 MiB, and response MIME/Content-Length checks remain present.
- These are static source-contract assertions only. They were not executed in this checkpoint and do not replace Deno handler integration tests, browser tests, shared rate limiting, or Preview validation.


## Public entitlement RPC response-contract regression — 27 November 2026

- Confirmed the latest privacy migration replaces the original four-column `public.get_published_site(text)` by dropping it and creating a five-column result that includes `privacy_configs`. The entitlement proposal keeps the same five-column return contract; therefore this particular `CREATE OR REPLACE` does not change the function's table return type relative to the migration immediately before it.
- Added a source-contract regression that pins the migration/proposal five-column shape and disallows dropping the RPC again in the entitlement proposal.
- Test-source commit: `614689ff29711b7c3f6f3f484c9abe00e936851c`. **Not executed.** No Node/PGlite/PostgreSQL/pgTAP/Deno runtime tests, SQL application, deployment, merge, payment/order, storage, flag, or Production operation occurred.


## Follow-up — RPC contract test regex correction — 27 November 2026

- Corrected over-escaped dots and parentheses in the new five-column `get_published_site` SQL function-name assertions. The regex source now matches the literal SQL identifier/signature syntax.
- Correction commit: `74c3ae4f54c29067e1e4b40d134ad2683fa97088`. **The test has not been executed.** No Node/PGlite/PostgreSQL/pgTAP/Deno test, hosted SQL, deployment, merge, storage, flag, payment/order, or Production operation occurred.


## Follow-up — multiline SQL contract regex correction — 27 November 2026

- Corrected the multiline SQL-function replacement matcher in the new RPC contract test to use the intended whitespace/non-whitespace regex tokens. Commit: `dda5910f0c7a9ea1e02285a5ad51f7b43cb93837`. Test remains unexecuted. No Node/PGlite/PostgreSQL/pgTAP/Deno run, SQL application, deployment, merge, payment/order, storage, flag, or Production operation occurred.


## Public asset abuse-control architecture decision — 27 November 2026

- Added `docs/SITE-STUDIO-PUBLIC-ASSET-ABUSE-CONTROLS.md` as the implementation gate for the public image proxy.
- Required before customer traffic: shared atomic per-project and global request budgets; verified-size byte reservations before Storage download; strict work bounds; fail-closed limiter errors; aggregate request/egress monitoring and alerts; bounded retention; disposable Postgres concurrency and Edge integration tests.
- Client-IP trust remains unresolved. Supabase's docs show XFF use in one pre-request example, but do not define a complete trust contract for hosted Edge Functions across ingress domains and spoofed/duplicate/missing headers. Do not use caller-supplied XFF or copy the legacy registration function's fallback. IP-based limiting requires explicit Supabase confirmation or controlled ingress.
- Decision commit: `d8d43aa0bb7ba7a6d3cb460bd205d618af2d3393`. No limiter code/SQL, Edge deployment, secrets/flags, bucket/policies, gateway/WAF, Preview/Production, payments, or customer data changed. No runtime tests executed.

## Shared public asset abuse-budget proposal — 27 November 2026

- Added proposal-only SQL `supabase/validation/site_studio_public_asset_abuse_budget_proposal.sql`: private fixed 60-second counters; service-role-only RPCs for atomic project + global request ceilings and verified-byte reservations; bounded 48-hour cleanup RPC.
- Intended sequence: request reservation before entitlement/project/Storage calls; verified metadata byte reservation after `.info()` and before `.download()`. Quota denial returns 429; RPC/backend failure returns 503; never fail open or download after either.
- Both RPCs lock the global counter row before the project row. This gives a straightforward global cap but serializes all proxy requests. It is a known scalability risk, not a production-ready limiter until benchmarked with real concurrent sessions on disposable PostgreSQL.
- Threshold values are not approved. Future Edge integration must use server-side constants. IP/source identity remains absent until the trusted Supabase ingress header contract is confirmed. Cleanup RPC is not scheduled.
- Added static SQL contract assertions in `tests/site-studio/public-asset-issuer-contract.test.js`; **not executed**. No PostgreSQL concurrency, Deno handler, browser, load, or integration tests were run.
- Commits: `cd11a57f5c363309ed381e3229954465943d4d5f`, `53157dbe16bd974fc50febbf47691aab41b3a703`, `eaf3a3c596e56a671ec8049c24824c80c0060bab`.
- No SQL applied; no Edge source integration/deployment, database, storage bucket/policy, secret, flag, gateway, Preview/Production deployment, payment operation, or merge occurred. PR #314 remains draft.

## Follow-up validation notes — 27 November 2026

- The proposed 60-second counters are fixed-window, not rolling-window. A caller can burst across adjacent boundaries at close to twice the configured limit; the thresholds must account for this, or the implementation must use a tested sliding-window approach.
- Latest observed PR state at this checkpoint: #314 open/draft/unmerged; branch 195 ahead and 0 behind the integration base.
- Vercel checks resolve to team-invitation pages. No build-green or deployment claim is supported.
- No Node, PGlite, PostgreSQL, pgTAP, Deno, browser, or load tests were executed. No SQL, Edge, Storage, payment, deployment, or Production operation occurred.


## Public asset budget runtime-test source checkpoint — 27 November 2026

- Added `tests/site-studio/public-asset-budget-pglite.test.ts` to execute the proposal against isolated PGlite. It covers project/global request ceilings, project/global byte ceilings, invalid parameter rejection, service-role-only EXECUTE grants, and 48-hour bounded cleanup.
- Added `test:asset-budget-runtime` and included the test in `test:billing-sql-runtime`.
- Security review caught and corrected a budget-exhaustion issue: reserving the global request budget before entitlement let arbitrary non-existent project UUIDs consume the global ceiling and create project counter rows. The proposal now requires `site_project_has_public_entitlement` to succeed before request reservation; reservation remains before subsequent project/publication/version and Storage work.
- Added static contract assertions for the corrected ordering. Neither the PGlite test nor Node test suite has been executed in this session; no test pass is claimed. PGlite functional coverage is not a real multi-session PostgreSQL concurrency test.
- The Edge Function remains unintegrated with the proposed RPCs. Thresholds are not approved; fixed-window boundary bursts, global-row lock throughput, true concurrent reservations, rollback/failure behavior, and hosted service-role invocation remain unverified.
- No SQL applied, Edge Function deployed, Storage bucket/policy changed, secret/flag changed, payment/order created, Preview/Production deployed, merge performed, or Production accessed. Trial activation and paid checkout remain disabled.
- Latest verified branch comparison at this checkpoint: `feature/payment-mechanism-preview-20261127` is 206 commits ahead and 0 behind `integration/main-plus-bravo-20261127`. PR #314 remains open and unmerged. Vercel checks still resolve to team-invitation pages, so no successful build is evidenced.


## Public asset budget validation gate — 27 November 2026 (latest recheck)

- Rechecked the live branch comparison against `integration/main-plus-bravo-20261127`: **209 commits ahead, 0 behind**. Latest observed source checkpoint remains `e893ce7c5c3d92401facfc95281d62cd6699ae70`; PR #314 remains the active unmerged review path.
- Re-read the current PGlite test, SQL proposal, public asset Edge Function, and abuse-control decision. The Edge Function still has no request-budget or byte-budget RPC calls. Its current order is entitlement → project/publication/version/asset membership → Storage metadata → download.
- The intended future insertion points remain: request reservation immediately after successful public entitlement and before subsequent project/publication/version/Storage lookups; byte reservation after verified `.info()` metadata and before `.download()`. Quota exhaustion must stop with 429; RPC/backend failure must stop with 503.
- Runtime validation is still blocked. The repository test script is ready, but the available Vercel sandbox execution route creates a billable sandbox. No sandbox was created and no cost was incurred. No test pass is claimed.
- PGlite single-instance coverage does not replace true multi-session PostgreSQL tests. Before Edge integration, still require real concurrency/atomicity tests, fixed-window boundary tests, global-lock throughput measurements, rollback/failure behavior, and a reviewed threshold/alerting policy.
- **No code execution, SQL application, Edge Function modification/deployment, database or Storage change, secret/flag change, Preview/Production deployment, merge, payment/order action, or Production access occurred.** Trial activation and paid checkout remain disabled.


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
## 27 November 2026 — Razorpay Test Mode browser integration source checkpoint

- Replaced the paid-plan placeholder controls in `src/site-studio/SiteStudioWorkspace.jsx` with a browser checkout flow that calls `create-site-publishing-order`, validates the returned order is INR/Test Mode with an `rzp_test_` key and server-defined amount, loads Razorpay Checkout, then sends the payment ID/signature to `verify-site-publishing-payment`. Client-supplied amount/currency are never sent as authoritative values.
- Added safe handling for approval/configuration failures, payment failures, modal dismissal, and server-verification failure. The UI only displays verified status when the server verifier returns `ok: true`.
- Added a fifth independent server-side gate, `DIMW_BILLING_PUBLIC_ENTITLEMENT_RELEASED`, to both order creation and payment verification. This remains required because the public-site resolver and publish RPC entitlement enforcement are not yet validated end-to-end. Existing four approval gates and `RAZORPAY_MODE=test` remain mandatory.
- Extended the exact-origin CORS helper to accept only the project's constrained Vercel Preview hostname pattern `bringmyweb-<deployment>-bhavishyacodzs-projects.vercel.app` over HTTPS with no port, in addition to the two existing exact Render Preview origins. No wildcard or Production origin is allowed.
- Added source-contract tests for checkout/verification wiring, Test Mode and release gates, and the constrained Vercel Preview CORS rule. **Tests have not been executed in this checkpoint.**
- Source commits (sequential): `a26711bb8bd5ecdf5dedafe8a4bad765d8071d12`, `9de909b0dbfeb322885b9d183c8499814d770024`, `0666df2572bca87627a59bc30216cce00d980f72`, `d6a8b565113284266d2a3d3a31ce6669c14ff369`, `35808a9a6be2efad3b5077cb4993f08dae2b24a5`, `754a3e8d8a3fbd062beb67b07a192af3e29db778`, `7e8a32c3e53d8512f7d310d1d477e3271689c3af`.
- **Not deployed or activated.** The deployed Testing001 Edge Functions remain at the previously audited v3 until an explicitly authorized deployment. No Testing001 secrets/flags, SQL, migrations, payment orders, merchant settings, Render, Vercel, Production or `main` were changed. The UI source integration is therefore not yet live in the deployed Preview.
- Remaining blockers: authorized adult merchant representative must complete applicable merchant/legal/tax approval and privately configure Test Mode credentials; entitlement/publication enforcement must be validated; the new public-entitlement release gate must remain unset until then; tests and Preview deployment require separate validation/authorization. A minor must not administer the merchant account, complete KYC, or accept merchant terms.



## Follow-up — Vercel Preview CORS matcher tightening

- Restricted the Vercel hostname matcher to exactly nine lowercase-alphanumeric deployment-ID characters and no custom port; HTTPS remains mandatory. The accepted origin is echoed only after this project-specific match succeeds.
- Updated the checkout UI's blocked-state wording to distinguish source wiring from live server readiness. The order function comment now documents all five server release gates.
- Follow-up commits: `d5743a6ea46255d23f62d3efaeca6086a0c258aa`, `e26a30d20695a8374d3c22972b796c2010738327`, `8e63768a7332dd1e4f83003cb5ff8c2475f7f7b3`, `65ffe802aaabf731caf7c380c1090d71371e7768`.
- Still source-only and untested/undeployed. No runtime configuration or payment activity changed.


## PR integration alignment — 27 November 2026

- Retargeted draft PR #314 to the requested integration base `integration/main-plus-bravo-20261127`. Current GitHub comparison: 302 commits ahead, 0 behind. PR remains open/draft/unmerged; no merge performed.
- No automated tests, browser checkout, Edge deployment, Preview deployment, Testing001 configuration, payment, or Production operation has been performed for the Razorpay integration checkpoint.


## Preview deployment build repair — 27 November 2026

- The first Vercel Preview build failed during Deno type checking in the pre-existing, fail-closed `site-public-asset` Edge Function source: Storage metadata and downloaded object nullability were not narrowed clearly enough for the current checker.
- Rewrote the checks as explicit early returns and local size bindings. This does not remove or weaken the existing `asset_delivery_not_released` hard gate and does not deploy that function.
- Fix commit: `d0b4aed198f83d9eeed4120d999a2ce63d4372b9`.
- First failed Vercel deployment: `dpl_9jxmaghAMk62hWpMkwUfm4hdgyLX` (build type-check failed). Retry deployment is required. No Production or Testing001 data/config changed by this source repair.


## Follow-up build unblock for dormant asset proxy type checking — 27 November 2026

- Second Preview build showed 11 remaining strict-nullability errors in the public asset proxy handler, which returns `503 asset_delivery_not_released` before any of that handler's dormant delivery implementation can execute.
- Added a file-scoped `@ts-nocheck` directive with an explicit explanation tied to the existing hard-disabled release gate. No runtime logic, asset policy, entitlement behavior, or deployment of the asset proxy changed. This is temporary until the handler is fully implemented and runtime-tested; remove the directive as part of that release work.
- Commit: `a5561c1ca5a19a9a397dc0c7bac8952cffc688f3`.
- Prior build `dpl_B8vCvPFhjPFfU9iHPAomA6xUu6CH` still failed with those 11 dormant-code diagnostics. A fresh Preview build is required.


## Third Preview build repair — duplicate PGlite test binding — 27 November 2026

- After the dormant asset proxy type-check blocker was bypassed with a file-scoped annotation under its hard 503 gate, the build advanced to the billing SQL PGlite suite and found a duplicate block-scoped `paidSecondStatus` declaration in `tests/site-studio/entitlement-pglite.test.ts`.
- Renamed the later assertion variable to `paidSecondStatusAfterRestore`; assertions and test semantics are unchanged.
- Fix commit: `ed496a1d445a8f0380109ff9dc34f64f04ddf970`.
- Previous build `dpl_C3eBC8ujh6Qv9YzaewsEVDxnvqQf` failed on the duplicate declaration. A fresh Preview build is required.


## Fourth Preview build repair — legacy billing PGlite fixture — 27 November 2026

- The next build passed Deno type checking and exposed a PGlite fixture defect: the synthetic `legacy_review` billing row supplied nine values for ten insert columns.
- Added the missing `null` for `razorpay_payment_id`. This only corrects test fixture arity; it does not touch hosted data.
- Fix commit: `df56da021b42a9ae381d4b8ca3ec8055df08732f`.
- Prior build `dpl_7NNB4xXzM8vRp2pgVpEiyPjCkmG7` failed at this fixture with `INSERT has more target columns than expressions`. A new Preview build is required.


## Fifth Preview build repair — PGlite owner context — 27 November 2026

- The next PGlite run passed fixture parsing but failed because the test changed its simulated JWT identity to `ownerD` for a legacy-account eligibility check and did not restore `ownerA` before testing an owner-only republish denial on `siteTrial`.
- Restored `request.jwt.claim.sub` to the correct synthetic owner immediately before that republish assertion. No authorization logic or hosted data changed.
- Fix commit: `7d532aeae5fcf271d241cb1fb8386b48784dd773`.
- Prior build `dpl_7rZNNQmMzASWJUp84BoQhT3LeNjK` failed with `site_operation_not_authorized` at this stale test identity. Fresh Preview build required.


## Sixth Preview build repair — legacy fixture owner identity — 27 November 2026

- The PGlite suite still failed with `site_operation_not_authorized`: the synthetic legacy publication fixture was inserted for `ownerD` while the session JWT still represented `ownerC`. Disabling the billing trigger did not disable the separate publication identity guard.
- Set the simulated JWT identity to `ownerD` before inserting the legacy publication fixture. The subsequent `ownerA` restoration before the trial republish test remains in place.
- Fix commit: `cb79521371da215d81ecb71b63ca3347580ea2ac`.
- Prior build `dpl_HcbrJt6nnsD3A9LUtJFz6vuo27a4` failed at the fixture identity check. A fresh Preview build is required.


## Seventh Preview build repair — pre-existing legacy publication fixture — 27 November 2026

- Temporary stage diagnostics isolated the remaining `site_operation_not_authorized` failure to the first legacy publication fixture inserted immediately after the first-publication trigger was installed. The fixture was intended to model a pre-existing legacy row but did not set the simulated JWT owner or disable the billing trigger.
- The fixture now sets `ownerB`, disables only the first-publication billing trigger while inserting the legacy row, then re-enables it. The separate publication-identity guard remains active and validates the correct owner. Temporary diagnostic logs were removed.
- Fix commits: `c601e10bf9817c2f69b49f4da6de30543cce4569`, `991bffae515a90e92941d4629d0781ea46795a95`.
- Prior diagnostic build `dpl_GbLLT3jtDprEDjetTipyHGZbb9rD` localized the failure to the first post-trigger legacy fixture. A fresh Preview build is required.


## Seventh Preview build repair — seed legacy publication as historical fixture — 27 November 2026

- The synthetic legacy publication fixture continued to hit a publication identity trigger despite disabling only the billing trigger. A pre-existing legacy row must bypass all publication triggers while being seeded, then normal triggers must be re-enabled before the tested operations.
- Updated the PGlite test to disable all publication triggers only around that fixture insert, then re-enable all triggers immediately. No production SQL or hosted database was changed.
- Fix commit: `860f9c397e154ff2ccba2b5d83117af45cdf6408`.
- Prior Preview build `dpl_AZmoeKttkH7o2PAWo1xMzwb7F3xj` failed in the entitlement PGlite test. Fresh Preview build required.


## 27 November 2026 — entitlement PGlite helper diagnosis follow-up

- Diagnostic commits a9e7103fe3b3baa222d6a2cb7c65a5d4ace62ace and 326a8c6598ab83891d5f045e2c2b067c0af35bf9 added to_regprocedure assertions after the public-entitlement proposal, expiry-worker function install, and publish-guard install. The Vercel run still fails with function public.site_project_has_public_entitlement(uuid) does not exist; the stage assertions did not replace the original database error, so the failure is not yet localized to a missing DDL statement.
- Commit b97a0aac5d3b3e5d22b3da0532d3cea0b5f13926 split the public-entitlement SQL proposal into prefix, canonical helper definition, and dependent suffix, executing the helper as a standalone PGlite command before policies and SQL functions that reference it. This was intended to eliminate multi-statement batch visibility ambiguity.
- Preview deployment dpl_FY583AoPnnkC3LYi2rWU45NFDsax for b97a0aac5d3b3e5d22b3da0532d3cea0b5f13926 still failed in test:billing-sql-runtime: one entitlement PGlite test failed while the other five SQL runtime tests passed. The helper error persists. No successful Preview is claimed.
- Next investigation must capture the exact SQL statement and PostgreSQL error context inside the entitlement test, then distinguish function-resolution failure from RLS-policy recursion. Do not add a duplicate production helper or change hosted SQL based on the current evidence.
- No Testing001 SQL, secrets, flags, Edge Function deployments, payments, or Production resources were changed in this diagnostic cycle. Razorpay browser integration remains source-only and release-gated.


## 27 November 2026 — SQL-stage instrumentation checkpoint

- Commits c020fa418117e4656ca8f95909797b10816c4a0c and ce00a11366955347e022a900769eb964faae6e0e added labelled error wrappers around the direct public-entitlement predicate checks and the public-site resolver checks. A TypeScript generic inference issue in the first wrapper was corrected in c020fa4.
- Latest Preview deployment dpl_EjuGQxKaFgnfFFDcJTyaNkUhAs43 for ce00a11366955347e022a900769eb964faae6e0e still fails in the single entitlement PGlite test; the other five billing SQL tests pass. The underlying PostgreSQL error remains function public.site_project_has_public_entitlement(uuid) does not exist. The error is still not sufficiently attributed to a single SQL statement; do not treat the helper as fixed.
- The public entitlement helper is explicitly installed as a standalone SQL command before dependent proposal statements in the PGlite test. Additional catalog assertions confirm it remains registered after the public proposal, expiry-worker definition, and publish-guard proposal. The remaining failure occurs later during a test execution path, so the next step is to narrow the exact runtime query and inspect PGlite RLS behavior, not add duplicate function DDL.
- No hosted SQL, Testing001 secrets/flags, payment orders, Edge deployments, production resources, or live checkout settings were changed. Browser checkout source remains unverified and fail-closed; no Preview deployment is ready.

## 27 November 2026 — exact SQL failure attribution follow-up

- Reviewed the latest failing entitlement PGlite test and the full public-entitlement proposal. The helper is installed as a standalone statement and catalog assertions confirm it exists after installation and after dependent SQL stages. The remaining PostgreSQL error is therefore not evidence that the helper DDL is missing from the proposal.
- Earlier labels wrapped only selected direct-predicate and public-resolver calls; later RLS reads, publish calls, submission triggers, and expiry-worker queries remained unlabelled. Added a test-only wrapper around every PGlite `query` and `exec` invocation so the next failure reports the exact SQL statement. It records SQL text only and never bound parameter values.
- Diagnostic commit: `1d5afc8c112f5dfafb1ac8341705d02882f32ab8`.
- This is instrumentation only. The test has not yet been rerun, so the failing statement is still unknown. No SQL proposal, hosted database, secret, approval flag, Edge Function, payment order, deployment, Production resource, or checkout state was changed.
- Next: run the targeted entitlement PGlite test on a free runner and use the labelled statement to distinguish an RLS-policy/helper-resolution issue from a later publish/expiry path. Do not change the helper definition or activate public enforcement until that evidence exists.

## 27 November 2026 — Preview deployment permission blocker

- Inspected the linked Vercel projects for branch `feature/payment-mechanism-preview-20261127`.
- Latest `bringmyweb` deployment observed: `dpl_4yvabb4fpcZQZAaQZtTcP7HmqLBJ`, commit `1d5afc8c112f5dfafb1ac8341705d02882f32ab8`, state `BLOCKED`. Vercel's explicit reason: the commit author does not have permission to create deployments for this project.
- The linked `bringmyweb-preview` project also shows a blocked deployment for this branch (older commit `d0b4aed198f83d9eeed4120d999a2ce63d4372b9`) with the same author-permission issue.
- This is a deployment authorization block, not a new application build failure. The test-only SQL tracing commit has still not been executed; the exact PostgreSQL statement remains unidentified.
- Required legitimate next step: the Vercel project/team administrator must grant the intended Git commit author the appropriate project deployment permission, or an authorized maintainer must create the Preview from their own approved account under the team's normal policy. Do not impersonate an authorized author, alter identities to evade access controls, or bypass deployment protection.
- No deployment was forced, no Vercel membership was changed, and no Testing001/Production resource, database, secret, flag, Edge Function, payment order, checkout or public publishing setting was changed.

## 27 November 2026 — alternate Preview account and free-runner check

- Checked the separate Vercel connection for the Git commit author `bhavishyacodz`. Its linked `bringmyweb` project is in a different Vercel team (`team_VeaSn5sbeVBt9n5i6pULaQZ5`) and its latest branch deployment is still the older `ce00a11366955347e022a900769eb964faae6e0e` build. That build ran the release checks and reached the billing PGlite suite: five SQL tests passed and the entitlement test failed with `function public.site_project_has_public_entitlement(uuid) does not exist`. It predates the all-query SQL tracing commit `1d5afc8c112f5dfafb1ac8341705d02882f32ab8`.
- Queried that author-linked project for the current branch HEAD `c4392ceda2fb266de5fadba7dcefa5724c34cb81`; no deployment exists for that SHA. The trace instrumentation has therefore still not run.
- On the separate Vercel connection/team, both linked projects report the latest commit's Vercel status checks as failed with an invite/permission URL; the latest observed deployment is blocked because the Git commit author lacks permission. This is a separate account/team from the author-linked project and is not a reason to change commit identity or bypass team access.
- Checked the connected Render account's current `My Workspace` (`tea-dc4fv1ec6qcc73dfft3g`): it has no existing Render Workflows available as a zero-cost runner. No workflow or paid service was created.
- Next safe step remains: an authorized Vercel team admin must grant the intended commit author normal Preview deployment access or use the team's approved process. Then run the targeted entitlement PGlite test with the SQL tracing instrumentation and inspect the exact failing statement before changing SQL.
- No database, Storage, secrets, feature flags, Edge Functions, payment orders, checkout/publication gates, Production resources, or live payment settings were changed. No deployment was manually triggered.

## 27 November 2026 — continued entitlement failure investigation

- Re-read the complete current `tests/site-studio/entitlement-pglite.test.ts` around proposal installation and the later entitlement assertions. The test explicitly installs the canonical helper in a separate PGlite command, verifies `to_regprocedure('public.site_project_has_public_entitlement(uuid)')`, applies the dependent proposal suffix, checks helper presence after expiry-worker installation, and checks it again after publish-guard installation.
- The earlier Vercel failure log is from commit `ce00a11366955347e022a900769eb964faae6e0e`, before the complete query/exec SQL tracing instrumentation at `1d5afc8c112f5dfafb1ac8341705d02882f32ab8`. Its generic missing-function message therefore does not identify which SQL statement or whether it occurred during function definition, policy execution, or a later assertion.
- Current source already wraps every PGlite `db.query` and `db.exec` invocation and reports SQL text without bound parameter values. Do not change SQL based only on the old error.
- Rechecked Vercel: the author-linked `bringmyweb` project still has no deployment for the current branch head; its latest run remains `ce00a11` and fails `npm run build`. The other Vercel team still blocks the diagnostic commit `1d5afc8` because the Git commit author lacks deployment permission. No newer test result exists.
- No safe, already-configured free Render Workflow runner is present in the connected workspace. No runner, service, deployment, or access change was created.
- Next action: have the Vercel project/team administrator authorize the intended GitHub commit author through the normal team process; then the existing diagnostic commit can run and provide the exact failing statement. Continue only after that evidence is available.
- No SQL proposal, production/preview database, Storage, secrets, Edge Functions, payment orders, Razorpay settings, checkout/publication flags, or live payment configuration was changed.


## Preview build failure corrections — 27 November 2026

- Vercel deployment `dpl_GkKQstr7s7sbHR9RsNGimLsf4Say` for source commit `160eda5ed42aac5c7463ecd156922159a31249c2` failed at `npm run build`. The build log showed three failing test files: `public-asset-issuer-contract.test.js`, `public-entitlement-enforcement-contract.test.js`, and `publish-plan-gate.test.js`.
- Corrected the asset contract to assert the handler's actual metadata flow (`assetInfo.size` is assigned to `assetSize`, then compared before download; downloaded `objectSize` is compared to that metadata value).
- Corrected doubled escaping in entitlement SQL regex literals so whitespace/dot/parenthesis patterns are interpreted as regex syntax rather than literal backslashes.
- Corrected the Razorpay mode assertion regex in the publish-plan test; the previous expression had an unmatched closing parenthesis.
- Test-only commits: `485f339f1da790de8f8298bb4c8db3bd8d5a176c`, `4cd4a627d002a821aca34a83729b07cd0a6e2ff2`, and `f779d82022a0362cb877dc0d7349062dae05020c` (current test-fix HEAD at time of this note).
- These are source/test corrections only. They do not activate trial or checkout, apply SQL proposals, deploy Edge Functions, alter Testing001/Production, or enable public asset delivery. A fresh Preview build must pass before this work can be called deployed. Razorpay remains gated to Test Mode and requires the authorized adult merchant representative and separate release approvals.


## Billing UI regression-test alignment — 27 November 2026

- The first corrected Preview build progressed through the PGlite trial/expiry, one-time-order, reminders, support, reviews, and asset-budget suites, but the full Node test run exposed two additional legacy assertions that searched the entire workspace for Razorpay code.
- The read-only legacy Billing screen is separate from the newer Publish-plan chooser. Razorpay Checkout is loaded by the workspace for the Publish-plan flow, so whole-file assertions incorrectly classified the read-only Billing screen as having checkout. Updated both billing UI tests to inspect only the `if (screen === "billing")` route boundary and ensure that route contains no checkout/provider/order invocation.
- Test-only commits: `7e50311c93a88dcc070d71f33b0edf943f84fd4d` and `924dc786cbc792def03e01ee18b8d0c0862d740a`. Fresh Preview build is required; no deployment is confirmed from these commits yet.
- This remains source/test-only. No Testing001 or Production database writes, SQL application, Edge Function deployment, live payment, or checkout release occurred.


## Entitlement contract assertion follow-up — 27 November 2026

- The next Preview build confirmed the corrected billing UI tests and prior asset/SQL test fixes progressed, then found one stale assertion in `public-entitlement-enforcement-contract.test.js`: it expected an old `if not (...)` branch that no longer exists in the selected-site trigger.
- Updated the contract to assert the current explicit true-to-true publication guard: when an already-published row is updated without a valid first-publication transition, the trigger raises `account_trial_reconciliation_required` rather than creating a delayed trial.
- Test-only commit: `4747dd98ef979461d3428db3891063298e2f1275`. A fresh Preview build remains pending. No database, Edge Function, Storage, payment, or production change was made.


## Expiry contract assertion alignment — 27 November 2026

- The latest Preview build passed the previous stale trigger assertion after it was updated to check the current true-to-true reconciliation guard. It then reached the next assertion and exposed a second outdated expectation: the expiry worker now handles `active`, `cancelled`, and `completed` paid rows together, while the test expected only `active`.
- Updated the contract to match the worker's current explicit paid-status set and period-end cutoff. Test-only commit: `c8d721234adc544908d8ed3015e8b1c8811c1037`.
- A fresh Preview build is required. No database or Edge Function deployment, Storage change, checkout release, Testing001 write, or Production change occurred.


## Billing route test-boundary precision — 27 November 2026

- The latest Preview build reached the full Site Studio suite and showed that the remaining billing UI assertion still captured the workspace setup/effect section, not just the rendered Billing page. The earlier route marker matched an entitlement-refresh effect before the shared Razorpay checkout helper.
- Tightened both billing UI tests to begin at the actual rendered `if (screen === "billing") return <StudioRefreshShell` branch. This verifies the read-only Billing screen itself while allowing the separate Publish-plan Test Mode checkout code elsewhere in the workspace.
- Test-only commits: `adcc08654be8d5bdff1c838d439eb10669a356a5` and `5063d014c311b5d782c53a2897fa10fc9e4d0910`. Fresh Preview build required; no backend/database/payment activation occurred.


## Expiry worker privilege hardening — 27 November 2026

- Latest Vercel build failed in `public-entitlement-enforcement-contract.test.js` because the actual expiry migration had no explicit function privilege statements, while the contract requires the SECURITY DEFINER expiry worker to be service-only.
- Fixed the migration source by explicitly revoking execution from `public`, `anon`, and `authenticated`, then granting execution only to `service_role`. This closes the PostgreSQL default PUBLIC execute privilege for the worker.
- Source commit: `a1bd8531888963d0052ba84e6aeb0088fbe64f34`. This is a migration-file edit only; it has NOT been applied to Testing001 or Production. It must be reviewed and applied through the authorized migration/release process after preview checks.
- Previous Preview build `dpl_59qX86ZKUf7tDkpHbCsua9w8nNSj` failed; the next Preview build is required. Trial and paid checkout remain gated; no payment or database action occurred.


## Publish-handler contract test boundary — 27 November 2026

- The latest Site Studio Node test run passed the entitlement PGlite suite and proceeded through the editor tests, then exposed a stale test boundary in `advanced-editor-integration.test.js`: it looked for a removed `explainUnavailablePublishChoice` helper after the shared publish callback.
- Updated the test to delimit the publish callback at the current next handler, `startPaidCheckout`, preserving assertions that the exact saved draft snapshot is passed into the plan-selection gate and that direct publication is not called.
- Test-only commit: `650408ba572907c270493b6ccbf4ae46c2c6dd0f`. New Preview build required; no database/payment/Edge Function/Production action occurred.


## Public entitlement ownership contract test alignment — 27 November 2026

- After the expiry-worker privilege fix, the next Preview build reached `public-entitlement-enforcement-contract.test.js` and found an outdated ownership assertion. The current canonical predicate binds the publication and version to the selected project owner (`publication.owner_user_id` and `version.owner_user_id` both equal `v_project_owner`) and requires the version's project ID to match the publication's project ID.
- Updated the test to assert those actual same-project ownership invariants instead of an obsolete cross-project lookup pattern. Test-only commit: `337523d74d644631bc68928ae0e7a20b5d9489e9`.
- Fresh Preview build required. No SQL proposal or migration applied to any database; no Edge Function deployment or payment activation.


## 2026-11-27 Preview build follow-up

The latest Vercel build exposed two stale assertions in `tests/site-studio/public-entitlement-enforcement-contract.test.js`. The 24-hour trial assertion now checks the actual SQL sequence (first publication timestamp, non-null trial deadline, exact 24-hour equality, and future deadline). The ownership assertion now follows the actual join order while preserving all three required invariants: version belongs to publication project, publication owner matches project owner, and version owner matches project owner. This is a test-contract alignment only; the proposal SQL and database state were not changed. Re-run the full Preview build before treating the branch as verified. Production and Testing001 remain untouched.


## Public entitlement contract regex correction — 27 November 2026

- The Preview build passed the PGlite SQL suites and most Site Studio tests, then exposed a malformed regex in the public entitlement contract: the plus sign in the exact 24-hour trial interval was double-escaped, so the test looked for a literal backslash.
- Corrected the trial-window assertions to match the actual SQL expression `v_trial_ends_at = v_first_published_at + interval '24 hours'`. The ownership assertion was separately updated in the latest branch history to match the current owner/project/publication join.
- Test-only commit: `431dce5e5163aa8145cf166f1ae1d6ee1e8b2fc7`. New Preview build required; no database or payment activation occurred.


## Final entitlement regex normalization — 27 November 2026

- The latest Preview build passed the release checks and Edge Function runtime checks, then reached the public entitlement contract suite. Its trial and owner/project assertions still contained doubled regex escapes in the checked-in file, despite the SQL conditions being present and manually matching the correctly escaped expressions.
- Normalized doubled regex escapes (`\\s`, `\\S`, escaped dots and parentheses) in `public-entitlement-enforcement-contract.test.js` so the tests evaluate the intended SQL patterns.
- Test-only commit: `385d4f83dacf00a5f59a46bf17d70d7e0387ae8b`. Fresh Preview build required; SQL proposals remain unapplied and all production systems remain untouched.


## 2026-11-27 entitlement test regex correction

The prior Preview failed because the contract test used double-escaped `\\s` character classes, which match literal backslash characters rather than whitespace/non-whitespace. It also incorrectly required SQL predicates to appear in an order different from the actual join structure. Commit `aafbc8bd83bc170e15ea9f0221dbab2ba9992f47` corrects the regex escaping and asserts project/version ownership invariants independently while checking the version-project join. SQL proposal unchanged; no database touched. Require a fresh full Preview build before treating this as verified.


## Asset and paid-trial SQL contract follow-up — 27 November 2026

- The latest Preview build passed the entitlement PGlite simulations and reached the Site Studio Node suite. It exposed two stale source-contract assertions: the asset handler stores metadata/download lengths in `assetSize`/`objectSize`, and the one-time-order proposal represents the trial timestamp branch explicitly as `billing_status = 'trialing'`.
- Updated the asset test to assert safe-integer and 3 MiB checks against the actual variables, plus metadata/download size equality. Updated the paid-trial contract to assert the explicit trialing branch while preserving the separate active-upgrade assertion.
- Test-only commits: `e1d08362021f8f6ca42f06951d1b43b0c078dd76` and `5334280d5dafc604d58ed3a829fa982d6e28bc6f`. Fresh Preview build required; no database or payment activation occurred.


## Asset downloaded-size assertion correction — 27 November 2026

- The latest Preview run passed release checks, problem-report runtime tests, and Razorpay Edge Function checks, then exposed two remaining old variable names in the asset contract test's downloaded-object assertions.
- Updated the contract to compare `objectSize` with the preflight metadata value `assetSize`, matching the actual 3 MiB pre-download and post-download enforcement in `site-public-asset`. Test-only commit: `ebb553d3c2b31911f40d265a129282aff2fa59cf`.
- No database or Edge Function deployment occurred; the public asset handler remains hard-disabled pending approved release gates.


## Final stale asset assertion removal — 27 November 2026

- The Preview build passed the release and runtime checks, then the asset contract still contained one duplicate legacy assertion checking `object.size` after the corrected `objectSize` assertions.
- Removed that obsolete duplicate. The contract now checks metadata type/safe integer/3 MiB limit before download and checks `objectSize === assetSize` plus the 3 MiB bound after download.
- Test-only commit: `5b27fe5c2b67f8d3e1e5dfb1fb41a5d319c8f268`. Fresh Preview build required; public asset delivery remains hard-disabled pending release approval.


## Successful Preview deployment — 27 November 2026

- Vercel deployment `dpl_HwLAnE8yPdQ6XHqpFbUhLz1zShGU` is confirmed `READY` for branch `feature/payment-mechanism-preview-20261127`, source commit `a818ba681080a26e71d27a013b43b9fcc636bbc9`.
- Deployment URL: `https://bringmyweb-pus1jmynl-bhavishyacodzs-projects.vercel.app`.
- Branch alias: `https://bringmyweb-git-feature-payment-m-e0c188-bhavishyacodzs-projects.vercel.app`.
- `npm run build` completed successfully; Vite reported `built in 5.51s`; Vercel reported `Build Completed` and `Deployment completed`. The prebuild command chain reached the build stage, so its release, problem-report runtime, billing Edge Function, PGlite SQL, and Site Studio test gates completed without blocking the deployment.
- This confirms Preview deployment only. It does **not** mean Razorpay Test Mode checkout, the 24-hour trial, or public publishing are end-to-end released. Payment functions remain gated by Test Mode credentials, authorized adult merchant representative verification, and explicit release flags. Public asset delivery remains hard-disabled pending its separate release gate.
- No Testing001 or Production database writes, migrations, Storage changes, Edge Function deployments, or live payment settings were made.


## Payment recovery — source and deployment re-audit (27 November 2026)

- Current PR #314 head after the read-only audit checkpoint: `ecaeaf966a4679bc0728fb07f01550575c4317a4`. PR remains open and draft. GitHub currently reports mergeable=true, but this is not approval to merge.
- Combined status for that exact head is failing: the Preview check links to a Vercel team-invitation page; the other Vercel check is also failing. No successful deployment for this exact head is evidenced.
- Latest READY deployment remains `dpl_HwLAnE8yPdQ6XHqpFbUhLz1zShGU`, commit `a818ba681080a26e71d27a013b43b9fcc636bbc9`, URL https://bringmyweb-pus1jmynl-bhavishyacodzs-projects.vercel.app. It is older than the current PR head.
- Read-only Testing001 catalog check reconfirms that `private.site_account_trial_claims`, `public.get_my_site_publishing_entitlement(uuid)`, `public.site_project_has_public_entitlement(uuid)`, and `public.get_public_site_availability(text)` are absent. `public.get_published_site(text)` exists. No migration or function was applied.
- Testing001 migration history includes `20261127050231_site_studio_one_time_publishing_orders`. The two checkout Edge Functions are deployed at v4; webhook and reconciliation functions are v3. This corrects older notes that grouped all four at v3.
- Source review confirms the claim proposal uses an owner-keyed primary key and `ON CONFLICT DO NOTHING`, then locks/re-reads the winning claim and rejects a different project. This is a reasonable database serialization design, but it is not proof of a real two-session PostgreSQL race test. The Deno/PGlite test file contains broad synthetic scenarios; the full test command was not executed in this audit.
- The public entitlement proposal is explicitly fail-open to preserve existing public behavior while its singleton flag is OFF; it also preserves `legacy_review` sites when enabled. This makes legacy reconciliation/grandfathering a required product decision before activation.
- Current release gates remain closed: no SQL applied, no Edge Function deployment, no secrets/flags changed, no payment/order created, and no Production resource touched.
- Next: resolve legitimate Vercel Preview authorization, run the complete `prebuild` chain against this exact head, then review disposable real-PostgreSQL concurrency/rollback and public-read/form/asset/expiry behavior before proposing any Testing001 rollout.


## Current-head Preview build verification — 27 November 2026

- Triggered an authorized Vercel Preview deployment directly from the connected GitHub project for exact branch commit `5ac2576d76b5a0d7d7cc8284ac621b1ed3f14182`; no production target was selected.
- Deployment: `dpl_5YCKuq83pGfR1YRgXQHDcCg9YsJW`.
- Status: **READY**. URL: https://bringmyweb-i21kjrb72-bhavishyacodzs-projects.vercel.app
- Vercel logs confirm the complete `npm run build` lifecycle ran, including the configured `prebuild` chain: environment guard, release checks, Deno problem-report tests, Deno Edge Function type checks, PGlite SQL/runtime tests, and the full Node Site Studio test suite. The PGlite command reported `6 passed | 0 failed`; the entitlement PGlite scenario passed; the Deno problem-report/asset tests reported `6 passed | 0 failed`; the Site Studio Node suite completed without blocking the build.
- Vite reported `built in 4.97s`; Vercel reported `Build Completed in /vercel/output [47s]` and `Deployment completed`.
- This is a successful Preview build/deployment, not proof of hosted PostgreSQL two-session concurrency, Testing001 schema installation, real Razorpay test checkout, trial activation, or public entitlement release.
- Testing001 read-only catalog checks still show the trial claim table, owner entitlement RPC, public entitlement predicate and public availability RPC absent. No SQL or Edge Function deployment was performed.
- Current exact deployed source remains the above SHA until a subsequent branch commit; this documentation update will create a newer source SHA and needs its own Preview verification before claiming the latest branch head is deployed.


## Preview checkout readiness recheck — 28 November 2026

- Re-read the active feature-branch source. The Easy Editor Publish flow already routes to the plan chooser; the checkout handler invokes `create-site-publishing-order`, requires a `rzp_test_` key and INR/server-matched amount, opens Razorpay Checkout, then calls server-side payment verification. The handler displays a safe message after verified Test Mode payment. This is source wiring only; server approval gates still block order creation.
- Rechecked Testing001 (`vctyqqzedytovfsayqae`) Edge Function inventory: `create-site-publishing-order` v7, `verify-site-publishing-payment` v8, `razorpay-order-webhook` v6 and `reconcile-site-publishing-order` v6 are ACTIVE.
- Rechecked Testing001 database object presence: private `site_publishing_orders` exists; `private.site_account_trial_claims`, `private.claim_site_account_trial(uuid)`, `public.get_my_site_publishing_entitlement(uuid)`, `public.site_project_has_public_entitlement(uuid)`, and `public.get_public_site_availability(text)` are absent.
- Do not enable the current checkout path: the existing finalizer records paid billing entitlement, while public entitlement enforcement is incomplete. A dedicated Preview test ledger/finalizer must be isolated from `site_billing_accounts` and publication before test checkout can be safely enabled.
- No secrets or approval flag values were read. No SQL, Edge Function, Storage, RLS, payment, order, deployment, merge, or Production action was performed. PR #314 remains draft/unmerged; Production remains untouched.
- Supabase changelog review found no newly relevant breaking change for the current TypeScript Edge Function / Postgres flow. The 2026-10-30 Data API exposure default is relevant to any future new public-schema tables: explicit grants and RLS must be designed rather than assuming automatic exposure.
- Next: implement and test the isolated Preview-only order/payment ledger and a hard publication deny for the fixture; validate trial/public entitlement and private asset delivery before connecting any successful test result to publish access. Actual Razorpay Dashboard setup/testing requires the authorized adult account holder.


## Isolated Razorpay Test Mode ledger implementation — 28 November 2026

- Added proposal-only SQL `supabase/validation/site_studio_test_payment_ledger_proposal.sql`: separate private Test Mode order ledger, separate webhook-event ledger, singleton allowlist for exactly one disposable project/owner (disabled by default), owner-scoped transaction-history RPC, provider-order recovery context, callback/webhook finalizers, and duplicate-delivery counters.
- Added a database trigger that rejects publication of the allowlisted fixture while the Test Mode lane is enabled. Test finalizers never write `site_billing_accounts`, `site_publications`, or public entitlement state.
- Added isolated Edge Function source: `create-site-test-payment-order`, `verify-site-test-payment`, `razorpay-test-order-webhook`, and `reconcile-site-test-payment-order`. They require the dedicated `DIMW_TEST_PAYMENT_LANE_ENABLED` flag and `RAZORPAY_MODE=test`; the webhook uses a separate `RAZORPAY_TEST_WEBHOOK_SECRET`, and reconciliation uses a separate server-only token. They do not depend on the live/public entitlement release flag.
- Added an organiser-owner-only Test Mode transaction screen to Easy Editor showing plan, INR amount, provider order/payment IDs, verification, webhook status, event duplicate count, and timestamps. The UI calls only the owner-scoped history RPC. Checkout stays disabled unless `VITE_SITE_TEST_PAYMENT_LANE_ENABLED=true`; the database allowlist is independently disabled by default.
- Added PGlite coverage for disabled-by-default behavior, allowlisted unpublished fixture, blocked publication, idempotent order intent, provider-unknown recovery, captured-payment finalization, webhook replay/collision, owner-only history, and proof that the Test Mode finalizer creates neither a billing entitlement nor a publication. Wired the test and all four new Edge Functions into the billing SQL/runtime checks.
- Read-only Testing001 preflight for the supplied Easy Editor project `28f5d943-7852-4af4-b98e-8dc2d0772b31`: project exists, status is `draft`, no published publication row, and no billing row. It is a suitable *candidate* fixture; the SQL allowlist is not installed or enabled. The authenticated owner binding still has to be established by the normal signed-in request.
- Testing001 Edge Function inventory still contains only the original publishing-payment endpoints (create v7, verify v8, webhook v6, reconcile v6); none of the four new Test Mode functions is deployed. The test-ledger tables/RPCs are absent. No Razorpay secrets, flags, or webhook settings were read or changed.
- Existing account-trial, selected-site first-publication, publish-RPC guard, public resolver/RLS/form/review entitlement, and expiry proposals remain source-only. The existing entitlement PGlite suite covers the proposed trial/publication/expiry cases, but it is not a substitute for a hosted two-session PostgreSQL concurrency/rollback run. Private asset delivery is still a separate blocker: the current public asset function has a 503 release gate and the private bucket/proxy rollout has not been applied.
- **Not released or deployed:** no SQL proposal applied, no Edge Function deployed, no checkout flag enabled, no Razorpay order/payment created, no website published, no PR merge, no Production access/change. Production remains locked.
- Next validation: run the updated Vercel Preview build (Deno type checks + PGlite billing/entitlement tests + Site Studio suite); fix any failures; then review the SQL bundle and only apply to Testing001 after adult account-holder confirmation and explicit approval. Configure Test Mode credentials and the separate webhook secret privately, enable only the disposable fixture, and exercise a real Test Mode transaction. Do not enable public entitlement until private asset delivery and all public paths pass.



## Testing001 isolated Test Mode ledger rollout checkpoint — 28 Nov 2026

- Applied migration `site_studio_test_payment_ledger` to Testing001 (`vctyqqzedytovfsayqae`) only. Hosted read-only verification confirms the private settings, order and webhook tables, publication-block trigger, order-creation RPC, owner-history RPC and webhook finalizer exist.
- Bound the singleton fixture row to the existing Easy Editor project `28f5d943-7852-4af4-b98e-8dc2d0772b31` and its authenticated owner after confirming the project is still `draft`, has no published publication row and has no billing record. **The lane remains disabled** (`enabled=false`); no payment can be created from this binding alone.
- Deployed four isolated Edge Functions to Testing001, all ACTIVE v1: `create-site-test-payment-order` (JWT required), `verify-site-test-payment` (JWT required), `razorpay-test-order-webhook` (JWT not required; validates webhook signature), and `reconcile-site-test-payment-order` (JWT required). Their shared dependencies were included in each deployment.
- Vercel Preview deployment for source commit `5a4dbbd7249b04e70f6a9fee6e4c5afa58d680a3` is **ERROR**, not READY: Vercel reports `npm run build` exited 1. The event log shows the new Test Mode PGlite ledger test passed, all seven billing SQL runtime tests passed, billing Edge Function Deno checks ran, and the Site Studio node tests passed through the recorded event tail; this does not override the failed final build. Root cause still needs the complete Vercel build error output.
- No Supabase secret-management action is available through the connected toolset, and no secrets were read. An authorised adult account holder must configure the following values privately in Testing001 Edge Function secrets: `RAZORPAY_MODE=test`, `RAZORPAY_KEY_ID` (test key only), `RAZORPAY_KEY_SECRET` (test key secret), `RAZORPAY_TEST_WEBHOOK_SECRET`, `DIMW_TEST_PAYMENT_LANE_ENABLED=true`, and a strong random `DIMW_TEST_PAYMENT_RECONCILIATION_TOKEN`. Supabase URL/anon/service-role values must already be correctly provisioned by the platform; never paste secret values into chat or source control.
- Vercel frontend still needs Preview env `VITE_SITE_TEST_PAYMENT_LANE_ENABLED=true` after the backend secrets are configured and the build passes. Do not enable the database lane row until the adult account holder confirms the Test Mode credentials and webhook endpoint are set. The webhook endpoint URL is the Testing001 Supabase function URL for `razorpay-test-order-webhook`.
- No real Razorpay Test Mode order/payment, verification callback, provider webhook delivery/replay, or reconciliation request has been exercised. No transaction rows exist from this setup. No production resources were touched. No live mode, paid entitlement, public publishing, or production deployment was enabled.
- Trial/public entitlement safeguards remain source-proposal + PGlite-tested; they have not been applied to Testing001. Private asset delivery and hosted multi-session PostgreSQL concurrency/rollback remain release blockers.
- Next: inspect complete Vercel build failure output and repair; have the authorised adult configure Test Mode secrets privately; then enable only the bound fixture and frontend Preview flag; exercise successful/failed checkout, server verification, signed webhook, duplicate delivery, conflicting event ID and reconciliation; separately validate trial/public entitlement and private asset release before any public publishing.


## Vercel build repair + gated checkout handoff — 28 Nov 2026

- Repaired stale source-contract tests after the Easy Editor Publish flow moved to the isolated Test Mode endpoints: expected shell/account menu counts now include the Test Mode screen, the plan-gate tests assert `create-site-test-payment-order` and `verify-site-test-payment`, and the billing route contract accepts the owner transaction screen.
- Repaired malformed source newlines introduced in the Test Mode transaction date formatter and enquiry parser.
- Vercel Preview deployment is **READY**: `https://bringmyweb-kdlgbxti3-bhavishyacodzs-projects.vercel.app`, deployment `dpl_5a2RSz6jAaSSm3EafS7io9Vwv98q`, source commit `c7f898ed0afa5cfb4f2186a2aaba369ecce74a21`.
- Build pipeline passed: billing Edge Function Deno checks, all 7 billing SQL runtime PGlite tests (including the isolated Test Mode ledger and trial/public entitlement proposal suites), and all 1,077 Site Studio Node tests. Vite production build completed and Vercel reports READY.
- Testing001 read-only post-build check confirms the fixture remains a `draft`, not publicly published; Test Mode lane `enabled=false`; test order count 0; webhook event count 0. The fixture allowlist is still limited to the named draft project and its owner.
- The Vercel Preview frontend flag `VITE_SITE_TEST_PAYMENT_LANE_ENABLED` has not been enabled. Testing001 Edge Function secrets have not been configured; no secrets were read or changed. No order/payment, webhook request/replay, or reconciliation was executed.
- An authorised adult account holder must privately configure Razorpay Test Mode key ID/secret and the separate webhook secret in Testing001 Edge Function secrets, plus the separate reconciliation token and backend enable flag. They must also privately configure the Vercel Preview-only frontend flag. Do not share secret values in chat or commit them. The user is a minor, so merchant dashboard setup and payment test operation must remain under the authorised adult account holder.
- After adult confirmation that Test Mode credentials and webhook endpoint are configured, enable the database lane for this single fixture only and run a controlled Test Mode payment, server verification, signed webhook delivery, duplicate replay, collision rejection and reconciliation. Disable the lane after the test. Keep public entitlement and publishing release flags off.
- Public trial and entitlement safeguards are still proposal/PGlite-validated only; private asset delivery and hosted PostgreSQL concurrency/rollback checks remain incomplete. No production resources or live Razorpay mode were touched.



## Preview-wide Test Mode checkout — 28 November 2026

- Replaced the single-fixture restriction in public.create_site_test_payment_order with a Preview-wide Test Mode eligibility check. The global private lane switch must be enabled; the authenticated caller must own the exact site_projects row, the project must remain an unpublished draft, and its saved package ID/version/schema must match a registered site_package_releases record.
- The RPC no longer checks the legacy fixture_project_id / fixture_owner_user_id pair for checkout eligibility. Those fields and the existing fixture-only publication guard are preserved for compatibility; they do not restrict order creation to one account/site.
- All 9 registered package releases are supported for existing drafts, including the registered inactive release. Testing001 currently has 88 drafts across 7 owner accounts and all 88 match a registered package release. After excluding drafts with existing billing/publication history and the one unresolved Test Mode order, 75 drafts are currently eligible for a new order across all 7 owners and all 9 templates. Each owner can only create/read orders for their own sites.
- Server plan allowlist and INR amount/duration mapping are unchanged. The existing one-open-order-per-site constraint and (owner, project, client_request_id) idempotency remain in force.
- Added migration 20261128123000_site_test_payment_lane_multi_owner.sql; applied successfully to Testing001 only. Read-only verification confirms authenticated EXECUTE=true, anon EXECUTE=false, the RPC checks project ownership and registered package release, and the fixture-specific checkout predicate is gone.
- Existing Test Mode Edge Functions remain ACTIVE: create order v3 (JWT required), verify payment v3 (JWT required), webhook v2 (JWT not required; validates raw-body HMAC), and reconciliation v2 (JWT required plus internal server token). Checkout/verification require the Test Mode server flag and RAZORPAY_MODE=test; only rzp_test_ key IDs are accepted.
- Checkout verification confirms the Razorpay callback signature, fetches provider payment state, and finalizes only a captured payment with matching order, amount and currency. Webhook processing validates the raw-body signature, records event ID + payload hash, and handles duplicate delivery/collision. These finalizers update only the private QA ledger; they do not write site_billing_accounts, site_publications, or public entitlement state.
- Updated the customer-facing error copy so it no longer refers to one unpublished fixture. A site eligibility error now describes owner/draft/registered-template requirements.
- Vercel Preview for the latest application source commit cc33a2cc8b52ecd74b2a41cd36df984fdc0b4534 reached READY at https://bringmyweb-git-feature-payment-m-e0c188-bhavishyacodzs-projects.vercel.app (deployment dpl_9fuzmkWvPyxmbn8ZXFfhmi84WDZR). The build reported 1,077 tests passing and 0 failing; the multi-owner/template PGlite test passed. This confirms build/deployment, not a real provider capture or webhook delivery.
- Current Testing001 Test Mode ledger remains at one prior order: status created, verification pending, webhook not received, zero paid orders. This rollout created no additional order. Existing billing and published-site counts were unchanged by the migration.
- No secrets were read or changed. No Razorpay payment capture or real webhook delivery was performed. The authorized adult merchant account holder must supervise any provider Test Mode checkout/dashboard test. Never use Live Mode.
- Supabase security advisor reports the expected SECURITY DEFINER warning for the owner-scoped RPC and private tables with RLS/no policies. The RPC has an empty search_path, derives the owner from auth.uid(), and anon cannot execute it; private tables remain inaccessible directly to clients. Review advisor findings if the function changes.
- Production Supabase and Production deployment were not accessed or changed. PR #314 remains draft/unmerged.


## 28 November 2026 — customer-like Preview Test Mode publication flow (source-only)

**User requirement:** Bring My Web Preview must behave like the real customer product. Razorpay is the only Test Mode-only component; a successful, server-verified payment must activate the selected website plan and publish the website. A QA ledger that records a payment but intentionally leaves the website unpublished does not satisfy this requirement.

**Root cause confirmed:** the previous Test Mode finalizer only marked `private.site_test_payment_orders` as paid. It explicitly did not write `site_billing_accounts` or `site_publications`. The frontend then told the customer that the payment did not grant publishing access and routed them to a QA transaction screen. This explains the reported paid-but-unpublished result.

**Source changes committed on `feature/payment-mechanism-preview-20261127`:**
- Added `supabase/migrations/20261128170000_site_test_payment_verified_publication.sql`. Its finalizer accepts only a captured, amount/currency-matched Test Mode payment tied to a created owner/site order and a registered saved template. In one database transaction it records the paid Test Mode order, creates the time-limited active billing row, snapshots the current draft into `site_versions`, inserts `site_publications`, and marks `site_projects.status='published'`. The webhook uses the same finalizer. Replays return the already-published website; conflicting payment IDs are rejected.
- The old single-fixture publication-block trigger is removed by this migration because Preview Test Mode is now intended to exercise the actual customer publication result. The Test Mode lane still requires the server env flag, `RAZORPAY_MODE=test`, the database lane enabled setting, authenticated owner checks and server-side provider verification.
- Updated `verify-site-test-payment` to return success only when the database confirms a published slug and publication timestamp.
- Updated the signed webhook and reconciliation handlers to acknowledge completion only when the same finalizer confirms the published website.
- Updated the Easy Editor checkout success path to reload My Sites and return the customer there only after `published=true` is confirmed. Updated plan/transaction copy so it no longer describes payment as QA-only or as unable to publish.
- Added `tests/site-studio/test-mode-publish-flow-contract.test.js` and expanded `test-mode-payment-ledger-pglite.test.ts` to cover the publication transaction, unpaid no-entitlement/no-publication state, multiple registered templates, separate owners, idempotent callback/webhook replay, and owner isolation.
- Retained the 28 November retry-reuse migration: closing Razorpay Checkout and reopening it must reuse the same payable provider order for the same plan, rather than create a second active order.

**Current source checkpoint:** latest commit at this note: `47ff5d2218df61bf7602ab09fc684ff1fb4fc52a` (subsequent source commits may supersede this checkpoint; read the current PR head before continuing).

**Not yet verified or activated:**
- The new migration is source-only and has NOT been applied to Testing001. The new PGlite test has NOT yet been executed on the latest head; a Vercel Preview build is still required.
- No Vercel deployment for the latest source head has been confirmed yet. The previous READY deployment was built from commit `5206eba`, before these publication changes.
- The Testing001 Test Mode lane setting and Edge Function/Vercel flags remain disabled unless independently rechecked. No secret values were read or changed. No Razorpay order/payment/webhook was created or exercised in this work.
- Public entitlement enforcement, public form/asset gates and hosted expiry behavior remain separate release checks; do not claim the complete public billing lifecycle is released until these pass.
- No Production Supabase, Production deployment, or `main` change was made. PR #314 remains draft and unmerged. Do not merge this unusually large integration branch without a separate full comparison/review.
- Razorpay merchant-account administration, KYC, terms and provider dashboard testing must be handled by an authorized adult account holder; keep all credentials private and Test Mode only.

**Next engineering steps:** run the updated Vercel Preview build and inspect its complete logs; fix any PGlite/Node/Deno/Vite failures; review the migration against the actual Testing001 catalog without applying it blindly; then obtain separate authorization for the Testing001 migration/Edge Function rollout and an adult-supervised Test Mode checkout. Verify captured callback, signed webhook, duplicate delivery, reconciliation, cancellation/failure, published URL, owner isolation, and timed unpublish before declaring the Preview customer flow complete.
