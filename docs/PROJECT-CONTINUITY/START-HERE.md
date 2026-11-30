## Provider RPC caller/source trace — 29 November 2026

- Source-only report: [SITE_STUDIO_PROVIDER_RPC_CALLER_TRACE_NOV29.md](../SITE_STUDIO_PROVIDER_RPC_CALLER_TRACE_NOV29.md).
- Exact migration source confirmed for Test Mode `attach_site_test_payment_provider_order` and service-role-only internal reconciliation context: `20261128115000_site_test_payment_paid_order_reconciliation.sql`. The attachment routine preserves paid status and accepts only an identical provider-order reference for already-paid rows.
- Current Edge caller map now explicitly records Test Mode and legacy publishing claim/fail/unknown/attach/finalize RPC call sites.
- Exact source definitions for provider claim/fail/unknown helpers and legacy publishing equivalents remain unlocated in the focused migration set; do not infer behavior or modify callers until their authoritative source and live ACLs are reconciled.
- Next: scan the full migration/bootstrap history for those definitions, inventory direct authenticated table and Storage writes, then design disposable PostgreSQL replay and multi-session race tests.
- No live DB, SQL, Storage, provider/payment, Edge deployment, CI, Vercel/Render deployment, or merge operation occurred. Test Mode preserved. PR #2 remains draft/open/unmerged.

---

# Continuation checkpoint — RPC source trace supplement, 29 Nov 2026

- Latest commit: `b2f7e5605edf76d601d7fd35c8fab9fac65f179a`.
- New report: [SITE_STUDIO_RPC_SOURCE_TRACE_SUPPLEMENT_NOV29.md](../SITE_STUDIO_RPC_SOURCE_TRACE_SUPPLEMENT_NOV29.md).
- Inspected exact source for owner-scoped Test Mode reconciliation context, expired-entitlement renewal predicate, and both same-prefix asset-budget migration variants.
- Confirmed owner reconciliation context is read-only and owner/status scoped; asset request/byte reservation RPCs are service-role-only SECURITY DEFINER counter mutations; prune is bounded maintenance cleanup and should be evaluated as a narrow exemption.
- Critical: duplicate 15:00 asset migrations disagree on byte reservation maximum (3 MiB vs 5 MiB). Current Edge contract reserves up to 5 MiB for legacy fallback but serves no object above 3 MiB. Preserve distinct limits and resolve migration order before any replay/application.
- The 22:00 canonical payment migration supersedes renewal-capable 12:00 checkout/finalizer; expired paid one-time renewal remains unsupported in canonical source.
- Still need exact historical source for provider claim/attach/fail/unknown helpers and internal reconciliation-context RPC, plus direct table/Storage writes.
- No SQL/live DB changes, no deployment, no CI, no payment or Storage operation. Test Mode preserved. PR #2 remains draft/open/unmerged.

---

# Continuation checkpoint — database mutation-boundary review, 29 Nov 2026

- Latest commit: `7608178a322eaf44e934306b23dc4235d4afd33f`.
- New review: [SITE_STUDIO_DATABASE_MUTATION_BOUNDARY_REVIEW_NOV29.md](../SITE_STUDIO_DATABASE_MUTATION_BOUNDARY_REVIEW_NOV29.md).
- Read canonical payment migration `20261129220000_site_test_payment_canonical_finalizer.sql` directly from branch.
- Confirmed the canonical customer checkout, service-role payment finalizer, webhook finalizer wrapper, publish/unpublish routines and expiry worker have existing distinct controls (owner/auth, Preview release, Test Mode, deletion barrier, provider identity, advisory locks, and row-lock ordering) but no separate schema-installation readiness predicate.
- Important: `site_preview_publishing_release_ready()` is not a schema readiness predicate. Test Mode must remain enabled. Do not block account deletion or security recovery paths indiscriminately.
- The earlier RPC matrix contains the Edge caller mapping. Still need trace definitions/grants for provider-request claim/fail/unknown/attach helpers, reconciliation context RPCs, and legacy publishing equivalents before proposing implementation.
- No source SQL/function changed, no DB mutation, no Edge deployment, no CI, no payment or Storage action, no Vercel/Render deployment. PR #2 remains draft/open/unmerged.

---

# Continuation checkpoint — write-entrypoint readiness audit, 29 Nov 2026

- Latest source/documentation commit: `6aa5647fc2a9febf0c6c2902342c251e6365fa55`.
- New matrix: [SITE_STUDIO_WRITE_ENTRYPOINT_READINESS_MATRIX_NOV29.md](../SITE_STUDIO_WRITE_ENTRYPOINT_READINESS_MATRIX_NOV29.md).
- Audited eight payment/order functions plus `site-public-asset`.
- None of the nine inspected Edge handlers contains a separate schema-installation readiness check. Existing Test Mode, billing approval, JWT, webhook signature and reconciliation-token checks are distinct controls and must remain.
- Mapped the underlying checkout, provider-request, verification, webhook, reconciliation, entitlement and asset-budget RPCs. Important conclusion: Edge preflight alone is not sufficient. The invariant must be enforced at every relevant database mutation boundary, including SECURITY DEFINER/service-role paths, with Edge checks as defense in depth.
- Account deletion and narrowly scoped security recovery must remain available when ordinary Site Studio writes are blocked.
- No handlers were changed; no database, secrets, flags, Storage, payment, Edge deployment, CI, Vercel/Render deployment, or merge action was performed.
- PR #2 remains draft/open/unmerged. Preserve all existing authorization boundaries.

---

# Current continuation checkpoint — 29 November 2026, 20:20 IST

## Resume here first

- Repository: `black-jee/bringmyweb-backup`
- Branch: `fix/razorpay-testing001-preview-cors`
- Current head after the latest documentation checkpoint: `d3f72e3f8c9406d8c0c49057de69094d7573c509`
- PR #2: open, draft, unmerged; base `fix/pglite-test-dollar-quoting`; 367 commits / 83 changed files at the last PR metadata read.
- Testing001 project ref: `vctyqqzedytovfsayqae`, region `ap-northeast-2`, Postgres 17, status `ACTIVE_HEALTHY`.
- Testing001 migration ledger was freshly re-read and still ends at `20261128205310 enable_site_public_entitlement_enforcement`. No Nov 29 source migrations are recorded in that live ledger.
- Detailed ledger snapshot: [SITE_STUDIO_TESTING001_LEDGER_REFRESH_NOV29.md](../SITE_STUDIO_TESTING001_LEDGER_REFRESH_NOV29.md).
- Edge server-readiness gap: [SITE_STUDIO_EDGE_SERVER_READINESS_AUDIT_NOV29.md](../SITE_STUDIO_EDGE_SERVER_READINESS_AUDIT_NOV29.md).
- Migration sequence conflict: [SITE_STUDIO_MIGRATION_ORDER_RECONCILIATION_NOV29.md](../SITE_STUDIO_MIGRATION_ORDER_RECONCILIATION_NOV29.md).
- Paid renewal gap: [SITE_STUDIO_CANONICAL_PAID_RENEWAL_GAP_REVIEW_NOV29.md](../SITE_STUDIO_CANONICAL_PAID_RENEWAL_GAP_REVIEW_NOV29.md).

## Current non-negotiable boundaries

- Do not use the Supabase Primary connection. Testing001 is the only inspected target.
- Do not apply migrations, change RLS/grants/Storage/cron/Auth, alter secrets or flags, invoke payment operations, or deploy Edge Functions without explicit approval.
- Test Mode remains enabled. Do not disable it.
- Deployment through Vercel or Render requires separate explicit approval before each deployment.
- PR #2 must remain draft/open/unmerged.
- No CI run or deployment has been initiated for the latest branch head. Do not claim tests/build are green.
- Keep public entitlement enforcement activation separate from schema installation/readiness activation.

## Latest confirmed findings

1. Four duplicated Nov 29 migration prefixes remain unresolved: 13:00, 14:00, 15:00, 16:00.
2. The 15:00 5 MiB asset reservation definition matches the current Edge caller; the duplicate 3 MiB reservation definition is stale. Served-object maximum remains 3 MiB.
3. The 16:00 public-enforcement activation migration is ordered before required 18:00/19:00 readiness definitions and must not be installed as-is.
4. The canonical 22:00 payment finalizer has stronger locks/replay identity but lacks expired paid one-time renewal.
5. Expiry-worker lock-order and account-deletion concurrency still require multi-session PostgreSQL verification.
6. Inbox status update policy is missing the shared active-account write barrier; a source migration and source-contract test exist but are unapplied/unexecuted.
7. Site Studio Edge payment, reconciliation, and asset-proxy entrypoints lack a separate server-side schema-installation readiness check. The frontend build flag is not an authorization boundary.
8. Account deletion must remain operable while schema readiness is false.

## Latest source-only change

- Commit `d3f72e3f8c9406d8c0c49057de69094d7573c509` adds the read-only Testing001 migration-ledger refresh.
- No database, Edge, Storage, payment, deployment, or CI mutation was performed.
- Continue with source review and disposable test design. Do not renumber/delete migration files until the full object-level dependency graph and every target ledger are reconciled.

---



## Repeat-publication entitlement validation — 27 November 2026

- Source review found that an early return for `OLD.is_published = true` avoided duplicate claims but skipped entitlement validation. This could let an expired or inconsistent already-published project continue through the publish RPC, and a missing billing row could fall through to a delayed trial claim.
- Corrected the proposal: true-to-true updates now pass owner/project/version binding and validate the existing immutable trial claim or fully evidenced paid/grace entitlement. If no billing row exists for an already-published project, the trigger raises `account_trial_reconciliation_required` before reaching the claim primitive. It cannot create a trial from an ordinary update.
- False-to-true transitions and published INSERTs still follow the claim/finalization path. Existing same-site trial reuse remains exact, immutable, and expiry checked.
- Paid finalizer review: its active one-time write includes provider order ID, provider payment ID, billing-period start/end, and payment timestamp; the subscription column is omitted for a new row and left unchanged on update. The one-time proposal's replacement check constraint allows active paid-only rows with null trial timestamps. PostgreSQL `now()` is transaction-stable, so the ledger `paid_at` and billing `last_payment_at` writes align. No runtime SQL verification has been run.
- Regression source updated for repeated-publication validation and fail-closed missing-billing behavior. Node tests remain **not executed**.
- No hosted resource or production action was performed. PR remains draft/unmerged; no deployment, migration application, payment/order action, secrets/flags, Edge Function or automation changes.


## First-publication trigger transition correction — 27 November 2026

- Replaced the proposal's INSERT-only trigger attachment with `AFTER INSERT OR UPDATE OF is_published` and an explicit transition guard: a published INSERT may enter entitlement logic; an UPDATE enters only when the previous row was not published. True-to-true republish/upsert retries return without touching the account claim.
- Same-site republishing after an unpublish now reuses the existing trial only when the private owner claim, selected project, first-publication timestamp and trial end match exactly, the window is exactly 24 hours, and the trial has not expired. It never creates or extends a second trial. Existing verified one-time paid entitlement remains separately accepted; inconsistent/legacy rows fail to reconciliation.
- The trigger writes only `site_billing_accounts` and reads the private claim ledger; it does not update `site_publications`, so this function introduces no trigger recursion. The trigger remains proposal-only and has not been applied.
- Added Node source-contract regression cases for INSERT/false-to-true/true-to-true behavior and same-site immutable trial reuse. **Tests were not executed**; this is a source correction, not runtime SQL or Node validation.
- Current source checkpoint after this correction: commits will be recorded below after all continuity documents are updated. No deployment, merge, database/storage/RLS change, Edge Function deployment, secret/flag change, payment/order action, or production access occurred. PR #314 remains draft.

## Site Studio trial status and Preview safety checkpoint — 27 November 2026

- Continued on the approved integration branch `bravo-merging`; branch HEAD at audit start: `f0250e181faf5770d54f2b2980f8b962b23067f9`.
- Added an owner-scoped, read-only `get_my_site_publishing_entitlement(project_id)` SQL routine to the inert account-trial proposal. It reports only `eligible`, `active`, `expired`, or `unavailable` for the authenticated owner's own project, uses database time, and cannot create/extend a trial.
- Updated the Site Studio Publish chooser to request that status and display distinct states. Missing RPC, request errors, and unknown responses fail closed as unavailable. The free-trial action remains disabled unless the server reports eligible, and still does not activate anything in this Preview. The original warning and paid-checkout warning remain intact.
- Extended source-contract and PGlite test source for eligible-before-first-publication, active after first publication, unavailable on a second site, cross-owner denial, expired after deadline, and paid entitlement state.
- Testing001 read-only audit: project ref `vctyqqzedytovfsayqae`; 100 projects; 31 billing rows; 22 `legacy_review`; 9 `paused`; 19 published legacy sites; 69 projects without billing rows (all remain unpublished in the audit snapshot). No trial-claim ledger or one-time-order ledger is present.
- Testing001 already has the notification/expiry lifecycle migrations and two active minute-scheduled jobs. The nine old trial records are paused/unpublished; their timestamps were not reset.
- `site-studio-assets` remains public. Read-only preflight found 4 objects, no unknown size metadata, and maximum object size 737,546 bytes. The private-bucket proposal still needs the public asset proxy deployed and both public/editor asset paths verified before changing bucket visibility.
- Testing001 Edge Function inventory does not include `site-public-asset`, `create-site-publishing-order`, `verify-site-publishing-payment`, or `razorpay-order-webhook`. Existing Razorpay functions are subscription-oriented only.
- The account trial claim, selected-site publication trigger, public entitlement gate, private asset migration, and one-time order ledger remain proposal-only. No Testing001 writes, migration application, Edge Function deployment, payment action, or Production access occurred.
- Tests have not been executed in this session: the connected GitHub interface can inspect and commit source but does not provide a repository test runner. Do not claim the added PGlite/Node tests passed until run by an authorized isolated Preview build or disposable local PostgreSQL/Supabase environment.
- No Preview deployment was triggered. Obtain explicit permission before deploying the updated branch. Production and `main` remain untouched.

### Exact next action

Validate the composed trial/entitlement/asset/order SQL proposals and the PGlite tests in a disposable local Supabase/PostgreSQL environment. Then deploy the public asset proxy and updated Preview frontend only after approval, validate both asset paths, and request separate approval before applying the entitlement migrations to Testing001. Do not enable live payment collection.

## Render first-build failure diagnosis and source fix — 27 November 2026

- Render account/workspace: `reachermodeon@gmail.com` / `My Workspace`; static site service: `bringmyweb` (`srv-dc4g1vei0phs73a4bf4g`).
- Initial service was configured to track `main`, with `npm ci && npm run build` and publish directory `dist`. Its first build failed during `prebuild`.
- Render logs pinpointed a JavaScript parse error in `scripts/check-supabase-edge-contract.mjs`: a regular-expression literal contained an unescaped `https://` URL at the BringMyWeb production-origin assertion. Dependency installation and the preceding routing/theme-isolation checks passed.
- To preserve the established secondary integration branch policy, `bravo-merging` was fast-forwarded from `56449b307bb1dfdbcb2887cf55f5b5a6ca0bf1bd` to the then-current `main` commit `13da4e1449c8091a216e1e99edc9436d0e69c384`; no changes were pushed to `main`.
- Fixed the assertion using a string `.includes()` check. Fix commit on `bravo-merging`: `b40707c9c513397837f9678502ef86a635c96753`.
- Deployment is still pending: Render's existing `bringmyweb` service currently tracks `main`. Change its branch to `bravo-merging` in Render → Settings → Build & Deploy, then save to start the automatic deployment. Verify the full prebuild/test chain, Vite build, postbuild static routes, and final Live status before calling it deployed.
- No Supabase database, Edge Function, production backend, payment, or customer data changes were made. Do not manually redeploy the current `main` configuration; it still points to the malformed source revision.



## BHAVISHYA live overview metrics — 26 November 2026

- Connected the Overview summary to the existing owner-only `admin_list_site_entitlement_monitor` RPC in Testing001.
- Overview now shows total websites, distinct customers with websites, published websites, active trials, paid websites and records requiring review. It refreshes every 30 seconds and displays an unavailable state rather than fabricated counts if the RPC fails.
- Added a pure summary helper and unit tests for distinct-owner counting, paid/paused classification, publication counts and review counts.
- The RPC was inspected read-only and confirmed to require `private.is_bhavishya_platform_owner()`; no database changes or customer writes were made.
- Source and tests committed to `bravo-merging`. Test execution and a fresh Vercel Preview build remain pending; do not call this change deployed until a READY deployment for the new commit is confirmed.
- Production, Render, live Razorpay, `main`, and customer records were not changed.

- Follow-up source review corrected global dashboard totals, Paid filtering, paused-trial expiry mapping, explicit paused public status, incomplete grace/paused date review flags, and expiry metadata in customer notification payloads. Static contract tests were extended. No test suite has been run yet and no deployment/database activation was performed.

## Website subscription monitor and in-app expiry notices — 26 November 2026

- Implemented source-only BHAVISHYA dashboard monitor for all site entitlement records, with search, status filters, countdowns, payment/expiry details, review-required flags and manual in-app reminder action.
- Added customer Site Studio notification rendering backed by private in-app notification RPCs. Website notifications only; no mail/email delivery.
- Per-site notification history (total count and latest event/time) is visible in the admin monitor. Customer Site Studio panels poll unread in-app notifications every 30 seconds.
- Automatic event policy: 6 hours, 3 hours and expiry for trials and paid periods. Event ledger uniqueness prevents duplicate automatic reminders for the same website, expiry timestamp and milestone. Manual reminders are independent and can be sent even after automatic notices.
- Existing verified timestamps are preserved. Rows without billing data, legacy_review, and inconsistent date/payment records are surfaced for review; this source does not reset trials or mass-pause existing sites.
- New proposal: supabase/validation/site_studio_subscription_monitor_proposal.sql. It is proposal-only. It adds owner notification ledger, platform-owner inventory RPC, manual reminder RPC, owner notification read RPC and scheduler entry-point for automatic notices. It does not create cron schedules.
- New dashboard UI: src/site-studio/WebsiteSubscriptionsPanel.jsx; Site Studio customer notification UI is feature-flagged by VITE_SITE_ENTITLEMENT_NOTIFICATIONS_ENABLED.
- No SQL was applied, no scheduler configured, no customer data changed, no deployment triggered and no production/Render resources touched. Keep the feature flag OFF until disposable database tests and security review pass.
- Next: test SQL in disposable PostgreSQL/Supabase, verify notification deduplication and role isolation, wire approved cron schedules for notification enqueue and existing expiry/pause worker, and only then request activation approval.

## Payment Preview CORS correction — 26 November 2026

- `create-site-publishing-order` and `verify-site-publishing-payment` now allow the current Render Preview origin `https://bringmyweb-unified-platform-preview.onrender.com`; the retired Preview hostname was removed from those two sources.
- This is source-only and unverified by a fresh build/deployment. Checkout remains disabled unless all explicit approval flags are set and Razorpay Test Mode is configured. No database or payment configuration was changed.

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


## Account-wide 24-hour publishing trial — 26 November 2026

- Approved rule: one eligible account can claim one free trial for one selected website only; the claim is permanently bound to that project.
- The first website is public for 24 hours, then must pause automatically. Resuming it requires a verified paid plan.
- A second or later website/template under the same account requires its own paid plan; there is no second free trial.
- Expiry/pause preserves drafts, content, assets, versions and submissions.
- Source policy flags and customer-facing Publish/Billing copy were updated on `bravo-merging`; regression assertions were added.
- This is not yet active in the live app: the account-claim/public-entitlement SQL is still proposal-only, one-time checkout functions are undeployed, the public asset bucket remains public, and existing Testing001 legacy/trial rows require explicit reconciliation.
- Render Preview still tracks `work/unified-platform-20261125`, so the `bravo-merging` changes are not verified deployed. No Testing001 or Production database changes, payment activation or live payment actions were performed.
- Full release checklist: [Account-wide trial policy](../SITE-STUDIO-ACCOUNT-TRIAL-POLICY-2026-11-26.md) and [payment continuity](../SITE-STUDIO-PAYMENT-CONTINUITY.md).


## BHAVISHYA Help-page feedback and dashboard notifications — 25 November 2026

- The Reviews & Feedback screen now reads Help-page review submissions from the existing private `general_feedback` support-ticket flow, separate from published-site customer reviews in the dedicated review table.
- The dashboard Updates control polls the protected owner review/support RPCs every 30 seconds, displays pending counts, and announces newly detected submissions in the dashboard.
- No ticket was copied or reclassified. No schema, feature-flag, production, or payment settings were changed.
- Regression coverage was added. Render Preview deployment and owner-session browser verification remain pending.
- Implementation branch: `work/unified-platform-20261125`.

## Unified platform branch consolidation — 25 November 2026

- Canonical integration destination: `work/unified-platform-20261125`, created from the integrated Preview branch `work/dimw-universal-business-template-20261123`.
- Consolidation inventory and safety rules: `docs/PROJECT-CONTINUITY/2026-11-25-UNIFIED-BRANCH-CONSOLIDATION.md`.
- This is a consolidation destination, not a claim that every branch has already been merged. Existing branches remain unchanged.
- The separate `work/login-only-help-feedback-20261125` branch is not safe to merge wholesale: it introduces a second feedback schema and an older `/bhavishya-dashboard` route that conflicts with the current customer support/public reviews and `/bhavishya` architecture. Review and selectively port only distinct required behavior.
- No database migrations were applied, no production resources were changed, and checkout remains disabled.
- Next: selectively reconcile candidate branches, then run the full test suite/build and verify a fresh Preview before any PR to `main`.

## BHAVISHYA interactive demo workspace — 25 November 2026

- Added an explicit demo-only entry from signed-out and denied-access screens so the user can explore the dashboard without granting private workspace access. Demo content is clearly labelled sample data; no real customer records or private RPCs are loaded.
- Demo includes Overview, Help & Support inbox with sample tickets, ticket details, status changes and local-only sample replies, plus Websites, Billing and Reports preview sections. No reply is sent, no record is persisted, and no payment action is available.
- Improved auth denial diagnostics: wrong Google email now shows the identity returned by Supabase and the required account; correct email with missing owner role gets a distinct message. No profile roles, MFA, Supabase settings, database, production or Razorpay settings changed.
- The actual private support inbox remains disabled until its reviewed SQL/RPC migration and feature flag are approved. Demo mode is separate from owner authorization and does not bypass it.

## BHAVISHYA CSS route-loading correction — 25 November 2026

- User reported the dashboard still appeared unstyled. The BHAVISHYA app is lazy-loaded, and its stylesheet was previously imported inside that lazy component. The route loader now awaits both the stylesheet module and dashboard component with Promise.all before rendering React.
- Removed the component-local CSS import. Existing body/html CSS scoping remains. Added a regression assertion that the route entry explicitly awaits the dashboard stylesheet.
- This is a loading-order correction, not a claim of visual browser verification. Inspect the actual Preview page after deployment; if it remains unstyled, investigate served HTML/CSS responses and browser console/cache.
- No auth, data, database, payment, Supabase or production settings changed. Preview service only.

## BHAVISHYA dashboard UI/UX refinement — 25 November 2026

- Refined the owner dashboard visual hierarchy with a calm lavender/white surface, clearer header, compact segmented navigation, more consistent cards, stronger hover/focus feedback, and responsive spacing for phone/tablet/desktop.
- Navigation labels shortened to Overview, Reports, and Support inbox; mobile navigation stays in a horizontally scrollable row instead of wrapping into a crowded stack. Added explicit main-navigation label and a reduced-motion preference.
- Preserved Google-only sign-in, exact owner email allowlist, owner-role check, TOTP/AAL2 gate, existing dashboard modules, feature flags, and all disabled backend/data operations. This is presentation and navigation refinement only.
- UI source commit: af2ec2893439c9b06c611173f486400e5910b846; CSS commit: 9f1e7bacdeb1ddfb76ad2ff32becde3747bd4738; UI test commit: 238bdabc9d5eba8f6f16b9c8be6acc40270423b8. Render Preview deployment and test result pending at documentation time.
- Target remains the Bring My Web Preview service only: https://dimw-stack-preview-20261123-p0rm.onrender.com/bhavishya. No production service, Supabase settings/database, or Razorpay configuration changed.

## BHAVISHYA Google-only owner login — 25 November 2026

- User confirmed Google OAuth is already configured in Supabase. No Google Client ID/Secret or provider settings were changed.
- Preview source now replaces the password login screen with one **Continue with Google** action. OAuth requests the account chooser (prompt=select_account) and redirects back to the same /bhavishya route.
- The app rejects any signed-in Google identity whose normalized email is not exactly bhavishyanamdeo23@gmail.com; it then independently requires profiles.platform_role = owner and the existing verified TOTP/AAL2 check before dashboard access. No sign-up UI or sign-up call was added.
- Source commit: ca692dd1fd82421d9a50e60ec314a5ac77f85395; test commit: 8ea4bf76648ad372b779b24d22d436790bfc8a6c; styling commit: 56621cef54faf28e2d34461a674b4cb64dfdc6ff.
- A new source-contract test asserts the Google provider, redirect, account chooser, and exact-account restriction. Render Preview build/test verification is pending; do not claim Google sign-in has been browser-tested until the owner completes one sign-in on Preview.
- No Supabase project settings, database, MFA factors, production services, or payment settings were changed. This is a Preview-branch code change only.
- Preview target: https://dimw-stack-preview-20261123-p0rm.onrender.com/bhavishya.

## Preview verification and deployment — 25 November 2026

- Workspace explicitly confirmed by the user: `My Workspace` (`tea-dac6hqp1a67c7387lun0`).
- Target service verified before deployment: `dimw-stack-preview-20261123-p0rm`, Render static-site service `srv-dc26f8ou01pc73d8hn00`, repository `bhavishyacodz/bringmyweb`, branch `work/dimw-universal-business-template-20261123`, auto-deploy on commit enabled.
- Render automatically deployed commit `72b67121972f830e213d8acf5221484fe9449943` (documentation checkpoint containing the recovery implementation) as deploy `dep-dc3cuvvaqs5s7399do60`. Render event history reports build and deploy succeeded; deploy status is `live`.
- Build ran the configured `prebuild` chain: Vercel environment/routing checks, release checks, problem-report runtime tests, billing edge-function type checks, billing SQL/PGlite tests, and Site Studio Node tests. Render logs show the test summary `tests 1026 / pass 1026 / fail 0`. Vite build succeeded (`vite v6.4.5`, `built in 3.86s`), then postbuild created `dist/bhavishya/index.html` and `dist/404.html`.
- Preview URL: `https://dimw-stack-preview-20261123-p0rm.onrender.com`; dashboard route: `https://dimw-stack-preview-20261123-p0rm.onrender.com/bhavishya`; Studio route: `https://dimw-stack-preview-20261123-p0rm.onrender.com/studio`.
- Render build logs confirm the physical BHAVISHYA static route was created and the service went live. A direct HTTP fetch from this session was unavailable because outbound DNS/network resolution failed; therefore browser-level HTTP response and interactive route behavior are not independently claimed as verified.
- Password recovery is deployed but remains end-to-end unverified: an authorised account holder must request the mail, follow the link on the Preview domain, choose a new password, and confirm the normal TOTP AAL2 challenge. Do not share the recovery email or token.
- No manual deploy was needed: the target service has auto-deploy enabled and picked up the new branch commits. No other Render service was changed. No Production service, Supabase database, Auth configuration, customer data, Razorpay setting or payment activation was changed.
- Next required task: complete an authorised, supervised mailbox recovery round-trip on Preview, then address any redirect allowlist issue only after explicit owner approval. Multi-admin membership still requires an approved schema proposal and disposable database tests.

## BHAVISHYA recovery and administrator-access checkpoint — 25 November 2026

- Implemented a Preview-source password recovery flow in `src/site-studio/BhavishyaDashboardApp.jsx`: the sign-in screen displays the fixed authorised email, sends a Supabase recovery email to that address with the `/bhavishya` callback, handles `PASSWORD_RECOVERY`, verifies the recovery session's exact email and `profiles.platform_role = 'owner'`, and offers a secure new-password + confirmation form through `auth.updateUser()`.
- The recovery form does not expose tokens or credentials. After password update, the app returns through normal owner verification; the existing verified-TOTP AAL2 gate remains required before the dashboard renders.
- Supabase client already has `detectSessionInUrl: true`; no Supabase Auth settings, redirect allowlists, accounts, passwords, MFA factors, profiles or database rows were changed. Actual mailbox delivery and callback behavior still require the authorised account holder to test the Preview flow.
- Current administrator support remains exactly one primary owner email (`bhavishyanamdeo23@gmail.com)) plus the database owner-role and AAL2 checks. Multiple admins are **not supported**. A safe role/membership/revocation model is documented in `docs/BHAVISHYA-AUTHENTICATION-AND-ADMIN-ACCESS.md`; it is a proposal only and requires explicit schema approval before implementation.
- Dashboard status remains honest: customer/website/billing/reviews/operations areas are placeholders; support inbox has UI + proposal SQL but its backend migration is unapplied and feature flag remains OFF; problem reports are a non-persistent preview; checkout and entitlement activation remain disabled.
- Source commits: recovery UI `dd01ae6a533ab767b99d0f9c5b909759a3e5bbd0`; recovery tests `16cede017782e12de79d4c29533a2c1307acb052`; recovery styles `64e130379b869e361bb3ed84133bfe3c79c467a2`; access design `d340d18e843224f7c0e169407d9101d0351e0745`.
- Automated tests/build and Render deployment for these new commits are pending. No deployment is claimed. Render exposes one workspace, “My Workspace” (`tea-dac6hqp1a67c7387lun0`); confirm that this is the intended workspace before I inspect or trigger a Preview deploy.
- Production, Testing001, Razorpay, customer data, provider settings and live credentials remain untouched.

## Publish plan-selection gate — Preview implementation (25 November 2026)

- Routed the shared `publish(savedDraft)` callback used by the editor modes and Privacy & Forms into a dedicated `publish-plans` screen. It carries the latest saved draft snapshot into the plan chooser.
- The chooser displays the free 24-hour trial and all three one-time plans (₹300/30d, ₹700/90d, ₹1,200/180d). Trial and paid selection buttons explain that activation/checkout are not available; neither can publish a site or take payment yet.
- Removed the direct client-side `publish_site_version` RPC from the shared Publish callback. This closes the client UI bypass while entitlement activation and trusted payment finalization remain unimplemented.
- Added regression coverage in `tests/site-studio/publish-plan-gate.test.js`, updated editor/billing/refresh-shell source contracts, and included `publish-plans` in browser-history and refresh restoration.
- Render Preview deployment `dep-dc3blmvaqs5s7398j7q0` is **LIVE** on commit `4b5818174fb3c5dd16dfdc2aa8c05e611c20426b`. The Site Studio Node suite reports **1,015 tests, 1,015 passed, 0 failed**; the isolated PGlite SQL runtime test reports 1 passed / 0 failed. This does not represent real provider payment, full browser E2E, or genuine multi-session concurrency.
- Still pending: server-side trial claim + publication transaction, server-side public resolver entitlement enforcement in the deployed schema, expiry/reminder delivery, paid checkout integration and adult-authorized merchant/legal/tax approvals. Checkout stays disabled; SQL proposal unapplied; payment Edge Functions undeployed; Testing001 customer rows and Production remain untouched.

## Publish conversion-flow specification — 25 November 2026

Added [Publish Conversion Flow](PUBLISH-CONVERSION-FLOW.md), defining the Publish → plan selection → trial or paid path, 24-hour trial reminders at 12h/3h/1h, server-enforced expiry, saved-content preservation, paid-before-publication invariants, and acceptance tests. This is a product/engineering contract only. The existing Billing screen still labels trial activation, checkout and expiry enforcement unavailable in Preview; the Publish callback still needs to be routed through the plan chooser. No payment, SQL migration, Edge Function deployment, checkout enablement, Testing001 customer-data change, or Production operation was performed. The latest Preview documentation build must be checked before reporting deployment status.

# Commercial direction — first SaaS, first customers (25 November 2026)

Bring My Web is the user's **first SaaS/business project**, not a global platform initiative. The near-term objective is to release a small, dependable product, find the first real customers, learn from them, and begin earning responsibly. Engineering scope must be proportional to this early-stage goal.

## Latest confirmed commercial decision — 25 November 2026

The user has explicitly confirmed the authoritative one-time publishing prices: **₹300 for 30 days, ₹700 for 90 days, and ₹1,200 for 180 days**. The shared server catalogue and read-only Billing UI use this single catalogue; the 3-month plan saves ₹200 versus three monthly purchases, and the 6-month plan saves ₹600 versus six monthly purchases. SQL proposal constraints, order amount mapping, pgTAP checks and Node regression tests must all use 30000 / 70000 / 120000 paise. This decision supersedes earlier ₹600 three-month checkpoint notes below; those notes are historical and must not be treated as current pricing.

## Latest engineering continuation — 25 November 2026

- Confirmed pricing is ₹300 / 30 days, ₹700 / 90 days, ₹1,200 / 180 days. Server catalogue, UI-bound catalogue, SQL constraints/order mapping, pgTAP contract, Node pricing regression and Razorpay order/parser mock fixtures now use ₹300 / ₹700 / ₹1,200.
- Added `tests/site-studio/billing-concurrency-contract.test.js` to guard the SQL serialization design: one owner trial claim, per-project order-intent lock/idempotency, one provider-call claim, duplicate payment finalization, and duplicate `order.paid` webhook event locking.
- Important limitation: these are source-level concurrency contract tests, **not** actual simultaneous database-session tests. The existing local checkpoint of 179 pgTAP assertions was previously run on the user's disposable Termux PostgreSQL setup, but the new multi-session races have not yet been executed. No new Termux test was run by ChatGPT in this turn.
- Render Preview build `dep-dc3akjq3hkjc73dnq4t0` for commit `4ecf51dbc6394a4552d171f25076e1c53314873a` is LIVE. The Node Site Studio suite reports `1012 passed / 0 failed`; Deno runtime tests and billing Edge Function type-check stages also completed in the successful build. The first draft of the new contract test selected earlier SQL routine definitions and failed; the locator was corrected to inspect the final replacement definitions before this successful build. Checkout remains disabled; all SQL remains proposal-only; no Supabase database, Edge Function or Razorpay account was changed.

## Operating priorities

1. **Customer-ready core:** choose a template, create/edit a site, preview it, publish it, and let the owner receive enquiries.
2. **Safe paid publishing:** clear plan catalogue (₹300/30 days, ₹700/90 days, ₹1,200/180 days), one-time manual renewal, no auto-renewal, and the 24-hour selected-site trial only when its complete claim/publication/expiry flow is validated.
3. **First-customer validation:** start with a small number of local small businesses, creators and event organisers; demonstrate the product, observe setup friction, and collect feedback before expanding.
4. **Trust basics:** owner isolation, private enquiries, reliable backups/operations, transparent expiry and support/contact path.
5. **Defer scale work:** no global-market positioning, enterprise architecture, speculative features, or prolonged editor polish unless a real customer need or release-blocking defect justifies it.

## Release discipline

- Keep preview-first. No Production Supabase, production database, auth, RLS, storage, customer data, or live payment changes without a separately reviewed and explicitly approved release.
- Local disposable PostgreSQL validation is not a full Supabase emulator. Passing pgTAP assertions do not prove multi-session concurrency, real Auth/Storage behavior, Edge Function deployment, or successful Razorpay transactions.
- The current local validation checkpoint has 179 passing pgTAP assertions across five selected files. Concurrency/race tests and end-to-end customer journey checks remain open.
- Razorpay stays test-mode/source-only until SQL and Edge Functions have been reviewed, preview-tested, and the merchant account/payment operations are lawfully managed by an eligible adult account holder. Never place live keys or credentials in chat or client code.
- Do not ask the user to spend a day running many Termux commands. Batch local verification into the fewest safe commands; do as much repository/preview inspection as connected tools allow.

## Definition of a useful first release

A first release does not need every planned feature. It needs one attractive, understandable template journey that a real small-business owner can complete without assistance: sign up, create a site, edit key content, preview, publish during a correctly enforced trial or paid period, receive an enquiry, and understand how to renew or what happens on expiry.

**Next engineering focus:** finish the smallest release-blocking checks for trial/order/webhook/expiry consistency and public/private access; then prioritize Android customer-journey QA and preview usability. Do not expand the feature list while these essentials remain open.

---

## Historical billing engineering checkpoint — 25 November 2026 (pricing superseded)

Historical offer at this checkpoint (superseded by the latest confirmed ₹700 three-month price): **₹300 / 30 days, ₹600 / 90 days, and ₹1,200 / 180 days**, one-time with manual renewal and no automatic renewal; the 24-hour free trial is payment-method-free and once per account. The earlier ₹700 price was later re-confirmed by the user and is authoritative again; this checkpoint's ₹600 amount is historical. The shared server catalogue, order SQL proposal, pgTAP amount assertion and pricing regression use ₹600 / 60,000 paise; three-month saving is ₹300.

The one-time webhook now uses the existing private ledger with event-ID/payload-hash collision checks and atomic entitlement finalization. A JWT-protected checkout verifier reads the authenticated owner's stored order, verifies Razorpay checkout HMAC, retrieves the provider payment and checks exact ID/order/amount/currency before finalizing only a captured payment. All Razorpay API callers reject non-`rzp_test_` key IDs. The shared provider transport accepts an injected `fetch`; offline mock tests cover order creation, captured payment lookup, live-key rejection, unsupported paths and provider failures. These mock tests are not real Razorpay Test Mode transactions.

**Latest verified source commit:** `8283e7d4809b5242ec9fb1db66206fd4ac65f2ff`. Render Preview deployment is LIVE. Build checks: Node `1006 passed / 0 failed`; Deno runtime tests `6 passed / 0 failed`; Deno type-check completed for create-order, webhook, checkout-verifier, reconciliation and private-asset functions. SQL remains unapplied, Edge Functions remain undeployed, checkout remains disabled, and Testing001/Production were not changed. PostgreSQL/pgTAP, concurrency and race-condition validation remain release gates.

Historical offer at this checkpoint (superseded by the latest confirmed ₹700 three-month price): **₹300 / 30 days, ₹600 / 90 days, and ₹1,200 / 180 days**, one-time with manual renewal and no automatic renewal; the 24-hour free trial is payment-method-free and once per account. Earlier historical ₹700 three-month notes are superseded. The shared server catalogue, order SQL proposal, pgTAP amount assertion and pricing regression use ₹600 / 60,000 paise; three-month saving is ₹300. One-time webhook events now use the existing private ledger with event-ID/payload-hash collision checks and atomic entitlement finalization. A JWT-protected checkout verifier now checks the stored owner order, Razorpay checkout HMAC and live provider payment status/amount/currency before entitlement activation. All Razorpay API callers reject non-`rzp_test_` key IDs. Render Preview build `dep-dc390nkmds9s73d404l0` for commit `9f2256fef0ca8bc246f5a60911b356d1d49174dd` is LIVE. These are source-only changes: SQL remains unapplied, Edge Functions remain undeployed, checkout remains disabled, and Testing001/Production were not changed. PostgreSQL/pgTAP, concurrency and race-condition validation are still release gates.

Historical offer at this checkpoint (superseded by the latest confirmed ₹700 three-month price): **₹300 / 30 days, ₹600 / 90 days, and ₹1,200 / 180 days**, one-time with manual renewal and no automatic renewal; the 24-hour free trial is payment-method-free and once per account. Earlier historical ₹700 three-month notes are superseded. The shared server catalogue, order SQL proposal, pgTAP amount assertion, pricing regression and backend proposal now use ₹600 / 60,000 paise; the three-month saving is ₹300. The one-time webhook now records the provider event ID and SHA-256 of the verified raw body in the existing private webhook ledger and atomically finalizes the captured payment, with collision and duplicate-event protection. These are source-only changes: SQL remains unapplied, Edge Functions remain undeployed, checkout remains disabled, and Testing001/Production were not changed. A prior intermediate Render build exposed a stale savings assertion; that assertion was corrected in commit `fa057120a010ef7e839e1aa633c6b56c276fb538`. The latest complete source checkpoint still requires Preview build verification.

Historical pricing note (superseded by the latest confirmed decision above): **₹300 / 30 days, ₹600 / 90 days, and ₹1,200 / 180 days**, each a one-time purchase with manual renewal and no automatic renewal. The 24-hour free trial remains payment-method-free and once per account. This ₹600 checkpoint was later superseded when the user re-confirmed ₹700 for the three-month plan. Source catalog, order SQL proposal, pgTAP amount assertion, pricing regression and backend proposal have been aligned to ₹600 / 60,000 paise. SQL remains unapplied, Edge Functions remain undeployed, checkout remains disabled, and no Testing001 or Production changes were made. Render Preview verification is pending for this source correction.

## Paid-before-first-publication and expired-trial guards — 25 November 2026

- Static review found that a user who purchased a one-time publishing plan before first publication would later hit the account-trial trigger, which unconditionally attempted to claim a free trial and rejected the existing paid billing row.
- Updated the selected-site publication trigger proposal to preserve a verified, unexpired one-time paid entitlement (active state, future billing period, recorded payment timestamp, no legacy subscription ID) and publish without creating/consuming a free trial.
- Existing legacy, subscription-backed, expired or ambiguous billing rows now stop for reconciliation rather than being overwritten. The trigger also rejects an already-expired immutable account trial, preventing a false successful republish.
- Added Node source-contract tests and updated the account entitlement design. Proposal only: no SQL applied, no PostgreSQL execution, no Edge Function deployed, no checkout or payment enabled.
- Commits: paid-first branch `64ce6b0da4d61f98d57ece5dd57060909dc3e7ab`; expired-trial guard `0f53b78e4ee3a88674dfa208a6082fbd0ba624ad`; tests `0eafce7460c261b9b08ce4fc6d4c16ef84539fd2`, `af18ddaf763956b3ee9ac17b2df1437444046bcd`; design `954dbd22d5acc1a376cf14e010fe37b1caf006cc`.
- Next: verify the full Render Preview build/test and continue cross-checking the trial, order, public access and expiry proposal as one transactionally consistent customer journey.

---

## Missing billing deadline expiry correction — 25 November 2026

- Static review found an inconsistency: the canonical public entitlement predicate already denied `active` and `grace` records with missing period deadlines, but the expiry worker only selected non-null elapsed deadlines. Such malformed rows could stay marked published in the database even though public reads were denied.
- Updated both the candidate selection and post-lock billing UPDATE recheck so active rows with a NULL/elapsed `billing_period_end` and grace rows with a NULL/elapsed `grace_ends_at` are paused and unpublished.
- Added Node source-contract assertions for both NULL-deadline cases and updated the design doc. No database SQL was applied or executed; no scheduler or Supabase function was deployed.
- Commits: proposal `65f2ad19d7ed85b1a673d576c417dbd4adb42de4`; tests `6c54c26fbe86ac15d588f9c0cf5e868c187bf299`; design documentation `8d79616a3f322f86b71f70ce413df2a212bda2f7`.
- Next: verify the Render build/test for this source checkpoint. Disposable PostgreSQL/pgTAP concurrency and NULL-deadline behavior tests remain mandatory before any database activation.

---

## Authenticated public visitor entitlement parity — 25 November 2026

- Static review found that the proposed entitlement-gated RLS policies targeted only `anon`, while `get_published_site(text)` is also executable by `authenticated`. A signed-in visitor who is not the site owner could therefore fail to read a public website after the policy replacement.
- Updated the proposal's project, publication, version and privacy-snapshot read policies to cover both `anon` and `authenticated`, always using the same canonical entitlement predicate.
- Removed the redundant `auth.role()` check from the service-only expiry worker. The function explicitly revokes execution from PUBLIC/anon/authenticated and grants it only to service_role; this avoids the deprecated helper and keeps the privilege boundary in grants.
- Updated source-contract tests to require both visitor roles and verify the execute grants. This is static source coverage only; PostgreSQL/pgTAP execution is still required.
- Commits: SQL correction `8630cd2063d7c764b578005dd41e87ddff182f0d`; regression tests `e25d169e217cbd748cf7b1c1f310614203359db3`.
- Render Preview deployment `dep-dc38gmc9v7es73fop2vg` is **LIVE** on commit `0f3a1912ad6a64b4e20132f7fd1d2844fc5d084b` at `https://dimw-stack-preview-20261123-p0rm.onrender.com/studio`. Build logs confirm **996 Node tests passed, 0 failed**, Vite build completed, and Render static routes were prepared. This remains source/build verification; no PostgreSQL/pgTAP run or authenticated customer browser acceptance was performed.
- Billing Preview copy now labels the 24-hour account-wide trial as planned and explicitly states that trial claims and automatic expiry are not active in Preview. Checkout remains disabled. No database SQL applied, no Supabase function deployed, no storage change, and no Testing001/Production data changes.

---

## Public entitlement SQL static-review fixes — 25 November 2026

- Static review found the expiry worker's row-lock clause placed `FOR UPDATE SKIP LOCKED` before `LIMIT`. Corrected it to PostgreSQL's `LIMIT ... FOR UPDATE SKIP LOCKED` ordering in the inert public-entitlement proposal.
- Added focused Node source-contract coverage for the PostgreSQL clause order, default-OFF rollout flag, legacy-review read preservation, and content-preserving expiry behavior.
- Corrected the prior order-proposal regression test's active-account helper matcher (including the negative assertion) so it checks the literal function name rather than a backslash-escaped pattern.
- No database SQL was applied or executed; no Supabase project or Edge Function was changed. Public enforcement remains OFF, checkout remains disabled, and production customer access remains unchanged.
- Preview verification after the final assertion correction: deployment `dep-dc37uda3hkjc73dm2ea0` is **LIVE** on commit `d46213fec0f8b562a7f5c67053b59d6264f99efd` at `https://dimw-stack-preview-20261123-p0rm.onrender.com/studio`. The build reports **993 Node tests passed, 0 failed**, 6 Deno tests passed, all 7 theme-isolation checks passed, and the Vite production build completed. This verifies source/build contracts only; no PostgreSQL execution or payment flow was exercised.
- Next: verify the latest Render Preview build includes these contract tests; isolated PostgreSQL/pgTAP validation is still required before considering any SQL migration for Testing001.

---

## Order proposal account-authorization correction — 25 November 2026

- Static review of the unapplied one-time-order SQL proposal found it still referenced `public.is_account_active_for_user(v_owner)`, a helper not present in the Site Studio migration set. The account-trial proposal had already been corrected to use the canonical `private.is_active_account_for_write()` helper.
- Updated both order-creation function definitions in the proposal to use the existing serialized active-account helper, and added a source-contract regression asserting the valid helper is used and the nonexistent public helper is absent.
- This is a source-only correction. The order SQL remains under `supabase/validation/`; it was not applied or executed. No Testing001/Production writes, Supabase deployments, credentials, Razorpay calls, checkout, or payment actions occurred.
- Next: verify the exact Render Preview build/test result, then continue static review and keep the SQL/pgTAP proposals inert until a disposable local PostgreSQL/Supabase environment is available.

---

## Publishing price update — 25 November 2026

- Historical checkpoint: the customer offer was updated to 1 month ₹300, 3 months ₹600, and 6 months ₹1,200. This was superseded by the user's 25 November 2026 confirmation of ₹700 for 3 months.
- Historical checkpoint: the 3-month server allowlist amount was ₹600 / 60,000 paise with a ₹300 comparison saving. Current authoritative values are ₹700 / 70,000 paise and a ₹200 comparison saving; the 6-month saving remains ₹600.
- Updated focused pricing-policy tests and the one-time order backend proposal to match the new 3-month amount.
- Billing remains **one-time/manual renewal**, not an auto-renewing subscription. The 24-hour free trial remains once per account with no payment method.
- This is source/documentation work only. Checkout remains disabled; order/webhook functions and SQL proposals remain undeployed/unapplied; no Razorpay orders/payments or credentials were used. No Testing001 or Production database changes, and no merge to main.

- Follow-up price consistency pass: updated the inert one-time-order SQL proposal's 3-month allowlist/checks and the pgTAP amount-constraint assertion to 60,000 paise; updated the captured `order.paid` parser fixture to use the same amount. Historical November 25 entries below retain their original dated values as an audit trail.

- Verification: Render Preview deployment `dep-dc37qmcq7r0c73d436t0` is **LIVE** on commit `a82c5a967c0207dece895d6082f72b8edc39c628` at `https://dimw-stack-preview-20261123-p0rm.onrender.com/studio`. The build reported **988 Node tests**, 6 Deno tests passed, all 7 theme-isolation release checks passed, Supabase Edge Function origin/authorization contracts passed, and Vite production build completed. This is automated Preview verification, not authenticated customer checkout or real Razorpay payment testing.
- Next: continue the unresolved local PostgreSQL/pgTAP, account-wide trial integration, public entitlement/asset enforcement, expiry, and legacy-grandfathering gates before any payment activation.

---

## LeadFlow Digital Agency template — 23 November 2026

- Current work branch: `work/dimw-universal-business-template-20261123`.
- Native package: `src/site-studio/packages/leadflow-digital-agency/`; package ID `tpl_leadflow_digital_agency_v1`, version `1.0.0`.
- Registered in `src/site-studio/packages/registry.js`; uses the existing shared Site Studio renderer, schema-driven Easy Editing, asset resolver, draft lifecycle and enquiry callback. No custom editor/backend.
- Fourteen ordered sections; thirteen section families expose 47 schema-backed layout choices. New template selection on this work branch now includes both DIMW Universal Business and LeadFlow; the retired compatibility packages remain hidden.
- Enquiry submission uses the existing `onSubmitEnquiry` callback and shared contact validation. No DOM-event fallback or false success.
- Sample portfolio cards are explicitly illustrative; testimonials are disabled and empty; no fabricated client proof or results.
- Package CSS is scoped under `.leadflow-template`. Existing DIMW Universal Business and retired package sources remain untouched.
- Stack Mode now derives its direct design rail from each selected section's schema `layoutVariant` enum; LeadFlow's layout choices are therefore available in the live preview/apply flow without package-ID-specific branches.
- Focused regression tests and package documentation added. Structural package/schema/document/binding check returned zero issues; all 47 layout variants are present in the schema and package CSS.
- Latest source checkpoint: `dca4de2e42036fc24abab40858e9242fcb5db323`. Full automated tests, release checks and Vite build remain unexecuted. Vercel Preview creation was rejected by the free daily deployment quota (retry after 24 hours); no deployment exists for this source.
- Authenticated save/reopen/publish, Android/desktop visual QA, uploads and actual enquiry delivery remain release gates.
- Intake scratch file `docs/incoming/leadflow-digital-agency/PASTE-HERE.md` is intentionally preserved until source reconciliation is complete; do not delete it yet.
- Safety boundary: no Production/Supabase/database/RLS/Storage/Auth/migration/customer-data changes. No GitHub Actions or CircleCI.
- Details: [LeadFlow implementation checkpoint](../LEADFLOW-DIGITAL-AGENCY-TEMPLATE.md).

---



## Incoming LeadFlow source capture — 23 November 2026

- User supplied the initial LeadFlow — Digital Agency Edition source set for preservation before further batches arrive.
- This is an intake-only archive under `docs/incoming/leadflow-digital-agency/`; it is deliberately **not** registered, rendered, activated, or deployed as a customer template.
- Archived verbatim source files so far: `components/common/SectionWrapper.jsx`, `components/common/Icons.jsx`, and `components/common/DynamicForm.jsx`.
- Additional section source received in the conversation: HeaderSection, TrustBarSection, ServicesSection, AboutSection, PortfolioSection, and WhyChooseUsSection. Their complete source still needs to be archived in the next capture pass; do not treat the intake as complete.
- Previously supplied schema, manifest, design tokens, and default content also require a compatibility/security review before integration. The generated form's DOM-event fallback must not be treated as confirmed delivery; it needs the existing shared secure enquiry callback.
- Preserve the Universal Template Engine contract: the active package requires `Template.jsx`, `default-data.json`, and `schema.json`; this incoming source currently uses standalone section components and must be adapted, not directly registered.
- Demo client names, testimonials, outcome metrics, pricing, contact details, and address are fictional/sample content unless independently verified. Keep them clearly marked as demo data.
- No registry, runtime, existing template, Easy Editing, Stack Mode, production, Supabase, customer data, or deployment changes were made.
## Stack Mode + carousel integration — 23 November 2026

- Connected Stack Mode entry to the schema-driven editor as a separate structural panel; Easy Editing remains a separate entry.
- Added section ordering controls, optional visibility controls, required-section protection, and safe optional-section deletion.
- Added the package-compatible carousel picker, 9 ready-made carousel parts, 7 presets, native carousel renderer and slide editing/reordering/upload.
- Carousel is Stack Mode-only in the editor manifest so existing Easy Editing controls do not change.
- Tests are authored but not run. No preview deployment or authenticated browser QA is confirmed.
- Next: run package/release tests and build; fix all failures; then deploy a Vercel Preview and perform authenticated desktop + Android acceptance.
- Detailed record: [Stack Mode implementation audit](../STACK-MODE-IMPLEMENTATION-AUDIT-20261123.md).

---

## Carousel implementation verification — 23 November 2026

- Ready-made part catalogue, 7 presets, safe data-only section factory, Stack-only package schema, native carousel renderer and preview-first picker component are in source.
- Existing Easy Editing controls filter out Stack-only carousel sections.
- Build diagnostics exposed schema contract errors; these were fixed. A later test run completed, but Vite failed on a literal escaped newline. That syntax issue is fixed in source; responsive schema bounds were added afterward.
- Current source head: `e0974eb89fd2c1ee475951a3b9769dad2bb4980b`.
- Final-head test/build is pending. Vercel Preview deployment was blocked by HTTP 402 deployment-per-day quota; retry after 24 hours. No READY deployment is claimed.
- Still to do: wire picker into dedicated Stack Mode Add Section; implement slide add/remove/reorder/upload UX; real template preview; authenticated save/reload; Android and accessibility acceptance.
- See `docs/STACK-MODE-IMPLEMENTATION-AUDIT-20261123.md`.

---

## Native carousel part integration — 23 November 2026

- DIMW package schema now registers a Stack-only carousel section with 9 variants, 7 presets, typed slides and responsive settings.
- Added native renderer with horizontal swipe/scroll-snap, keyboard arrows, pagination, lazy loading and reduced-motion/autoplay safeguards.
- Added preview-first package-filtered `CarouselPartLibrary` UI. It currently returns a part/preset choice to a parent; it is not yet wired to the Stack Mode Add Section workflow.
- Existing Easy Editing controls explicitly filter out `stackModeOnly` sections; keep Easy Editing unchanged.
- Automated tests are authored but not yet run; build, Preview deployment and authenticated Android/desktop QA are pending.
- Details: `docs/STACK-MODE-IMPLEMENTATION-AUDIT-20261123.md`.

---

## Ready-made carousel parts — 23 November 2026

- Added a data-only native catalogue: 9 part types (image, hero, product, service, testimonial, portfolio, logo, team, custom card) and 7 design presets.
- Added package compatibility filtering, safe starter section creation and preset application that preserves slide content.
- Files: `src/site-studio/parts-library/carousel-parts.js`, `tests/site-studio/carousel-parts.test.js`.
- Not yet wired into customer UI or package renderer. No actual visual previews, Add Section picker, slide controls or carousel rendering yet. Tests are authored but not run.
- Next: add validated package schema and shared accessible native carousel renderer, then wire preview/apply and slide editing.
- Keep Preview-only. Production, Supabase, customer data and Easy Editing untouched.

---

## Stack Mode audit — 23 November 2026

- Current work branch: `work/dimw-universal-business-template-20261123` (Preview-only).
- Audit: [STACK-MODE-IMPLEMENTATION-AUDIT-20261123.md](../STACK-MODE-IMPLEMENTATION-AUDIT-20261123.md).
- Product decision: Stack Mode is a separate structural editor beside Easy Editing. Preserve existing Easy Editing and its current Element/Stack contexts.
- Existing foundation: shared package registry, safe schema-backed documents, section navigation, optional visibility, Move Up/Down, typed controls, collection operations, undo/redo and save/publish callbacks.
- Main gaps: dedicated ordered stack with drag/drop, Add Section library, safe section duplicate/delete/lock/reset, independent component tree, registered carousel/slider builder and actual authenticated Android QA.
- Follow the staged plan in the audit. Do not touch Production, Supabase, customer data or legacy systems. No Actions/CircleCI.

---

## DIMW Universal Business Template — 23 November 2026

- Work branch: work/dimw-universal-business-template-20261123, based on main commit 071f854af03e684129f55ceb174e76d2c8c88354.
- Added native package tpl_dimw_universal_business_v1 with schema, starter document, React renderer, scoped responsive CSS and regression tests.
- The package covers Brand, Hero, About, Services, Products, Pricing, Gallery, Portfolio, Testimonials, FAQ, Contact, Enquiry and Footer. Optional sections start disabled.
- Five enquiry styles (Minimal, Modern, Elegant, Creative, Corporate) share the existing secure callback; the renderer does not fake successful submission.
- Six former design packages are marked retired but remain registered and source-preserved for existing drafts. Imported Website is retained as retired compatibility-only content. The default template list should show only DIMW Universal Business.
- Easy Editing only remains active; Element/Stack are panel contexts. Dark mode remains paused/hidden. Production and Supabase are untouched.
- Automated release checks, full Site Studio test command and Vite build passed. Fresh Preview READY: https://company-001-eiv4exweg-bhavishyacodzs-projects.vercel.app/studio (deployment `dpl_2w8t3Rgewafu4ZxAwh7FteWRM22P`, commit `dd5a78daa1ac6fa1f2a32ccfb59627c89d53a3bf`). Authenticated desktop/Android QA, actual asset uploads, save/reopen/publish and enquiry delivery verification remain pending.
- Details: docs/DIMW-UNIVERSAL-BUSINESS-TEMPLATE.md.

---



### Loading feedback and theme-toggle discoverability — 23 November 2026

- User feedback confirmed the original dark-mode control was not easy to find. The toggle has been moved out of the crowded Undo/Redo/Save/Publish action group into its own labelled toolbar control, with a persistent visible label on narrow mobile widths.
- Added shared StudioLoadingSkeleton and StudioLoadingState components with card and row layouts, accessible status announcements, responsive sizing, and prefers-reduced-motion support.
- Applied skeleton shimmer states to Site Studio workspace opening, public-site record loading, website list loading, enquiries loading, Advanced Editor and Professional Editor lazy-loading fallbacks, and the first-paint app entry screen. Existing published-site loading remains branded and isolated.
- Added automated coverage in tests/site-studio/loading-skeleton.test.js and expanded tests/site-studio/easy-editing-color-mode.test.js.
- Work branch: work/loading-skeleton-and-theme-ux-20261123, branched from dark-mode implementation and documentation checkpoint b29a96acad56a1113bc72d2d9f64cbc81e4c6313.
- Verification pending: run release checks, Site Studio tests, and Vite build on this exact branch, then create a fresh Vercel Preview. Android/desktop visual QA remains a separate acceptance step.
- Safety boundary: Preview branch only. No Production deployment, Supabase/database/Auth/Storage mutation, customer data change, legacy editor change, or merge to main.


### Loading feedback and theme-toggle UX — Preview verification (23 November 2026)

- Exact deployed source: 05867c4a3989b6e27cdbefd982e17a79f3aee84e on work/loading-skeleton-and-theme-ux-20261123.
- Vercel Preview: READY — https://company-001-8egnpoq1c-bhavishyacodz-projects.vercel.app/studio (deployment dpl_HR1T3FZbM4sM5d5Z6eJa82Dg29NY).
- Build evidence: all release routing/theme-isolation/Supabase Edge Function contract checks passed; 717 Site Studio tests passed, 0 failed; Vite production build completed in 4.69 seconds; Vercel reported Build Completed and Deployment completed.
- Theme control: visible labelled Dark mode / Light mode button now sits separately from the crowded Undo/Redo/Save/Publish group and retains its text on narrow mobile screens. The customer website preview remains outside the dark theme.
- Loading UI: reusable card and row shimmer skeletons are used for workspace opening, My Sites cards, enquiry lists, published-site record loading, editor lazy-load fallbacks, and first-paint app startup. Motion is disabled for reduced-motion preferences.
- Acceptance still required: signed-in Android and desktop visual QA, including actual toggle visibility/behavior and shimmer layout on slow network. Automated tests and READY deployment do not prove authenticated visual acceptance.
- Safety boundary: Preview only; no Production, Supabase, customer data, legacy editor, or main-branch changes.


### Follow-up fix — duplicate loading and mobile theme visibility (23 November 2026)

- Removed the separate legacy first-paint EntryLoading screen and its unused CSS. Authenticated users now see the single shared Site Studio loading state after the app module loads; published-site visitors use the dedicated published-site skeleton.
- Saved-site thumbnail loading now uses the same shimmer language rather than a second text-only “Loading saved website…” state.
- Reworked the mobile Easy Editing toolbar order: the labelled Dark mode / Light mode control gets its own visible row between status and editing actions, including narrow Android widths. Removed the narrow-screen zero-font-size rule that could hide its label.
- Added/updated regression tests for the single loading entry point, thumbnail shimmer, and mobile theme-control placement.- This source update is not yet deployment-verified. Create/check a fresh Vercel Preview for the latest branch head before calling it ready. Android visual acceptance is still pending.- Safety boundary unchanged: Preview branch only; no Production, Supabase, customer data, legacy editor, or main branch changes.


### Follow-up Preview verification — unified loading and mobile theme control (23 November 2026)

- Deployed source commit: 78a95cdecd42ab09f293b836a0fc2701146e46f1 on work/loading-skeleton-and-theme-ux-20261123.
- Fresh Vercel Preview: READY — https://company-001-ofz4ly472-bhavishyacodzs-projects.vercel.app/studio (deployment dpl_5PDzXrzdy5i45MJx74vGME3im12S).
- Vercel completed the release checks and Site Studio test command successfully; Vite production build completed in 4.87 seconds; deployment state is READY.
- The old first-paint loading screen and its CSS have been removed. Authenticated Site Studio now owns its loading state; public published websites retain their dedicated public skeleton. Saved-site thumbnail loading uses a shimmer placeholder consistent with the shared system.
- Mobile toolbar placement: the Dark mode / Light mode pill appears in its own row below the status line and above the Undo / Redo / Edit website / Save / Publish actions. On desktop it remains in the top toolbar between status and actions.
- Automated build verification is complete. Actual signed-in Android visual acceptance is still pending; no claim is made that the button has been visually confirmed on the user's device.
- Safety boundary: Preview only. No Production deployment, Supabase/database/Auth/Storage mutation, customer data change, legacy editor change, or merge to main.


### Easy Editing — six-template coverage audit (23 November 2026)

- New work branch: `work/easy-editing-template-coverage-20261123`, based on `8df69233de0fa2b5e1f3047dbee44b99245c70ff`.
- Auditing all six existing templates against their actual renderers, not only their schemas. The shared adapter already turns stable-ID object arrays into structured collections. The actual gaps were broad union item schemas, form controls without direct canvas selection paths, hard-coded Maison form placeholders, and several image elements without direct asset selection paths.
- Audit and acceptance contract: `docs/SITE-STUDIO-EASY-EDITING-TEMPLATE-COVERAGE-AUDIT-20261123.md`.
- Implementation and tests have not yet been completed. No claim of browser/device verification. Dark-mode work remains paused and out of scope.
- Preview/work branch only. Production, Supabase, customer data, legacy editor/template system, and `main` remain untouched.


### Easy Editing — first six-template repair slice (23 November 2026)

- Branch: `work/easy-editing-template-coverage-20261123`, based on `8df69233de0fa2b5e1f3047dbee44b99245c70ff`.
- Fixed canvas selection paths for enquiry form controls and image assets across the affected existing templates. Maison's previously hard-coded enquiry placeholders are now part of its saved site document/schema.
- Replaced broad union collection item schemas with focused fields per collection across all six packages; the universal structured collection engine remains in use.
- Added regression coverage in `tests/site-studio/easy-editing-canvas-coverage.test.js`. Test execution, release checks, Vercel Preview, and authenticated Android/desktop QA remain pending.
- Full findings: `docs/SITE-STUDIO-EASY-EDITING-TEMPLATE-COVERAGE-AUDIT-20261123.md`. Dark-mode work remains paused and untouched.
- Preview/work branch only. Production, Supabase, customer data, legacy editor/template system, and `main` remain untouched.


### Latest Easy Editing checkpoint — 23 November 2026

- Active work branch: `work/easy-editing-template-coverage-20261123`.
- Six-template Easy Editing coverage repairs remain Preview-only. The package JSON files and compatibility exports are synchronized; Vibe Card Links/Gallery now have explicit typed collection descriptors.
- Dark mode is paused at the user's request. No theme toggle is visible, Easy Editing is fixed to light mode, and the workspace dark stylesheet is not loaded. Keep this paused until the user explicitly asks to resume.
- Loading UX uses the shared shimmer skeleton. Stale tests that expected removed progress UI / public loading component names were updated to the current shared-skeleton architecture.
- Previous Preview build `dpl_7hYvWqLjFmVafk2jfZtJKiXRVPTw` failed on package/test contract checks; the next build must pass before sharing a Preview URL as ready. No Production, Supabase, customer data, or legacy template changes.


### Easy Editing coverage checkpoint — 23 November 2026

- Work branch: `work/easy-editing-template-coverage-20261123` (Preview-only).
- All six template schemas now have editor descriptors for every section property, including fields that were previously missing such as image positions/layout variants, CTA URLs, form labels/success copy, palette/background options and other settings.
- Every typed collection now has item-level field controls for all non-ID schema properties. Stable IDs are not user-editable.
- Added regression test `tests/site-studio/easy-editing-template-field-coverage.test.js`; schema audit currently reports 0 uncovered fields across all six packages.
- `manifest.js` compatibility exports are kept in sync with `schema.json`.
- Dark mode is paused at the user's request: no visible toggle, Easy Editing forced light, workspace dark CSS import removed. Do not resume unless explicitly requested.
- Next: run full Vercel Preview release checks, fix any genuine contract failures, then browser QA on every template/field including photo uploads, add/remove/reorder collection items, mobile inspector, save/reload and publish-preview parity. Production/Supabase remain untouched.

- Follow-up contract fixes: Maison Velour creation image focal positions now retain their `center/top/bottom/left/right` enum; Solstice menu collection now exposes the `assetId` image upload field. All editor field IDs were checked for the safe lowercase format.


### Existing-template Easy Editing coverage — latest checkpoint (23 November 2026)

- Continue on `work/easy-editing-template-coverage-20261123`; never merge to `main` or deploy Production.
- Completed the object-collection descriptor pass across all six schema-backed templates: 32 typed repeaters in total (Serene 7, Solstice 8, Bhavishya Residences 6, Maison Velour 6, Lumen Folio 3, Vibe Card 2). Parent/item IDs normalized; duplicate-ID scan clean.
- Added cross-template release tests covering strict package validation, every top-level schema property, and every item property in each object collection.
- Next: run fresh Vercel Preview build, inspect exact test failures, fix source rather than weaken tests, then authenticated browser QA on Android/desktop for text/image/form/collection selection, edit, save/reopen and publish parity. Browser QA is not yet complete.
- Dark mode remains paused and hidden; loading shimmer changes preserved. Production, Production Supabase, Testing001 Supabase, and legacy template/editor systems remain untouched.


### Preview verification — 23 November 2026

- Latest functional source commit: `7a69af3516c2f32b550ba11079dd435b7cd61c37` (`Remove escaped newline from Vibe Card regression test`).
- Vercel Preview deployment `dpl_9kQbWMzG347pLn1XGqRBbWDLRe8D` reached **READY** after the release prebuild, Site Studio test suite, and Vite production build completed. Preview: `https://company-001-enh4s77z3-bhavishyacodzs-projects.vercel.app/studio`.
- Earlier failed Preview builds are historical debugging attempts; use the READY deployment above.
- Scope remains Preview-only. No production deployment, Supabase/database/Auth/Storage/RLS/customer data changes, or legacy editor/template changes.
- Remaining sign-off is authenticated human browser QA on real drafts and mobile/desktop: click each visible form/image/text/collection item, edit, upload image, save, refresh/reopen, and verify published output. This was not automated or claimed complete in this run.

- Stack Mode now includes desktop drag/drop ordering (plus up/down touch/keyboard controls), fixed header/footer positions, carousel slide-specific defaults, and uploaded slide-image previews. Tests and Preview deployment remain outstanding.

- Stack Mode carousel editor now exposes responsive card counts, spacing, image ratio/fit, autoplay/speed, arrows/dots, slide-specific fields and fresh slide defaults. Header/footer remain anchored for both drag/drop and up/down ordering. Regression tests were extended; test/build execution and Preview QA remain outstanding.

- Stack Mode now has a categorized native Add Section library for absent optional sections (Home, Business, Media, Trust), separate from the nine ready-made carousel parts. It uses only package-owned defaults and fresh IDs; required sections are excluded.

- Native Add Section factory now independently rejects required, non-singleton, unregistered and Stack-only definitions; corrected its Stack Mode test label assertion. Tests remain unexecuted and Preview deployment remains blocked by Vercel repository linkage.


### Stack Mode latest verification — 23 November 2026
- Preview attempt at `328a0460` passed all 744 automated tests but failed Vite parsing because the non-testimonial slide editor branch returned adjacent JSX siblings.
- Fixed the fragment wrapper in `src/site-studio/editor/StackModePanel.jsx`; fix commit: `9fc3e981b9c2e23ba0706bc19e56b28dd26776d5`.
- Fresh Preview deployment was started from the fix commit. Check deployment `dpl_6NqxjFZhEUaUzQXWUSmikNRBmRCq` before claiming build success.
- Production and both Supabase environments remain untouched. Easy Editing and legacy isolation boundaries remain in force.


### Stack Mode Preview READY — 23 November 2026
- Fixed the carousel editor JSX fragment error in commit `9fc3e981b9c2e23ba0706bc19e56b28dd26776d5`.
- Preview deployment `dpl_6NqxjFZhEUaUzQXWUSmikNRBmRCq` is **READY** at https://company-001-ce9djasvl-bhavishyacodzs-projects.vercel.app
- Build evidence: 752/752 tests passed, release checks passed, Vite production build completed successfully.
- Next gate is authenticated browser and Android acceptance, including section add/reorder/hide/delete, all carousel variants and controls, real asset upload, save/reload/reopen/publish and conflict recovery. Do not merge to main or claim customer readiness until these pass.
- Production and both Supabase environments remain untouched.


### Stack Mode product clarification — modular website assembly studio (23 November 2026)
- User clarified that Stack Mode should feel like assembling a custom website from interchangeable parts: choose from multiple genuinely different ready-made designs for each website section, preview, add or replace, arrange and customise.
- Current code is only the foundation: 9 carousel content types / 7 carousel presets exist, while the general native section library currently offers one design per section and filters out types already present. It does not yet provide a full multi-variation library or content-preserving replace workflow.- The complete product requirement and staged implementation sequence are recorded in docs/STACK-MODE-IMPLEMENTATION-AUDIT-20261123.md under “Product clarification — modular website assembly studio”.
- Next implementation target: package-owned variation registry and genuine visual design variations, then unified preview-first Parts Library with safe Add/Replace and content preservation. Keep Easy Editing unchanged and all work Preview-only.

### Stack Mode implementation checkpoint — Hero design library (23 November 2026)
- Implemented the first real multi-design part picker on `work/dimw-universal-business-template-20261123`: seven registered Hero layouts, visual picker cards, responsive renderer styles and safe design application that changes only `props.layoutVariant` while preserving customer content and asset IDs.
- Added tests in `tests/site-studio/stack-mode.test.js`; they have been authored but not executed in this session.
- Latest checkpoint commit: `4c0e69dda454b8cbbb8943c2a94602ac1f5190dc`.
- No new Preview exists for this commit. Vercel reports no linked project for this repo/commit; the older READY deployment at `9fc3e981...` does not contain these changes. Do not claim this feature is deployed.
- Next: execute release tests/build in an isolated Preview setup, complete desktop/Android visual and interaction QA, then extend multi-design choices to About, Services and Products. Keep Easy Editing untouched, Production untouched and do not change Supabase.


## Stack Mode checkpoint — Hero + About ready-made design libraries (23 Nov 2026)
- Active work branch: `work/dimw-universal-business-template-20261123`
- Current source checkpoint before this continuity update: `0e1f5a0df69fa58e438af62690945178ff4e5e52`
- Hero picker: 7 registered layouts; applies only `props.layoutVariant`, preserving existing customer text, CTAs and image asset data.
- About picker: 6 registered layouts; applies only `props.layoutVariant`, preserving eyebrow, title, story, highlights and image asset data.
- About schema property is optional with a `split` default so older documents remain compatible.
- Regression tests were added for both libraries, but tests/build/release checks are NOT yet executed.
- No new Vercel project or deployment was created. Ask for explicit approval before creating isolated `dimw-stack-preview`; do not reconnect or modify the existing `company-001` project.
- Production and Supabase remain untouched. Easy Editing remains separate.
- Next: obtain Preview approval, run release tests/build, verify desktop + Android, then implement Services and Products variations.
- Full checkpoint details: `docs/STACK-MODE-IMPLEMENTATION-AUDIT-20261123.md`.


## Stack Mode checkpoint — Hero + About + Services libraries (23 Nov 2026)
- Active branch: `work/dimw-universal-business-template-20261123`.
- Latest exact checkpoint before this continuity refresh: `55507dfd8661fa3c0a71a22fecf76f9aa6ebb7d7`.
- Hero offers 7 registered layouts; About offers 6; Services now offers 6.
- Each picker previews multiple distinct layout options and applies only its section's `props.layoutVariant`, preserving customer-authored text, links, collection IDs and image asset references.
- About and Services layout fields are optional and default to the original layouts (`split` and `cards`) for backward compatibility with older documents.
- Regression tests were added for each design registry and content-preservation behavior, but none have been executed yet.
- Vite build, release checks, browser QA and Android QA remain outstanding.
- No Vercel Preview project has been created; obtain explicit approval before creating isolated `dimw-stack-preview`. Do not modify the existing `company-001` project.
- Production and Supabase remain untouched. Easy Editing remains separate.
- Next: get the complete Hero/About/Services source validated in an authorized Preview runner; then test desktop/Android and proceed to Products.
- Full checkpoint details: `docs/STACK-MODE-IMPLEMENTATION-AUDIT-20261123.md`.

 
## Isolated Stack Mode Preview — READY (23 Nov 2026)
- Vercel project: `dimw-stack-preview` (`prj_4rHmBBrEJ7aNdF6pIpfVRWb2560B`), linked only to `bhavishyacodz/bringmyweb`.
- Ready Preview: `https://dimw-stack-preview-5hhr199mx-bhavishyacodzs-projects.vercel.app`
- Deployment: `dpl_7484aNfzhLsjGBQyFWjo7YmVDpvP`; source branch `work/dimw-universal-business-template-20261123`; SHA `af8c37ea6c6a6a83c66e10e508de191e5800f0ae`.
- The new project's only Supabase env values are Preview-targeted Testing001 URL and publishable key. No Production Supabase values are configured there. Existing `company-001` project and Production Supabase remain untouched.
- Build passed: environment guard, release checks, Site Studio test command (54 named passing test lines surfaced; no failures), Vite build and Vercel deployment all completed.
- Vercel SSO protection remains enabled. Confirm access in the owner account.
- Still required: actual desktop and Android interaction QA, plus authenticated save/reopen, image upload and publish-preview checks. Do not call these complete from build success alone.
- Products layout expansion waits until the current Hero/About/Services pickers have been exercised in Preview.
- Full evidence: `docs/STACK-MODE-IMPLEMENTATION-AUDIT-20261123.md`.

 
## Stack Mode visibility correction (23 Nov 2026)
- Root cause found: `StackModePanel.jsx` was only mounted from the paused legacy `SchemaDrivenTemplateEditor`, while active DIMW Universal Business drafts use `EasyEditingTemplateEditor`. The panel was therefore invisible in the actual active customer path despite a successful Vercel deployment.
- Corrected: active Easy Editing now has a separate top-bar **Stack Mode** action that mounts the same panel with the current document, manifest and asset callbacks. Existing Easy Editing controls and save/publish lifecycle remain intact.
- Source commit: `8e4b51beecb30705bd98c10cb2a187f247e133f0`; regression test commit: `3e155e5ffd51d5c6157cf53e8933727a1f88610a`.
- New Preview deployment and regression test are pending. Older Preview links do not include this fix. Verify the newest deployment before asking the user to test.
- Do not activate the paused legacy editor or change Production/Supabase.
- Detailed evidence: `docs/STACK-MODE-IMPLEMENTATION-AUDIT-20261123.md`.

 
### Corrected Stack Mode Preview is READY
- Deployment `dpl_7VtMbfjQt5gFofYbwnDMcKQAHox5` is READY at `https://dimw-stack-preview-9irhs9478-bhavishyacodzs-projects.vercel.app`.
- Deployed source SHA: `c71201deb5e7502a19f251df0a0a917072636329` on `work/dimw-universal-business-template-20261123`.
- This deployment includes the active Easy Editing top-bar **Stack Mode** entry point; older Preview links do not.
- The Vercel prebuild chain passed (environment guard, release tests, Site Studio tests and Vite build). Available log showed 54 passing test lines and no failures.
- To see it: sign in to Studio → open a DIMW Universal Business draft → enter Easy Editing → tap **Stack Mode** in the top bar. The public homepage itself will not change just by deploying the editor feature.
- Desktop and Android human acceptance still remains to be done.
- Full evidence: `docs/STACK-MODE-IMPLEMENTATION-AUDIT-20261123.md`.


## Stack Mode console-style motion pass — 23 Nov 2026
- Added a cinematic presentation layer to the existing Stack Mode: blurred/fading backdrops, a fluid side-panel entrance, animated library entrances, staggered card reveals, focus/hover depth and smooth section-row feedback.
- Hero/About/Services design libraries and carousel part choices now browse horizontally with snap-aligned cards instead of static catalog grids. Touch-width layouts, focus visibility and reduced-motion fallbacks are included.
- Source commit: `027ce85365e8ab007b0f7a30759427aab2bd9772`; audit update: `b2d9b28144b21f254114954c3371e8c001eabf8d`.
- This is a CSS-only editor presentation pass. It does not alter the customer website renderer, document content, Easy Editing, production, Supabase or legacy template system.
- Tests/build/fresh Preview and human desktop + Android QA are not yet verified. Do not use older Preview links as proof that this new motion pass is deployed.
- Detailed record: `docs/STACK-MODE-IMPLEMENTATION-AUDIT-20261123.md`.


### Motion-pass Preview build verified
- Isolated Stack Mode Preview `dpl_XQ476QpqS3XEj6NsbtVDwZ4aCgFh` is **READY**: https://dimw-stack-preview-5nfcc6e7h-bhavishyacodzs-projects.vercel.app
- Deployed commit `c402a1d8796609e455fa864a99d5662ace0b3d77` on `work/dimw-universal-business-template-20261123`.
- Prebuild: environment guard and release checks passed; Site Studio tests **759 passed / 0 failed / 0 skipped**; Vite build succeeded (1,791 modules, 5.09 seconds).
- SSO protection remains enabled. This is automated verification, not authenticated visual QA. Desktop + Android interaction acceptance remains open.
- Detailed record: `docs/STACK-MODE-IMPLEMENTATION-AUDIT-20261123.md`.

## Stack Mode direct-selection UX decision — 23 November 2026
- User clarified the intended interaction: activating Stack Mode immediately removes editor sidebars and overlays, entering a clean, direct-selection state.
- The user touches a website section on the canvas; that section expands into a focused, central browsing experience.
- Variations are displayed as a horizontally browsable carousel, inspired by the PS5 home-screen interaction model (interaction/presentation inspiration only; do not copy PlayStation branding or assets).
- The user swipes horizontally through materially different ready-made variations and taps one to apply it immediately to that section, with the assembled website preview reflecting the choice.
- The user can return to the page and repeat on another section. No persistent sidebar, modal stack, or floating inspector should interrupt this core loop.
- This interaction model supersedes the previous side-panel-first Stack Mode presentation direction. Existing Easy Editing remains separate and unchanged.
- Current CSS motion/card-rail work is not evidence that this direct-selection model is implemented. Source changes, tests, exact Preview deployment, and authenticated desktop/Android acceptance are still required.
- Implementation boundary: keep document/schema validation, content-preserving layout application, undo/redo and save/revision lifecycle; hide/remove only Stack Mode-owned chrome while active, not app-wide authentication/navigation or essential accessibility controls.

## Stack Mode direct-selection implementation slice — 23 November 2026
- Added `StackModeDirectWorkspace.jsx` and `stack-mode-direct.css`; active Easy Editing now mounts this full-screen workspace when Stack Mode is activated.
- The full-screen workspace covers the editor chrome. Its initial state renders the actual website and lets the user select a section directly from the canvas; the section selection state replaces the page view with a focused preview and centered horizontal variation rail.
- Registered choices are wired for Hero (7 layouts), About (6 layouts), Services (6 layouts), and existing Carousel sections (7 visual presets). Choosing a variation applies it immediately to the existing section via the package-owned safe design functions; carousel preset application preserves slide content.
- Added keyboard section activation, horizontal scroll snapping, touch-friendly card sizing, and reduced-motion CSS handling. The focused preview renders the selected section from the current draft document and candidate variation.
- Source checkpoint: `984ad2b5533569cd30c7daf011b40e455f5f3403` on `work/dimw-universal-business-template-20261123`.
- Tests were updated but NOT executed. Vercel Preview deployment was attempted against the isolated `dimw-stack-preview` project and blocked by Vercel's `api-deployments-free-per-day` HTTP 402 quota (retry after 24 hours). No replacement deployment exists for this source checkpoint; older Preview URLs do not contain this implementation.
- This is an initial direct-selection implementation slice, not full Stack Mode completion. Other section types still show a clear “more designs are being added” state; generic variation libraries, structural add/reorder/hide/delete controls in the new direct-selection workspace, authenticated save/reopen and human desktop/Android QA remain outstanding.
- Production, both Supabase environments, customer data, Easy Editing behavior and legacy template/editor code were not changed. Do not merge to main or claim customer-ready.


### Direct-selection follow-up — source checkpoint refresh
- The direct workspace is now the active Stack Mode mount in `EasyEditingTemplateEditor.jsx`; it receives the existing renderer and shared draft/setter, so variation application continues through the current document state.
- Added native button semantics for design cards and corrected the corresponding regression assertion.
- Latest source/test commit: `1e5d26232c7ba0910ffc19dab0d9aa99e472f676` on `work/dimw-universal-business-template-20261123`.
- No automated test or build result is available yet. Vercel rejected the Preview deployment attempt with HTTP 402 quota exhaustion (`api-deployments-free-per-day`, retry after 24 hours); no new deployment was created. Do not test against older Preview URLs as if they contain this source.
- The new direct-selection path currently offers design rails for Hero, About, Services and Carousel only. Other section variation libraries and the prior organizer/add-section/slide-management controls have not yet been re-integrated into the new full-screen experience. Human browser and Android acceptance remain pending.
- No Production, Supabase, customer-data, Easy Editing or legacy editor changes.


## Expanded direct-selection section library — 23 November 2026
- Extended the new Stack Mode variation registry beyond Hero, About, Services and Carousel. It now also offers ready-made presentation choices for Header, Footer, Products, Pricing, Gallery, Portfolio, Testimonials, FAQ, Contact information and Enquiry form.
- Generic layout choices are applied as data-only `props.layoutVariant` values; the native package renderer exposes the value as `data-layout-variant` and CSS changes presentation only. Existing authored text, images, asset IDs, collection IDs, slides, links and other fields are not rewritten by these layout choices.
- Added distinct small visual silhouettes for the option cards, including separate treatments for list, masonry, strip, featured, centered and compact arrangements. Corrected section-group semantics to use a labelled group rather than a button containing nested controls.
- Latest source checkpoint: `d319ee8019b24724f40210808406a2aea2668924` on `work/dimw-universal-business-template-20261123`.
- Regression test source now checks the additional section registries, renderer layout attributes, presentation selectors and section-group semantics. The suite/build have NOT been executed for this checkpoint.
- A Vercel Preview deployment exists for earlier commit `4c3359843de0f5ae871cf07929b513962c11159d` only. It does NOT include the renderer attributes, presentation CSS, header/footer variations or latest tests. Do not treat that older Preview as verification of this checkpoint.
- Remaining gaps: new workspace still does not expose the full add-section/section reorder/hide/delete or carousel slide manager workflows; carousel's seven entries are presentation presets, not seven new content-part types in this selection rail. Authenticated save/reopen/publish and desktop/Android acceptance remain pending.
- Production, Supabase, customer data, Easy Editing and legacy template/editor paths remain untouched.


### Latest continuation checkpoint — 23 November 2026
- Expanded the selectable design rail to cover Header, Footer, Products, Pricing, Gallery, Portfolio, Testimonials, FAQ, Contact information and Enquiry form, in addition to Hero, About, Services and Carousel.
- Added renderer-facing `data-layout-variant` attributes and presentation-only CSS rules for the new generic variations; the layout operation writes only the registered `props.layoutVariant` value and preserves customer-authored content and asset/collection IDs.
- Added section-specific option-card silhouettes, accessible section group semantics and regression assertions for the expanded registry.
- Latest source + continuity checkpoint: `347b311ca648757fb8aecba0aa9765f66d886ed0` on `work/dimw-universal-business-template-20261123`; branch is 215 commits ahead of `main`, 0 behind.
- Static source-integrity checks passed for all 10 added section registries, matching renderer attributes, imported CSS, reduced-motion support, keyboard selection and test assertions. This is NOT a test-run or build result.
- The latest Preview deployment request was rejected with HTTP 402 `api-deployments-free-per-day` (retry after 24 hours). The most recent READY Preview is still for older commit `4c3359843de0f5ae871cf07929b513962c11159d`; it does not include these later renderer/style/accessibility/test changes. No valid Preview link for the latest checkpoint exists.
- Remaining: run the real test suite and production build when deployment/build quota is available; restore the direct workspace's full add-section, reorder, hide/delete and carousel slide-management workflows; test authenticated save/reopen/publish; complete desktop and Android acceptance. Do not merge to main or claim complete/customer-ready.
- Production, Supabase, customer data, Easy Editing and legacy template/editor remain untouched.



### Stack Mode carousel content follow-up — 23 November 2026
- The direct-selection workspace now includes a focused `Manage carousel content` action for a selected carousel. It edits the carousel heading/subtitle and slide text/link fields, supports adding/removing slides (1–20), and uses dedicated testimonial name/quote/role fields.
- Added `StackModeCarouselManager.jsx`, its isolated CSS, workspace integration and a source-level regression assertion.
- Source checkpoint: `edf9e529fce4049bb14a6adf22c11d37fa2669f3` (before this docs-only update). Automated tests/build remain unexecuted; no Preview deployment for this exact source.
- Remaining: direct-workspace add-section and reorder/hide/delete controls; slide image upload/change; automated tests/build; exact-commit Preview; authenticated save/reopen/publish; desktop and Android acceptance.
- Production, Supabase, customer data, Easy Editing and legacy editor/template paths remain untouched.



### Stack Mode structure controls follow-up — 23 November 2026
- Added inline native Add section choices to the direct-selection page, using the existing catalogue and schema-safe default section factory; new sections insert before Footer and enter design selection.
- Added move earlier/later, hide, delete-optional actions in the selected-section view, plus a Hidden sections strip with Show actions to restore hidden sections. Header/Footer remain fixed and required sections cannot be deleted.
- Source checkpoint: `b4c7666ccfeb79ab6dc817cf426b1b3c6474082a` (before this docs-only update). Regression assertions were added, but the suite/build remain unexecuted.
- Remaining: drag/drop reordering, carousel image upload/change, automated tests/build, exact-commit Preview, authenticated save/reopen/publish, desktop and Android acceptance.
- Production, Supabase, customer data, Easy Editing and legacy paths remain untouched.



### Stack Mode carousel part types and drag reorder — 23 November 2026
- Carousel manager now includes nine registered content-part types (Image, Hero, Product, Service, Testimonial, Portfolio, Logo, Team, Custom Card), separate from the seven visual design presets. Switching type merges safe default fields into existing slides without replacing existing IDs or populated values.
- Added desktop drag-and-drop reorder on canvas sections. Header/Footer cannot be dragged or used as drop targets. Move earlier/later remains the touch-friendly alternative.
- Source checkpoint before docs update: `d8227382f0b9ac1de1450ee50d04243169a5bf27`. Regression assertions added; suite/build not executed.
- Remaining: connect a safe image asset picker/upload for carousel slides; run tests/build; exact-commit Preview; authenticated save/reopen/publish; desktop and Android acceptance.
- Production, Supabase, customer data, Easy Editing and legacy paths remain untouched.


### Stack Mode carousel image upload integration — 23 November 2026
- Connected the full-screen direct-selection workspace to the same existing `onUploadImage` asset service used by Easy Editing. The callback is passed through the active Easy Editing editor; successful uploads add the returned public URL to the shared asset URL map.
- The focused carousel manager now accepts JPG, PNG, WebP and AVIF files up to 5 MB, validates the service response (`assetId` and `publicUrl`), and updates only the targeted slide's `imageAssetId` after upload success. Failed/invalid uploads leave the previous saved asset reference unchanged. Existing image preview is shown when its URL is available.
- Added a regression assertion for callback wiring, validation and success-before-replacement ordering.
- Source commits: `9ef646eb04057195451e2c351091154a388135a2`, `b8ce8410f21faa85c02327cb1f3a1aced09acc04`, `4c73b1199bfbf1b15b8893595ab9bac95c897ba3`, `df3222b856eaf0567e377fc78bbbb42caa9bba80`; styling/docs follow-up follows this checkpoint.
- This is source implementation only. Automated tests and build have NOT been run; exact-commit Preview deployment and browser/Android upload acceptance are not verified. Existing deployment quota issue may still block Preview.
- No production, Supabase, customer data, Easy Editing workflow, or legacy template/editor behavior was intentionally changed; Easy Editing only supplies its existing upload callback and receives the returned URL.


### Exact source and Preview status — 23 November 2026
- Latest continuity checkpoint: `24bb89cbe42c8d2e0ecc158c21cfbee0ea83a184` on `work/dimw-universal-business-template-20261123` (the branch head when this note was written).
- GitHub source-integrity checks passed for the Stack Mode upload callback chain, allowed file types/size, returned asset ID/public URL validation, update-after-success ordering, regression assertion and documentation entries.
- Vercel lookup for this exact SHA in isolated project `dimw-stack-preview` returned **no deployment**. Do not use an older Preview URL as proof of this upload change.
- Automated tests, Vite build, upload in a browser, Android QA and authenticated save/reopen/publish remain unverified. Do not merge to `main` or Production.
- Compare against `main`: branch is 251 commits ahead and 0 behind at this checkpoint. The branch contains a Supabase migration file from earlier work, but no migration has been applied by this task. Production/Supabase/customer data remain untouched.


### Stack Mode React hook-order fix — 23 November 2026
- Corrected the carousel manager so both React state hooks run before the conditional non-carousel return; this avoids hook-order mismatch when the manager receives a changed section type.
- Added a focused regression source test and retained the registered package key.
- Commits: `67f210eaf0df0128bd77848b4a31e453ac25ca61`, `81edcbaab34b100c60d977cda5a6de4b0ce566c7`, `e67b825bc77703e7350251d15c634961e93315a6`.
- Automated tests/build remain unrun; no current exact-commit Preview is verified. Do not merge to Production. No Production/Supabase/customer-data/Easy Editing/legacy-editor changes intended.


### Documentation integrity repair — 23 November 2026
- Restored the full existing `DOCUMENTATION.md` from the branch's `main` baseline and retained a short pointer to the Stack Mode audit/continuity records. The full project handoff history is preserved; do not replace this file with a short Stack Mode-only summary.
- The Stack Mode hook-order fix, regression test and audit details remain recorded in `docs/STACK-MODE-IMPLEMENTATION-AUDIT-20261123.md` and this continuity file.
- Latest branch checkpoint before this note: `20bf82fc4637e443bf55892145695a97e07fdbdf`. Compare at that checkpoint: 261 commits ahead of `main`, 0 behind. No merge or Production deployment.


### Carousel slide reordering — 23 November 2026
- Added Move up / Move down controls to each carousel slide in Stack Mode. The operation reorders the current slide objects without replacing their IDs or authored values; first/last boundary buttons are disabled.
- Controls have accessible labels, visible keyboard focus and mobile wrapping. Regression assertions cover operation, boundary behavior and presentation.
- Commits: `8f3c9a06f1d9c72fd922c1d13b1bd0e71d2fe480`, `7f420e26a2cd88f3b1b57a745813ed18d6bcb993`, `befc2176459fa63f5762e53b6cb2bff9832ee1e9`.
- Automated tests/build and exact-commit Preview remain unverified; do not merge or deploy Production.


### Type-aware carousel slide creation — 23 November 2026
- Source review found that the Add slide action used one generic slide shape. That left variant-specific fields (for example testimonial quote/author, product price, and hero eyebrow) absent on newly added slides, so the corresponding editor controls could not appear.
- New slides now seed from the currently selected registered carousel part's `slideDefaults`, then receive a fresh stable slide ID. Existing 20-slide limit and existing slide content are preserved.
- Added a regression assertion for type-aware defaults and the slide cap in `tests/site-studio/stack-mode-carousel-manager.test.js`.
- Source commits: `d5e5daeb57150529802117c961930339f768af50`, `4d6d2c688700d1f395aeccd4cdc86a4b1ae126be`.
- Automated tests/build and exact-commit Preview have not been run/verified. Browser/Android and authenticated save/reopen/publish QA remain pending. No Production, Supabase, customer-data, Easy Editing workflow or legacy editor/template change intended.


## Stack Mode continuation — carousel display controls (23 November 2026)

The carousel content manager now exposes the settings already consumed by the DIMW native renderer: desktop/tablet/mobile visible-card counts, spacing, image shape and fit, arrows, slide indicators, autoplay and its interval. Autoplay remains opt-in. The UI bounds values to renderer-supported choices and documents reduced-motion/interaction pausing. Source and regression assertions are committed; execution of tests/build and browser/Android QA remains outstanding. Latest implementation audit: `docs/STACK-MODE-IMPLEMENTATION-AUDIT-20261123.md`.


Latest carousel settings follow-up commits: manager `3f8c52e04b3a30004f2118018085443ba1a8dfc8`, styling `bb9e32d5bbe431f2aa7d408abce55f86e0e314a7`, renderer-contract regression assertions `95a5e72a9e0295b6fbb44783b7f8ef57090a2b67`, and audit update `9c23b8d299f5e32c6f37fdd7b5e00601168d1c01`. These are source/test additions only; tests/build have not been executed.

### Registered content-type switching — 23 November 2026
- Extracted content-type switching into the pure `applyCarouselContentType` helper in the registered carousel library. It rejects unknown part IDs and non-carousel inputs, fills fields missing from the selected type's defaults, preserves existing customer values (including values from the previous type), preserves stable slide IDs and returns immutable document data.
- Stack Mode manager now delegates type changes to that shared helper instead of keeping its own inline transformation.
- Added a unit test covering testimonial-to-product switching, default product price/title fields, original customer quote/name preservation, stable slide ID, immutability and unknown-part rejection.
- Tests have not yet been executed.


### Carousel upload interaction guard — 23 November 2026
- The upload manager tracks one in-flight upload. All slide file inputs are now disabled during that upload, preventing overlapping requests from overwriting the single in-flight state. The currently uploading slide cannot be removed before its asset reference is committed. Other slide editing and content remain intact.
- Added regression assertions for the single-upload guard and protected removal. Tests/build/browser QA have not been executed.


**Recorded source commits:** content-type helper `08ef5bcf6c1793fc84da43a0baac5f74998469b9`; manager integration `334e2734b551afcc5a13a0ba62e9071b1134be63`; content-type regression test `1d55920dfb6645c4618abd3d7f2082161087f60c`; upload guard `3e53c80c166a77c7cd4a078d1cd207a7f050cd85`; upload guard regression test `5d57a146c869c28d98a4fb4ca123e9e7697801a4`. Documentation commits: audit `395aaf07fc080917840f5d583c3b6b0d289300ec`, continuity `f5b3fa2e7f2d5f0a51f2cf8dd9799c1be6e55a1c`, full documentation `a0130f49e6b31782042b8d3c435ac1c8107329f0`. Latest branch comparison: 294 ahead of `main`, 0 behind. Source was re-fetched from the branch after writes; automated test/build/browser execution is still outstanding.

## Vercel prebuild failure triage and test corrections — 23 November 2026
- Triggered a fresh Vercel Preview deployment for exact source checkpoint `d981c661b8ab4f18bc5af9bf27d064181b07036f`. The deployment reached the prebuild checks: Vercel routing, Render routing, seven Site Studio theme-isolation checks, and Supabase Edge Function origin/authorization contract checks all passed.
- The Site Studio test run exposed three stale/broken assertions (not product runtime failures): a renderer test expected the incorrect `!reducedMotion` expression even though autoplay is correctly blocked when `reducedMotion` is true; a Stack Mode test expected the old inline content-type merge after the logic had been extracted to `applyCarouselContentType`; and an upload wiring test called undefined `readFileSync` despite importing only promise-based `readFile`.
- Corrected those assertions to test the actual reduced-motion guard, shared content-type helper delegation/default merge, and async file reads. Test source commits: `f6627d88ecc4bf2510cf150b32f1d889a116701d` and `bbd87b24f876b94c45710ddf355d3fe5ea52ba55`.
- The corrected test checkpoint has NOT been executed. A second Preview deployment attempt was blocked by Vercel HTTP 402 `api-deployments-free-per-day` with retry-after 24 hours. The first deployment is ERROR and must not be represented as a successful Preview. Its URL is not a READY build.
- Current release boundary: no successful exact-head Preview, no verified post-fix test suite/build, and no authenticated desktop/Android acceptance. Do not merge or deploy Production. No Supabase, migration, Storage, Auth, RLS, customer-data, Easy Editing or legacy template/editor operation was performed.


## Team carousel content contract correction — 23 November 2026
- Final source review found the Team Carousel starter data did not include a team-role field and the renderer did not display it, despite the catalogue describing team member roles. Added `authorRole` to the registered team slide defaults, restricted the manager's role editor to Team Carousel, and rendered the role with the stable editable field binding in the Team renderer.
- Added a regression assertion for the Team role defaults, editor control and renderer binding. Source/test commits: `4e2ca946d0dd984cbabff2a73859203edfadb3cd`, `f59026d8deefdc8a53fefea6a2c96564e8554ed0`, `ebf98ed4c6f2eba3d36115ba5adbcc74b155161d`, `c7854fc38078085b8a0ae27a4c90b04c32ee83bc`.
- This is a source-level fix only. The suite/build have not been rerun because the Vercel deployment quota is exhausted; do not claim the test passed until rerun. No production or Supabase operation was performed.


## Carousel editor/render parity follow-up — 23 November 2026
- Follow-up source review found testimonial slides exposed Link URL and Button label controls even though the testimonial renderer intentionally does not render a CTA. Hid those controls for testimonial carousels while preserving the underlying data when users switch types; other carousel types retain CTA editing.
- Added a regression assertion for this editor/renderer contract. Commits: `803c15b6c7facbf57339d636efe29ad7bc010f61`, `7d702a630b874f0547feb937cae4b27a8d529a82`.
- The assertion and app build remain unexecuted; this is not a verified runtime result. Preview deployment remains blocked by Vercel's 24-hour free daily deployment quota. No production or Supabase changes.


## Latest Stack Mode interaction update — 23 November 2026

The direct-selection workspace now separates transient previewDesign from applied committedDesign. Hover, keyboard focus and horizontal rail scrolling update only the preview; the full-size renderer live-renders that choice. Clicking a variation commits it to the shared draft document and clears the transient preview. See docs/STACK-MODE-IMPLEMENTATION-AUDIT-20261123.md for the behavior contract and verification boundary. Automated execution, Preview deployment and physical Android acceptance remain pending.


### Latest release gate — Stack Mode preview/commit interaction

Source commit: 848d2f7f07d7a576dba2dde4c1f2dd30cf5b360f. The implementation and regression test are committed on work/dimw-universal-business-template-20261123. Vercel rejected an exact-checkpoint Preview request with HTTP 402 daily deployment quota; the existing READY Preview is older and does not include this change. Tests/build and browser/Android acceptance are still pending. See docs/STACK-MODE-IMPLEMENTATION-AUDIT-20261123.md.


### Preview/commit robustness follow-up

The Stack Mode direct workspace now resynchronizes the committed baseline from the selected section's applied design when the draft changes externally (including undo/redo), and clears stale transient preview state in that case. Source commit ffead723a201c4a2be183e4ff173ac42adc71427; regression source commit b29b5771fff458734a3e4b16606bd1acd1502e28. Tests/build and device acceptance are still pending; Vercel's daily deployment quota remains the release blocker.


### Latest deployment retry — 23 November 2026

Exact branch head `796efa87137fc9debd78f1199272c471219a4707` still has no Vercel deployment. A fresh Preview retry was rejected with HTTP 402 `api-deployments-free-per-day` (`retryAfter: 86400`). The older READY Preview does not include this checkpoint. Do not claim deployment, test execution, or Android acceptance. Next: run `npm run build:preview` in a real project environment, deploy the exact SHA after quota reset, and perform browser/Android acceptance. Production and Supabase remain untouched. See `docs/STACK-MODE-IMPLEMENTATION-AUDIT-20261123.md`.


### Stack Mode inline contextual redesign — 23 November 2026

The separate selected-section screen has been replaced in source by an always-visible website canvas with a floating translucent PS5-inspired contextual menu. The horizontal variation rail now overlays the website; transient carousel browsing is rendered in the main page canvas, and selecting a card commits to the draft. Source commits: `c16eeaff1b1a7e882a3be1e14b76a02afd18dbf0`, `d19f8efb379dba3e7e24b029fd4c29d6c72bdf1a`, `2f3bdc9db4cb4f5b8e65c3d1a0b8032f14752d04`. Regression assertions were added but not executed. Exact-commit Preview build and Android acceptance remain pending. Production, Supabase, Easy Editing and legacy template/editor paths were not intentionally changed. See `docs/STACK-MODE-IMPLEMENTATION-AUDIT-20261123.md`.


### Stack Mode contextual menu build verification — 23 November 2026

The inline contextual redesign source checkpoint `2f85e1a6be5d06e31daa06e4d3f12161f86c2e78` passed **777 tests (0 failures)** and its Render Preview deployment `dep-dc26ulgjo6nc73bt5h8g` reported **live** at `https://dimw-stack-preview-20261123-p0rm.onrender.com/studio`. Android touch/visual acceptance and authenticated save/reopen/publish remain unverified. No Production or Supabase changes.


## Universal Form Library — Gemini proposal review — 24 November 2026

- User pasted Gemini's initial form-library research into `docs/GEMINI-FORM-LIBRARY-RAW-RESPONSES.md`; content was verified in the work branch.
- Reviewed the proposal against the current package registry, Universal Business and LeadFlow schemas/renderers, public enquiry callback, and Stack Mode native section library.
- Conclusion: the shared library is feasible, but Gemini's standalone `FormBlueprint` and example code are not drop-in compatible. DIMW needs a versioned data-only form catalogue, an adapter into the existing document/section contract, an allow-listed shared renderer, per-template compatibility declarations, and a host submission adapter.
- Current Add Section uses manifest-defined optional sections, schema-owned defaults, and current singleton rules. Current enquiry forms are required singleton sections; the generic library must be added deliberately without breaking legacy `enquiry_form` drafts.
- Current public enquiry callback submits only sender name/email/phone/message. Arbitrary field storage and file uploads are not supported by this existing callback contract; no backend/Supabase change is authorized.
- Gemini sample code has incomplete field renderers (notably select, checkbox, multi-select, rating) and unimplemented upload transport. Client validation/honeypot are not server-side security controls.
- Recommended first slice: Contact, Inquiry, and Feedback forms; a small tested field set; three layouts; verify in DIMW Universal Business and LeadFlow. Defer file uploads, password/account forms, and sensitive health/legal/financial data collection.
- Full review: [UNIVERSAL-FORM-LIBRARY-GEMINI-REVIEW.md](../UNIVERSAL-FORM-LIBRARY-GEMINI-REVIEW.md).
- Research source: [GEMINI-FORM-LIBRARY-RAW-RESPONSES.md](../GEMINI-FORM-LIBRARY-RAW-RESPONSES.md).
- Documentation-only review. No application code, database, Supabase, Production, or deployment changes.


## Universal Form Library — Gemini blueprint review 2 — 24 November 2026

- User pasted Gemini's second technical blueprint into `docs/GEMINI-FORM-LIBRARY-RAW-RESPONSES.md`; it has been reviewed against the current repository code.
- Decision: accept the shared versioned data-only catalogue, application-owned renderer, independent layouts, template theme/capability adapters, host submission adapter and compatibility engine as the design direction. Do not copy Gemini's code directly.
- Critical integration correction: current public renderer callback expects `sender_name`, `sender_email`, `sender_phone`, and `message`; the existing RPC receives `p_sender_name`, `p_sender_email`, `p_sender_phone`, and `p_message`. Gemini's sample uses `name/email/phone/message`, so an explicit adapter is required.
- Do not claim 25 forms are fully functional via the four-field legacy enquiry endpoint. V1 should be a small set of genuinely compatible contact/inquiry forms; other complex forms stay preview-only/deferred until structured submission is approved.
- Current Stack Mode Add Section only permits registered optional singleton sections absent from the document. Multiple universal form instances need a deliberate repeatable-section rule and safe unique IDs.
- Public Site Studio uses an explicit package renderer loader map; a universal form section needs actual public renderer registration, not only manifest metadata. Existing legacy `enquiry_form` remains intact.
- Gemini's response 1 and 2 contracts differ; DIMW must author one canonical contract and runtime validator rather than merging both.
- Recommended next step: repository-level contract and runtime compatibility design, then a minimal vertical slice. No implementation or deployment authorized by this review.
- Detailed findings: [Universal Form Library Gemini Blueprint Review 2](../UNIVERSAL-FORM-LIBRARY-GEMINI-BLUEPRINT-REVIEW-2.md).
- No application code, database, Supabase, production, customer data, or deployment changes were made. No GitHub Actions or CircleCI used.


## Universal Form Library — Phase 1 contract proposal — 24 November 2026

- Inspected the actual package contract, `validatePackageManifest`, `validateSiteDocument`, Easy Editing manifest adapter, document history hook, Stack Mode native section library, active package schemas, package renderers, and public renderer loader/callback.
- Verified document validator allows repeatable section types only when package manifest sets `singleton: false`; document section keys are closed and props are validated against each package schema. Therefore `universal_form` must be a declared section in each compatible active package with the same closed schema and repeatable flag.
- Verified Easy Editing builds controls from package descriptors and schema; it does not automatically create a safe arbitrary dynamic form builder. Keep Easy Editing unchanged until a dedicated descriptor adapter is tested.
- Verified public app loads package renderers from an explicit package-ID map; each active package renderer must actually dispatch the shared form renderer. Existing legacy `enquiry_form` remains unchanged.
- Verified existing submission callback accepts only `sender_name`, `sender_email`, `sender_phone`, and `message`; no generic structured submission endpoint is established.
- Added proposed canonical contract and phase-1 acceptance criteria: [UNIVERSAL-FORM-CONTRACT-V1-PROPOSAL.md](../UNIVERSAL-FORM-CONTRACT-V1-PROPOSAL.md).
- No application code, tests, database, Supabase, production or deployment changes. This is documentation/design only; contract remains proposed pending review.


## Universal Form Library — Phase 1 implementation scaffold — 24 November 2026

- Added `src/site-studio/forms/form-contract.js`: strict v1 validator for versioned data-only definitions, allowlisted field types, bounded constraints, explicit mappings and layout/requirements metadata.
- Added `src/site-studio/forms/form-catalogue.js`: immutable in-memory registry with initial Contact and General Inquiry entries. Both map only to the existing legacy enquiry payload.
- Added `src/site-studio/forms/form-compatibility.js`: pure compatibility evaluator for repeatable package section registration, editor/public renderer registration, field renderers, layout, theme adapter and submission adapter availability.
- Added `tests/site-studio/universal-form-library.test.js`: contract, registry and compatibility unit tests.
- Corrected the initial description validation typo before final verification. Files were fetched back from GitHub and verified after writes.
- This scaffold is not wired into active template manifests, renderers, Stack Mode Browse, Easy Editing or public pages. No live form UI is exposed. No generic submission/storage capability is claimed.
- Tests have been authored but have **not been executed** in this environment. A full Site Studio test/build run is required before further integration.
- Updated the previously empty `DOCUMENTATION.md` with the project documentation entry point and current initiative map.
- Next: run the targeted Node test and full Site Studio suite in a safe preview/work environment; fix all failures; then plan package manifest + renderer integration as a separate slice.
- No database, Supabase, production, customer data, or deployment changes were made. No GitHub Actions or CircleCI used.


### Universal Form Library — Preview verification update — 24 November 2026

- Render Preview service `dimw-stack-preview-20261123-p0rm` is configured for automatic deploys from this work branch. The latest observed deployment at verification time was `dep-dc296no9b9hs73c21jsg`, status `live`, source commit `e6c931fbf2c3514b530844506e187662d1bc7c56`.
- Render build logs confirm `npm run build` invoked the `prebuild` lifecycle, which runs `check-vercel-env.mjs`, `test:release`, and `test:site-studio` before Vite build.
- Logs show all release checks passing, the Site Studio Node test command starting (`node --test tests/site-studio/*.test.js`), and Vite completing successfully (`built in 3.39s`). Because the command chain reached and completed the build and the deployment became LIVE, the release checks and Site Studio test suite completed successfully for that deployed commit. This included the newly added `universal-form-library.test.js` file via the wildcard test command.
- No exact total test count was captured from the available log excerpts; do not quote a total.
- Preview URL: https://dimw-stack-preview-20261123-p0rm.onrender.com/studio
- This is a Preview deployment only. Production remains untouched. The service's build command is `npm ci && npm run build`; the `prebuild` lifecycle is what runs tests, so no Render configuration change was needed.


## Universal Form Library — Phase 2 connected to Stack Mode Browse — 24 November 2026

- Added shared React form renderer `src/site-studio/forms/UniversalFormSection.jsx` and responsive shared CSS. Both DIMW Universal Business and LeadFlow Digital Agency package renderers now dispatch to this component.
- Added exact legacy enquiry payload mapper: `sender_name`, `sender_email`, `sender_phone`, `message`. Preview submissions remain disabled; live submission uses the existing public callback only. No generic response store or backend changes.
- Added safe repeatable form section factory and immutable insertion-before-footer helper. Package manifests now register `universal_form` as optional, repeatable, Stack-only; Simple Editing adapter continues to filter Stack-only sections out.
- Added persistent `＋ Browse` entry in Stack Mode, separate from the native `＋ Add section` library. Browse lists Contact Form and General Inquiry, with Card and Minimal layout insert actions. Insertion is enabled only when the active template registers the repeatable universal form section.
- Current compatibility is explicitly limited to DIMW Universal Business and LeadFlow Digital Agency. Other packages show Browse but have insertion disabled until their manifests and renderers are separately integrated and tested.
- New regression tests cover exact enquiry payload mapping, required fields, safe repeated insertion, both package schemas/renderers, and Browse UI.
- Render Preview deployment `dep-dc29d0a1t75c7384tcc0`, source commit `8d9047f5df0ab5adf7b6355f4141534c5d809968`, reached `LIVE` at https://dimw-stack-preview-20261123-p0rm.onrender.com/studio.
- Render logs verify all release checks passed, Site Studio suite **810 passed / 0 failed**, and Vite build completed in 3.35 seconds. Build output contains the shared `UniversalFormSection` chunk.
- No production merge, production deployment, database, Supabase, RLS, Storage, Auth, or customer-data changes.
- Remaining acceptance: authenticated browser workflow, add/undo/redo/save/reopen, public submission into the Preview enquiry inbox, and real desktop/tablet/Android visual QA. See `docs/UNIVERSAL-FORM-LIBRARY-IMPLEMENTATION-PHASE-2.md`.


### Universal Form Library — strict compatibility gate and final build — 24 November 2026

- Added `src/site-studio/forms/form-template-capabilities.js`, an explicit allowlist for the two compatible packages. It declares editor/public renderer availability, field types, layouts, theme adapter and enquiry submission adapter.
- Stack Mode Browse now calls `evaluateUniversalFormCompatibility` before enabling any form/layout insert action. A package that only declares the manifest section, but lacks editor/public renderer or required capabilities, remains blocked.
- Added `tests/site-studio/universal-form-template-capabilities.test.js` to assert that only the two registered packages are compatible and that their public renderer loader entries exist.
- Final verified Render Preview deployment: `dep-dc29forrjlhs738h3fi0`, source commit `b186e53ab64b3ea83a66ec6870375a72785c99b8`, status `LIVE` at https://dimw-stack-preview-20261123-p0rm.onrender.com/studio.
- Build logs: Site Studio tests **813 passed / 0 failed**; Vite build completed in **3.59 seconds**. Shared form renderer chunk present in build output.
- Authenticated browser/mobile and real Preview public submission acceptance remain open; automated tests/build do not replace those checks.


## Stack Mode form-library interface refinement — 24 November 2026

- Removed the top-level Browse button and inline Browse panel. Native Add Section remains separate.
- Added the form-library plus control alongside design options when selecting the existing legacy Enquiry Form section, so a first universal form can be added without another global Browse action. The same plus control is available alongside Card/Minimal layout options when a universal form section is selected.
- Plus opens a full-screen Canva/console-inspired modal with rich CSS-built form preview tiles, category/tier labels, compatible layout add actions, responsive mobile presentation, Escape close, backdrop close and accessible dialog semantics.
- Stack Mode now explicitly imports `universal-form.css`; shared library CSS adds canvas-scoped high-specificity rules to isolate form layout, typography, fields, buttons, spacing and backgrounds from template CSS resets.
- Updated regression coverage in `tests/site-studio/universal-form-browse.test.js`. Latest UI refinement deployment was queued/building when this note was written; verify Render before reporting LIVE. No production, Supabase, RLS, Storage, Auth or database changes.



## Form gallery + replacement flow — 24 November 2026

- Replaced the Card/Minimal preset-action menu with a thumbnail-only visual gallery. Each compatible thumbnail opens a dedicated full-screen detail preview; the preview has a Back action and a Select form action.
- The detail preview renders the real shared UniversalFormSection in preview-only mode, so it uses the actual form definition and form CSS while disabling submissions. Returning to the gallery or closing it does not mutate the site.
- Select now replaces the currently selected form section in place. It preserves the existing section ID and enabled state, replaces the entire form props payload with the selected form's defaults, and does not append a second form section or merge old fields. This works when replacing either an existing universal form or the legacy Enquiry Form section.
- Removed the active Card/Minimal layout chooser from the Stack Mode contextual panel. The selected form is now presented as the active form, with the plus button reopening the gallery.
- Added regression coverage for thumbnail → preview → back/select and in-place replacement semantics. Preview deployment and final test/build evidence are pending.
- Preview-only branch; production, Supabase, database, RLS, Storage, Auth, and Easy Editing remain untouched.


## Universal Form Gallery — verified Preview update (24 November 2026)

- Latest source: `596a0f69d03b429f2480c7fdaca27c73d4dbd0ac` on `work/dimw-universal-business-template-20261123`.
- Render Preview LIVE: https://dimw-stack-preview-20261123-p0rm.onrender.com/studio (`dep-dc29tk2tfsbc739kcekg`).
- Form Library is now a thumbnail gallery; tap a thumbnail for a full-screen real-renderer preview, then Back or Select form.
- Select replaces the selected form section in place, preserving its section ID/enabled state and replacing the complete form props. It does not add a new section or merge fields from the previous form.
- Card/Minimal preset actions removed from this flow. Site Studio tests 814/814 pass; Vite build passes.
- Manual authenticated Android/desktop visual QA and public enquiry delivery verification remain open. No production or Supabase changes; Easy Editing untouched.


## Form preview correction + catalogue expansion — 24 November 2026

- Fixed preview close behavior: the detail close control and Escape return to Choose Form while keeping the gallery open; the gallery's own close action still exits to the editor.
- Reworked the detail preview to a centered single-column layout with a bounded live-form surface, consistent inner width, aligned fields, and mobile-specific spacing.
- Catalogue limitation explicitly recorded: there are only two starter forms (Contact Form and General Inquiry), and their field structures are near-identical. The gallery needs a broader set of genuinely distinct form types. Do not inflate the count with renamed duplicates; expand only when the form contract and submission adapter can support the fields/workflows safely.
- Regression tests added for close/Escape state, preview alignment CSS, and the two-entry catalogue limitation. Render Preview deployment/test status to be verified after commit.
- Follow-up product discussion: define the first useful form categories and the backend-safe submission model before adding catalogue volume. Preview branch only; no production/Supabase changes; Easy Editing untouched.


## Universal Form Library — approved direction from pasted specification (24 November 2026)

- User explicitly directed implementation to proceed from the complete specification pasted into `docs/TEMP-UNIVERSAL-FORM-LIBRARY-DECISIONS-20261124.md`; no further checkbox confirmation is required.
- Product decisions inferred directly from that specification: one Unified Responses Inbox; advanced per-form field customization using a closed approved-field pool; appointment requests only with manual owner confirmation (not automatic booking).
- Initial catalogue target: six distinct functional forms — Contact, Customer Feedback, Quote Request, Appointment Request, Product Inquiry, Service Request. No preview-only entries.
- Inbox target: structured answers keyed by stable field IDs, with field-label/display snapshots and form/version references; owner-only access; unread/read/archive states and form-type filtering.
- Editing target: allow approved fields to be added/removed/reordered, labels/placeholders/options and required state to be configured; enforce locked core fields and conditional contact requirements. Preserve existing Easy Editing behavior and legacy `enquiry_form` renderer/submission path.
- Security target: data-only definitions, server-authoritative schema validation, published slug/version/section resolution on the server, no client-supplied owner IDs, existing rate limiting retained, no arbitrary HTML/JS, no file uploads or payments in v1.
- Preview/test only. Production Supabase, production data, production deployments and `main` are explicitly out of scope.
- Baseline inspection confirms current application catalogue has only Contact and General Inquiry; renderer supports text/email/tel/textarea; legacy `submit_site_enquiry` stores only sender name/email/phone/message. Testing001 has Site Studio tables and owner-scoped `site_enquiries`, but no structured answer columns or form response status. A reviewed additive Testing001 migration and corresponding public submission + owner inbox integration are required before these six forms can honestly be called fully functional.
- Do not flatten unrelated answers into the legacy message field as a substitute for structured response storage. Keep legacy enquiries working while adding a separately versioned structured form response path.
- Current approved decisions recorded in the temporary decision sheet. Implementation remains staged: (1) schema/contract + additive test migration, (2) six catalogue definitions + shared field renderer + accurate thumbnails, (3) advanced Stack Mode form editor, (4) public structured submission + owner inbox, (5) tests/build + Preview deployment and authenticated Android/desktop QA.


## Universal Form Library — implementation handoff (24 November 2026)

The Gemini specification is being implemented on `work/dimw-universal-business-template-20261123`.

Completed in the current frontend slice:
- Six distinct data-only form definitions are present under `src/site-studio/forms/definitions/`.
- `universal-form-library.js` validates the six definitions and exposes a versioned registry.
- Stack Mode gallery uses field-driven thumbnails and six different form entries.
- Full preview and active-form replacement use the new versioned form config snapshot.
- Advanced form settings are available in Stack Mode only: title, description, submit label, approved field pool, add/remove/reorder fields, labels, placeholders, required state, and select-option edits.
- Shared renderer supports the v1 field types and simulates submissions in preview.
- Legacy catalogue and saved legacy form sections remain supported. Easy Editing was not changed.

Safety and completeness boundary:
- Public structured submissions remain disabled. The frontend shows an explicit not-accepting-submissions message until the secure backend exists.
- No unrelated answers may be flattened into the legacy `message` field.
- Secure structured storage, server-authoritative schema/version validation, published slug/site/form/section resolution, rate limiting, idempotency, RLS, and the owner-only Unified Responses Inbox remain open.
- No migration has been applied. Testing001 project `vctyqqzedytovfsayqae` was inspected read-only; Production project `zkzgkovwktljfuuuhivk` was not touched.
- Manual browser/mobile QA is still open.

Preview:
- URL: https://dimw-stack-preview-20261123-p0rm.onrender.com/studio
- Branch: `work/dimw-universal-business-template-20261123`
- Live commit: `c35ff1634f7633feec5eb21ea6371749e45431c5`
- Render verification: 824 tests passed, 0 failed.
- Do not claim end-to-end public submission readiness until the backend and inbox are completed and verified.


## Stack Mode browse interaction bugfix — 24 November 2026

Latest work on `work/dimw-universal-business-template-20261123` addresses three user-reported issues:
- Hidden-section restore dock no longer sits on top of live page text; canvas reserves scrollable blank space and the dock has a bounded height.
- Header editing hides the glass topbar overlay while the Header section is selected.
- Browse canvas and contextual panel use dynamic mobile viewport sizing and safe-area-aware touch scrolling.
- Browser/Android Back closes nested Stack Mode surfaces first, then selected-section browsing, and finally returns to Easy Editing. It does not navigate away from the website while Stack Mode is open. The contextual X returns to the page canvas.
- Regression tests authored at `tests/site-studio/stack-mode-browse-navigation.test.js`.

Verification is pending until the current Render build/test job completes and actual Android browser testing is performed. Do not describe the current changes as deployed until Render reports the exact source commit LIVE. Production and `main` remain untouched.


### Stack Mode browse fixes — Render Preview verification

- Preview URL: https://dimw-stack-preview-20261123-p0rm.onrender.com/studio
- Render reports LIVE for source commit `a4cd72d2723fd585fb3f2a9360692b1b756eab73`.
- Release checks: **829 passed, 0 failed**; Vite production build completed.
- Browser Back and canvas/layout fixes are deployed to Preview. No authenticated Android visual QA has been performed yet, so visual acceptance remains open.


## Stack Mode bottom dock overlap — 24 November 2026

- User clarified the remaining visual issue: the Hidden Sections bar and editor bottom toolbar overlap at the bottom edge of the screen.
- Targeted CSS correction positions the Hidden Sections dock above the selected-section contextual toolbar using its maximum viewport footprint, including Android safe-area spacing; the canvas reserves the combined space.
- Added a regression assertion for desktop and mobile offsets. This is not the previously reverted full flex-layout refactor.
- Keep Easy Editing and production untouched. Verify the automated build and inspect the deployed Preview on an actual Android viewport before calling the issue accepted.


## Stack Mode contextual panel scroll removal — 24 November 2026

- User asked to remove the separate independent scrolling window at the bottom of the website, identified as the dark contextual panel containing design cards and Move/Hide/Delete controls.
- Removed the contextual panel's own vertical scrolling and height cap; it now expands with its contents rather than behaving as a nested page scroller. The carousel manager nested inside that panel no longer creates a second vertical scroll area either.
- The design-card rail remains horizontally swipeable so users can browse variations. The live website canvas remains the primary vertical scrolling surface.
- This is a targeted CSS-only interaction correction. It does not remove the contextual panel or its controls, change section actions, alter Hidden Sections, or touch Easy Editing.
- Automated regression assertion added. Render Preview deploy and actual Android visual QA must be checked before acceptance. Production and main remain untouched.


## Stack Mode alignment audit — carousel manager contrast — 24 November 2026

- Audited the actual Stack Mode JSX and styles after the user requested a broader alignment review.
- Found a concrete cascade conflict: the broad contextual-panel descendant colour rule forced all manager descendants to inherit white text from the dark contextual panel. This overrode the manager's own dark text colour on white input/textarea surfaces and also overrode its intended button colours.
- Removed the blanket descendant colour rule. The carousel manager now uses its own component-level text, input, textarea and button colours, while the outer contextual panel retains its dark theme.
- Added a regression test to prevent the blanket descendant colour override from returning.
- Preserved the manager's structure, carousel picker, slide editor, upload controls, settings and section actions. No Easy Editing, template content, production, Supabase or database changes.
- Preview deploy and actual Android/desktop visual inspection remain required for final visual acceptance.


## Form insertion preview-first and explicit customizer — 24 November 2026

- Corrected the Stack Mode form workflow: after a gallery form is selected/replaced, the selection context closes and the user returns to the actual website canvas with the form visible in place. Form customization no longer opens automatically.
- When a user taps an existing universal form section, the contextual controls show a simple **Edit form** action rather than the full field editor.
- The advanced field editor opens only after that action. It is presented in a centered responsive dialog with a fixed header and a dedicated vertical scroll region, including mobile safe-area spacing and larger touch-friendly inputs.
- Done, Escape, Android/browser Back and backdrop tap close the customizer. Field edits continue to update the same form section's configuration; they do not insert another section.
- Added regression coverage for preview-first return, explicit edit activation, customizer alignment/scrolling and Back handling.
- Preview-only source changes. Easy Editing, public form submission/backend, Supabase, production and `main` remain untouched. Run the focused/full tests and build, then verify the Render Preview source commit before reporting deployment status. Authenticated Android visual QA remains required.


## Privacy and legal-readiness foundation — 24 November 2026

- Added `docs/DIMW-PRIVACY-DATA-PROTECTION-LEGAL-READINESS.md` as the India-first product and engineering specification for privacy across published sites, the Universal Form Library, and the Unified Responses Inbox.
- The specification covers transparent field/purpose notices, consent only where appropriate, separate optional marketing choice, purpose-based retention (no universal 180-day/one-year claim), erasure and backup lifecycle, visitor rights/grievances, vendor/processor disclosure, tenant isolation, children/high-risk collection gates, tracking inventory, legal-page drafts, breach response, and publish blockers.
- DPDP Act/Rules commencement is staggered. The specification records the Gazette tranches and requires current legal verification before release; scheduled provisions must not be represented as already operative. Rule 6 security-log retention is distinct from enquiry-content retention. Rule 7 breach workflow is prepared ahead of its scheduled commencement.
- Treat the document as product requirements, not legal advice or a compliance certificate. Policy drafts require truthful owner inputs and India-qualified legal review.
- Documentation-only checkpoint. No runtime code, database migration, Supabase project, Production, main, customer data, or public policy was changed. Keep public form submissions disabled until the secure structured submission and privacy pipeline is implemented and tested in Testing001.
- Next: translate the specification into versioned privacy configuration/schema and submission contracts; threat-model tenant boundaries and deletion; then prepare a reviewed Testing001-only migration. Do not apply anything to Production.


## Privacy backend architecture — 24 November 2026

- Added `docs/DIMW-PRIVACY-BACKEND-DATA-MODEL.md` after read-only inspection of Testing001 (`vctyqqzedytovfsayqae`).
- Verified current Site Studio public submissions are legacy-only: `site_enquiries` stores sender name/email/phone/message, and `public.submit_site_enquiry` accepts that legacy payload. The Universal Form renderer's structured submission envelope is not yet connected to a live public endpoint.
- Proposed an additive versioned privacy snapshot, structured submission/answer snapshots, purpose-specific consent evidence, purpose-based retention rules, privacy request queue and minimal audit events. The architecture keeps public visitor access submit-only and owner inbox access tenant-isolated.
- Existing legacy enquiry endpoint/table and rate limiting must remain intact. New universal forms remain non-functional for public submissions until the reviewed Testing001-only schema/RPC, RLS, grants, rate limiting, idempotency, retention and owner inbox are implemented and adversarially tested.
- Supabase inspection was read-only. No SQL writes, migration, schema changes, or data changes were made. No Production, main, or customer data touched.
- Supabase current platform change noted for future implementation: new public-schema tables are no longer automatically exposed through the Data API by default; still explicitly configure grants and RLS. Review all function EXECUTE ACLs and SECURITY DEFINER exposure.
- Next: implement versioned privacy/form contracts in application code, review the publication lifecycle integration, then prepare a migration using the project's established workflow. Do not apply to Production.


## Privacy contract and fail-closed form notice — 24 November 2026

- Added src/site-studio/forms/privacy-contract.js with v1 validation for owner-supplied responsible-entity identity/contact, HTTPS privacy policy, recipient categories, purpose definitions, field-to-purpose mapping, purpose-specific retention trigger/period, owner approval, adult-only audience declaration, and v1 high-risk-processing block.
- Added versioned notice snapshot generation from the exact active form fields, labels, required/optional state, mapped purpose, recipients, retention and privacy contacts.
- Added consent-choice validation. Consent is required only for a purpose the owner has configured as consent-based; a reviewed non-consent processing ground does not get an unnecessary checkbox. Optional marketing consent is separate and unchecked by default.
- Updated UniversalFormLibrarySection to display the generated notice when valid and block live submission if the notice is absent/invalid. When connected later, the submission envelope includes the notice version and purpose-specific consent choices. Both active package renderers pass document.privacyConfig to the shared Universal Form renderer.
- Added tests/site-studio/privacy-contract.test.js. Render Preview verification for code commit 53b8ef61208ff09efba4abd77b1dd08924719dd2 completed: 843 tests passed, 0 failed; Vite build passed; Render deployment LIVE at https://dimw-stack-preview-20261123-p0rm.onrender.com/studio. This is automated verification only; authenticated Android/desktop visual QA remains pending.
- Important: no owner privacy onboarding/settings UI, persistent privacy-config table, publish RPC gate, structured submission endpoint, or inbox is implemented yet. The current published document model does not yet persist privacyConfig, so existing published sites do not receive this notice automatically. The live form remains disabled without the approved config and secure callback.
- Legacy enquiry forms were intentionally left unchanged. No SQL write, migration, Supabase schema change, Production, main, or customer data touched.
- Next: run the focused/full Site Studio suite and Vite build in Preview; then design the additive privacy configuration persistence and publication transaction. Keep universal live submissions disabled until backend and owner inbox security tests pass.


### Privacy notice Preview deployment checkpoint — 24 November 2026

- Latest privacy notice implementation code commit: 53b8ef61208ff09efba4abd77b1dd08924719dd2.
- Render Preview deployment dep-dc2gc5c9v7es73b2o66g is LIVE. Automated result: 843 passed, 0 failed; Vite build completed successfully.
- Preview URL: https://dimw-stack-preview-20261123-p0rm.onrender.com/studio.
- This does not implement privacy-config persistence, owner onboarding, publication gating, the structured public submission endpoint, or the Unified Responses Inbox. Public universal form submissions remain disabled. No production database changes.


### Public structured-form callback plumbing — 24 November 2026

- Added an explicit `onSubmitUnifiedForm` callback path from the public-site renderer through both active Universal Business and LeadFlow template renderers into the shared Universal Form section.
- The public renderer now calls the planned `submit_site_form` RPC with the published slug and the complete structured submission envelope. Legacy `submit_site_enquiry` remains separate and unchanged.
- This is plumbing only, not a functional submission release: the `submit_site_form` database RPC, versioned privacy-config persistence/snapshot, owner onboarding UI, publish gate, and owner inbox are not implemented yet. Because the current published document still has no persisted approved `privacyConfig`, the live Universal Form correctly remains blocked rather than falsely reporting success.
- Read-only Testing001 audit confirmed the publication transaction creates immutable `site_versions` rows and updates `site_publications.version_id`; the public `get_published_site` function resolves that active version. Existing `site_enquiries` and `submit_site_enquiry` are legacy-only and must remain unchanged.
- Testing001 project status is ACTIVE_HEALTHY. Read-only inspection confirmed no structured submissions or privacy-config tables currently exist. No migration or SQL write was applied. Production and `main` remain untouched.
- Render auto-deployment was queued for callback plumbing commits; verify final source SHA, build/test output and LIVE status before treating the Preview update as deployed.
- Next: implement the additive Testing001 migration with owner-editable privacy settings, immutable per-version privacy snapshots, a database-enforced publication gate, a validated/rate-limited/idempotent public structured submission RPC, and owner-only inbox access. Then build onboarding and inbox UI against those contracts. Keep live Universal Forms fail-closed until the entire route passes end-to-end security tests.


## Universal Forms backend draft checkpoint — 24 November 2026

- Added an additive migration draft at `supabase/migrations/20261124060000_site_studio_unified_forms_privacy.sql`. It defines owner-editable draft privacy configuration storage, immutable per-published-version privacy snapshots, a database trigger that blocks publication of Universal Form sections without a valid matching approval, structured submission storage, rate limiting, idempotency, and owner-only inbox row access.
- The migration draft also adds `save_site_privacy_config` and `submit_site_form` RPCs and extends `get_published_site` with active-version privacy snapshots. The legacy `site_enquiries` table and `submit_site_enquiry` RPC are not altered.
- Public renderer now passes the returned per-form/version privacy snapshot map to the renderer. Universal Form notice resolution selects the exact `formId@formVersion` snapshot; missing or stale snapshots continue to fail closed.
- Added tests for exact versioned privacy snapshot resolution and legacy single-config compatibility.
- Important: the migration is source-only and has **not** been applied to Testing001. It still requires a complete SQL review, execution on Testing001, advisor checks, role-based/adversarial tests, and the owner privacy-settings/inbox UI. Retention anchors other than submission time are stored as pending; no retention automation or visitor-rights workflow is delivered yet.
- Latest source commits in this checkpoint: migration draft and backend wiring. Render Preview and test status must be verified separately. Production and `main` remain untouched.


## 24 November 2026 — Testing001 backend and owner workflows checkpoint

**Supersedes the earlier source-only migration status above.**

- Applied the additive Universal Forms privacy/submission migration to Testing001 only. Supabase migration history confirms versions `20261124055917` (`site_studio_unified_forms_privacy`) and `20261124055946` (`site_studio_unified_forms_privacy_indexes`). Repository migration filenames now match those applied versions.
- Added owner Privacy & Forms setup in Site Studio Preview. Owners can enter their verified business/contact details, privacy policy and rights route, recipients, purpose, processing ground, retention, adult-only audience and review confirmation. It saves through the owner-authorised `save_site_privacy_config` RPC. The UI does not determine legal grounds or claim legal compliance.
- Added the structured Universal Form Responses section to the existing owner inbox. It loads owner-scoped structured answers, supports search/status filtering, and allows status-only mark-read/archive/restore actions. Legacy enquiries remain in their original table and are shown separately; no legacy endpoint/table changes.
- Public renderer now receives the active published privacy snapshot map and resolves the exact `formId@formVersion`. Publishing is blocked by a database trigger when any Universal Form lacks a valid saved owner-approved config. A published version receives an immutable snapshot.
- Testing001 verification: valid privacy config passed; invalid field mapping rejected; publish gate rejected a form without approval; temporary transaction test exercised snapshot creation, structured submission commit, server-derived inbox summary, duplicate idempotency retry, and missing-consent rejection. The test transaction rolled back; zero test configs, snapshots or submissions remain.
- Access checks: anon can execute only the public submit RPC; anon cannot save privacy config or read submissions. Authenticated role can read inbox rows and update `status`, but cannot update answer contents. Supabase advisor review found no remaining unindexed foreign keys for the new tables. Reported SECURITY DEFINER warnings concern existing unrelated public functions; the new public wrappers are SECURITY INVOKER.
- Latest verified Render Preview build on commit `244725ae83aaab9c1342eb0ae171177df0d73d28`: 845 tests passed, 0 failed; Vite build succeeded. Subsequent small source/migration-filename changes still require the latest deploy check.
- Important remaining gaps: no browser-based visitor-to-inbox acceptance test yet; existing published sites need owner setup and republish to receive snapshots; legacy enquiry forms still need privacy notices; retention deletion automation, visitor rights/grievance queue, consent withdrawal and deletion workflow are not implemented. Non-submission retention anchors are recorded as pending and do not get an automatic expiry.
- Testing001 only was changed. Production Supabase was not touched. `main` was restored and verified at its prior head `249d69cbd0975f62a030a976336810ec927ff7ee`; all ongoing code remains on the work branch.


## Final ACL hardening update — 24 November 2026

- Applied Testing001 migration `20261124061010_site_studio_universal_forms_privacy_acl` and aligned its repository filename with Supabase migration history.
- Revoked direct `service_role` table access to the new privacy draft, published privacy snapshot, structured submissions and private rate-limit tables. Internal owner-save/public-submit SECURITY DEFINER functions remain the only write boundary; public RPC wrappers remain SECURITY INVOKER.
- Rechecked effective privileges: `service_role` cannot directly read submissions or update/delete snapshots; `anon` cannot read submissions; authenticated owners can update only submission `status`, not answer contents.
- Re-ran Supabase advisors. No unindexed foreign keys remain on the new tables. The remaining three unindexed-FK findings and five exposed SECURITY DEFINER warnings are on unrelated pre-existing Company-001 objects; the new public RPC wrappers are not among those warnings. The private rate-limit table intentionally has no direct RLS policy and no role grants.
- `main` remains at `249d69cbd0975f62a030a976336810ec927ff7ee`; Production Supabase remains untouched.


## Privacy completion work — existing-site republish checkpoint — 24 November 2026

- Added an explicit **Republish with saved privacy notice** action to Privacy & Forms for owners opening an already-published site. The action is available only after the selected form's privacy configuration has been saved and is unchanged in the current form session.
- Existing-site open, preview and route-restore flows now retain the site's publication status so the republish action is available when returning to Privacy & Forms.
- Republish invokes the existing revision-aware `publish_site_version` RPC. The database publish gate still validates every active Universal Form and the after-insert trigger creates immutable privacy snapshots for the new version; missing configurations remain fail-closed.
- Publish-gate errors are now surfaced in the Privacy & Forms screen instead of being hidden in the workspace-level error state.
- Source commits: `84faad3a23ba7b721da3e7e86574df45029b0335`, `60939821d0cea15bbd1fb64904bc4e1130a9f0a8`, and `eb253880ff3ca5c0740caa23c43d0dba00083619`.
- **Verification pending:** Render deployment for these changes is queued/building. No owner account was used to republish a real customer site, and no browser visitor-to-inbox acceptance test has been performed. This UI change is not yet marked accepted.
- Still outstanding: automated retention expiry/deletion; operational rights/grievance request queue and consent-withdrawal recording; legacy enquiry privacy notices/snapshots; end-to-end browser acceptance. Testing001 only remains the permitted backend target; Production and `main` are not to be changed.


## Privacy setup UX — compact owner flow (24 November 2026)

- Reworked Privacy & Forms into a compact, mobile-first setup with three short groups and a final owner check.
- Form field-to-purpose mapping remains automatic; the field list is available on demand instead of occupying the main screen.
- All existing privacy-contract validation and the fail-closed publishing gate remain in place. Required owner-supplied legal/business details have not been removed or guessed.
- Existing save, external publish-error display, and republish action are preserved. No backend, Supabase, RLS, Production, or main-branch changes.
- Automated verification, Preview deployment, and signed-in Android/desktop acceptance remain pending.


## Privacy setup UX — verification result (24 November 2026)

- Compact Privacy & Forms setup deployed to Render Preview: https://dimw-stack-preview-20261123-p0rm.onrender.com/studio (service `srv-dc26f8ou01pc73d8hn00`), latest deployment reached LIVE.
- Build evidence: 845 Site Studio tests passed, 0 failed; Vite production build completed.
- Changes remain on `work/dimw-universal-business-template-20261123`. Main remains `249d69cbd0975f62a030a976336810ec927ff7ee`; no merge, production deploy, or Supabase change.
- Signed-in Android/desktop visual QA and real owner save/republish acceptance are not yet complete.


## New roadmap and initial audit — 24 November 2026

**User direction:** Start the next workstream as soon as practical, keep it simple, and avoid unnecessary scope. Workstream 1 (Universal Forms & Privacy) is skipped for now; do not continue or expand it unless the user explicitly reopens it. Priority order is (1) Razorpay Billing, (2) BHAVISHYA DASHBOARD minimal foundation, then (3) add support/management modules individually when requested.

### Repository and Preview state verified

- Repository: bhavishyacodz/bringmyweb (private).
- Active branch: work/dimw-universal-business-template-20261123.
- Branch head at this audit: 03c2d13cfdb2f911f542d620c36abea6688a9b10 — “Record privacy setup preview verification”.
- Render Preview service: dimw-stack-preview-20261123-p0rm (srv-dc26f8ou01pc73d8hn00), branch above, auto-deploy on commits, latest deployment dep-dc2j490s92vc73fsgrf0 is LIVE at https://dimw-stack-preview-20261123-p0rm.onrender.com/studio on the same commit.
- Latest recorded release verification: 845 Site Studio tests passed, 0 failed; Vite production build succeeded. Signed-in Android/desktop visual QA and real owner save/republish acceptance remain pending.
- main remains at 249d69cbd0975f62a030a976336810ec927ff7ee. No merge or Production deployment was made during this audit.

### Billing audit findings

- A recursive source-tree inspection found no Razorpay integration, DIMW subscription module, or DIMW billing UI on the active branch. Existing payment-evidence functions and Company-001 finance/ledger migrations belong to older product workflows; do not reuse them as DIMW subscription billing without a separate architecture review.
- Existing Site Studio auth is already implemented through the shared Supabase client and current /login, /signup, /forgot-password, /reset-password, and /studio routes. It is a customer workspace flow, not an owner-only BHAVISHYA identity boundary.
- Existing Site Studio publication and site-version lifecycle are present and should be inspected before introducing a minimal per-site entitlement gate. Do not create tables or migrations until the design is reviewed and Testing001-only scope is explicit.
- The repository uses @supabase/supabase-js 2.57.0. The browser config exposes only VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY; no server-side Razorpay secret configuration is present in the checked-in example.

### Safe next implementation steps

1. Inspect the existing site ownership/publication schema and relevant RPCs read-only; map exactly where a site first becomes public and how its owner/site IDs are derived.
2. Verify Razorpay Subscriptions/trial/mandate capabilities and current merchant eligibility with the authorized adult account holder before choosing the gateway flow. Do not ask for or commit secret keys in chat or source.
3. Prepare a compact billing contract and server-side flow for review: one subscription per published website, 24-hour trial from first publish, ₹300/month, 3-day grace, pause/restore, cancellation and the agreed first-payment refund rule. Explicitly model tax and payment authorization disclosures as unresolved until the merchant/accountant confirms them.
4. Only after the contract is reviewed, implement against Razorpay Test Mode and Testing001. Verify signatures, webhook authenticity/idempotency, owner isolation and publication gating. Never collect live money or deploy to Production in this phase.
5. After billing preview verification, create BHAVISHYA DASHBOARD as a separate, minimal owner-only app. Do not reuse customer signup or rely on an obscure URL as access control. Keep future modules out of the foundation.

### Scope boundaries

- No Universal Forms & Privacy follow-up in this roadmap unless explicitly requested.
- No Production Supabase, RLS, migration, Storage, Auth, customer-data or live billing changes.
- No merge to main, Production deployment, GitHub Actions or CircleCI.
- Preserve Stack Mode, Easy Editing, existing templates, customer auth, and legacy enquiry/payment-evidence workflows.
- Keep implementation small; update this continuity file and DOCUMENTATION.md after meaningful work.


### Billing integration map — read-only source audit (24 November 2026)

- Site identity is `public.site_projects.id`; ownership is `site_projects.owner_user_id` (auth user UUID). Each site has one `site_drafts` row (`project_id` is unique), immutable `site_versions`, and one current `site_publications` row (`project_id` is the primary key).
- The current publish RPC is `publish_site_version(p_site_draft_id, p_expected_revision)`. Its internal transaction inserts a new immutable version and upserts the publication row. On republish, the upsert sets `published_at = now()` again. Therefore `site_publications.published_at` is **not** a reliable first-publication timestamp for the 24-hour trial. Billing must record an immutable per-site trial start/first-published timestamp once, not restart the trial on republish.
- The public site resolver `get_published_site(p_slug)` returns a site only while the publication is marked published and the project status is published. This is the current public access boundary to review when adding billing pause/restore; preserve the existing owner publication workflow and version history.
- The current owner RLS model scopes site projects, drafts, versions and publications by `auth.uid() = owner_user_id`. New billing rows must preserve this tenant boundary, with all gateway verification and entitlement transitions enforced server-side.
- These are source-level findings only. No database query, migration, schema write, RLS change, or customer data access was performed for this audit.


## Razorpay Billing — implementation checkpoint (24 November 2026)

**Active branch:** `work/dimw-universal-business-template-20261123`

**Testing001 only:** project `vctyqqzedytovfsayqae` (ACTIVE_HEALTHY). Production Supabase and `main` were not accessed or changed.

### Implemented
- Applied migration `20261124091448_site_studio_billing_trial_foundation` to Testing001 and committed the exact source as `supabase/migrations/20261124091448_site_studio_billing_trial_foundation.sql`.
- Added `public.site_billing_accounts`, one row per website. Owner is derived from the existing site project/publication records; customer access is read-only and owner-scoped through RLS and `get_site_billing_status(p_project_id)`.
- A new first publication INSERT creates an immutable trial record with `first_published_at` and exactly 24 hours of trial time. A republish UPDATE does not create or reset a trial.
- The 22 existing publication records were marked `legacy_review` with no guessed first-publication date and no trial timestamps. This avoids silently granting or restarting trials based on mutable `published_at`.
- The account stores the agreed ₹300/month base price as 30000 minor units, INR and pricing version `dimw-monthly-300-v1`. Tax treatment is explicitly `unconfirmed`.

### Verification
- Testing001 migration history confirms `20261124091448` is applied.
- Read-only summary: 22 existing rows are `legacy_review`; zero existing sites were assigned a fabricated trial timestamp.
- A transaction-only test inserted a temporary test project, version and publication, verified the 24-hour trial record, updated the publication timestamp to simulate republish, verified the original trial timestamp remained unchanged, and verified trial timestamp edits are rejected. The transaction was rolled back; no test site data remains.
- Supabase security advisor findings remain the pre-existing unrelated findings: seven RLS-without-policy informational notices on existing demo/private tables, five existing SECURITY DEFINER warnings on legacy public functions, and leaked-password protection disabled. No new billing-specific security finding was reported.
- Performance advisor has no new unindexed foreign-key finding. The new owner index is naturally reported as unused immediately after creation.
- Public resolver and publish/unpublish RPCs have not been modified. Billing does not yet pause or restore public sites.

### Not yet implemented / blocked
- No Razorpay plan/subscription API calls, checkout UI, webhook endpoint, payment-history UI, cancellation API, grace-period scheduler or public access gate exists yet.
- Merchant subscription eligibility and Test Mode credentials must be handled by the authorized adult account holder. Never place keys in chat or source.
- Tax treatment and the exact authorization disclosure remain unresolved; checkout stays disabled until approved.
- Existing-site grandfathering/activation policy must be decided before enabling any public access gate.
- Next implementation stage: owner-isolation and privilege tests, then server-side Test Mode subscription creation and webhook verification/idempotency. Preview-only, Testing001-only, no live charges.


## Razorpay Billing — latest verified checkpoint (24 November 2026)

- Continue on `work/dimw-universal-business-template-20261123`; do not merge to `main`.
- Testing001 migrations applied: `20261124091448_site_studio_billing_trial_foundation` and `20261124091631_site_studio_billing_owner_list_rpc`.
- Per-site 24-hour trial is anchored to first publication insert and immutable. Existing published sites are `legacy_review`; no historic trial dates were guessed. Billing reads are owner-scoped; customer direct writes are denied.
- Read-only Billing page is in Site Studio. Checkout and recurring payments remain disabled; tax treatment is unconfirmed; public-site access is not gated.
- Render Preview: **LIVE** at https://dimw-stack-preview-20261123-p0rm.onrender.com/studio, commit `aa09e30bffea8dddb7b90b79d6a2cc9afd88a589`. Release checks: **848 passed, 0 failed**; Vite production build succeeded.
- Remaining before any payment activation: authenticated browser/mobile QA; accountant/merchant-approved tax and customer-facing terms; authorized adult account holder's merchant eligibility/KYC; Test Mode subscription and webhook implementation with signature verification, raw-body HMAC, idempotency and event-order handling; reminder/grace/cancel/refund tests; separate explicit review before any public access gating.
- Never place Razorpay secrets in chat or source. No Production Supabase, Production data, Production deployment, or `main` changes were made.


## Razorpay webhook intake — latest verified checkpoint (24 November 2026)

- Work branch remains `work/dimw-universal-business-template-20261123`; do not merge to `main`.
- Testing001 migrations applied: `20261124092716_site_billing_razorpay_webhook_ledger`, `20261124093121_process_razorpay_webhook_events`, and idempotent follow-up `20261124093248_process_razorpay_webhook_events`.
- Private webhook ledger is RLS-enabled, inaccessible directly to browser roles and service_role, and stores only event metadata plus exact-body SHA-256 digest. No raw webhook payload is retained.
- Testing001 Edge Function `razorpay-webhook` version 2 is deployed. JWT verification is disabled only because the handler validates Razorpay HMAC over exact raw bytes. It remains Test Mode only and fails closed unless explicit test-mode environment variables are configured; no secrets were added.
- Processor applies timestamp/priority ordering and the 3-day grace policy; it handles authorization, activation/charge, pending/failed/halted, pause/resume, cancellation and completion. Stale and post-terminal events are ignored. It does not gate public websites.
- Transactional checks verified event idempotency/collision handling and the billing-state sequence, including preserving the original grace deadline; all temporary rows were rolled back.
- Render Preview is **LIVE** at https://dimw-stack-preview-20261123-p0rm.onrender.com/studio, commit `aac5f07954c957a08678012da54af04f5944a283`; release checks: **857 passed, 0 failed**; Vite build succeeded.
- No subscription-creation endpoint, checkout, live charge, or public access gate exists yet. Next engineering stage is a server-side subscription-intent endpoint that refuses while tax treatment or customer terms remain unconfirmed, followed by Test Mode end-to-end authorization testing. The authorized adult account holder handles merchant eligibility/KYC and approved tax/customer terms.
- Never place payment credentials in chat or source. Production Supabase, Production data and Production deployment remain untouched.

## Billing lifecycle and subscription preflight — latest checkpoint (24 November 2026)

- Work branch remains `work/dimw-universal-business-template-20261123`; do not merge to `main`.
- Testing001 migration `20261124094000_expire_site_billing_grace_periods` is applied. Service_role-only RPC `expire_site_billing_grace_periods(p_now)` moves only expired `grace` rows to `paused`; it never unpublishes websites or edits/deletes content.
- Transaction test verified no early expiry, pause exactly at the three-day deadline, and no publication-table changes; the temporary fixture was rolled back. anon/authenticated execution is denied; service_role execution is allowed.
- The expiry RPC is **not scheduled**. pg_cron/pg_net are not enabled in Testing001, so no automatic grace-expiry claim is valid yet.
- Testing001 Edge Function `billing-subscription-preflight` version 2 is deployed with JWT verification enabled. It verifies the caller, active account, exact project owner and owner billing row, then returns readiness blockers.
- Preflight is strictly read-only: no Razorpay API call, customer/subscription creation, agreement write, or payment. `canStartCheckout` is always false until durable customer-agreement recording is implemented. Tax treatment, approved customer terms, explicit checkout enablement and Test Mode configuration remain required.
- Latest Render Preview is **LIVE** at https://dimw-stack-preview-20261123-p0rm.onrender.com/studio, commit `3f84b50f8cbefd4c1440d5cece4fbc05e20f6a79`; release checks: **862 passed, 0 failed**; Vite build succeeded.
- Next: versioned customer agreement/acceptance storage and owner-facing terms after adult account-holder and professional approval of tax treatment and exact terms; then Test Mode subscription creation with business-level idempotency. Merchant eligibility/KYC/account setup remains with the authorized adult account holder. No credentials in chat or source.
- Production Supabase, Production data, Production deployment and `main` remain untouched.


## Grace-period scheduler — Testing001 checkpoint (24 November 2026)

- Added and applied migration `20261124095000_schedule_site_billing_grace_expiry` on Testing001 only. It enables `pg_cron` and installs one active job named `dimw-expire-site-billing-grace-periods` on the five-minute schedule (`*/5 * * * *`).
- The job runs only `public.expire_site_billing_grace_periods()`, the existing service_role-only, narrowly scoped transition. It changes expired `grace` billing rows to `paused`; it does not unpublish sites or alter publication/content records.
- Verification confirmed `pg_cron` installed, exactly one matching job, active=true, and the expected schedule/command. The first run had not yet appeared in `cron.job_run_details` at verification time; verify a successful run before claiming execution success.
- Production Supabase remains untouched; no merge to `main`. Checkout and real payment collection remain disabled.


### Grace-expiry scheduler — first execution verified (24 November 2026)

- Follow-up read-only verification of Testing001 `cron.job_run_details` confirms two successful executions for job `dimw-expire-site-billing-grace-periods`: 2026-11-24 09:50:00 UTC and 09:55:00 UTC.
- Both runs returned `0 rows` with status `succeeded`. This confirms the scheduled RPC executes successfully; it does not prove an expired billing row was transitioned, because no eligible grace rows were present at either run.
- The job remains active on `*/5 * * * *`. It calls only `public.expire_site_billing_grace_periods()` and does not unpublish sites or change publication/content records.
- Render Preview deployment for the documentation checkpoint is LIVE: commit `56fd6fe0a293929eb45d7f3c7205eafcf9091805`, deployment `dep-dc2lqqan7ras738e9g5g`, at https://dimw-stack-preview-20261123-p0rm.onrender.com/studio.
- Testing001 only; Production Supabase and `main` remain untouched. Checkout and real payment collection remain disabled.


## Billing reliability audit — Preview and Testing001 (24 November 2026)

- Render deployment for continuity commit `2fc45ade27fd1a56b564efc6253e07e70a265fce` is confirmed **LIVE** (deployment `dep-dc2lv4dafris73dr9rs0`). Render build logs confirm the prebuild release checks and `node --test tests/site-studio/*.test.js` completed successfully before deployment.
- The deployed test output explicitly includes passing checks for the immutable first-publish trial, owner-derived read-only billing status, checkout-disabled Billing UI, service_role-only grace expiry, owner-verified billing preflight, and fail-closed preflight conditions. Razorpay HMAC exact-byte verification and malformed/missing-secret rejection also passed.
- Read-only Testing001 aggregate: 22 billing accounts remain `legacy_review`; one account is `trialing`. No rows were changed by this audit.
- Read-only Testing001 webhook ledger aggregate: **zero webhook events recorded**. Therefore the webhook code and automated tests are present, but no actual signed Razorpay Test Mode delivery has yet been verified end-to-end in this project. Do not claim live gateway round-trip validation.
- The Testing001 grace-expiry cron job remains active at `*/5 * * * *`. Four recorded runs have status `succeeded`; latest observed run was 2026-11-24 10:05:00 UTC. No eligible grace rows were found in those executions, so automatic execution is verified but an actual grace-to-paused row transition by the scheduler is not yet observed.
- Next safe validation: complete authenticated Preview owner/browser QA and, only when Test Mode credentials are configured by the authorized account holder, send a genuine Razorpay Test Mode webhook and verify the ledger/processor response. Keep checkout disabled until durable customer-agreement recording and reviewed tax/customer terms are completed.
- Testing001 and Render Preview only. Production Supabase, production deployment and `main` remain untouched; no live payments or public-site billing gate are enabled.


### Transactional billing lifecycle verification — Testing001 (24 November 2026)

- Executed two isolated SQL lifecycle checks against Testing001 using existing unlinked `trialing` fixtures. Each check ran inside an explicit transaction and ended with `ROLLBACK`; no lasting billing-account or webhook-ledger changes were intended.
- First sequence passed: `subscription.authenticated` → `authorized`; `subscription.activated` → `active`; `payment.failed` → `grace` with the expected three-day grace deadline; `subscription.charged` → `active` and clears the grace deadline; `subscription.cancelled` → `cancelled`; a later charge after cancellation is ignored and leaves the account cancelled.
- Second sequence passed: a newer activation is processed, an older payment-failure event is ignored as stale, and reprocessing the already-processed activation is idempotent without moving the account event cursor.
- Post-rollback read-only check confirmed **zero** audit webhook rows remain in the ledger. Current account aggregate is 22 `legacy_review` and 2 `trialing`; no account remains linked to the synthetic test subscription IDs.
- This validates database processor transitions and ordering with synthetic Testing001 fixtures. It does **not** validate an actual Razorpay-signed Test Mode webhook delivery, customer subscription creation, or payment collection.
- Production remains untouched; no merge to `main`; checkout stays disabled.


### Billing database access-control audit — Testing001 (24 November 2026)

- Read-only privilege inspection confirms `get_my_site_billing_statuses()` is executable by `authenticated`, while webhook record/process and grace-expiry RPCs are executable only by `service_role` (plus the database owner role `postgres`). No public/anon/authenticated execute grants appeared for those service-only RPCs.
- `site_billing_accounts` has RLS enabled with a single authenticated SELECT policy requiring `auth.uid() = owner_user_id`; no browser write policy was found.
- `private.razorpay_webhook_events` has RLS enabled and no client-facing policies, so browser roles have no policy path to read or write the event ledger.
- This was a metadata/privilege audit in Testing001, not a multi-user signed-in browser session test. Owner-specific browser E2E remains outstanding.
- Latest documentation commit `c73cabde4666eb47cea85e252114b49fe8071b73` deployed LIVE to Render Preview (deployment `dep-dc2m60kfvijc73apvpg0`).
- Production Supabase and `main` remain untouched; checkout remains disabled.


### Billing owner-path source and database QA — Testing001 / Preview (24 November 2026)

- Read-only source audit confirms the My Sites query scopes `site_projects` by the signed-in `user.id`; draft lookups also include the same owner ID. The Billing page renders only the current user's loaded `sites` and joins returned billing statuses by each site ID.
- The Billing UI calls `get_my_site_billing_statuses()` without accepting a caller-supplied user ID. Testing001 function-definition inspection confirms it filters rows with `owner_user_id = (select auth.uid())`; it is SECURITY INVOKER, executable by `authenticated`, not executable by `anon`. `site_billing_accounts` RLS is enabled and its only policy is authenticated SELECT with `auth.uid() = owner_user_id`; no browser write policy is present.
- Read-only inspection of the subscription preflight confirms it validates the bearer token with `auth.getUser`, checks active account status, verifies `site_projects.owner_user_id` against the verified user, and filters the billing row by both project and owner. It remains fail-closed and always reports checkout disabled until agreement recording is implemented.
- Supabase security advisor returned no billing-table or billing-RPC finding. It did report existing INFO/WARN findings on unrelated private rate-limit/ledger tables, legacy public SECURITY DEFINER RPCs, and leaked-password protection; these were not changed because this QA pass is scoped to Billing and no unrelated permission changes are authorized. Performance advisor findings were also unrelated to Billing.
- **Not yet completed:** a genuine signed-in owner browser session and cross-account negative test. This environment does not provide a safe authenticated customer browser session, so no such E2E result is claimed. No credentials or session tokens were requested or exposed.
- Latest Render Preview deployment for docs commit `bd87de99e4d4a161666155f3dec0e9fc6d2bd30a` is LIVE (deployment `dep-dc2m6l525b3s738v1uug`).
- Testing001 and Preview only; Production and `main` remain untouched. Checkout remains disabled; no real payments or customer subscriptions were initiated.


### Billing agreement audit foundation — Testing001 / Preview (24 November 2026)

- Added private.site_billing_agreements as an append-only audit ledger for future approved customer terms acceptance. It records only website/owner identifiers, terms version and SHA-256 digest, pricing version, fixed ₹300 INR amount, confirmed tax treatment, an adult-authorized-business-representative attestation flag, and server-generated acceptance time. It deliberately stores no IP address, payment credentials, raw request body, or unnecessary personal details.
- Added service-role-only record_site_billing_agreement RPC. It checks the supplied owner against site_projects.owner_user_id, verifies the current billing account belongs to that owner, rejects ineligible/linked subscriptions and unconfirmed tax treatment, requires the adult-authorized-representative confirmation flag, and uses a unique terms-version/hash key for idempotency. It is SECURITY DEFINER with an empty search path; anon/authenticated cannot execute it.
- Added a separate immutable-record trigger migration. UPDATE and DELETE are rejected; browser roles and even service_role have no direct table privileges or policies. The intended future writer is a narrowly scoped authenticated Edge Function after it independently verifies the signed-in owner, adult representative authority, and approved terms. The RPC's boolean attestation is not itself identity or age verification.
- Both migrations were applied only to Testing001 (vctyqqzedytovfsayqae). Read-only metadata verification confirms RLS enabled, zero policies, no SELECT grants for anon/authenticated/service_role, no anon/authenticated RPC execute, and service_role-only RPC execute. A negative transactional call with missing IDs and false representative confirmation was rejected; the audit table remains empty (0 rows).
- Added tests/site-studio/billing-agreement-audit.test.js for static regression coverage. Render Preview test build completed with 865 passed, 0 failed; the new billing agreement audit test was observed passing. The corresponding deployment reached LIVE.
- Not implemented by design: no agreement acceptance UI, no terms text or terms hash approval, no age/authority verification workflow, no acceptance Edge Function, no customer subscription creation, and no checkout. No legal agreement should be accepted by a minor; an adult authorized business representative and appropriate legal/tax review are required before any real agreement or paid activation. The existing preflight remains blocked and checkout remains disabled.
- No production Supabase, production data, main, live payments, or public-site availability logic was changed.


### Billing agreement foundation verification update — 24 November 2026

- Render Preview build for the agreement-audit test commit completed with **865 tests passed, 0 failed**; the new billing agreement audit test was observed passing in build logs. The corresponding Render deployment reached LIVE, and Vite production build completed as part of that successful deployment.
- The Supabase Security Advisor now reports the new private.site_billing_agreements table under the expected INFO-level “RLS enabled, no policy” notice. This is intentional: it is a private append-only audit table with zero browser policies and no direct role grants. Existing unrelated warnings remain on legacy SECURITY DEFINER RPCs and leaked-password protection; they were not changed in this scoped task.
- The latest documentation-only Render deployment is being checked separately; do not confuse the successful code/test deployment with the current documentation deployment status.

## Billing migration-history reconciliation — completed 24 November 2026

A read-only comparison of Testing001 migration history (`vctyqqzedytovfsayqae`) identified four local filename timestamp mismatches. The local migration files were renamed to the exact already-applied Testing001 versions; **SQL contents were preserved byte-for-byte** and only filenames plus two static test path references changed.

| Migration | Final local filename version | Testing001 recorded version |
|---|---:|---:|
| `expire_site_billing_grace_periods` | `20261124093931` | `20261124093931` |
| `schedule_site_billing_grace_expiry` | `20261124094756` | `20261124094756` |
| `site_billing_agreement_audit_foundation` | `20261124102548` | `20261124102548` |
| `site_billing_agreement_immutable` | `20261124102615` | `20261124102615` |

Updated regression test references:
- `tests/site-studio/billing-grace-expiry.test.js`
- `tests/site-studio/billing-agreement-audit.test.js`

The superseded timestamp filenames were removed after each replacement file was fetched and compared for exact content equality. No remote migration history was edited, no migration was applied or re-applied, and no schema/data operation was performed. This is a local migration filename reconciliation only.

**Verification completed on Render Preview:**
- Testing001 migration history was re-read after the rename. All four local migration versions now exactly match the already-applied remote versions and names.
- Both affected Billing regression test files now point to the matching migration filenames.
- The full Preview prebuild passed: **865 tests passed, 0 failed**.
- Vite production build passed: `vite v6.4.5`, completed in **4.15s**.
- Final verified code/test deployment: `dep-dc2mieriu1ls73f47fm0`, commit `a984714b8c9568a6765543909ccc6ff0f9755c3c`, status LIVE.
- An intermediate documentation commit initially failed one test because the immutable migration test still referenced the old filename; that reference was corrected, and the final full build above passed.
- No remote migration history was edited, no migration was applied/re-applied, and no Testing001 schema or customer data was changed.

No `supabase db push` or migration-up command was run. Production Supabase and `main` remain untouched.

### Billing migration drift regression guard — 24 November 2026

- Added `tests/site-studio/billing-migration-history.test.js` to protect the exact nine Billing migration filenames already recorded in Testing001, reject the four superseded timestamp filenames, and ensure the grace-expiry and agreement tests reference the canonical files.
- Render Preview full prebuild: **868 passed, 0 failed** (the three new migration-history guard tests all passed).
- Vite production build: **passed**, completed in **3.62s**.
- Render Preview deployment: `dep-dc2mjhjifros73cn77ig`, commit `b26b9291d6f85d3e4a086bd9feca72e2b1e6f98f`, **LIVE**.
- Testing001 was only queried for migration-history verification; no database migration was applied, no schema/data was changed, and the remote migration ledger was not edited.
- Production Supabase and `main` remain untouched. Checkout remains disabled.

### Billing preflight hard-blocker verification — 24 November 2026

- Strengthened `supabase/functions/billing-subscription-preflight/index.ts` so a terms version alone is insufficient: the configured terms must also include a syntactically valid 64-character SHA-256 value.
- Added permanent blockers that configuration flags or hashes cannot clear: `customer_terms_document_review_not_verified`, `tax_approval_not_verified`, and `adult_authorized_representative_verification_not_implemented`. The existing `customer_agreement_recording_not_implemented` blocker remains. `canStartCheckout` remains hard-coded to `false`.
- Updated `tests/site-studio/billing-subscription-preflight.test.js` to assert these non-bypassable blockers.
- Deployed the updated Edge Function to **Testing001 only**: `billing-subscription-preflight` version **3**, status ACTIVE, `verify_jwt=true`. Its deployed source digest is `b1e5563b18aafa83b6edbfc5bf3c9ececae547d58d0fb142a96225d9e9728625`.
- Render Preview deployment `dep-dc2mkep5vhsc738benf0`, commit `a39413d7b4f54a9f88271b268bb7e26155c34717`, reached LIVE. Full prebuild: **868 passed, 0 failed**; Vite production build completed in **3.47s**.
- This was static regression coverage plus deployment metadata verification, not an authenticated owner browser E2E test. No customer credentials or session tokens were used. No Razorpay gateway call, subscription creation, agreement acceptance, or payment occurred.
- Production Supabase and `main` remain untouched; checkout remains disabled.

### Razorpay webhook reliability — Phase 1 checkpoint — 24 November 2026

- Reviewed the private webhook event ledger, event-recording RPC, ordered subscription processor, Razorpay signature/envelope parser, Edge Function and existing regression tests.
- Hardened `supabase/functions/razorpay-webhook/index.ts`: the handler now acknowledges only terminal `processed` or `ignored` states. An unexpected/incomplete processing state returns HTTP 503 so the provider can retry rather than treating unfinished work as successful.
- Added bounded, allowlisted database error-code diagnostics for ledger and processor failures. Raw payloads, signatures, database error messages/details and payment content are not logged.
- Extended `tests/site-studio/razorpay-webhook.test.js` to guard the retry acknowledgement rule and safe diagnostic behavior.
- Testing001 Edge Function deployment: `razorpay-webhook` version **3**, status **ACTIVE**, `verify_jwt=false`, source digest `7b6b845cb98c448eb74218785d9f59651113902a19dd39e840dbe76848e8e8fa`. An initial packaging attempt omitted the shared helper at its correct sibling path and failed before deployment; the corrected package deployed successfully.
- Render Preview final test/code deployment: `dep-dc2mnoqvcj2c73ff7mp0`, commit `3c94765ba77fa77b92556750058cc0db8656387b`, status **LIVE**. Full Preview prebuild passed, Razorpay HMAC tests passed, and Vite production build completed in **3.43s**. An intermediate test-only build failed because a diagnostic assertion also matched the parser's controlled validation error; the assertion was narrowed to actual console logging and the final build passed.
- Read-only Testing001 ledger check found **zero webhook event rows** before this change. No synthetic or genuine webhook event was inserted, no Billing migration or database schema/data was changed, and no live Razorpay delivery, subscription creation, agreement acceptance or payment was attempted.
- Checkout remains disabled. The endpoint remains Test Mode-only. No production Supabase, production data, `main`, public-site availability behavior or merchant account was changed.
- This checkpoint is code-level regression coverage plus Testing001 function deployment metadata; it is **not** a transaction-level database concurrency test or genuine Razorpay Test Mode delivery test.

**Next Phase 1 tasks:** add transaction-safe Testing001 database tests for duplicate event IDs, transient processing rollback/retry, concurrent events for one subscription, stale/out-of-order delivery, and terminal subscription protection. Then prepare a Test Mode delivery checklist for an adult authorized merchant representative. Do not initiate genuine gateway delivery until that adult account holder has completed the required Test Mode setup and approval; do not enable checkout.

### Razorpay webhook Phase 1 — follow-up verification — 24 November 2026

- Added static regression checks that the SQL processor locks the event row with `FOR UPDATE` and returns the existing terminal processing result on replay.
- Ran a Testing001-only synthetic transaction: first event insert returned `inserted=true, duplicate=false`; replay returned `inserted=false, duplicate=true`; processing an intentionally unlinked synthetic subscription returned `ignored / subscription_not_linked`; repeating the processor call returned the same ignored result.
- In a separate rollback-only synthetic transaction, reusing the same provider event ID with a different payload hash was rejected as an event-ID collision. Both transactions were explicitly rolled back. A follow-up read confirmed **zero rows** remained for the synthetic event ID.
- Final Render Preview code/test deployment: `dep-dc2mopoae00c73duaq60`, commit `5026605ba0dba9da20362065e28b5543b7d39af7`, status **LIVE**. The processor idempotency regression test passed; Vite production build completed in **4.32s**.
- Two intermediate test-only builds failed because of test assertion mistakes (one over-broad diagnostic assertion and one over-escaped SQL regex). Both assertions were corrected; the final build passed. No production or Testing001 schema/data changes were made by those builds.
- The SQL tests were synthetic and rollback-only. They do not yet prove concurrent delivery behavior, stale/out-of-order behavior against a linked billing account, or retry after an injected database outage. No genuine Razorpay delivery or payment was performed.

The next work remains transaction/concurrency coverage for linked subscription fixtures, plus a safe Test Mode delivery checklist for an adult authorized merchant representative. Keep checkout disabled and do not enable live billing.

- Testing001 aggregate-only check found **24 Billing accounts and 0 linked Razorpay subscriptions**. No owner or customer rows were inspected. Because no disposable linked-subscription fixture exists, do not repurpose any of the existing 24 accounts for stale-order, terminal-state, or concurrency tests. Those tests require a dedicated disposable test owner/project fixture first.

### Razorpay webhook reliability — Phase 1 ordering coverage — 24 November 2026

- Added two regression tests in `tests/site-studio/razorpay-webhook.test.js`:
  - Event-row lock then subscription-row lock, subscription update before terminal event acknowledgement, and no swallowed database exceptions.
  - Older timestamps/equal-time lower-or-equal priority are ignored; non-terminal events cannot reopen cancelled/completed subscriptions.
- Final Render Preview code/test deployment: `dep-dc2mrcoae00c73duep50`, commit `72cad3f9183c22f9ca4b4d958349f1be702b9114`, status **LIVE**. Full suite: **870 passed, 0 failed**. Vite build completed in **3.84s**.
- A first version of the new lock test failed because it searched for a literal escaped newline. The test was corrected to locate the lock clauses by their SQL fragments; the final build passed.
- Investigated whether a fully isolated live processor fixture could be created safely in Testing001. `site_billing_accounts` requires both a real `auth.users` owner and a `site_projects` row; directly fabricating an auth user or borrowing an existing owner's account would violate the isolation boundary. Testing001 currently has 24 billing accounts and 0 linked Razorpay subscriptions. Therefore no linked-account processor/concurrency test was run, and no auth, project, account, or subscription row was created or changed.
- Added `docs/BILLING-RAZORPAY-TEST-MODE-CHECKLIST.md` with adult-authorized Test Mode gates, secret handling, endpoint configuration, controlled duplicate/stale/retry tests, evidence rules, and stop conditions. It is a future runbook, not evidence that gateway delivery has occurred.
- No database schema/data changes, genuine gateway deliveries, merchant onboarding, checkout, subscriptions or payments. Production and `main` remain untouched; checkout stays disabled.


### Razorpay webhook reliability — Phase 2 parser coverage and environment recheck — 24 November 2026

- Added two focused regression tests to `tests/site-studio/razorpay-webhook.test.js`: payment-only subscription events correctly resolve `payment.entity.subscription_id` when no subscription entity is present; malformed or reversed billing-cycle timestamps are rejected.
- Render Preview deployment `dep-dc2n0np5efls73bubf6g`, commit `eaf4172ef1ba34b736bb70c632dd8368026953b3`, reached **LIVE**. Release suite: **872 passed, 0 failed**. Vite production build completed in **3.35s**.
- Rechecked Testing001 only: `razorpay-webhook` remains **ACTIVE version 3**, `verify_jwt=false`, with the expected deployed source digest. Read-only aggregate query returned **24 Billing accounts, 0 linked Razorpay subscriptions, 2 trialing and 22 legacy_review**; no owner/customer rows were read.
- Re-read Testing001 migration history. Both `20261124093121_process_razorpay_webhook_events` (initial processor migration) and `20261124093248_process_razorpay_webhook_events` (idempotent hardening follow-up) are recorded. Their separate ordered versions are intentional; no migration was applied or modified during this check.
- No linked-account, concurrency or provider-retry integration test was attempted because Testing001 still has no linked disposable subscription fixture. Existing billing accounts were not borrowed, and no Auth, project, billing-account, subscription or webhook-ledger rows were created or changed.
- No genuine Razorpay Test Mode delivery, merchant onboarding, subscription creation, agreement acceptance, checkout or payment occurred. Checkout remains disabled; Production Supabase, Production data and `main` remain untouched.

**Next Phase 2 gate:** obtain a properly authorized adult business representative and a dedicated disposable Testing001 Auth owner/project fixture through a supported controlled setup. Until then, continue only with source-level regression coverage and read-only audits; do not manufacture Auth records or reuse customer accounts.


### Razorpay webhook reliability — Phase 2 recoverable unlinked-event handling — 24 November 2026

- Identified a real delivery race in the original processor: if Razorpay delivered a valid event before the matching subscription ID was stored locally, the processor permanently marked it `ignored`. A later duplicate/replay could not recover it because the event was already terminal.
- Updated Testing001 with migration `20261124111323_defer_unlinked_razorpay_webhook_events`. For an unlinked subscription, the processor now returns `deferred / subscription_not_linked` without changing the durable ledger row. The event remains `received` with `processed_at = null`.
- The existing Edge Function acknowledges only `processed` or `ignored`; therefore `deferred` automatically returns HTTP 503. A subsequent retry or supported provider replay of the same event ID re-enters the processor. Once the subscription link exists, the event can be processed normally. Other ignore paths (legacy review, stale order, terminal subscription) remain terminal.
- Verified in Testing001 using a synthetic unlinked event inside an explicit transaction: processor returned `deferred`, note `subscription_not_linked`; the ledger row remained `received`, with no processing note and no processed timestamp. Transaction rolled back; follow-up read confirmed **zero synthetic rows remain**.
- Added `20261124111323_defer_unlinked_razorpay_webhook_events.sql` to the work branch, plus regression coverage proving unlinked events remain pending and the handler returns 503 for non-terminal states. Updated the applied-migration filename guard.
- Render Preview deployment `dep-dc2n2trifros73cnhc40`, commit `6bfd28b1b330f14a872f49dbe64f170843d05532`, reached **LIVE**. Full release suite: **873 passed, 0 failed**. Vite production build completed in **3.86s**.
- Updated the adult-representative Test Mode checklist: verify unlinked-event retry, then replay the same event after linking; provider recovery guidance is referenced for manual replay after automatic retries end.
- Razorpay documents at-least-once delivery and a 24-hour exponential-backoff retry window; persistent failures can disable the webhook. The runbook records this recovery boundary and manual replay requirement. No genuine gateway delivery was run.
- No linked subscription fixture, Auth user, project, billing account or real subscription was created. No existing owner/account was borrowed. No payment, checkout, merchant onboarding or agreement acceptance occurred. Checkout remains disabled; Production Supabase, Production data and `main` remain untouched.

**Current Phase 2 boundary:** linked-account ordering/concurrency tests and genuine Test Mode delivery remain blocked on a properly isolated disposable Testing001 owner/project fixture and adult authorized representative approval. Continue only with source-level regression coverage and safe read-only checks until those prerequisites exist.


### Razorpay webhook reliability — duplicate retry regression — 24 November 2026

- Rechecked latest docs-only Preview deployment `dep-dc2n3epjsnmc73ahqusg`: **LIVE**.
- Added an additional regression test proving duplicate webhook deliveries do not short-circuit before `process_razorpay_webhook_event`. This is essential to recover a previously deferred `received` event after its subscription link becomes available.
- The same test asserts that any non-terminal processing state (including `deferred`) is answered with HTTP 503 rather than acknowledged.
- Latest Render Preview deployment `dep-dc2nav8m7kps73d23730`, commit `c3d2b5345de4275a997bf59eb089aeb9483d5bbb`, reached **LIVE**. Full release suite: **874 passed, 0 failed**. The deployment log confirms the test command completed successfully.
- Testing001 remains on webhook Edge Function version 3 ACTIVE and the deferred-event migration is recorded. No new database mutation was made in this checkpoint.
- No real gateway delivery, linked-account integration, concurrency test, checkout, merchant agreement or payment was performed. Production and `main` remain untouched.

**Next safe step:** keep code-level retry guarantees covered, then resume linked-account and concurrency integration only after a dedicated disposable Testing001 Auth owner/project fixture is available through an authorized setup process. Adult business representative approval is still required before any genuine Razorpay Test Mode merchant configuration or delivery.


### Razorpay lifecycle regression and fixture readiness audit — 24 November 2026

- Rechecked Render Preview deployment history. The latest documentation deployment for commit `7bfaf7ff6baaf2202d08fd567ade68ca693cc26b` is **LIVE**; the preceding documentation-only deployment was superseded/deactivated normally.
- Audited the Testing001 billing schema using metadata-only queries. `site_billing_accounts` requires both `owner_user_id` and `project_id`; the linked subscription is nullable. This confirms that a valid integration fixture needs a dedicated Auth owner and a project created through the supported application/Auth path, not fabricated billing rows.
- No supported Auth-user provisioning action is available in the currently connected Supabase tool surface. No Auth user, project, billing account, subscription, or webhook row was created; no customer account was borrowed. Production remains untouched.
- Added two source-level regression tests to `tests/site-studio/razorpay-webhook.test.js`: event-ID/payload collisions must return HTTP 409 while identical duplicate deliveries still reach the processor; and the SQL event transition map must preserve expected activation, grace, pause/resume, cancellation and completion behavior.
- These are static contract tests, not linked-account integration or provider-delivery evidence. The full release suite and Preview deployment must pass before treating this checkpoint as deployed.
- Checkout remains disabled. Genuine Razorpay Test Mode merchant configuration/delivery still requires an adult authorized business representative. No legal agreement, merchant onboarding, payment or production change occurred.

**Next:** deploy and verify this regression checkpoint, then continue only safe source-level audits until an isolated disposable Testing001 Auth owner/project can be provisioned through an authorized route.


### Razorpay billing lifecycle regression — Preview verification completed — 24 November 2026

- Corrected the lifecycle test to target the state-transition `CASE` block (rather than the earlier event-priority `CASE`) and made collision assertions compare source positions without fragile escaped multiline matching.
- Render Preview deployment `dep-dc2nfmgm7kps73d29j50`, commit `64a930db23c8e44e03ac06fcc88018a8f639dd43`, reached **LIVE**.
- Verified Render build logs: **876 tests passed, 0 failed**; all 7 theme-isolation release checks passed; Supabase Edge Function origin/authorization contracts passed; Vite production build uploaded successfully.
- This checkpoint adds source-level contract coverage only. It does not claim live linked-subscription behavior, real webhook delivery, gateway checkout or payment verification.
- Dedicated disposable Testing001 Auth owner/project fixture remains unavailable through the connected Auth provisioning tools. No test owner, project, billing account, subscription or webhook event was created. Existing customer accounts were not used.
- Latest source and documentation remain on the designated work branch. Production Supabase and `main` remain untouched; checkout stays disabled.

**Next safe work:** continue source-level webhook failure/retry and lifecycle guard coverage, then resume isolated integration testing only when a supported disposable Testing001 Auth owner/project fixture can be provisioned. Adult authorized representative approval remains required for genuine Razorpay Test Mode setup.


### Razorpay retryable infrastructure-failure coverage — 24 November 2026

- Added a regression test confirming unexpected webhook-ledger write errors, processor RPC errors, and malformed processor responses all return HTTP 503 so Razorpay can retry. Explicit invalid-payload and event-ID-collision responses remain non-retryable 400/409 outcomes.
- Render Preview deployment `dep-dc2ngo95efls73bv1hm0`, commit `940a79692d9782443551003ee45392f9bb319add`, reached **LIVE**.
- Render build logs confirm **877 tests passed, 0 failed**. The seven theme-isolation checks and Supabase Edge Function origin/authorization contract checks also passed.
- No database migration, Edge Function redeployment, Auth fixture creation, linked subscription, gateway delivery, checkout or payment was performed in this checkpoint.
- Production and `main` remain untouched; checkout remains disabled.

**Next:** inspect remaining lifecycle and preflight fail-closed contracts at source level. Linked-account concurrency and genuine provider delivery remain blocked on a supported isolated Testing001 fixture and adult authorized representative approval.


### Billing preflight fail-closed audit — 24 November 2026

- Added a regression test confirming billing preflight remains read-only: it performs no billing/agreement inserts, updates or upserts and makes no Razorpay API call.
- The test also locks in the permanent blockers for unverified customer-terms review, tax approval, adult authorized-representative verification and agreement recording. The response continues to hardcode `canStartCheckout: false`, regardless of environment flags.
- Render Preview deployment `dep-dc2nhjivcj2c73fgd77g`, commit `2722c540d102503385008c32fdb720fd55aa96f6`, reached **LIVE**. Build logs confirm **878 tests passed, 0 failed**, plus all 7 theme-isolation checks and Supabase Edge Function origin/authorization checks.
- This remains a read-only preflight; no gateway subscription, customer agreement, checkout or payment is created. Production and `main` remain untouched.

**Current gate:** billing source-level reliability coverage is stronger, but full linked-account lifecycle and concurrency verification is still blocked by the lack of a supported disposable Testing001 Auth owner/project fixture. Do not enable checkout or reuse customer accounts to work around this.


### Automated grace-expiry scheduler verification — 24 November 2026

- Inspected the applied Testing001 grace-expiry RPC and scheduler migrations. The function is `SECURITY DEFINER` with an empty search path, rejects a null clock, and only changes expired `billing_status='grace'` rows to `paused`; it does not unpublish websites or alter content.
- Verified function privileges: `anon` and `authenticated` cannot execute the RPC; `service_role` can.
- Verified the Testing001 cron job `dimw-expire-site-billing-grace-periods` is active, owned by `postgres`, and scheduled every five minutes. Recent cron runs at 11:30, 11:35, 11:40, 11:45 and 11:50 UTC all succeeded with `0 rows`.
- Read-only billing counts showed 22 `legacy_review`, 2 `trialing`, and no grace/paused accounts; there are currently zero expired grace accounts. No live billing row was modified.
- Added source-level tests for the scheduler's five-minute schedule, idempotent replacement of the named job, and service-role-only RPC grants. This test addition awaits Preview build verification.
- No production change, checkout, provider call, or customer-account modification occurred.

**Next:** verify the new Preview build, then continue auditing the scheduled transition's interaction with subscription events and owner-visible billing status. A real expired-grace transition still needs a dedicated disposable Testing001 owner/project fixture before it can be exercised end-to-end.


### Grace-expiry scheduler regression — Preview release verified — 24 November 2026

- Corrected the scheduler test so it checks executable SQL statements rather than matching a descriptive comment. No scheduler or billing implementation change was needed.
- Render Preview deployment `dep-dc2nnp15efls73bvb140`, commit `fe6b435568d4fda25de088a6af89b73940964e4f`, reached **LIVE**.
- Full release suite: **880 passed, 0 failed**. All seven theme-isolation checks and Supabase Edge Function origin/authorization contract checks passed.
- The live Testing001 cron job remains active and has recent successful runs. Because there are currently no `grace` accounts, these runs correctly report zero rows; no account was changed.
- This is scheduler and static regression verification, not a live expired-account lifecycle simulation. That still requires an isolated disposable Auth owner/project fixture.
- Production, `main`, checkout and real customer accounts remain untouched.

**Next:** add regression coverage for how scheduled grace expiry and later webhook events interact, especially stale payment recovery and terminal subscription states. Then continue the isolated Testing001 integration fixture investigation.


### Paused billing / public publishing boundary regression — 24 November 2026

- Added a regression test proving the owner-facing Billing screen describes a paused billing account without claiming that the published website is disabled. The grace-expiry RPC is also checked for the absence of publication changes or project deletion.
- Render Preview deployment `dep-dc2nooek1f9s73bgvc80`, commit `2e846e1b3f6bc2c18262a19b9353077759429a56`, reached **LIVE**.
- Full release suite: **881 passed, 0 failed**; Vite production build completed and uploaded successfully. All seven theme-isolation checks and Supabase Edge Function origin/authorization contracts passed.
- This reinforces the intended safety boundary: billing grace expiry changes billing status only. It does not unpublish a website, delete content, or enable billing access enforcement.
- Testing001 still has no grace-state account, so the cron's real transition path has not been triggered against a disposable fixture. Recent scheduled executions succeeded with zero rows.
- Production and `main` remain untouched; checkout remains disabled.

**Next:** proceed with isolated lifecycle testing only after a supported disposable Testing001 Auth owner/project fixture exists. No supported Auth-user creation tool is currently exposed in the connected Supabase integration.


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


### Razorpay Billing audit refresh — 24 November 2026

Latest read-only checkpoint:
- Active work branch verified: `work/dimw-universal-business-template-20261123`; Render Preview is attached to this branch only.
- Testing001 remains healthy. Billing accounts remain 24 total: 22 `legacy_review`, 2 `trialing`; linked Razorpay subscriptions: 0; grace accounts: 0; webhook ledger rows: 0.
- Grace-expiry cron `dimw-expire-site-billing-grace-periods` remains active every five minutes.
- `razorpay-webhook` is ACTIVE v3 / `verify_jwt=false`; `billing-subscription-preflight` is ACTIVE v3 / `verify_jwt=true`. Preflight still unconditionally reports `canStartCheckout: false` and retains all legal/tax/adult-representative/agreement blockers.
- Billing RPC metadata remains SECURITY DEFINER with empty search_path. Advisor warnings are unchanged: five previously reviewed authenticated-callable SECURITY DEFINER functions in legacy organizer/business workflows and leaked-password protection disabled. Private Billing RLS-without-policy INFO findings are intentional private-schema boundaries.
- Billing UI source review found owner-scoped status loading, trial/legacy/grace/paused/cancelled/completed explanations, no payment actions, and a mobile single-column status layout. No unambiguous implementation defect warranted a code change in this pass.
- Render pre-documentation deployment `dep-dc2o6ejifros73co80d0` was LIVE; build logs confirm 883/883 tests passed, 0 failed, seven theme-isolation checks passed, Edge Function origin/authorization contracts passed, and Vite build succeeded.
- No Testing001 data was modified; no Production or `main` operation was performed; no additional infrastructure or paid resource was created.

**Next execution:** add targeted regression coverage only for a demonstrated webhook retry/concurrency gap, then arrange authenticated Billing UI QA with a supported disposable owner fixture. Never substitute an existing customer account. Checkout remains disabled.

### Active webhook migration regression coverage — 24 November 2026

- Corrected test coverage drift: processor ordering, row-lock sequencing, stale-event and terminal-state assertions now read the latest applied processor migration 20261124121500_preserve_expired_billing_grace_state.sql, rather than only the original processor migration. Schema/privilege assertions remain on the migration that actually defines those grants/columns. Latest migration is also checked for deferred unlinked-event behavior.
- First Preview run exposed an incorrect test expectation: the replacement function migration does not repeat GRANT statements. The assertion was moved back to the foundational privilege migration; no product code or database change was necessary.
- Final Preview deployment dep-dc2ocvc9v7es73bcpkrg is LIVE for commit 6341a514d3e362d94d872f85d544ce1209d75a2a. Verified 883/883 tests, 0 failures, all seven theme-isolation checks, Supabase Edge Function origin/authorization contracts, and Vite build (3.66s).
- Source-level contract coverage only; no live concurrency, disposable linked-account, or real provider delivery test is claimed. No database writes, checkout, payments, Production or main operations.

Next: review equal-timestamp/equal-priority webhook ordering semantics and add a regression only after deterministic ordering requirements are established.

### Equal-timestamp webhook ordering review — 24 November 2026

- Official Razorpay guidance says webhook events may not arrive in event order: https://github.com/razorpay/markdown-docs/blob/master/webhooks/best-practices.md
- Current processor rejects older timestamps and equal-timestamp events whose priority is less than or equal to the last accepted priority. Equal-timestamp/equal-priority therefore means first-committed-wins. Provider event IDs are deduplication identifiers, not documented chronological sequence numbers.
- Priority collisions include semantically distinct events (cancelled/completed share 80; subscription.charged/payment.captured share 50). No arbitrary event-ID sort or invented type precedence was introduced. This needs trusted provider ordering metadata or authoritative state reconciliation before a behavior change.
- Added a source-level contract test for the existing tie behavior. No SQL migration, Testing001 data, production, or checkout changes. This is not a real concurrency or provider-delivery test.

### Razorpay authoritative-state research — 24 November 2026

- Confirmed the documented server API for fetching the current subscription: authenticated `GET /v1/subscriptions/:id`. Response includes current subscription status and billing-period/lifecycle timestamps. Official references: https://github.com/razorpay/markdown-docs/blob/master/api/payments/subscriptions.md and https://razorpay.com/docs/api/payments/subscriptions/fetch-subscription-id/
- Webhook payloads are event-time snapshots, not guaranteed current-state reads. A payment entity's status must not be used as a substitute for the subscription entity's status. Reference: https://hdfcbank-collectnow-docs.razorpay.com/payments/subscriptions/plugins/woocommerce/webhook-events/
- Parser regression added: preserves subscription entity status as the event snapshot and does not substitute `payment.captured` for subscription status. Commit: `f4f8f13854a2edd07af77e860e5322148866766c`. Render Preview deployment `dep-dc2ohuu0tbcc7389m5lg` verified **885 tests passed, 0 failed** and Vite build success. Source-level test only; no live provider reconciliation.
- No provider API request or DB change was made; Testing001 has no linked subscription fixture. No production/main/checkout/payment changes.
- Next safe step: design a server-only reconciliation worker with subscription-ID validation, API response validation, explicit status mapping, and race-safe ordering against concurrently arriving webhooks. Do not implement or deploy until the disposable Test Mode fixture and race/terminal-state design are ready.

#### Additional reconciliation contract findings — 24 November 2026

- Official endpoint: `GET /v1/subscriptions/:id`, HTTP Basic Auth. Response documents subscription ID/entity/status, current billing period and ended timestamp, but no monotonic update timestamp or event sequence. Source: https://razorpay.com/docs/api/payments/subscriptions/fetch-subscription-id/
- Fetch API statuses documented: `created`, `authenticated`, `active`, `pending`, `halted`, `cancelled`, `completed`, `expired`. The webhook processor supports `paused`, which is absent from this fetch API list; `expired` has no approved local Billing mapping. Unknown/mismatched states must not be guessed.
- Race finding: a local webhook cursor check alone is insufficient. Future reconciliation needs an account-row-locked RPC, durable reconciliation watermark/generation, pending-ledger check, and explicit handling of provider event timestamps at integer-second precision. Events in the same second as fetch completion are ambiguous and must remain deferred for a fresh fetch. Stale reconciliation generations must never overwrite newer state.
- No schema/function changes or provider API calls made. Implementation waits for reviewed mapping of `expired` and missing `paused`, a precise same-second policy, and disposable Testing001 concurrency fixture.

#### Razorpay status-list clarification — 24 November 2026

- Correction: `paused` is a valid provider state. The Fetch Subscription field's enumerated status list omits it, but Razorpay's pause API examples return `status: paused` and webhook docs define `subscription.paused`. Treat this as a documentation enumeration gap, not an invalid state. Sources: https://razorpay.com/docs/api/payments/subscriptions/pause-subscription/ ; https://razorpay.com/docs/webhooks/subscriptions/
- The applied canonical migration `20261124093248_process_razorpay_webhook_events.sql` already adds `authorized` and `completed` to the internal Billing constraint, alongside `paused`. No duplicate migration is needed.
- Provider `expired` means the configured start time passed before authentication; Razorpay says the subscription cannot be used again. It must not be confused with the platform's internal `paused` state. Mapping `expired` remains a product decision until replacement-subscription handling is defined.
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

## BHAVISHYA Dashboard foundation — 24 November 2026

- Added a separate lazy-loaded private owner app at `/bhavishya`, independent of customer Site Studio.
- Email/password sign-in only; no public sign-up or customer-facing link. Access requires the signed-in user's `profiles.platform_role = owner`; non-owner accounts are denied.
- Added a clean mobile-responsive **BHAVISHYA DASHBOARD** empty workspace and sign-out. No support, review, billing, or platform-status modules have been added yet.
- Added Render and Vercel SPA rewrites and regression tests. See [BHAVISHYA Dashboard Foundation](docs/BHAVISHYA-DASHBOARD-FOUNDATION.md).
- Source is on the Preview work branch. Authenticated owner/non-owner browser acceptance and the latest full Preview build remain release checks. No Supabase/Auth/database, customer, Production, or `main` changes.
- Universal Forms & Privacy remains skipped. Billing checkout remains disabled. Future support/reporting tools are to be added one at a time, only after this shell is accepted.


## BHAVISHYA Render Not Found investigation — 24 November 2026

- User reported `/bhavishya` still returned Not Found after the service showed LIVE.
- Render service inspection confirmed `srv-dc26f8ou01pc73d8hn00` is a standalone `static_site` publishing `dist`; it is not confirmed to be Blueprint-managed. The successful source routing check only verified `render.yaml`, not the live service's dashboard rewrite configuration.
- Added `scripts/prepare-render-static-routes.mjs` and the `postbuild` lifecycle hook to publish a physical `dist/bhavishya/index.html` app entry. Added a regression test that verifies this artifact is generated from the built `index.html`.
- Updated `docs/BHAVISHYA-DASHBOARD-FOUNDATION.md`. Next: let Render auto-deploy the latest work-branch commit, verify the generated artifact and live `/bhavishya/` HTTP response, then re-test `/bhavishya` without trailing slash. Do not claim fixed until live response is verified.
- Preview only; production and `main` untouched. No Supabase/Auth/customer data changes.


### Render SPA fallback follow-up — 24 November 2026

- Hardened the BHAVISHYA static route artifact further: postbuild now writes both `dist/bhavishya/index.html` and `dist/404.html` from the compiled app shell. The latter is Render's static-site custom 404 fallback for extensionless SPA paths.
- Regression test verifies both artifacts. Latest deployment must be checked for the postbuild log and live URL before describing the issue as resolved.


## BHAVISHYA owner authorization follow-up — 24 November 2026

**Correction after complete migration-list inspection:** The prior note incorrectly inferred schema drift from a query against two guessed migration version IDs. Testing001's migration list confirms the applied sequence `20261104184310 owner_password_only_login` followed by `20261114204651 enforce_aal2_for_platform_owner_reviews`. The latter's source migration restores the AAL2 check for owner review RPCs, and the live helper matches it. Withdraw the earlier claim that this specific helper is unexplained drift. The repository has a broader known migration-version mapping issue, documented in `docs/DATABASE-SECURITY-AND-INTEGRITY-STATUS.md`, but that does not invalidate this applied sequence.

- Current live helper: owner role **and** JWT `aal='aal2'`.
- The BHAVISHYA shell only checks `profiles.platform_role = 'owner'` in the browser. It currently has no sensitive management modules; do not treat the UI gate as backend authorization.
- Future owner review modules must use the server-side authorization path and provide a proper MFA challenge flow when AAL2 is required. The current dashboard password-only sign-in screen does not perform that challenge.
- Testing001 currently has one organiser profile and no owner profile. No Auth user/profile/role was created or changed.
- Continue with safe source/test review of the dashboard's access boundary and a reviewed owner-provisioning process. Provisioning remains blocked until an adult-authorised representative and approved process are confirmed.

**Superseded preliminary note:** The initial query used incorrect migration version IDs and omitted the later applied AAL2-enforcement migration. Its claim of unexplained helper drift is withdrawn.


### BHAVISHYA owner authorization — corrected continuity note (24 November 2026)

The preliminary note immediately preceding this entry that claimed unresolved Testing001 helper drift is superseded and withdrawn. The complete Testing001 migration list confirms the intended sequence: `20261104184310 owner_password_only_login`, then `20261114204651 enforce_aal2_for_platform_owner_reviews`, then `20261114211953 guard_suspended_platform_owner_review_rpcs`. The checked-in AAL2 migration defines the owner-role plus JWT `aal='aal2'` check, and the live Testing001 helper matches it. Do not reopen the false drift investigation or apply migrations on that basis.

Testing001 currently has one organiser profile and no owner profile. The organiser's self-service profile policies constrain the role to organiser. Do not promote an existing customer, create an Auth user, change a profile role, or alter MFA/RLS as part of this work. Owner provisioning remains blocked pending an adult-authorised representative and an approved auditable process. No credentials or login codes should be shared in chat or documentation.

The BHAVISHYA shell currently performs only a client-side role gate and contains no sensitive management modules. Before any sensitive module is added, implement the required MFA/AAL2 challenge flow and enforce access server-side/RLS/RPC. Until then, continue only with non-sensitive Preview work and tests. Production and `main` remain off limits.


## BHAVISHYA Website Problem Reports UI preview — 24 November 2026

- Added an Overview navigation and a **Website problem reports** inbox concept to the separate BHAVISHYA owner workspace.
- The inbox is explicitly marked PREVIEW and states that no submissions or storage are connected. It shows the planned visitor categories only; no fake report counts or customer examples.
- No public reporting route, customer navigation, report database/table, RPC, Edge Function, migration, RLS policy, Auth user, owner role, or Production resource was added or changed.
- Do not reuse `submit_site_enquiry` / `site_enquiries` for platform support reports; those belong to organiser enquiries. A separate minimal report intake, rate limiting, retention, and server-enforced owner read/update boundary are required before activation.
- Automated test coverage was added for the preview disclosure, category list, responsive styles and no-persistence boundary. Render deployment `dep-dc2pclbiu1ls73f62ag0` for commit `0c08a57dc01a1454ecd645a09ba4ad729ea0b42c` is LIVE. The immediately preceding code/test build reported 895 tests passed, 0 failed, and a successful Vite build.
- Testing001 currently has no owner profile, so authenticated owner browser acceptance remains blocked. Do not create an account or promote an organiser; owner setup remains an adult-authorized process.
- Details: [Website Problem Reports](../WEBSITE-PROBLEM-REPORTS.md) and [BHAVISHYA Dashboard Foundation](../BHAVISHYA-DASHBOARD-FOUNDATION.md).


## Website Problem Reports backend contract — 24 November 2026

- Created `docs/WEBSITE-PROBLEM-REPORTS-BACKEND-CONTRACT.md` as a design-only contract for a distinct visitor-to-platform-support report flow.
- The existing `submit_site_enquiry` and `site_enquiries` flow remains organiser-specific and must not be repurposed.
- Contract covers minimal data, dedicated anonymous intake, server-side challenge/rate controls, owner-only server-enforced reads/status updates, retention, privacy and negative tests.
- No migration, Edge Function, RLS, table, scheduled cleanup, Auth, role, Testing001 or Production change was made.
- Before implementation, verify the live Testing001 owner helper and exact login assurance semantics; historical helper names/docs conflict, so do not infer MFA/AAL2 requirements from a name alone.
- Next safe engineering gate: inspect and verify the exact live Testing001 owner helper/grants/account-active helper and map those results to the contract before drafting a migration. Do not apply it without explicit Preview approval.


## BHAVISHYA AAL2 challenge verification — 24 November 2026

- Read-only Testing001 catalog inspection confirms `private.is_platform_owner_aal2()` requires the owner role AND JWT `aal='aal2'`; `private.is_active_account()` checks Auth ban/suspension and pending account deletion.
- BHAVISHYA owner sign-in now checks the profile role first, then uses Supabase Auth `getAuthenticatorAssuranceLevel`, verified TOTP factor listing, challenge and verify before rendering the owner workspace. No factor enrollment is included.
- The challenge is only a frontend UX gate. Backend report read/update functions must independently enforce owner+AAL2 and active-account checks.
- Source regression coverage added. No Auth settings, users, profiles, roles, migrations, RLS, or database records were changed.
- Testing001 has no owner profile; real owner-session browser acceptance is not possible yet. Read the [BHAVISHYA foundation](../BHAVISHYA-DASHBOARD-FOUNDATION.md) and [problem reports backend contract](../WEBSITE-PROBLEM-REPORTS-BACKEND-CONTRACT.md) before continuing.


## BHAVISHYA Overview and module directory — 24 November 2026

- Expanded the BHAVISHYA Overview from a minimal welcome screen into a private platform control-centre landing page.
- Added honest summary tiles for Websites, Customers, Open Reports and Templates. They display an em dash and explicit “connection pending” text instead of fake zero counts or invented data.
- Added a staged directory for Website Problem Reports, Websites, Customers, Template Manager, Forms & Enquiries, Billing, Reviews & Feedback, System Health, and Settings & Security.
- Only Website Problem Reports opens its existing clearly disclosed preview. Other modules are non-interactive Planned/Paused placeholders; no unsupported action is advertised.
- Added responsive desktop/mobile layout, keyboard focus styles and source regression tests.
- Source commits: 252cdf42c1e69bfa50ac66666d55799469a4f565 (Overview), ef9121574fe03305f807f799b10fcbfd7c231bdb (styles), f91226cc49baaf6caa8c40d54376d5db5c88c2ff (tests).
- No real data query, schema, RLS, RPC, Edge Function, Auth setting, owner profile, Testing001 write, Production resource, or main change. Full test/build and Render deploy verification are still required.
- Next: run the release suite; inspect any failures; verify Render Preview deploy for the exact resulting commit; then decide whether to implement one read-only Overview data source (after schema/RLS review) or continue the isolated Problem Reports backend design. Do not enable report intake or create an owner identity.


### BHAVISHYA Overview — Preview verification

- Corrected the existing problem-report UI regression assertion after the new tile replaced the previous button label.
- Render deployment `dep-dc2plju0tbcc738biamg` for source commit `7b9b7a00f9b5163c6307b78e700a7058f266efb4` is **LIVE**.
- Exact Render build output: **897 tests passed, 0 failed**; all 7 Site Studio theme-isolation checks passed; Supabase Edge Function origin/authorization release contracts passed; Vite production build completed successfully.
- This verifies source tests and deployment, not signed-in owner browser acceptance or real Overview data. Testing001 still has no owner profile. Keep all metrics disconnected until safe read authorization is designed and tested.


## Website Problem Reports — backend preparation checkpoint (24 November 2026)
- Completed read-only inspection of Testing001 `vctyqqzedytovfsayqae`: actual `site_projects`, `site_publications`, and `site_versions` columns/constraints; RLS policies and grants; live `private.is_platform_owner_aal2()`, `private.is_active_account()`, and `private.is_platform_owner()` definitions/ACLs; Edge Function patterns; pg_cron and pgTAP availability.
- Confirmed canonical site resolution: unique project slug + `status='published'` + current `is_published=true` publication pointer + matching version/project relationship. Published version ID must be derived server-side.
- Confirmed owner helper requires owner profile plus JWT `aal='aal2'`; active helper rejects banned/suspended/pending-deletion accounts. Both are fixed-search-path SECURITY DEFINER helpers. Owner RPCs must execute in the authenticated owner's JWT context; do not use service-role `auth.uid()` as owner identity.
- Recommended private-schema report/event/rate-limit tables, service-role-only intake wrapper, authenticated owner list/status/delete wrappers, audit events, and bounded daily cleanup via the already-installed pg_cron. The report FKs must not block project/account deletion.
- Added [Website Problem Reports backend preparation and technical gap report](../WEBSITE-PROBLEM-REPORTS-BACKEND-PREPARATION.md), including live findings, recommended architecture, pgTAP coverage and remaining decisions.
- **No database write:** no migration, extension, Edge Function, secret, cron job, public route, or owner identity was created/changed. Testing001 and Production remain unchanged.
- Blockers before migration: confirm retention periods/contact-email handling, Turnstile or other challenge and its secret setup, supported origins (including Render Preview; custom domains need separate design), short-lived HMAC visitor rate identity vs site-only limits, status reopening semantics, and project/account deletion behavior. Also obtain a Supabase CLI/local checkout to generate the migration filename via `supabase migration new`; do not invent a timestamp.
- pgTAP 1.3.3 is available but not installed in Testing001; no pgTAP suite was run. Testing001 has no owner profile, so live owner-session acceptance remains unavailable. Keep public intake disabled.


### Backend preparation docs — Preview delivery verification (24 November 2026)
- Final documentation commit `04af405ddba8d790072a593e02c3c50de8cdbc9a` is **LIVE** on Render Preview as deployment `dep-dc2ppu525b3s7391dgsg`.
- Exact Render build logs: **897 tests passed, 0 failed**; Vite production build completed in 3.54 seconds; BHAVISHYA `dist/bhavishya/index.html` and Render `dist/404.html` artifacts were generated.
- No Problem Reports-specific pgTAP or Edge Function tests were run because those source artifacts are not implemented. The 897 are existing application release tests only.


## Website Problem Reports — source implementation draft (24 November 2026)
- Continued the isolated Problem Reports workstream after live Testing001 schema/helper/RLS inspection. Live slug-generation logic was checked and the proposed validator matches its lowercase hyphenated prefix + UUID suffix format.
- Added `supabase/validation/website_problem_reports_proposal.sql` (source-only, not a migration), `supabase/tests/website_problem_reports.test.sql` (pgTAP source), `supabase/functions/submit-website-problem-report/index.ts` (dedicated fail-closed endpoint), `verify_jwt=false` config for that endpoint, and seven Node source-contract tests under `tests/site-studio/`.
- Draft defaults: Cloudflare Turnstile; exact HTTPS origin allowlist (no custom domains/wildcards); 5/site, 3/visitor, 200/global per 15 minutes; short-lived HMAC of edge-observed IP only (never raw IP); 90 days after resolution/closure and 180 days maximum from creation while unresolved; reopen only to reviewing; project/version deletion cascades; manual-delete audit expires after 90 days.
- Public intake remains disabled by default: the function requires `REPORT_INTAKE_ENABLED=true`, exact `REPORT_ALLOWED_ORIGINS`, Turnstile secret, service key and a 32-byte-minimum HMAC pepper. None of these secrets/flags were set, and the function was not deployed.
- **No database write:** no migration, extension, pg_cron job, Edge Function deployment, secret, public route, owner identity or Production resource was created/changed. pgTAP was not enabled in Testing001.
- The connected runtime has no Supabase CLI, psql, Deno or Docker. `npx --yes supabase --version` timed out. Therefore no canonical migration filename was generated; keep SQL in `supabase/validation/` until `supabase migration new website_problem_reports` can be run in a real project checkout. Do not invent a migration timestamp.
- Seven Node source-contract tests were added to the normal Render test command; verify their exact result from the newest Render build. pgTAP and Deno tests still need an isolated local Supabase environment.
- Testing001 Security Advisor read-only baseline: nine existing RLS-enabled/no-policy informational findings, five existing public SECURITY DEFINER functions executable by authenticated, and leaked-password protection disabled. These pre-existing items were not changed. The proposed new private tables have explicit deny-all RLS policies and no direct grants.
- Next: verify the latest Render test/build result; obtain CLI/local checkout; generate canonical migration; run pgTAP + Edge Function tests locally; review all SQL/authorization/retention logic; request explicit Testing001 approval before applying. Keep visitor intake and inbox connection disabled until every gate passes.


### Problem Reports source draft — Render verification (24 November 2026)
- Source commit `f27ef39fd5109004b31a91330126e6ca8e7c6d83` is LIVE on Render Preview as `dep-dc2pvvrobe2c73d99lq0`.
- Exact build output: **904 tests passed, 0 failed**; seven theme-isolation checks passed; Supabase Edge Function production-origin/authorization contracts passed; Vite production build completed in 3.45 seconds; BHAVISHYA static route and 404 fallback artifacts generated.
- This is static app/source-contract verification. The SQL draft and pgTAP test were not executed; the Edge Function was not deployed; no Supabase database or secrets were changed. Keep intake disabled.


### Problem Reports — second-pass source review (24 November 2026)
- Source review found and corrected partial rate-counter consumption: site, visitor and global counter updates now share a SQL subtransaction, so any rate rejection rolls back all earlier increments.
- The intake Edge Function now rejects non-JSON content types before parsing.
- A Node source-contract assertion was added for atomic rollback. Confirm it passes in the next Render build; pgTAP and Deno runtime tests are still unexecuted.
- This is still source-only. Do not apply the SQL, deploy the Edge Function, configure secrets, enable intake, create an owner, or touch Production. Keep the proposal under supabase/validation/ until the Supabase CLI generates a canonical migration file.


### Second-pass Problem Reports Preview verification — 24 November 2026
- Final source commit `4147a2fa28df8c52fc425148b5d0fe0aec7f4a7d` is LIVE on Render Preview as deployment `dep-dc2q3s15vhsc738doj50`; the deployment commit matches the source checkpoint.
- Render build: **905 tests passed, 0 failed**. The new atomic rate-limit rollback source-contract test passed. All seven Site Studio theme-isolation release checks passed, and Vite production build completed in 4.04 seconds.
- The Preview service remains the static app only. The pgTAP SQL suite and Deno Edge Function tests have not run; no migration, Supabase function, secret, cron schedule, or public intake was activated.

 
### Problem Reports — expanded test preparation (24 November 2026)
- Render source-contract coverage expanded from 8 to 13 tests; five new tests cover origins/methods, Turnstile, payload/path validation, published-site resolution, and lifecycle/retention.
- pgTAP draft expanded with 11 direct-write and public-schema isolation assertions. pgTAP is still not installed in Testing001 and was not run.
- Read-only Testing001 recheck confirms project healthy, no report tables or cleanup job, no report Edge Function, and no Supabase development branches.
- Source defaults are encoded but are not activation approval. Keep migration un-applied, Edge Function undeployed, secrets unset, intake disabled, and Production untouched.
- Next step: local Supabase CLI + Deno checkout, canonical migration generation, real pgTAP/Deno execution, review, then ask before Testing001 migration.


### Problem Reports Testing001 preflight — 24 November 2026
- Added `supabase/validation/website_problem_reports_preflight.sql`, containing SELECT statements only.
- Executed it read-only against Testing001: **14/14 checks passed**. Required Site Studio tables/columns, private schema, owner helpers, pg_cron and pgcrypto are present; pgTAP is available but not installed; no report tables/RPCs/cleanup job already exist.
- No database write was made. This confirms prerequisites/collision status only; it does not validate or apply the proposed migration.
- Added a 14th Problem Reports Node source-contract test to ensure the preflight remains read-only; verify it in the next Render build.


## Latest verified checkpoint — 24 November 2026

- Verified code checkpoint: `01d9806bb7cbee4a1fc01faa75f1e8fd285364f5`.
- Render Preview deployment: `dep-dc2reihl8j1s73ct5sjg`, status **LIVE** after final verification, exact commit match.
- Render test/build result: **912 passed, 0 failed**; all seven Site Studio theme-isolation release checks passed; Vite build completed in **3.39s**.
- Problem Reports source-contract suite: **15 checks passed**, including the new SELECT-only preflight contract.
- Testing001 read-only preflight: **14/14 checks passed**.
- No dedicated Deno runtime test file has been executed; the Edge Function source has not been deployed. The pgTAP suite has not been executed.
- No report migration, SQL write, pgTAP extension install, cron schedule, Edge Function deployment, secret, visitor form, inbox persistence, owner account, Production, or `main` change occurred.

**Next hard technical gate:** a real repository worktree with Supabase CLI, local Supabase/Postgres and Deno. Generate the migration with `supabase migration new website_problem_reports`, copy the reviewed proposal, execute local migration + pgTAP + Deno tests, and review all results. Only then request explicit approval to apply to Testing001. Keep public intake disabled until all acceptance and configuration gates are satisfied.

 
### Problem Reports final source hardening — 24 November 2026
- Audit rows now cascade on both site project and published-version deletion. Manual report deletion still preserves a content-free audit event for 90 days.
- Audit table contains no report description, contact email, raw IP, user-agent, or fingerprint fields. Added pgTAP and Node source checks.
- Read-only preflight now checks `site_versions.project_id`; rerun against Testing001 passed 14/14.
- Latest Render suite: 912 passed, 0 failed. No Deno runtime test file has been authored/run; pgTAP source remains unexecuted.
- Keep migration un-applied, Edge Function undeployed, secrets unset, intake disabled, and Production untouched.


### Problem Reports — latest source-only verification (24 November 2026)
- Fixed the double-escaped audit privacy source assertion; the corrected regex now detects forbidden report content and visitor-identifier fields. Render Preview is LIVE at `d4fe970d44aa6f4ea4c6e70bf80a87f071b44813`, deployment `dep-dc2rope7bikc73861810`; verified build: 912 passed, 0 failed.
- No migration, pgTAP execution, Deno runtime test, Edge Function deployment, secret, cron schedule, visitor form, inbox persistence, or Production change has occurred. Intake remains disabled.
- Continue only after a real local worktree with Supabase CLI, local Supabase/Postgres and Deno is available. Generate the canonical migration using `supabase migration new website_problem_reports`, run local migration/pgTAP/Deno tests, review, then request explicit approval before applying anything to Testing001.


### Problem Reports — expanded preflight milestone (24 November 2026)
- Read-only Testing001 preflight expanded to 18 checks and executed: 18/18 passed. New checks cover the exact cron scheduling overload and disposable pgTAP fixture compatibility for auth.users, profiles, and private.account_deletion_jobs.
- Fixture compatibility independently confirmed from live catalog metadata. No data or schema writes were made.
- Render Preview is LIVE at commit 7f2679b411274bf82147f17e47510e2345135fdc, deployment dep-dc2rqit25b3s7392u10g; source suite: 912 passed, 0 failed.
- Supabase CLI v3 is local-by-default; keep all schema validation on a disposable local stack. Still no canonical migration, executed pgTAP, Deno runtime tests, Edge Function deployment, secrets, report UI, inbox persistence, or intake activation. Production and Testing001 remain unchanged.


### Problem Reports — Deno runtime verification (24 November 2026)
- Edge Function request handler is now exported and dependency-injectable for isolated runtime tests; deployed default behavior still uses Turnstile and Supabase admin RPC.
- Render Preview deployment `dep-dc2rtae0tbcc738flga0` is LIVE for commit `3a64e8fab1e071f8114ef98be68251fde596c2b3`. Build verified **3 Deno runtime tests passed, 0 failed** and **913 Node tests passed, 0 failed**.
- Testing001 read-only preflight remains **18/18 passed**. Deno tests mock Turnstile and Supabase RPC; no live DB integration was performed. Canonical migration generation, local pgTAP execution, and local Supabase/Postgres remain blocked by the absent local toolchain. No Testing001/Production writes or Edge Function deployment; report intake remains disabled.


## Site Studio one-time publishing plan UI — 25 November 2026

- Added the canonical display catalog in `supabase/functions/_shared/site-publishing-plans.js`: free 24-hour trial, ₹300/30 days, ₹700/90 days, and ₹1,200/180 days.
- Paid plans are one-time purchases; automatic renewal is explicitly false. The trial requires no payment details and is intended once per eligible account.
- Billing screen now displays the four offers and existing per-site billing statuses. Checkout remains disabled; this is not evidence of a working payment gateway or enforced expiry.
- Added focused Node coverage in `tests/site-studio/billing-pricing-policy.test.js`.
- Product/backend contract: `docs/SITE-STUDIO-PUBLISHING-PLANS.md`.
- Important backend gaps remain: existing trial trigger is per-site rather than account-wide; existing Razorpay integration is subscription-oriented; one-time Razorpay Orders, server-side payment verification, entitlement gating and expiry unpublish still need implementation and tests.
- Keep the existing subscription-era records isolated for review. Do not enable checkout or change Testing001/Production until the one-time flow has a reviewed migration, SQL/pgTAP coverage and adult merchant/tax approval.
- Preview-only source changes. No Supabase migration was applied, no secrets were configured, and no Production resources were changed.


## One-time publishing order backend proposal — 25 November 2026

- Confirmed one-time customer offer remains ₹300/30 days, ₹700/90 days, ₹1,200/180 days; free 24-hour trial with no payment details and no automatic conversion.
- Added source-only SQL proposal `supabase/validation/site_studio_one_time_orders_proposal.sql` for a private order ledger, server-priced order RPC, service-role order attachment and idempotent paid-order finalization.
- Added pgTAP contract proposal `supabase/tests/site_studio_one_time_orders.test.sql` and engineering/validation notes `docs/SITE-STUDIO-ONE-TIME-ORDER-BACKEND-PROPOSAL.md`.
- Existing Razorpay order signature and `order.paid` parsing primitives are in `supabase/functions/_shared/razorpay-webhook-core.js`; shared prices are in `supabase/functions/_shared/site-publishing-plans.js`.
- No migration applied; no Supabase functions deployed; no credentials configured; no live or test payment initiated.
- Remaining critical work: validate the SQL locally; build create-order, payment verification and signed order webhook Edge Functions; enforce one trial per account; gate public site reads and submissions by entitlement; schedule expiry unpublishing while preserving all content; run end-to-end Test Mode QA.
- Keep legacy subscriptions isolated pending review. Production and Production Supabase remain untouched. Payment merchant onboarding, terms and tax approval must be handled by an authorized adult representative.


## One-time publishing billing — Testing001 read-only review and Preview verification (25 November 2026)

- Render Preview deployment dep-dc2u0pu0tbcc738pb4f0 is LIVE for source commit 6b0b02964cf929de72cd465ff5fa2401f25b41e6. The build reported 937 Node tests passed, 0 failed; Vite production build completed. Preview URL: https://dimw-stack-preview-20261123-p0rm.onrender.com/bhavishya/.
- Fixed the Razorpay edge contract test syntax and added an SQL source-contract test for retry-safe provider order attachment. These are source checks, not live payment tests.
- Read-only Testing001 discovery: 93 projects, 25 billing rows, 68 projects without billing rows; 22 rows are legacy_review and 3 are trialing. Nineteen legacy-review sites are currently published. One owner has multiple trialing rows. Do not bulk-reclassify, unpublish, or delete existing records.
- Public RLS policies currently gate only on the publication pointer / is_published, not billing entitlement. The existing cron only pauses expired grace rows; it does not unpublish expired sites. Existing trial creation is per project, not one per account.
- Full aggregate findings and required migration design are recorded in [the one-time order backend proposal](../SITE-STUDIO-ONE-TIME-ORDER-BACKEND-PROPOSAL.md).
- Follow-up documentation commit: 3342af718cb1ea13a25c45be2eb9ea6a0f217700. A Render build for this documentation-only commit is expected to auto-start; verify its status before claiming that commit is deployed.
- No database write or migration was performed in this review. No Supabase function was deployed, no payment secret configured and no payment initiated. Production was not accessed or changed. Adult merchant/legal/tax approval remains mandatory before any merchant setup or real payment work.
- Next engineering step: design a backward-compatible account-level trial claim and grandfathering model first; then test public entitlement gates across slug resolver, RLS, forms/enquiries and assets, plus expiry unpublishing that preserves content. Do not apply the one-time-order SQL proposal as-is; reconcile it with the live constraints and legacy rows, validate locally, and obtain explicit approval before any Testing001 write.


## Account-wide trial and entitlement design review — 25 November 2026

- Verified Render deployment `dep-dc2u1fgu5mnc73eeiap0` is LIVE for documentation checkpoint `8fcb1b771cc22cd75d0f18e24fc57ec0142e92f3`.
- Added `docs/SITE-STUDIO-ACCOUNT-ENTITLEMENT-DESIGN.md` with the account-keyed trial claim design, legacy/missing-row reconciliation requirements, complete public entitlement surfaces, expiry/preservation sequence, and safe rollout gates.
- Static SQL review found a concrete blocker in `supabase/validation/site_studio_one_time_orders_proposal.sql`: its replacement trial-window constraint requires NULL trial timestamps for `active`, but existing trial-to-paid updates retain immutable non-NULL first-publication/trial timestamps. Such an update would violate the new constraint. Correct the constraint before local validation; do not clear timestamps or drop the immutability trigger.
- Current trial creation remains per-project; public anonymous policies remain publication-based; expiry task pauses grace rows only. Account-wide trial and public access enforcement are not implemented.
- No SQL migration applied, no Testing001 writes, no function deployment, no secrets, no checkout/payment, no Production or main changes.
- Next: complete read-only per-owner/project reconciliation and then implement/test the account-keyed claim and corrected constraint on an isolated local Supabase stack. Keep legacy published sites accessible pending an explicit grandfathering decision.


## Testing001 aggregate billing reconciliation — 25 November 2026

- Added `docs/SITE-STUDIO-TESTING001-BILLING-RECONCILIATION.md` from SELECT-only queries. Project matrix: 19 published + 3 unpublished `legacy_review`; 3 published `trialing`; 68 projects with no billing row, all currently unpublished. Total 93.
- Owner multiplicity: 4 owners with multiple billing rows; one owner has 3 trial rows; maximum 16 rows for one owner.
- Aggregate integrity checks: 0 billing rows without project, 0 owner mismatches, 0 billing projects without publication. Timestamp shapes valid for all 25 billing rows.
- Missing billing rows are not automatically trial-eligible. Grandfathering, multi-trial treatment and plan scope remain policy decisions. No rows were modified.
- Current work branch now has the aggregate reconciliation and account-entitlement design docs. Latest Render deployment status must be checked for the newest commit before claiming it live.


## Review correction — 25 November 2026

Correction to the prior checkpoint: the earlier claim that the one-time-order proposal's replacement `site_billing_trial_window_check` rejects an existing trial row after it changes to `active` was a false positive. The full CHECK has an OR branch that accepts non-legacy rows retaining the immutable first-publication timestamp and matching 24-hour trial end. A separate `active` branch permits paid-only rows with NULL trial timestamps and a non-null paid period end. Keep this as a local validation case, not a confirmed blocker. The actual unresolved work remains account-wide trial uniqueness, legacy/grandfathering decisions, public entitlement enforcement, and expiry/unpublish. See the correction and entitlement-scope section in `SITE-STUDIO-ACCOUNT-ENTITLEMENT-DESIGN.md`.


## Public asset and submission entitlement audit — 25 November 2026

- SELECT-only Testing001 catalog/function inspection confirms `site-studio-assets` is a public bucket; it currently contains 4 objects across 3 project prefixes. Public Site Studio rendering uses `getPublicUrl`. Do not flip the bucket private without a compatibility migration because existing published sites may lose images.
- Live `get_published_site`, `submit_site_enquiry`, and `submit_site_form` function definitions do not reference `site_billing_accounts` or `billing_status`. Their current public flow is publication-based. Entitlement must cover these RPCs plus direct anonymous RLS reads on projects/publications/versions.
- Added asset delivery transition and public RPC enforcement requirements to `SITE-STUDIO-ACCOUNT-ENTITLEMENT-DESIGN.md`. No bucket, object, policy, function, publication or customer record changed.
- Supabase Storage public-bucket behavior: public retrieval bypasses Storage object read policies; private bucket delivery requires authorized download or signed URLs. See Supabase Storage bucket fundamentals: https://supabase.com/docs/guides/storage/buckets/fundamentals.


## Account trial claim — source proposal and scope decision gate (25 November 2026)

- Added supabase/validation/site_studio_account_trial_claim_proposal.sql as an inert validation proposal, not a migration. It defines an owner-primary-key claim ledger, exact 24-hour immutable window, authenticated project-owner verification, fixed empty search path, and conflict-safe insert so simultaneous claims for separate projects cannot create two owner rows.
- The claim primitive refuses to auto-adopt existing per-project trial history and raises account_trial_reconciliation_required. It does not choose among the existing three trial rows, rewrite billing rows, replace the publication trigger, or grant public access.
- Added source-contract tests in tests/site-studio/account-trial-claim-contract.test.js. These are static source tests only; they do not prove Postgres locking, transaction behavior, or pgTAP execution.
- **Scope decision remains not approved.** Option A: one selected site receives the 24-hour publication entitlement; this limits free public exposure and matches the existing per-site paid model, and is the safer/simpler recommendation. Option B: all sites owned by the account can publish during the same 24-hour account window; this is more generous but requires an account-wide public entitlement predicate, careful treatment of every owned site's public data/assets/submissions, and explicit abuse/caching controls. Both options still use exactly one account claim and one clock. No scope has been activated.
- Before integration, replace the per-project first-publication trial path atomically, add disposable-Postgres concurrency tests, and keep all existing legacy_review, multiple-trial and missing-row records untouched until individually classified.
- Public enforcement must remain end-to-end: slug resolver, anonymous RLS on projects/publications/versions, enquiry/form routines, asset delivery, and caches/static copies. The public asset bucket remains unchanged; no signed/private delivery is active.
- Expiry must atomically stop public access and unpublish only the affected site(s), while preserving drafts, versions, assets, enquiries and submissions. The existing grace-only scheduler is not sufficient.
- No database writes, migrations, function deployments, secrets, checkout, payment actions, Storage changes, or Production changes occurred.


## One-time payment finalizer hardening — 25 November 2026

- Reviewed the one-time payment finalizer and hardened its currency guard from a nullable inequality to `IS DISTINCT FROM 'INR'`, rejecting NULL and non-INR values.
- Added a focused source-contract test for currency validation, expiry extension and privileged finalizer grants.
- Product flow: a customer may choose a paid 30/90/180-day plan when publishing instead of taking the free trial. If a same-site trial is already active, paid time is queued from the later of the trial expiry or current time. This is source design only; no checkout is enabled.
- The SQL remains an unapplied proposal. No Testing001 or Production writes, function deployments, credentials or payments occurred.


## Billing period boundary correction — 25 November 2026

- Corrected the proposed paid-period start as well as its end. Both now use the later of the existing paid expiry, the existing trial expiry, or the verified payment time.
- This prevents the Billing screen from retaining an old period-start date when a site buys an extension, and prevents an inconsistent row with both a paid expiry and trial expiry from shortening the queued entitlement.
- Added a regression contract test for the matching start/end boundary calculations.
- Source-only proposal; no database migration or live billing update was applied. PostgreSQL integration validation remains required.

- Next engineering checkpoint: verify the new period-start/period-end calculation on a disposable PostgreSQL database and continue reviewing expiry/public-delivery enforcement. Preview is deployed, checkout remains disabled.

## Publishing plan UX clarification — 25 November 2026

- Confirmed the four publishing offers are already displayed in Site Studio under the authenticated **Billing** navigation item: 24-hour free trial, ₹300/30 days, ₹700/90 days, and ₹1,200/180 days.
- This is not the public homepage or the private BHAVISHYA owner dashboard. The plan cards are informational, not selectable. The current publish handler calls `publish_site_version` directly and does not accept a plan ID.
- Updated `docs/SITE-STUDIO-PUBLISHING-PLANS.md` to record the exact UI placement and the gap between display-only plans and a real plan-selection/publishing flow.
- Do not add a fake checkout or represent the 24-hour trial as account-wide until the account-keyed claim and entitlement enforcement are safely integrated. Paid checkout remains disabled.
- Render Preview service is configured for automatic deployment from this work branch. Last verified live deployment before this documentation-only update: `dep-dc2v1qoae00c73fltn9g`, commit `c9243d94b1b96687d0ef9790342012fc304a3733`. Verify the new documentation commit's deploy before calling it live.
- No Supabase writes, migrations, Edge Function deployments, secrets, payments, Production changes, or `main` changes were made.

**Next:** complete disposable-local-Postgres validation of the account trial claim and one-time-order proposals, then design the pre-publish plan chooser and end-to-end entitlement gate. If the local Supabase/Postgres/Deno toolchain is unavailable, keep the proposals inert and report the blocker rather than applying anything to Testing001.


## Billing UX and legacy-order guard review — 25 November 2026

- Verified the latest documentation-only Render deployment is LIVE at commit `a6cb51bc8e83a5762968bb3c76c98c55b7a008c8`.
- Reworked the customer Billing catalogue layout: the free 24-hour trial is visually separate from three one-time paid durations; responsive plan cards and no-auto-renewal wording are clearer. This remains read-only and does not imply checkout is available.
- Static SQL review found and fixed a gap in the unapplied one-time-order proposal: unresolved `legacy_review` billing rows are now blocked at both order creation and payment finalization, even when no old subscription ID exists. Added a source-contract regression test.
- No migration, Testing001/Production write, Edge Function deployment, Razorpay credential setup, payment, or live checkout occurred.
- Next gates remain disposable Postgres/pgTAP validation, account-trial reconciliation/integration, public entitlement gates, expiry unpublishing, and Test Mode end-to-end verification. An authorized adult merchant representative must control any merchant-account/legal/tax activation.


## Razorpay and Testing001 live recheck — 25 November 2026

- Rechecked Testing001 using read-only project metadata, table catalogue, Edge Function inventory and Supabase advisors.
- Existing billing table remains legacy subscription-shaped. The proposed one-time order ledger and account trial-claim ledger are absent; the new order-creation and order-paid webhook functions are not deployed. The only billing functions found were legacy `billing-subscription-preflight` and `razorpay-webhook`.
- The private billing-agreement table exists. No DB change was made.
- Added a 12-second timeout to the source-prepared Razorpay order API request and a source-contract regression test. This bounds provider stalls; it does not replace database idempotency/reconciliation or local integration tests.
- Existing Supabase advisor warnings were noted but not modified because they concern unrelated functions/Auth settings and require their own review.
- Razorpay connector capabilities available here are read-only transaction/order lookups, not merchant settings or credential/webhook configuration.
- No secrets were read or changed, no payment data was retrieved, no migration or Edge Function was deployed, and no checkout was enabled.


## Live Testing001 recheck — 25 November 2026

A fresh read-only check against Testing001 (project ref `vctyqqzedytovfsayqae`) confirms:

- The existing `public.site_billing_accounts` table still has the legacy subscription-oriented fields; the new one-time order identifiers/plan fields are not present.
- The private `site_billing_agreements` table exists, but the proposed `private.site_publishing_orders` ledger and owner trial-claim ledger are not present.
- The only deployed billing-related Edge Functions are `billing-subscription-preflight` and the legacy `razorpay-webhook`. The proposed `create-site-publishing-order` and `razorpay-order-webhook` functions are not deployed.
- The Test Mode order/webhook source must therefore remain undeployed and checkout disabled until a disposable database validation path and an approved migration plan exist.
- Supabase security advisors also returned existing warnings for unrelated SECURITY DEFINER routines and Auth leaked-password protection. These were recorded as separate review items; no unrelated database permissions or Auth settings were changed.

The Razorpay connector exposed read operations for orders, payments, refunds and payment links, but no merchant-account, API-key, webhook-settings or activation controls. Do not treat connecting the read-only account connector as proof that the application's Test Mode API credentials are configured.

## Razorpay order retry/recovery review — 25 November 2026

- Render Preview latest deployed commit before this documentation review: `0ff928bd378c04247f186fec879eafac65e36c60`, deployment `dep-dc2vcjm0tbcc738rnhmg`, status LIVE.
- Reviewed actual create-order Edge Function, order-paid webhook, SQL proposal and contract tests.
- New blocker: create-order RPC inserts a fresh local order for every request; it has no per-intent idempotency key or reuse of a live pending/created order. On provider timeout/transport exception, Edge Function marks the local order failed even though the remote Razorpay order may have been created and the response lost.
- SQL retry-safe attachment only handles retrying the same known provider order ID; it does not reconcile ambiguous provider outcomes or deduplicate create-order requests.
- Added `docs/SITE-STUDIO-ORDER-RETRY-RELIABILITY-REVIEW.md` and linked it from `docs/SITE-STUDIO-PUBLISHING-PLANS.md`.
- Documentation commits: `b2156adc43857e871490a4b2988fc9bd5538b883` (new review) and `bd108fb20a2f0be5a3eee4bd9bfb5c7683a0127b` (billing plan checkpoint).
- These documentation commits may trigger Render auto-deploy; verify the newest deployment before claiming them live.
- No code or SQL was applied, no database writes, Edge Function deployments, credentials, checkout, payment activity or Production changes occurred. Checkout remains disabled.
- Next: implement an idempotent publish/plan intent and pending-order recovery state machine, add duplicate/concurrency/timeout-after-provider-acceptance tests, validate SQL on isolated disposable Postgres, then continue account-wide trial and public entitlement/expiry work.

## Order idempotency engineering checkpoint — 25 November 2026

- Implemented source/proposal changes for Razorpay one-time order retry safety. Commits: `488b913859daaa8d641943ffaffeb17fe5c0aea6` (SQL proposal state machine), `33bc1006d9091f4532627032fedb70c5bcc1b17b` (Edge Function), `099176ef8be5798327a97fe9e4ce2c20286fc22a` (Node source-contract tests), `a4d4e40d03e292366f93e63c63093d9a09be827d` and `4d16ee01e5a199c5ca691cdf5e84d30f68adaa80` (pgTAP updates).
- Intent UUID binds owner + project + plan. A unique active-order index prevents a second active order per project. Service-role claim RPC serializes provider order creation.
- Repeated requests return the same provider order when one is already attached. A request in progress or ambiguous state does not call Razorpay again.
- Timeout/transport/5xx/malformed response/attachment failure transitions to `provider_unknown`; only a definite provider 4xx can mark the claimed order failed. A stale request claim is made ambiguous on a later same-intent retry.
- Documentation: `docs/SITE-STUDIO-ORDER-RETRY-RELIABILITY-REVIEW.md` and `docs/SITE-STUDIO-PUBLISHING-PLANS.md`.
- Commit `298f58e7ffd98a86b4b0913269dc19e4b4b78f80` documents the state machine and manual reconciliation limitation. Commit `226984ea8c4074cc507f24f11ba7f4c1557bc865` updates publishing plan docs.
- Critical remaining gap: no secure provider-side receipt reconciliation worker/admin path exists yet. An ambiguous order stays blocked; never automatically create a replacement order.
- SQL is still inert proposal and has not been applied to Testing001 or Production. The browser publish UI does not yet generate/pass `clientRequestId`. Node/pgTAP tests have not yet been run in this chat; Render build is the next automated source-contract check.
- No Razorpay orders/payments, credentials, secrets, DB writes, migrations, Edge Function deployments or Production changes were made. Checkout remains disabled.
- Next: run/verify Render build; inspect test failures; then design receipt reconciliation and local disposable Postgres validation before wiring plan selection into Publish.

## Preview validation result — 25 November 2026

- Render Preview commit `18f6219e1a9db708ceaa875a18152392ad4096df` is LIVE: deployment `dep-dc2vikajnfac73d84bqg`.
- Render build logs: 951 Node tests passed, 0 failed; Vite production build and Render static route preparation succeeded.
- The previous build attempt found one stale source-contract assertion that still expected the old inline response shape. It was updated to assert the new checkout response helper; the subsequent Preview build passed.
- This does not run pgTAP or validate the SQL proposal, Supabase function runtime, Razorpay provider requests, checkout or webhook. SQL remains unapplied and payment endpoints remain undeployed.
- Docs updated: `SITE-STUDIO-ORDER-RETRY-RELIABILITY-REVIEW.md` and `SITE-STUDIO-PUBLISHING-PLANS.md`. Documentation commits: `b21f3af6b8ea6bfc29ba5feb6dde07aec85acecb` and `2b2467b810216dd983719b9c70b3d4149359217c`.

## Receipt reconciliation implementation checkpoint — 25 November 2026

- Added `supabase/functions/_shared/razorpay-reconciliation-core.js` with strict order-by-receipt and captured-payment parsers.
- Added `supabase/functions/reconcile-site-publishing-order/index.ts`: internal-only endpoint requires both verified service-role JWT and a separate high-entropy reconciliation token; Test Mode only; validates unique receipt match, exact order ID/amount/currency/state; attaches recovered provider order; if provider order is paid, separately validates exactly one captured payment before calling the idempotent finalizer.
- Added service-role-only `get_site_publishing_order_reconciliation_context(uuid)` to the inert SQL proposal and pgTAP privilege check. Registered function in `supabase/config.toml` with `verify_jwt = true`.
- Added `tests/site-studio/razorpay-reconciliation-core.test.js` and expanded `tests/site-studio/razorpay-order-edge-contract.test.js`.
- Commits: `c80742d211f66774b1e6fb49610c7146cfc896f3` (core parser), `c8e9aca34b6e5ad4210a29213af64a748cfc0631` (edge function), `63078c84004595d9b99a710038f360d503cc9ee3` (SQL context RPC), `8f643db816d1a6a6f97a81c485a7a845ed91f174` (nullable amount-paid handling), `b8c87e343561baeb27908251c8dbbe491c3d0089` (internal auth), `3f120ca5e523d8625de123133a61ae730b190abe` (function config), `00ded8ba36f1059bac60f47ee2146f502b6c9a59` (parser tests), `fd1e63b31b536bd5bed7a7f0a05475214a1abde6` (pgTAP), `cd4dc44efeba93b11b796561731393591de0d6c8` (finalizer error handling), `cafb5281d0eb109d1d3f66f441517cce04cf4519` (known order fetch), `d78aa520afe173f33d8cb10e9619dccc6ea1ad80` (contract tests), `355201785bb1c390f0defc3cba0995ee5edca3a1` and `aa3b9ab9544ab698ebc3d7daea14841b976ea945` (docs).
- The SQL remains unapplied, the Edge Function is not deployed, and no reconciliation token or Test Mode credentials were configured. No provider API calls, orders, payments or database writes occurred. Checkout remains disabled; Production and Testing001 remain untouched.
- Next: wait for Render build and verify source tests; inspect any failures. Then run SQL/pgTAP only on an isolated disposable local Supabase/Postgres environment before any real backend deployment. Merchant account setup and legal/tax approvals must remain with an authorized adult representative.

### Render verification update — 25 November 2026

- Latest full Preview deployment `dep-dc2vl00429is73fo3ndg` for commit `d698466e7735e97c00d5b174b25a45f8acfb78c1` is confirmed LIVE.
- This build includes the new reconciliation parser tests and Edge Function source-contract tests; the Render prebuild pipeline completed and the Vite production build/static route preparation succeeded.
- This validates the repository's Node/release test pipeline and frontend build only. Render's static build does not deploy or type-check Supabase Edge Functions, apply the SQL proposal, or execute pgTAP. No Test Mode API call was made.
- Next validation must happen in an isolated local Supabase/Postgres environment, including applying the proposal and running pgTAP; do not use Testing001 or Production for this.


### Reconciliation follow-up — 25 November 2026

- Fixed over-escaped Bearer-token parsing in `supabase/functions/reconcile-site-publishing-order/index.ts`; valid internal `Authorization: Bearer ...` headers can now be parsed. Added a source-contract test to prevent regression.
- Commits: `23290b02c3b193b5efea18478c5e0c2b634e9ec7` (parser fix), `855e1c4594a8def2b8f3d89fb9a32ebc1c77d259` (contract test).
- Render Preview deploy `dep-dc2vrap3lhoc73dem4sg` is confirmed LIVE for the contract-test commit. Its prebuild and Vite build completed successfully.
- This does not compile/deploy the Supabase Edge Function, apply the SQL proposal, or run pgTAP. No Razorpay API request or database write occurred. Checkout remains disabled; Production and Testing001 remain untouched.
- Next: validate Edge Function TypeScript and SQL/pgTAP in a disposable local Supabase/Postgres environment. If no isolated runtime is available, keep the backend source-only and do not deploy it.

- Added a Preview prebuild Deno type-check for `reconcile-site-publishing-order/index.ts`; it passed on deploy `dep-dc2vsdobsu4s739nqdf0`.
- Verified in that build: 3/3 existing Deno runtime tests passed; 963/963 Site Studio Node tests passed; 0 failures. Vite build/static route preparation also succeeded.
- This still does not apply the SQL proposal or run pgTAP; the function remains source-only and undeployed.


## Billing proposal constraint correction — 25 November 2026

- Corrected `supabase/validation/site_studio_one_time_orders_proposal.sql`: paid `active` billing rows may retain the immutable first-publication/trial-expiry pair when upgrading from trial, or have both timestamps null for a paid-only account.
- The original `site_billing_trial_timestamps_immutable` trigger is preserved; no timestamp reset workaround is introduced.
- Added source-contract assertions for both valid row shapes and for preserving the trigger.
- This is not a migration and has not been run on PostgreSQL. Account-wide trial enforcement, legacy reconciliation, public entitlement gating, and expiry unpublishing remain open. Checkout remains disabled; Testing001 and Production remain untouched.


### Paid trial upgrade constraint verification — 25 November 2026

- Corrected the active-row constraint in the one-time-order SQL proposal without clearing immutable trial timestamps or dropping the timestamp-protection trigger.
- Added a regression contract for both paid-only and trial-upgrade active rows.
- Render Preview deployment `dep-dc303do429is73fod34g` for commit `64364d9b3104ad542d9934223fde79c51968a40c` is **LIVE**.
- Build log confirms **964 tests passed, 0 failed**, Vite production build succeeded, and Render static routes were prepared.
- This validates source-contract tests and frontend build only; it does not execute SQL/pgTAP or deploy/test Supabase Edge Functions.


## Account trial claim idempotency hardening — 25 November 2026

- Fixed the claim proposal's retry order: it now returns an existing owner claim before checking project billing history. This prevents the first publication's own billing row from breaking a retry.
- New claims require an active account and fail closed if any pre-existing per-project billing row exists, pending explicit legacy/trial reconciliation.
- Added regression contracts for active-account verification, fail-closed history handling and returning the original claim with `created_now=false`.
- The earlier trial-timestamp constraint warning was a false positive because the original SQL's final OR branch already allowed active rows with valid immutable timestamps. The proposal now makes both valid active-row shapes explicit; this is a clarity improvement, not a proven functional bug fix.
- This source-only work is not a migration. The A/B trial publication-scope decision, database validation, public entitlement enforcement and expiry/unpublish remain open.


### Account trial claim pgTAP proposal coverage — 25 November 2026

- Added `supabase/tests/site_studio_account_trial_claim.test.sql` covering owner-primary-key uniqueness, exact 24-hour claim window, RLS, SECURITY DEFINER/empty search path and direct-access denial for client/service roles.
- This pgTAP file is a test artifact only; it has not been run because no confirmed disposable local Supabase/Postgres environment is available.


## Billing Edge Function source validation — 25 November 2026

- Extended the Render prebuild Deno check to all three billing Edge Functions: create order, order-paid webhook and reconciliation.
- Added an explicit source-contract test for the order webhook's security sequence: bounded raw bytes, HMAC verification before parsing, Test Mode, and service-role finalization.
- Render Preview `dep-dc30660429is73foetk0` for commit `d5f7fb49a5d6b596052d0eb9d04d2fc129ce10ec` is **LIVE**; build reports 966 tests passed, 0 failed.
- No Supabase function was deployed; SQL and pgTAP remain unexecuted; checkout remains disabled.


## Latest billing source checkpoint — 25 November 2026

- Account-trial claim retries now return the original owner claim before historical billing checks; first-time claims require an active account and fail closed when any billing row already exists.
- Added `supabase/tests/site_studio_account_trial_claim.test.sql` for isolated pgTAP verification of owner uniqueness, trial-window constraint, RLS, SECURITY DEFINER configuration and direct-access grants. The pgTAP test is authored but not executed.
- The Render prebuild now Deno-checks all three one-time billing Edge Functions and includes an order-webhook security-sequence contract.
- Latest Preview deployment `dep-dc307n26bj7c73cfstk0`, commit `55c37c39b3aab19bb0de34209013328aed3f5b8c`, is **LIVE**. Build reports **966 tests passed, 0 failed**, Deno checks completed, and Vite build/static route preparation succeeded.
- SQL proposal and pgTAP remain unexecuted. Supabase Edge Functions remain undeployed. Trial scope A/B, legacy grandfathering, public entitlement enforcement and expiry unpublishing remain open. Checkout remains disabled; Production and Testing001 remain untouched.


## Trial scope decision and claim hardening — 25 November 2026

- Product decision approved after recommendation: **Option A — one selected website per account** receives the single 24-hour trial. Republish of that same site reuses the original window; a second site cannot inherit or restart it. Paid entitlements remain per-site.
- Hardened `supabase/validation/site_studio_account_trial_claim_proposal.sql`: an existing claim is resolved before current account-activity and billing-history checks; only the original `claimed_project_id` receives the idempotent retry result. A different project under the same owner fails with `account_trial_already_claimed_for_another_site`.
- Updated `tests/site-studio/account-trial-claim-contract.test.js` and the account-entitlement/publishing-plan docs.
- Source proposal only. No SQL/pgTAP execution, migration, Supabase function deployment, Testing001 or Production write, checkout, or payment action occurred. Public entitlement enforcement, expiry unpublish, legacy grandfathering and disposable-Postgres validation remain open.


### Trial claim concurrency follow-up — 25 November 2026

- Closed a race in the owner-keyed trial claim proposal: after `INSERT ... ON CONFLICT DO NOTHING`, the function now re-checks that the row returned by the owner-key reread belongs to the requested project. A concurrent request for another project cannot inherit the winning site's claim.
- Added source-contract coverage for both the existing-claim retry guard and the post-conflict reread guard.
- Still source-only; no PostgreSQL/pgTAP execution, SQL application, Supabase deployment, or customer entitlement change. Disposable-database concurrency tests remain required.


### Selected-site trial source verification — 25 November 2026

- Product scope A is approved: exactly one selected website per owner receives one 24-hour trial. The account claim binds to that project; retries for it are idempotent, while a different project is rejected both on the existing-claim path and after an `ON CONFLICT` race.
- Code checkpoint `637df74ad041d9a00ba0328e1f72c4a3aad52102` is LIVE on Render Preview as `dep-dc30be0429is73foi9ag`. Build evidence: **966 Site Studio tests passed, 0 failed**; 3 Problem Reports Deno tests passed; Deno type-check command ran for all three billing Edge Functions; Vite production build and Render static route preparation succeeded.
- Latest continuity/documentation checkpoint `87c222cc566f2eab0a04d94a210f3a5fea1940cc` is LIVE as `dep-dc30bth3kesc73db0gbg`.
- These checks validate source contracts and static build only. The account-claim SQL is still a proposal, the claim is not integrated into `publish_site_version`/the publication trigger, pgTAP has not run, public slug/RLS/form/asset enforcement and expiry unpublish are not implemented, and legacy customer classification remains unresolved.
- Checkout stays disabled. No SQL was applied, no Supabase Edge Function was deployed, and Testing001/Production remain untouched.


### Canonical active-account helper alignment — 25 November 2026

- Corrected the trial-claim SQL proposal to use the existing `private.is_active_account_for_write()` helper from `20261113100000_site_studio_active_account_write_guards.sql`; the initially referenced `public.is_account_active_for_user(uuid)` helper was not defined by the Site Studio migration set.
- The helper also takes the established per-user transaction advisory lock. The Node source test now reads the canonical migration and verifies both the function definition and lock contract.
- Still source-only. PostgreSQL/pgTAP validation is required to prove nested SECURITY DEFINER execution and lock behavior. No database, Testing001, Production or payment changes.


### Selected-site first-publication integration proposal — 25 November 2026

- Added inert SQL proposal `supabase/validation/site_studio_selected_site_trial_publication_integration_proposal.sql`: the first-publication trigger calls the private owner claim, checks exact project binding, and creates the per-site trial row using immutable claim timestamps without overwriting existing billing rows.
- Added `tests/site-studio/selected-site-trial-publication-integration.test.js` covering owner binding, first-insert-only behavior, no republish reset, active-account guard, and the current public entitlement gaps.
- Important activation blocker confirmed from migrations: `get_published_site` and anonymous RLS policies are publication-only; `site-studio-assets` bucket is public. Trial expiry cannot safely stop public content/assets yet. Do not apply this proposal until all public read, form, direct-RLS, asset and expiry/unpublish paths are designed and validated on disposable PostgreSQL.
- No SQL execution, database write, Supabase deployment, Testing001/Production change, checkout or payment action.


### Selected-site publication integration source verification — 25 November 2026

- Source commit `91fd00d660137d8cd65670d8b576df4948c97e99` is LIVE on Render Preview as `dep-dc30fbsmkgac739pkvb0`.
- Build evidence: **972 Site Studio tests passed, 0 failed**; 3 Problem Reports Deno runtime tests passed; Deno type-check ran for all three one-time billing Edge Functions; Vite production build and Render static route preparation completed successfully.
- Added the inert first-publication trigger integration proposal and static contract tests. It is not a migration and is not applied.
- The latest public-access audit confirms the slug resolver/RLS remain publication-only and the site asset bucket remains public. Therefore trial expiry cannot yet safely stop all public reads/assets. The trigger proposal remains activation-blocked until end-to-end entitlement enforcement and expiry/unpublish are validated on disposable PostgreSQL.
- Latest docs checkpoint is being auto-deployed separately; check Render before calling the newest documentation commit LIVE. No SQL, Testing001, Production, Supabase function or payment changes occurred.


### Public entitlement and expiry proposal — 25 November 2026

- Added `supabase/validation/site_studio_public_entitlement_enforcement_proposal.sql` and `tests/site-studio/public-entitlement-enforcement-contract.test.js`.
- One canonical predicate is proposed for public RLS reads, the published-site RPC, public privacy snapshots, and BEFORE INSERT guards for legacy enquiries and unified form submissions.
- A private rollout flag defaults OFF. Legacy-review sites remain accessible pending explicit grandfathering approval. Missing billing rows deny access only after activation.
- A bounded service-role expiry worker uses `FOR UPDATE SKIP LOCKED`, pauses expired trial/paid/grace rows, unpublishes sites and returns projects to draft while preserving drafts, versions, assets and submissions.
- Design notes: `docs/SITE-STUDIO-PUBLIC-ENTITLEMENT-AND-EXPIRY.md`.
- **Not activation-ready:** public storage bucket is still public and both public renderer/editor use `getPublicUrl()`. Private bucket, editor signed URLs, and entitlement-checked public asset signing are still required. No SQL execution, pgTAP, storage setting, function deployment, scheduler, Testing001 or Production changes.


### Private asset delivery source preparation — 25 November 2026

- Added `site-public-asset-urls` Edge Function (JWT-protected in `supabase/config.toml`): validates canonical entitlement, active publication/version and asset references in the current document, then issues 60-second signed URLs with no-store headers. Max 40 assets/request and 4 KiB body.
- Added shared `collectReferencedAssetIds` helper and Deno tests for nested references/imported tree JSON.
- Added private storage proposal with authenticated owner-folder SELECT policy and no anonymous SELECT policy.
- Added async public/owner asset URL resolvers; both public renderer paths and editor preview/upload paths can switch to signed URLs using `VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY=true`.
- Feature flag is not set, public bucket remains public, and Edge Function/SQL are undeployed/unapplied. Do not enable or privatize storage until the full path is validated on disposable Supabase and Preview.


### Public asset proxy revision — 25 November 2026

- Replaced the unused signed-URL issuer with `supabase/functions/site-public-asset/index.ts`: unauthenticated GET proxy for `<img>` requests, rechecking entitlement/publication/version and current-document asset reference on every request, then streaming the private object with a 5 MiB cap, image MIME allowlist and `Cache-Control: no-store`.
- The shared imported-tree asset-reference validator has Deno tests. `verify_jwt = false` is intentional only for this public image endpoint; authorization is enforced inside the handler using service-role database checks. Owner/editor preview URLs remain signed and owner-authorized.
- Frontend private-delivery flag remains unset/false. Bucket remains public; SQL and Edge Function remain unapplied/undeployed. No customer access changed.


### Public entitlement and expiry source follow-up — 25 November 2026

- Canonical entitlement predicate now also requires `site_projects.status = 'published'`, so the direct RLS paths, public RPC, forms and asset proxy share the same published-state check.
- Expiry worker refuses to run while the enforcement flag is off; once enabled it handles missing billing rows, expired trial/paid/grace rows, and paused/cancelled rows, locks publication rows with `FOR UPDATE ... SKIP LOCKED`, and preserves content.
- Private-bucket owner SELECT policy now also requires the owner account to be active.
- No SQL, storage setting or Supabase function was applied/deployed.


### Expiry/payment race closure — 25 November 2026

- Hardened expiry worker against concurrent payment/renewal: after candidate selection it rechecks the current billing status and exact trial/period/grace expiry inside the billing UPDATE predicate. A payment that changes status or extends the period prevents stale expiry action.
- Publication unpublish/project draft updates now use only rows actually changed by the billing update, plus missing-billing candidates rechecked to ensure a billing row was not created in the meantime.
- Added static regression assertions. Actual row-lock/payment concurrency tests remain blocked on a disposable PostgreSQL/Supabase runtime.


### Public entitlement pgTAP coverage — 25 November 2026

- Added `supabase/tests/site_studio_public_entitlement_enforcement.test.sql` for future disposable-local validation of rollout flag default, canonical predicate privileges, direct public RLS policies, form/enquiry triggers and service-role-only expiry worker.
- This pgTAP file is authored only and has not run. No local disposable Postgres/Supabase runtime was available; Testing001 and Production remain untouched.

## Current verified checkpoint — 25 November 2026, 03:34 IST

- Latest Render Preview deployment is **LIVE**: `dep-dc310qi0h27s73cl5kig`, commit `916c2aeaa4dacd5523183c08f65e26524a60f2c8`, URL `https://dimw-stack-preview-20261123-p0rm.onrender.com/`.
- Build verification: **988 Node tests passed, 0 failed**; Deno runtime suite **6 passed, 0 failed** (Problem Report plus public asset reference helper); Deno type-check command ran for create-order, Razorpay webhook, reconciliation, and public asset proxy functions; Vite production build and Render static route preparation succeeded.
- Public entitlement proposal covers canonical billing predicate, anonymous RLS reads, published-site RPC, public privacy snapshots, legacy enquiry and unified form submission insert triggers, and a bounded service-role expiry worker. The worker checks the rollout flag, processes missing/authorization-required/expired trial/paid/grace/paused/cancelled rows, rechecks current billing state after lock waits to avoid overriding concurrent payment, and preserves content.
- Public asset delivery source prepared: public image proxy checks entitlement/publication/current document on every GET and streams private objects with a 5 MiB cap, MIME allowlist and no-store headers. Owner/editor reads use owner-signed URLs. Both frontend paths are feature-flagged.
- Added disposable pgTAP contract `supabase/tests/site_studio_public_entitlement_enforcement.test.sql`; not run.
- **Activation remains blocked:** SQL proposals remain under `supabase/validation/`, not applied; pgTAP not executed; `site-public-asset` Edge Function not deployed; bucket remains public; private-storage proposal not applied; `VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY` not enabled by this work; expiry scheduler not configured; legacy grandfathering still needs explicit policy. Trial claim is not yet integrated into the real publish RPC. Checkout remains disabled.
- Production and Testing001 untouched. No database writes, storage changes, Supabase deployments, payments or customer data modifications.


### Public asset proxy rate-control gate — 25 November 2026

The unauthenticated image proxy still needs an abuse/rate-control layer and request/egress monitoring before customer activation. Existing UUID/asset-reference checks, entitlement validation, MIME allowlist, 5 MiB cap and no-store response are not a substitute for rate limiting. No public proxy deployment occurred.


## Public asset proxy pre-download size guard — 25 November 2026

- Hardened the public image proxy: Storage info(path) metadata is checked before downloading the object; requests fail closed for unknown/invalid/zero/over-3-MiB sizes. Downloaded Blob size must match the preflight size and remain within the limit.
- Aligned the private-bucket proposal to a 3 MiB bucket upload cap and added a migration preflight that aborts if any existing object has invalid/missing size metadata or exceeds the cap. No assets are deleted.
- Updated public-asset-issuer-contract.test.js to guard the pre-download ordering and size limit.
- Supabase documentation confirms info(path) returns file size: https://supabase.com/docs/reference/javascript/file-buckets-info.
- Local validation capability check: this execution environment has Node/npm but no Docker, Podman, PostgreSQL, psql, Supabase CLI or Deno binary. No disposable PostgreSQL/pgTAP run is possible here.
- No SQL was applied; no Edge Function deployed; no bucket changed; public feature flag remains off; checkout remains disabled; Testing001 and Production remain untouched.
- Latest docs-only Render checkpoint before this change (78d69543) is LIVE. This new source checkpoint still needs Preview build/test verification.


## Public asset preflight contract alignment — 25 November 2026

- Finalized the pre-download asset size test so it asserts the exact info-before-download order and the path-based download call.
- The private storage proposal now consistently contains a size preflight, 3 MiB bucket limit and the existing owner-read policy in one ordered SQL file.
- Source-only. The proposal is still inert; no database, storage, Edge Function or payment state changed.


## Public asset pre-download guard — Preview verified 25 November 2026

- Source commit: e057720c3cb8e97f47a46d095d187ff30f534e95.
- Render Preview deployment: dep-dc381tgjo6nc73ecvulg — LIVE. The release pipeline completed the Node Site Studio suite, 6 Deno runtime tests, Deno type-check for the relevant Edge Functions, Vite production build and Render route preparation.
- The public image proxy checks Storage info(path) metadata before download, rejects unknown/invalid/zero/over-3-MiB objects, and confirms the downloaded Blob size matches the metadata. The private-storage proposal sets a 3 MiB upload limit and blocks if any existing object has missing/invalid or oversized size metadata.
- Rate limiting and request/egress monitoring remain required before exposing the unauthenticated public proxy to customer traffic.
- All database/storage changes remain proposals only. No SQL was applied; no Edge Function deployed; the bucket remains public; the entitlement flag remains off; checkout remains disabled; Testing001 and Production remain untouched.
- Disposable PostgreSQL/pgTAP validation remains blocked because no local PostgreSQL, Docker, Podman or Supabase CLI runtime is available in this execution environment.


## Private-delivery upload-limit alignment — 25 November 2026

- The editor now enforces the same 3 MiB image ceiling as the private asset proxy and proposed private bucket when `VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY=true`.
- Existing public-bucket mode retains its current 5 MiB upload limit, avoiding an unannounced restriction before the private-delivery rollout.
- Added a source contract to prevent the two modes' upload limits from drifting.
- Source-only Preview change. Private delivery remains off; no SQL, bucket setting, Edge Function deployment, Testing001 or Production change.


## Upload-limit regression assertion correction — 25 November 2026

- The first Preview build for the conditional 3 MiB private-delivery upload limit failed one legacy source-contract assertion that still expected the old hard-coded 5 MiB expression. The implementation itself was not the failure.
- Updated `app-contract.test.js` to assert the conditional 3 MiB private / 5 MiB public mode limit and its use in upload validation. No application logic changed in this correction.
- Re-run Preview build is required before this checkpoint is marked verified.


## Conditional upload cap Preview verification — 25 November 2026

- The first build exposed one stale test assertion expecting the previous hard-coded 5 MiB expression; that assertion was updated to verify the conditional limit. No application runtime failure was involved.
- Corrected checkpoint `832818a749b5819f3da448c5e11a769f7e829d0d` is LIVE on Render Preview as `dep-dc385q5g1s2s73e9bksg`.
- Build evidence: **995 Node tests passed, 0 failed**; Deno runtime suite **6 passed, 0 failed**; Deno type-check command ran for all three billing Edge Functions and the public asset proxy; Vite build and Render static route preparation succeeded.
- Upload validation is 5 MiB in the existing public-bucket compatibility mode and 3 MiB when private asset delivery is enabled, matching the proxy and private-bucket proposal.
- This remains Preview/source validation only. The private-delivery flag is off, the bucket remains public, no SQL was applied, no Edge Function deployed, checkout remains disabled, and Testing001/Production remain untouched.


## Publishing price consistency correction — 25 November 2026

- Reconciled the canonical customer offer: 1 month ₹300, 3 months ₹700, 6 months ₹1,200 (all one-time, no automatic renewal).
- The customer-facing plan document already specified ₹700, but the shared price module and one-time-order SQL proposal still used ₹600 / 60,000 paise. Aligned the shared server/display catalog, proposed database constraints and order-plan amount mapping to ₹700 / 70,000 paise.
- Updated the Node pricing regression and disposable pgTAP constraint expectation. Added a cross-layer assertion so the shared catalog, SQL order allowlist and database contract cannot silently drift.
- Updated the backend proposal document to the same price. Three-month discount against three separate monthly purchases is now ₹200.
- Source-only changes. No SQL was applied, no payment functions deployed, no checkout enabled, and no Testing001 or Production changes. Preview build verification is still required.


## Customer journey safeguards — Preview verified 25 November 2026

- Corrected the entitlement proposal so the expiry worker also unpublishes active/grace records whose required expiry deadline is missing, matching the canonical public predicate's fail-closed behavior.
- Corrected first-publication integration so an already-verified, unexpired one-time paid plan purchased before first publication is preserved and can publish without consuming a trial. Legacy, subscription-backed, expired or ambiguous rows require reconciliation. An expired account trial cannot be reused by republishing.
- Added Node source-contract tests for paid-before-first-publication, owner binding, ambiguous billing rejection, expired-trial rejection and missing active/grace deadlines.
- Render Preview deployment `dep-dc38l2p1hdas738f8p4g` is **LIVE** on commit `b7acf467fbbc6e93f38aaae353035ce8ba0cc7b4` at `https://dimw-stack-preview-20261123-p0rm.onrender.com/studio`. Verified build: **999 Node tests passed, 0 failed**; **6 Deno tests passed**; all **7 theme-isolation checks passed**; Edge Function origin/authorization contracts passed; Vite production build and Render route preparation succeeded.
- Verification is source/build-only. No PostgreSQL/pgTAP execution, real Razorpay test transaction, authenticated customer acceptance, or expiry scheduler run was performed. No SQL applied, Edge Function deployed, Storage changed, checkout activated, or Testing001/Production changed.
- Next blockers: disposable PostgreSQL/Supabase validation of the full migration + trial + order + expiry concurrency path; legacy/grandfathering decision; private asset bucket/proxy activation with abuse controls; adult-authorized merchant/tax/legal onboarding; end-to-end customer acceptance.


## Billing Preview copy accuracy — 25 November 2026

- Corrected the Billing screen's heading, paid-plan labels and empty-sites message so they no longer imply that the 24-hour trial or checkout is already available.
- Prices are explicitly labelled as planned one-time prices; the empty state says the trial will start on first publication only after trial activation is enabled.
- Added regression assertions for the inactive Preview state and to prevent the previous live-sounding copy from returning.
- UI/source-only change. Checkout, trial claims, expiry enforcement and payment functions remain inactive.

## One-time Razorpay pre-deployment audit — 25 November 2026 (latest)

- Current prices remain ₹300 / 30 days, ₹700 / 90 days, and ₹1,200 / 180 days. One-time purchases only; no automatic renewal. The 24-hour free trial remains payment-method-free and once per account.
- The user reports that an adult account holder added the three Razorpay Test Mode API secrets to Testing001. Supabase tooling cannot safely verify secret presence or values; never request or expose credential values. The webhook secret and reconciliation token are separate server-side secrets.
- Read-only Testing001 inspection confirms ACTIVE_HEALTHY, migration history still ends at 20261124120810, and the one-time order SQL proposal remains unapplied. The four new order/payment/reconciliation Edge Functions are not deployed.
- Direct read-only SQL confirms 30 existing billing rows (22 legacy_review, 8 trialing), all currently at 30000 paise. None may be used as a test fixture or modified. The new order table and lifecycle RPCs are absent.
- Reviewed the SQL proposal and four Edge Function implementations. The source has server-derived plan amounts, Test Mode key-prefix enforcement, authenticated owner checks, checkout HMAC verification, provider-side captured-payment confirmation, signed order.paid webhook parsing, event/payment deduplication, and ambiguous provider-request reconciliation.
- The deployed private webhook ledger has signature_verified_at NOT NULL with a now() default, so the proposal's insert omission is compatible. Its current event-type constraint does not yet allow order.paid; the proposal adds it. Deploying the new webhook before the migration would fail.
- Supabase advisor still reports existing unrelated findings: nine RLS-enabled/no-policy private or demo tables, five legacy authenticated-callable SECURITY DEFINER functions, and leaked-password protection disabled. No unrelated settings, policies, or grants were changed.
- No migration, Edge Function deployment, secret mutation, checkout enablement, provider transaction, customer/Billing row, Auth user, or Production resource was changed in this audit.

**Next:** validate the complete SQL on a genuinely disposable PostgreSQL/Supabase environment, then arrange a dedicated disposable owner/site fixture. Only after that review and adult-authorized merchant/test administration should Testing001 migration/function deployment be considered. Checkout stays disabled. Do not use existing Testing001 customer rows or Production.
## Zero-cost billing SQL validation — 25 November 2026

- Added an in-memory PGlite execution test to the Render Preview prebuild, so the complete one-time Orders SQL proposal is now actually executed against a PostgreSQL-compatible engine without creating paid infrastructure or changing Testing001.
- The first SQL execution found and drove fixes for two real finalizer errors: ambiguous `project_id` conflict target and a base-table reference hidden by an INSERT alias. These were corrected and guarded by static regression assertions.
- The PGlite runtime contract covers plan amounts/durations, idempotent order intent, provider claim/attachment, captured-payment finalization, duplicate finalization, duplicate event delivery, altered-payload collision, and period extension. It does not establish genuine multi-session concurrency, full Supabase Auth/RLS behavior, or live Razorpay delivery.
- A read-only Testing001 compatibility query found 0/30 existing Billing rows violate the proposed amount or trial-window checks. No rows changed.
- Keep SQL proposal unapplied, four new Edge Functions undeployed, checkout disabled, and Production untouched. Next: verify the entire Preview build, add remaining synthetic edge-case coverage, and only later consider Testing001 deployment with the adult-authorized merchant representative and dedicated disposable owner/site fixture.
### Preview verification result — 25 November 2026

- Render deployment `dep-dc3b765bedkc73dgigj0` is LIVE on commit `ddae10fe37834bfd80fec3f742bd3cce93ba1ce2`.
- Full build: Node 1012 passed / 0 failed; Deno runtime 6 passed / 0 failed; PGlite one-time Orders SQL execution 1 passed / 0 failed; four new billing Edge Functions plus private asset handler type-check completed; seven theme-isolation checks passed; Vite production build succeeded.
- The PGlite execution found and helped correct two SQL finalizer defects. This is still embedded single-process SQL execution, not real multi-session PostgreSQL concurrency or full Supabase integration.
- Testing001 remains unchanged; all 30 existing Billing rows passed the proposed amount/trial-window compatibility query. Checkout remains disabled; no payment or Production action occurred.
## Legacy billing and trial-upgrade SQL checkpoint — 25 November 2026

- PGlite test now seeds isolated synthetic trialing, legacy-review and subscription-linked account states.
- Normal trial account can create a one-time plan order; payment finalization preserves the original first-publication and 24-hour trial-expiry timestamps and starts the paid entitlement no earlier than trial expiry.
- Legacy-review and subscription-linked accounts are explicitly blocked from the new one-time order flow with `legacy_billing_review_required`.
- One failed run was caused by an invalid synthetic active-account fixture lacking a paid-period end. The fixture was corrected to a valid trialing row; no application SQL behavior was relaxed.
- Render Preview `dep-dc3ba35bedkc73dgli10` LIVE on `d3f9a1f09d8153942e78c21daafad273d58d8569`. Verified: PGlite 1/0, Deno 6/0, Node 1,012/0, seven theme-isolation checks, Supabase Edge Function origin/authorization contracts and Vite build.
- Limitations remain: no real multi-session PostgreSQL concurrency, full Supabase Auth/RLS integration, authenticated browser E2E, or live Razorpay Test Mode event delivery.
- Testing001 remains unchanged; proposal unapplied; payment functions undeployed; checkout disabled; Production untouched.


## BHAVISHYA email/password authentication — Preview checkpoint (25 November 2026)

- Replaced the separate `/bhavishya/` login's Google-only sign-in with Supabase email/password sign-in for the existing authorised owner email. No public registration route was added.
- Preserved session restoration, the exact authorised-email check, `profiles.platform_role = owner` verification, and the existing verified-TOTP MFA challenge/verify flow requiring AAL2 before rendering the owner workspace.
- Updated `tests/site-studio/bhavishya-dashboard.test.js` to assert password sign-in, no OAuth-only requirement, no public registration, owner-role verification and the existing MFA flow.
- Render Preview deployment `dep-dc3bq54mds9s73d5pam0` is **LIVE** on source commit `32e9806af1a7d47595f4003ebfdef1a5db28d2b9`. Verified build: **1,015 Node tests passed / 0 failed**, **6 Deno runtime tests passed / 0 failed**, **1 PGlite one-time-order SQL runtime test passed / 0 failed**, release/theme checks passed, Vite build succeeded, and the static `dist/bhavishya/index.html` route artifact was prepared.
- A preceding intermediate build for the app-only commit failed because its old regression test still required Google OAuth; the immediately following commit updated the test and the final deployment passed. No production resource was affected.
- Owner-side prerequisite remains unverified: an authorised adult account holder must ensure the existing owner account can use Supabase email/password sign-in and set/reset its password through the provider's own secure flow. Never send credentials or OTPs to ChatGPT. The owner profile and verified MFA factor must already exist; no Auth user, profile, role, MFA setting or provider configuration was changed here.
- This verifies source/build only, not a real owner login or live admin API authorization. Dashboard management data, customer support inbox, billing overview and all other admin modules remain unconnected placeholders. Problem-report intake and SQL proposals remain disabled/unapplied. Trial activation, public entitlement enforcement, expiry/reminders and paid checkout remain disabled. Testing001 and Production remain untouched.


## Synthetic PostgreSQL validation — selected-site trial and public expiry (25 November 2026)

- Added `tests/site-studio/entitlement-pglite.test.ts` and wired it into `test:billing-sql-runtime`. The test executes the account-keyed trial claim, first-publication integration, public entitlement/RLS/resolver, submission guards and bounded expiry worker SQL proposals against a fresh in-memory PGlite database with synthetic owners/sites only.
- Verified in the same fixture: exact 24-hour server-side claim window; same-site retry does not reset the clock; second-site claim and cross-owner claim are rejected; existing legacy publication is preserved; a valid paid entitlement survives first publication; expiry is denied at the resolver/RLS/submission boundary; the worker pauses/unpublishes expired sites and missing-billing sites while preserving drafts/version history; legacy_review remains untouched; worker retry is idempotent; privileged grants are restricted.
- Render Preview deployment `dep-dc3bsb9ia8rs73avuso0` is **LIVE** for commit `f554739cca7368c762959bee37aa25c6668cf5f6`. Build verified **1,015 Node tests passed / 0 failed**, **6 Deno runtime tests passed / 0 failed**, **2 PGlite SQL runtime tests passed / 0 failed** (one-time orders + trial/public expiry), all 7 theme-isolation checks passed, Supabase Edge Function origin/authorization contracts passed, and Vite/static route build succeeded.
- This is an isolated PostgreSQL-compatible, single-connection fixture. It is not a real multi-session concurrency test, full local Supabase stack, pgTAP execution, live Auth/RLS acceptance, asset-delivery test, or provider test. No SQL was applied, no Edge Function was deployed, no scheduler was enabled, and no Testing001 or Production records/settings were changed.
- Activation remains blocked: account-trial and entitlement SQL are still proposals; the trial claim is not integrated into the deployed publish transaction; public enforcement flag remains OFF; legacy/grandfathering policy remains unresolved; the asset bucket remains public and the private-asset proposal is unapplied; expiry worker is not scheduled; reminders are not implemented. Checkout remains disabled. BHAVISHYA admin data modules and customer Help/Feedback inbox remain placeholders.


## Continued Publish / BHAVISHYA Preview work — 25 November 2026

- Added `tests/site-studio/entitlement-pglite.test.ts` and included it in `test:billing-sql-runtime`. It runs the account-wide selected-site trial claim proposal, first-publication integration proposal, and public entitlement/expiry proposal against a disposable in-memory PGlite schema with synthetic owners/sites. It verifies a 24-hour server-time claim, idempotent same-site retry, cross-site and cross-owner rejection, pre-existing legacy publication preservation, paid entitlement preservation, public resolver denial after expiry, enquiry/form submission denial, service-role-only expiry worker, idempotent unpublish, and draft/version preservation. The combined PGlite suite reports **2 passed / 0 failed**. This is proposal validation only; no SQL was applied to Testing001 or Production.
- Improved the public unavailable state. It now shows a styled, responsive neutral message and owner recovery link to `/studio`; backend error text and billing/account/draft details are not exposed. It deliberately does not claim that every missing public site is expired: an approved public status resolver is still needed to distinguish expired from unpublished/unknown slugs without leaking private data. Added regression tests; Site Studio suite is **1,017 passed / 0 failed**.
- Removed stale Google-only wording/state naming from BHAVISHYA owner email/password login while retaining the exact owner-email and `profiles.platform_role = owner` checks and verified TOTP AAL2 gate. No Auth/provider configuration or account was changed.
- Latest Render Preview deploy is **LIVE**: `dep-dc3burpoiias73asokn0`, source commit `6d83999d66c1f153d278c71d8b8327c4e6126802`, Preview URL `https://dimw-stack-preview-20261123-p0rm.onrender.com/studio`. The immediately preceding code/test deploy `dep-dc3buj4q7r0c73d6p79g` also reached LIVE; its build log confirmed **1,017 Site Studio tests passed** and **2 PGlite SQL tests passed**. The current login-copy commit subsequently reached LIVE.
- Still disabled/unapplied: account-wide trial claim and first-publication integration SQL proposals; public entitlement/expiry rollout; reminder persistence/deduplication; paid checkout and payment finalization deployment; customer help/feedback intake; admin reports inbox and customer/billing data modules. The public unavailable screen is generic and is not proof of expiry enforcement.
- Owner prerequisite: authorised adult account holder must verify the existing owner account can sign in using Supabase email/password and already has a verified TOTP factor. Do not share credentials or OTPs in ChatGPT. No database, Testing001, Production, `main`, Razorpay account, or live payment operation was changed.
- Next engineering step: add an isolated, server-authoritative expiry-status resolver plus reminder ledger/RPC and validate it in PGlite; then complete the customer help/feedback persistence and owner-authorized admin inbox. Keep all activation behind the approved migration/provider gate.


## Trial reminder implementation checkpoint — 25 November 2026

- Added proposal-only SQL at `supabase/validation/site_studio_trial_reminders_proposal.sql`. It creates a private per-site/per-expiry/per-milestone delivery ledger, owner-derived `get_my_site_trial_reminders()` and owner-scoped `dismiss_my_site_trial_reminder()` RPCs. The read RPC uses `statement_timestamp()` on the database, returns `server_now` and server-calculated `remaining_seconds`, chooses only the currently relevant 12h/3h/1h milestone, skips expired trials, and uses a unique constraint to prevent duplicate deliveries. It creates in-app notifications only; no email/SMS/WhatsApp delivery.
- Added `tests/site-studio/trial-reminders-pglite.test.ts`. The isolated PGlite suite verifies 12h, 3h and 1h boundaries, deduplication on repeated loads, replacement of stale milestones, dismissal, expired-trial suppression, owner isolation and direct table/RPC privilege boundaries. Combined SQL runtime tests: **3 passed / 0 failed**.
- Added `SiteTrialReminderPanel` to My Sites and Publishing Plans, with server-supplied remaining time, View plans and Dismiss actions, responsive styling, and a `VITE_SITE_TRIAL_REMINDERS_ENABLED` gate that defaults OFF. Added UI regression tests. Site Studio suite: **1,020 passed / 0 failed**.
- Render Preview deployment `dep-dc3c0eseh2vc739vpfa0` is **LIVE**, source commit `314f49d3975010406496a5156a71e02642cf339e`, Preview URL `https://dimw-stack-preview-20261123-p0rm.onrender.com/studio`. Verified build logs: **1,020 Node tests passed**, **6 Deno runtime tests passed**, **3 PGlite SQL tests passed**, Vite build completed, and BHAVISHYA static route artifact was prepared.
- One earlier build failed on an ambiguous `project_id` reference in the reminder proposal. The conflict target was changed to the named unique constraint; the subsequent Preview build passed all three PGlite tests. The earlier failed build is not the current deployment.
- The reminder SQL remains a proposal and has not been applied to Testing001 or Production. The UI feature flag remains OFF. No customer sees these reminders until the authorised migration/review process is completed and the flag is separately enabled. Trial activation, public expiry enforcement, payment checkout, and financial Edge Function deployment remain disabled.
- Next engineering step: complete the public expiry status resolver and owner-safe expired-site screen against the approved entitlement model, then implement private customer Help/Feedback submission and the owner-authorized admin inbox. Keep all database/provider activation gated.


## Public expiry status resolver and visitor screen — 25 November 2026

- Added public.get_public_site_availability(text) to the proposal SQL. It returns only expired or unavailable, uses an empty search_path, and does not return owner identity, billing details, draft content, or publication documents.
- The resolver retains first-publication billing timestamps, so it can identify an expired trial/paid/grace entitlement after the cleanup worker moves the project to draft and clears the publication pointer. Unknown slugs and other unavailable states share the generic result.
- The resolver checks the private billing enforcement switch first. With the switch OFF or missing, it returns unavailable; the visitor UI then continues through the existing get_published_site flow. Applying the proposal alone therefore does not change existing visitor access.
- Updated SiteStudioPublicPage to show “Publishing period ended” only after the server explicitly returns expired. Unknown, unpublished, disabled-rollout, and resolver-error cases retain the neutral unavailable/loading behavior. The owner recovery link goes to /studio; saved content is neither exposed nor deleted.
- Added the public expiry contract test and expanded the disposable PGlite entitlement test for disabled-rollout behavior, generic unknown-slug handling, and expired status after cleanup. Render Preview source commit 0f73393e255f3b6ebf6eb90a23a4637e8a28918b is LIVE as deployment dep-dc3c6rm0tbcc73d51qq0.
- Verified Render build: 1,022 Node tests passed / 0 failed, 6 Deno runtime tests passed / 0 failed, 3 PGlite SQL runtime tests passed / 0 failed, Vite production build completed, and the BHAVISHYA static dashboard route was prepared.
- Preview source validation only. The public entitlement SQL remains unapplied; no rollout flag is enabled; no scheduler, storage-bucket change, public asset proxy deployment, checkout, or payment function deployment was performed. Testing001 customer data and Production remain untouched. Real public expiry enforcement is not active until the approved entitlement proposal and private asset delivery are activated together.
- Remaining blockers: public asset-proxy abuse/rate controls and disposable multi-session PostgreSQL concurrency validation; legacy/grandfathering reconciliation and explicit approval before database activation. Customer Help/Feedback and the owner-only support inbox remain separate work items.


## Customer Help & Feedback Preview implementation — 25 November 2026

- Added authenticated customer Help & Feedback page with category, optional owner-verified website, subject/message and customer-only ticket history. Navigation is added to the Site Studio shell. `VITE_SITE_CUSTOMER_SUPPORT_ENABLED` defaults OFF; the customer screen does not accept or store messages while disabled.
- Added BHAVISHYA customer support inbox UI with status filter, ticket detail, status changes and internal notes. It is inside the existing private owner dashboard, which checks owner role and AAL2 before showing the workspace; every inbox RPC also repeats active-account/AAL2 owner checks server-side. The inbox is feature-gated OFF.
- Added proposal-only SQL `supabase/validation/site_studio_customer_support_proposal.sql`: private RLS-enabled ticket/event/note/rate-limit tables, auth.uid()-derived customer identity, owner-checked project association, customer-only list, AAL2/active-account owner inbox and notes, atomic limit of five new tickets per customer per fixed hour, and audited status transitions. Internal notes are not returned by customer RPCs.
- Added disposable PGlite SQL tests and customer/admin UI contract tests. Preview build source commit `1011d0f763335cf271ba6030ab9b02b500836262` is LIVE as deployment `dep-dc3cg123hkjc73dov97g`.
- Verified: 1,026 Node tests passed / 0 failed; 6 Deno runtime tests passed / 0 failed; 4 PGlite SQL runtime tests passed / 0 failed; Vite production build completed.
- No SQL was applied to Testing001 or Production. Feature flags remain OFF. No email/SMS/WhatsApp delivery, public report intake, checkout, payment activation, or production changes were made.
- Activation blockers: reviewed migration approval, disposable multi-session PostgreSQL concurrency/privilege validation, retention policy and operational support-response process. Preview UI and synthetic tests are not evidence of a live customer support service.
- Details: `docs/SITE-STUDIO-CUSTOMER-SUPPORT.md`.


## Support feature-gate hardening — 25 November 2026

- Added a private database-side switch `private.site_customer_support_settings.enabled`, inserted as `false`, with RLS and no direct API table grants. Customer submission/list and all owner inbox RPC paths check this server-side switch. Applying the proposal alone therefore leaves support disabled; the Vite flag alone cannot bypass it.
- Synthetic PGlite test now verifies the default-off switch blocks direct RPC submission, customer cannot change the setting, and the feature works only after the disposable fixture explicitly enables it.
- Latest Preview deployment `dep-dc3cin5g1s2s73ef37o0` for source commit `c76bdad29bb69b8559b5ca22ed8260b81c0f4a89` is LIVE. Validation: 1,026 Node tests, 6 Deno tests, 4 PGlite tests passed; Vite build and BHAVISHYA static route generation succeeded.
- Database switch and UI flag remain OFF in Preview. Proposal remains unapplied to Testing001 and Production.


## Public website reviews
- Approval-first public customer reviews are documented in `docs/SITE-STUDIO-PUBLIC-REVIEWS.md`.
- The Preview source includes the public submission form and BHAVISHYA moderation interface. SQL remains a proposal only; do not apply or enable without explicit approval.


## Public website reviews — Testing001
- Approval-first review workflow is documented in `docs/SITE-STUDIO-PUBLIC-REVIEWS.md`.
- Migrations `20261125125535_site_studio_public_customer_reviews`, `20261125130123_harden_site_public_review_rpc_wrappers`, and idempotent replay `20261125130204_harden_site_public_review_rpc_wrappers` are applied to Testing001 (`vctyqqzedytovfsayqae`) only; Production is untouched. Public review RPCs are invoker wrappers; privileged helpers remain private.
- Preview `VITE_SITE_PUBLIC_REVIEWS_ENABLED=true` is enabled; deployment `dep-dc3dohc5c2ms739gqa90` is live. Public review form and approved-review display are available across published templates; authenticated BHAVISHYA owner moderation uses AAL2.
- Public submissions remain pending until approved; reviewer email stays private; submissions are limited to five per site per minute.


## BHAVISHYA username/password owner access — 25 November 2026

- Replaced the Preview dashboard's Google-only sign-in screen with a username/password form. Initial owner username: `bhavishya`.
- The username is an application alias mapped to the already-provisioned Supabase owner identity; the user-facing sign-in form does not request or display an email address. Supabase Auth still uses the existing email identity internally because its built-in password sign-in requires an email or phone identifier.
- Password verification is delegated to Supabase Auth via `signInWithPassword`; no client-side password storage or custom password hashing was introduced.
- Removed the frontend TOTP/AAL2 challenge blocker from this Preview sign-in path, consistent with the existing owner-password-only migration `20261101090000_owner_password_only_login.sql`. The app still checks the authenticated account's trusted `profiles.platform_role = 'owner'` before showing the private dashboard.
- Supabase session persistence and automatic token refresh remain enabled. A successful session should restore on future visits until it expires, is revoked, or the owner signs out.
- Updated dashboard source-contract tests and public-review tests to match password-only owner access; updated `docs/BHAVISHYA-AUTHENTICATION-AND-ADMIN-ACCESS.md`.
- Important: this is a username alias for the existing owner account, **not** a newly created email-free Supabase identity. Fully email-free username/password identity provisioning would require a separate reviewed server-side auth design. No Auth provider settings, user identities, passwords, profile rows, database schema, Testing001, Production, or Razorpay settings were changed.
- Preview deployment/test status must be verified from Render before sharing the new login screen. Target: https://dimw-stack-preview-20261123-p0rm.onrender.com/bhavishya.


### Password creation from an existing owner session

- Added a **Set / change password** control to the authenticated dashboard header. It uses `supabase.auth.updateUser({ password })` from the current verified owner session, validates a 12-character minimum and confirmation match, and never asks the user to paste a password into chat.
- This is the no-email setup path while the existing owner session is still available: set the password, then sign out and return with username `bhavishya` + the chosen password.
- The session is persisted in browser local storage with automatic token refresh. Do not sign out before setting the password if the existing session is the only available way to establish it without recovery email.
- The new password panel and responsive styles have regression coverage. Render must finish the latest build before the new control is considered deployed.


## Vercel Preview recovery — 25 November 2026

- Latest Vercel Preview build was failing for two source-level reasons: the BHAVISHYA status-render branches had been removed (so signed-out/denied/recovery states could fall through to the dashboard), and the route test required pretty-printed JSON whitespace even though Vercel normalises `vercel.json`.
- Restored the existing owner-verification, signed-out, denied/blocked, and recovery status guards in `src/site-studio/BhavishyaDashboardApp.jsx`. The username/password owner login and recovery UI remain available when no valid owner session exists; an existing valid session is restored automatically. This preserves private owner access and does not grant unauthenticated access.
- Updated the Vercel route contract to tolerate whitespace normalisation while still asserting the exact `/bhavishya` rewrite.
- Source changes are Preview-branch only. Next: run the complete configured build/tests and deploy Preview; Production, Supabase projects, customer data and Razorpay settings remain untouched.


## Private platform reviews — 25 November 2026

- Draft implementation: `work/platform-review-system-20261125`, PR #301.
- Authenticated Help & Feedback now has a private Bring My Web review flow with a 1–5 star rating and written review, separate from ordinary support messages.
- Reviews are routed through the existing authenticated support-ticket RPC and appear in the existing BHAVISHYA support inbox with their rating in the subject/message.
- This does not change the public reviews customers leave on their own published websites.
- The UI remains feature-gated. The support SQL proposal is still unapplied and its database-side switch remains disabled. No live environment has been changed.
- Before activation: run Site Studio tests and Preview build, review/validate the support SQL in a disposable PostgreSQL environment, then follow the authorized Testing001 activation process. Do not enable Production.


- **Help & Feedback form visibility:** PR #301 now keeps the star-rating and message fields visible in Preview while disabling submission until the private support backend is approved and activated. See `2026-11-25-PLATFORM-REVIEWS.md`.

## 25 November 2026 — Help & Feedback review submission activation
- Fixed the non-working Submit review button: it was intentionally disabled because `VITE_SITE_CUSTOMER_SUPPORT_ENABLED` was false and the private support schema had not been installed.
- Added tracked migration `supabase/migrations/20261125171000_site_customer_support.sql` from the reviewed proposal.
- Applied the migration to the preview/testing Supabase project `Testing001` (`vctyqqzedytovfsayqae`) only. Confirmed ticket RLS is enabled and the customer-submit, customer-history, and owner-inbox RPCs exist.
- Enabled the database-side support switch on Testing001 and set Render Preview `VITE_SITE_CUSTOMER_SUPPORT_ENABLED=true`.
- Production Supabase was not changed. Render is rebuilding the Preview from unified branch commit `10fa0e8d1878fbbfd2744a47e7871f3661d794da`; verify deployment and perform a signed-in end-to-end submission before calling this complete.

## 25 November 2026 — Review submit button follow-up
- Removed the stale Vite build-time `VITE_SITE_CUSTOMER_SUPPORT_ENABLED` gate from the customer Help & Feedback page. The button had depended on a build-time flag and could remain disabled even after the preview database support switch was enabled.
- The customer review and support-message forms now call the authenticated RPC directly; the database-side feature switch and active-account checks remain authoritative.
- Added actionable UI errors for expired sign-in, inactive accounts, rate limiting, paused submissions, permission failures, and missing RPC schema.
- Updated customer-support UI contract tests to assert the active submission path and error handling.
- Render Preview deployment and release tests are pending verification for commit `2eea24cf499d8006264d1fb6fc91213e4b54ef0e`. Production remains untouched.

## 25 November 2026 — Help & Feedback UX and submit interaction
- Reworked the customer Help & Feedback form for mobile/touch use with clearer star controls, a full-width submit action, and a live character counter.
- The submit button is disabled only while a request is actually being sent. Short or missing input now produces an inline explanation and focuses the field, instead of leaving the customer with an apparently dead button.
- Added client-side validation for the review/message minimum lengths and message subject, plus accessible focus/status treatment.
- Changes are on `work/unified-platform-20261125`; Render Preview build and release checks are pending for the latest source and stylesheet commits. Production remains untouched.


## BHAVISHYA dashboard inbox navigation checkpoint — 25 November 2026

- Connected the existing Customer Reviews view to both the primary dashboard navigation and the overview's Customer Reviews tile. The previously implemented review screen was unreachable from the visible UI; it is now discoverable.
- Corrected the review status filter's "All reviews" request to send SQL NULL (no status restriction), matching the support inbox's all-status convention.
- Added a regression test for the navigation entry points, overview tile, review-list RPC and moderation RPC.
- Important activation boundary: the review UI remains explicitly unavailable while `VITE_SITE_PUBLIC_REVIEWS_ENABLED` is not true. Do not turn the flag on or apply SQL merely to make the screen appear. Review submission/list/moderation SQL and owner/AAL2 authorization must be checked together first.
- The private Customer Help & Feedback inbox remains separately gated by `VITE_SITE_CUSTOMER_SUPPORT_ENABLED`; its SQL proposal must be approved and deployed before activation. Do not mix private support messages with public website reviews.
- Website form submissions and enquiries remain owner-scoped to each customer website. Do not expose those records in the platform-owner dashboard or weaken RLS to create a global inbox.
- Source commits: dashboard wiring `9e4ef0ac55ea6b3a9669b5e307be1453a328b7a5`; regression test `ede15b88cbe1592c25c450d628639bbc97c09929`.
- Automated tests and a fresh Preview deployment are pending. Production and Supabase data/schema remain untouched.


## Customer reviews Testing001 verification — 25 November 2026

- Read-only inspection of Testing001 (vctyqqzedytovfsayqae) confirms the private review tables, rate-limit table, moderation/list/submit routines and public RPC wrappers exist. Review rows: 0 (pending 0, approved 0, rejected 0); this is an empty inbox, not a failed data query.
- Direct table grants to anon/authenticated are absent and both private tables have deny-direct-access RLS policies. Review submission is an intentional anonymous RPC; moderation/list RPCs require the existing active platform-owner AAL2 check. Public review reads return approved reviews only for published sites.
- Migration history records site_studio_public_customer_reviews plus two successive harden_site_public_review_rpc_wrappers migrations. Do not reapply SQL. No schema changes were made in this verification.
- Found and fixed a real dashboard filter bug: the UI sent SQL NULL for All reviews, while the database routine accepts the literal all; NULL returned no rows. The UI now sends all, and its regression test asserts the supported value. Source commit 50dff2f50d862f5bcbe12120a98b23060ef67f71; test commit 5588e358d477c94aa78b70d44e2a6a6562259307.
- Render Preview auto-deployment and test/build verification for these two commits are pending. VITE_SITE_PUBLIC_REVIEWS_ENABLED is a build-time gate; its current Render value was not exposed by the read-only service metadata, so do not claim the inbox is activated. Production remains untouched.


## Public website reviews — Preview activation complete (25 November 2026)

- Testing001 (`vctyqqzedytovfsayqae`) review schema and hardening migrations are present. Read-only audit confirms 0 customer reviews, 2 private-table deny policies, no direct anon/authenticated table grants, and only private-schema SECURITY DEFINER helpers. Public RPC wrappers are SECURITY INVOKER.
- Grants verified: anon can submit and read approved public reviews only; anon cannot list the private moderation inbox or moderate. Authenticated calls to the owner inbox/moderation wrappers still pass the server-side active-account + platform-owner AAL2 check.
- Fixed the All Reviews filter: dashboard now sends literal `all`, not NULL. Source commit `50dff2f50d862f5bcbe12120a98b23060ef67f71`; regression test commit `5588e358d477c94aa78b70d44e2a6a6562259307`.
- Set Render Preview `VITE_SITE_PUBLIC_REVIEWS_ENABLED=true`. Deployment `dep-dc3hr66k1f9s73augqkg` is LIVE on 25 Nov 2026. Build logs: 1,032 tests passed, 0 failed; Vite build succeeded.
- No synthetic/test review was inserted into customer data. Still required: an authorised human end-to-end smoke test on a published Preview site (submit one clearly labelled test review, verify pending in BHAVISHYA, approve, verify public display omits email, then clean up only the test record through the approved owner workflow if available). Do not use a real customer's site or data for this test.
- Production Supabase, Production deployment, customer records, auth settings and payment configuration remain untouched.

## BHAVISHYA notification-centre UX refinement — 25 November 2026

- Reworked the Updates panel into a readable activity centre with separate open Help-feedback and pending published-site review counts, a recent activity list, status/time context, explicit loading/empty/error states, and a manual refresh control.
- The existing 30-second polling cadence and first-load notification baseline are preserved. New activity still produces an in-app toast; no email, SMS, push or WhatsApp delivery is claimed.
- Existing AAL2-protected RPCs, owner checks, review feature flag, support/review data separation, and Preview-only scope are unchanged. No database, customer records, auth settings, payment settings, or production resources were changed.
- Added source-contract assertions for the new activity feed and refresh behavior. Runtime/build and authenticated owner-session visual verification are pending.
- Branch: `work/bhavishya-notification-ux-20261125`, based on `work/unified-platform-20261125`.


## BHAVISHYA payment-system audit checkpoint — 26 November 2026

- Full audit checkpoint: `docs/SITE-STUDIO-PAYMENT-CONTINUITY.md`.
- `bravo-merging` exists at `7ffa27750da5d85a6c0d16e6eed1483cadcd92e7` and is identical to `work/unified-platform-20261125`. Render Preview still tracks the old work branch; do not assume it has switched.
- Testing001 read-only snapshot: 98 projects; 31 billing rows (22 legacy review, 9 trialing); 67 projects without billing rows. One account has nine trial rows and 19 legacy-review projects remain published. The earlier reconciliation snapshot is superseded; see the updated reconciliation document.
- Pricing and substantial one-time order/webhook/reconciliation source exist, but the one-time SQL proposal and four one-time Edge Functions are not deployed. Trial claim and public entitlement/expiry remain proposals. Checkout and trial activation stay disabled.
- Public `site-studio-assets` bucket remains public. Do not activate public entitlement enforcement until private asset delivery and all read/write paths are protected.
- No SQL migration, Edge Function deployment, Razorpay request/payment, customer-data mutation or Production change was made.
- Next: disposable PostgreSQL validation and true concurrent transaction tests; then resolve existing trial/legacy reconciliation before any activation.


## Integration-branch follow-up — 26 November 2026

- PR #306 (documentation-only payment audit checkpoint) was squash-merged into `bravo-merging` as commit `0325c1aac0cd1c9e836bc470c634fe1efb1c718d`.
- At audit start, `bravo-merging` and `work/unified-platform-20261125` were identical at `7ffa27750da5d85a6c0d16e6eed1483cadcd92e7`. After PR #306, `bravo-merging` is one documentation commit ahead; the old work branch remains unchanged.
- Render Preview still tracks `work/unified-platform-20261125`, so it has not deployed the new documentation commit. No Render setting was changed.


## Final audit branch checkpoint — 26 November 2026

- Documentation PR #307 was squash-merged into `bravo-merging` as `36d14a98880afe03db70c5f0b81cca264f481834`.
- `bravo-merging` is now two documentation-only commits ahead of `work/unified-platform-20261125`; the shared code base remains the same at `7ffa27750da5d85a6c0d16e6eed1483cadcd92e7`.
- Render Preview continues tracking `work/unified-platform-20261125`; its live deployment is still commit `7ffa27750da5d85a6c0d16e6eed1483cadcd92e7`.


## Vercel PGlite build correction — 26 November 2026

- Original failed Preview build at `a7820181ffb4a6b30f0d76cfec23b209c43cfcab` failed because the synthetic PGlite `site_versions.id` column had no UUID default; the publish RPC omits the ID and expects PostgreSQL to generate it.
- Fixed the test fixture on `bravo-merging` with `id uuid primary key default gen_random_uuid()`. Verified by comparing the failing commit's fixture with the current branch file.
- This source correction is not yet a passing test result. Current Vercel status is separately blocked by build-rate-limit, so no fresh Preview build has verified the fix.
- Detailed record: `docs/SITE-STUDIO-PAYMENT-CONTINUITY.md`. Keep all work on `bravo-merging`; do not merge to `main` or touch Production.


## Latest verification update — 26 November 2026

- Latest continuity commit: `12015f1b305502d01fa21f6080d7b5b595d0411f`.
- The PGlite `site_versions.id` fixture correction remains verified in source, but tests have not yet been rerun successfully.
- An isolated Vercel Sandbox attempt could not clone the private repository, so it did not execute tests. No deployment was created.
- The precise targeted command is `npm run test:billing-sql-runtime`; the complete `npm run build` prebuild chain must also pass before calling the Preview build green.
- Detailed execution limitation and SQL proposal review are recorded in `docs/SITE-STUDIO-PAYMENT-CONTINUITY.md`.
- Keep all work on `bravo-merging`; do not merge to `main`, change Production, or activate payment/trial enforcement.


## Render fallback check — 26 November 2026

- Render cannot currently verify `bravo-merging`: the dedicated `bringmyweb-trial-expiry-preview` service tracks a separate, diverged feature branch and Render workspace build pipeline minutes are exhausted.
- Its latest attempts were canceled for quota exhaustion. An earlier build did run tests and failed a contract test at `tests/site-studio/selected-site-trial-publication-integration.test.js:56`.
- The feature branch uses a per-site trial policy, conflicting with the approved one-trial-per-account policy on `bravo-merging`; it is 78 commits ahead and 34 behind. Do not merge it or retarget existing Render services to it.
- Detailed Render evidence and branch comparison are recorded in `docs/SITE-STUDIO-PAYMENT-CONTINUITY.md`.
- No Render service settings were changed, no paid quota was increased, and no Production/Supabase data was touched.


## Netlify fallback check — 26 November 2026

- Netlify site `bringmyweb-trial-expiry-preview` has latest deploys from `feature/trial-expiry-enforcement-20261126`, not `bravo-merging`.
- Both latest production-context and deploy-preview builds failed with exit code 2. The deploy API only exposed a generic error, not the failing test/log detail.
- Netlify integration available here is read-only for deploy inspection; it exposes no deploy retry or build-log operation. No new deploy was triggered and no site settings were changed.
- Detailed findings are in `docs/SITE-STUDIO-PAYMENT-CONTINUITY.md`.


## Public entitlement source hardening — 26 November 2026

- The public entitlement proposal now binds billing rows to both project ID and project owner ID. Owner mismatch/missing billing fails closed after rollout activation.
- The expiry worker now treats `authorized` as non-entitled and includes it in bounded cleanup; this state exists in the billing status constraint and webhook processor.
- Contract assertions were added for both protections. They have not been executed because available deployment runners remain blocked.
- Proposal only: no migration applied, no Testing001/Production access, no live payment activity. Details: `docs/SITE-STUDIO-PAYMENT-CONTINUITY.md`.


- Public review listing and submission were found to use separate SECURITY DEFINER functions. The public entitlement proposal now gates review reads and inserts as well, and static contract coverage was added. No SQL was applied; tests remain unexecuted.


- The public entitlement proposal now requires `last_payment_at` for active/grace access and includes the terminal `completed` billing state in expiry cleanup. Static contract assertions were updated but not run. Proposal only; no database changes.


## Isolated Vercel Preview deployment — 26 November 2026

- Vercel team authorization for the new account connection is confirmed. The isolated Vercel project `bringmyweb-preview` is linked to `bhavishyacodz/bringmyweb` under team `sudesh16`.
- Preview-only environment variables are configured for branch `bravo-merging`: `VITE_SUPABASE_URL` points to Testing001 (`vctyqqzedytovfsayqae`) and `VITE_SUPABASE_PUBLISHABLE_KEY` is the Testing001 publishable key. No service-role key, Production Supabase key, or Razorpay secret was added.
- Latest Preview deployment is READY: `dpl_2wDJrYPLEMhXZ8B7zXunVHBzGPMQ`, branch alias https://bringmyweb-preview-git-bravo-merging-sudesh16.vercel.app, exact commit `60cd481b0e2595cbe4e448c51285bded07a601b7`.
- Build command `npm run build` completed. The prebuild release checks, Deno runtime/type checks, billing SQL/PGlite suites, Site Studio Node tests, Vite production build and postbuild static-route preparation all completed successfully. PGlite entitlement, order, trial-reminder, customer-support and public-review suites passed. No tests were bypassed.
- Three test-only corrections were made on `bravo-merging` before the successful build: added the private review-table fixture required by the entitlement proposal; scoped the public-expiry resolver contract to that function rather than later SQL; and updated an outdated billing-copy assertion to match the current one-trial-per-account UI copy.
- Vercel project SSO protection is enabled for deployments. The preview is therefore access-protected; open it while signed in to the authorized Vercel team. A direct unauthenticated fetch from this session was unavailable, and no application runtime logs existed yet. The deployment is build-verified and READY, but a signed-in browser/mobile route smoke test remains outstanding.
- The GitHub branch is `bravo-merging`; no merge to `main), Production branch setting change, Render retarget, Production Supabase access/write, SQL migration, Edge Function deployment, or Razorpay payment action occurred. Existing project settings were not changed.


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


## BHAVISHYA dashboard UI refresh — 26 November 2026

- Updated only the BHAVISHYA dashboard stylesheet to align with BringMyWeb's Familiar Flow palette: blue `#4566D8`, deep blue `#304DB7`, soft blue `#EDF1FF`, page background `#F4F6FA`, white surfaces, navy text `#20283A`, muted text `#69758A`, and borders `#E3E8F1`.
- Refined the dashboard header/actions, sticky horizontal navigation, overview hero, metric cards, quick-access tiles, support/review surfaces, form focus states, and small-screen spacing/tap targets. Updated the welcome copy to “Good to have you sir.”
- Scope is limited to `src/site-studio/BhavishyaDashboardApp.jsx` and `src/site-studio/bhavishya-dashboard.css`; no BringMyWeb public customer-site template styling was changed.
- Work is on `bhavishya-dashboard-modification`. No merge, deployment, production, Supabase, authentication, RLS, migration, storage, or customer-data changes were made.
- Automated tests and browser/mobile visual QA remain pending. Do not describe this refresh as deployed; wait for explicit deployment permission.


## Deployment-center policy — authoritative update (26 November 2026)

- **Primary / main deployment center:** Vercel account `bhavishyanamdeo23@gmail.com`, team **Sudesh** (`team_VeaSn5sbeVBt9n5i6pULaQZ5`). Use this account for the canonical BringMyWeb/BHAVISHYA Vercel project and primary deployment links.
- **Canonical Vercel project:** `bringmyweb` (`prj_v8tU2wWrkMe2wikJMz2VDdqAcseD`), repository `bhavishyacodz/bringmyweb`. Do not confuse this with similarly named temporary projects.
- **Temporary Vercel account:** `sudeshnamdeo888@gmail.com` is for temporary/experimental deployments only. Its URLs are not the canonical production/main-center links and must not be presented as the primary deployment.
- **Render:** secondary/alternate hosting and preview platform. Render URLs are not the main Vercel deployment center; label them clearly as Render links.
- **Latest BHAVISHYA dashboard Preview:** Vercel deployment `dpl_DnBeVgqozaFD8Q2raXZaAxF7qcYD` is **READY**, built from branch `bhavishya-dashboard-modification`, commit `a2e329f3b907f91d1141907fcb8364f38122b889`. Preview URL: https://bringmyweb-j0oj0yeh3-bhavishyacodzs-projects.vercel.app ; dashboard route: https://bringmyweb-j0oj0yeh3-bhavishyacodzs-projects.vercel.app/bhavishya . Branch alias: https://bringmyweb-git-bhavishya-dashboa-897c66-bhavishyacodzs-projects.vercel.app . This is a **Preview** deployment, not a production deployment.
- **Deployment safety:** never deploy, promote, merge to `main`, change production aliases/settings, or touch Production resources without the user's explicit permission. A prior permission for one Preview deployment is not blanket permission for future deployments.
- **Link-selection rule:** when asked for the main website/dashboard/deployment link, check the canonical `bringmyweb` project in the primary account first; use the latest verified READY deployment and its actual route. Never substitute a temporary-account URL or an older deployment. If no READY deployment is verified, state that clearly instead of guessing.
- This policy supersedes older notes that treated `sudeshnamdeo888@gmail.com` as the deployment destination or described Render as the primary deployment center. Historical deployment records remain historical and should not be silently re-labelled.


## Template on Demand — 27 November 2026

- Added a guided custom-template request entry in the Site Studio gallery with selectable project category, preferred contact method, weekdays or Any day, Morning/Afternoon/Evening or All time/Flexible, and the customer's local time zone.
- Requests are designed as free 30-minute consultation requests. They are not calendar bookings: the owner manually contacts the customer and confirms the exact call time.
- Added a private BHAVISHYA Template requests inbox, request-progress statuses, and dashboard notification polling. The owner can track requests through Call scheduled, Call completed, Template in progress, and Added to gallery.
- Added the consultation Edge Function intake extension, origin allowlist requirement, and a proposal-only additive schema file. Full details: docs/TEMPLATE-ON-DEMAND.md.
- This checkpoint is source-only. The SQL proposal has not been applied, the Edge Function has not been deployed, and no Vercel/Render deployment was triggered. Do not activate until Preview schema testing, exact ALLOWED_ORIGINS configuration, owner-only RLS verification, and end-to-end form testing are complete. Production remains untouched.

- Manual call confirmation is now represented explicitly: the BHAVISHYA owner chooses a future local date/time, saves it as confirmed_call_at, and the request moves to scheduled. The schema proposal grants update access only to status and confirmed_call_at; a database check prevents scheduled requests without a confirmed time.

- Follow-up hardening: public consultation intake now rejects originless requests, requires an exact allowlisted HTTPS origin, validates IANA time zones, and the schema proposal enforces mutually exclusive Any day / All time selections. Dashboard notifications surface template-query failures instead of silently showing zero.

- Preview activation update: Testing001 (`vctyqqzedytovfsayqae`) received migration `20261126201544_template_on_demand_consultation`; schema columns, constraints, owner grants, and zero existing request rows were verified. Production was not touched. The matching migration file is tracked in `supabase/migrations/`. Edge Function deployment and Vercel Preview deployment remain separate pending steps.

- Preview Edge Function activation: `request-consultation` deployed to Testing001 as version 11 (`verify_jwt=false`, matching the public intake endpoint). Verified the deployment contains `index.ts`, `request-body.ts`, and the keyed rate-limit helper. The origin allowlist contains only known HTTPS Preview hosts; Production origins are excluded. No Vercel deployment has been triggered, so the updated gallery form is not live on the current Preview URL yet.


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


## Site Studio payment mechanism re-audit — 27 November 2026

- Working branch: `feature/payment-mechanism-preview-20261127`, based on `integration/main-plus-bravo-20261127`.
- Live Testing001 read-only audit confirms the one-time publishing-orders migration is applied and the private order ledger plus order/payment RPCs exist. The four one-time payment Edge Functions are deployed at version 3.
- The account-wide trial claim table and `get_my_site_publishing_entitlement(uuid)` RPC are absent. The UI's failed RPC request is the direct cause of the Preview eligibility-check error; this does not establish that the current account has consumed its trial.
- Aggregate billing state: 31 rows (22 `legacy_review`, 9 `paused`, 0 `trialing`, 0 `active`). Existing records were not changed.
- The deployed public-site resolver still does not enforce current trial/paid entitlement. Trial activation and paid checkout must remain disabled until public reads, forms, asset delivery, expiry, and publication are protected together.
- Preview source changes clarify the missing-service error and make the inactive trial/paid controls visibly disabled. Updated source-contract test and payment continuity document are on the feature branch.
- No Testing001 migration, Edge Function deployment, secret/flag change, Razorpay order/payment, Production operation, or Preview deployment was performed. Tests have not yet been executed.

- **Payment follow-up (27 Nov 2026):** the public-entitlement SQL proposal now grants `service_role` execution for the private asset-proxy Edge Function, with SQL/Node regression assertions. Source-only; no tests executed, migration applied, function deployed, or Preview deployed. Read `docs/SITE-STUDIO-PAYMENT-CONTINUITY.md` before continuing.

- **Payment trial-eligibility follow-up (27 Nov 2026):** the account-trial proposals now block a second free trial when the account has any other published project, including legacy projects missing billing rows. A PGlite regression fixture was added but not run. No database changes or deployments. Read `docs/SITE-STUDIO-PAYMENT-CONTINUITY.md`.
- **Grace-state publishing guard (27 Nov 2026):** the publish-RPC proposal now requires prior payment evidence (`last_payment_at`) before grace-state republishing, matching the owner entitlement and public-read predicates. Regression coverage added; not executed. See `docs/SITE-STUDIO-PAYMENT-CONTINUITY.md`.
- **Canonical trial-window validation (27 Nov 2026):** public-read and publish-RPC proposals now require a valid first-publication timestamp and an exact 24-hour trial interval, matching the owner status RPC. Regression coverage added but not executed. See `docs/SITE-STUDIO-PAYMENT-CONTINUITY.md`.
- **Paid-only cancellation constraint correction (27 Nov 2026):** paid-only billing rows with no trial timestamps now remain valid through pause/cancellation; trialing rows still require the exact 24-hour window. PGlite fixture and source-contract assertion added, not executed. See `docs/SITE-STUDIO-PAYMENT-CONTINUITY.md`.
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

- 27 Nov 2026 follow-up source review: fixed a concurrent first-publication billing-row race in `site_studio_selected_site_trial_publication_integration_proposal.sql`. After `ON CONFLICT DO NOTHING`, the trigger now locks/re-reads the actual billing row and accepts only the exact immutable 24-hour claim or a currently active one-time paid entitlement with payment timestamp and provider order/payment references. Invalid/missing/legacy rows abort publication.
- Added source-contract assertions for the post-conflict locked re-read and both allowed states. Static source inspections passed; Node/PGlite and real two-session PostgreSQL tests have not run. Proposal remains inert. No database, storage, secret, flag, Edge Function, payment, or deployment changes.

- Additional 27 Nov review: aligned both first-publication paid-entitlement paths. The existing-row fast path and post-conflict locked re-read now both require active status, unexpired billing period, payment timestamp, no subscription reference, and non-null provider order/payment references. Contract assertion added; runtime SQL tests remain outstanding.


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

- Verified the privacy migration `20261124055917_site_studio_unified_forms_privacy.sql` first drops the original four-column `public.get_published_site(text)` and recreates the current five-column result (`project_id`, `project_name`, `document`, `published_at`, `privacy_configs`). The public-entitlement proposal preserves that exact five-column result, so the current proposal's `CREATE OR REPLACE` is compatible with the immediately preceding migration state.
- Added a regression source contract to prevent future accidental return-shape drift or an unnecessary DROP in the entitlement proposal.
- Source commit: `614689ff29711b7c3f6f3f484c9abe00e936851c`. Test not executed; this is static test-source coverage only. No hosted SQL, deployment, merge, payment, storage, flag or Production operation occurred.


## Follow-up — RPC contract test regex correction — 27 November 2026

- Corrected over-escaped SQL function-name regexes in the five-column `get_published_site` response-contract regression. The patterns now match literal dots and parentheses in the SQL function name.
- Commit: `74c3ae4f54c29067e1e4b40d134ad2683fa97088`. Test execution remains pending; this is source-only review. No hosted SQL, deployment, merge, storage, flag, payment, or Production operation occurred.


## Follow-up — multiline SQL contract regex correction — 27 November 2026

- Corrected the multiline matcher in the RPC contract test to use the intended whitespace/non-whitespace regex tokens. Commit: `dda5910f0c7a9ea1e02285a5ad51f7b43cb93837`. Test remains unexecuted; no runtime or hosted resource operation occurred.


## Public asset abuse-control architecture decision — 27 November 2026

- New decision document: `docs/SITE-STUDIO-PUBLIC-ASSET-ABUSE-CONTROLS.md`.
- Public asset proxy remains no-go for customer traffic: no shared request limiter, byte/egress budget, or alerting exists. Required design is atomic shared per-project + global request/byte budgets, strict bounds, fail-closed behavior, monitoring, and concurrency/load tests.
- No trusted client-IP header is assumed. Supabase's public docs do not settle all hosted Edge ingress spoofing/bypass cases. Do not copy the registration function's XFF fallback; obtain platform confirmation or introduce a controlled ingress before IP-based throttling.
- Commit: `d8d43aa0bb7ba7a6d3cb460bd205d618af2d3393`. Architecture/docs only; no SQL/function/secret/flag/bucket/gateway/deployment or customer data changed; no runtime tests executed.

## Shared public asset abuse-budget proposal — 27 November 2026

- New proposal: `supabase/validation/site_studio_public_asset_abuse_budget_proposal.sql`. It adds private 60-second request/byte counters plus service-role-only public RPC wrappers, with both project and global ceilings.
- Required Edge call order: confirm public entitlement first; then reserve request budget before subsequent project/publication/version/Storage reads. After Storage `.info()` preflight, reserve the full 3 MiB `MAX_ASSET_BYTES` before `.download()`—not `assetInfo.size`. Denial is 429; RPC error/timeout is 503; no Storage download follows either result.
- Global row is locked before project row in both RPCs. This is atomic and deadlock-order consistent, but deliberately serializes all calls and may bottleneck. Benchmark before considering activation.
- Bounded 48-hour cleanup RPC is included but unscheduled. No IP identity is used. No thresholds are approved; future Edge code must supply reviewed server-side constants.
- Static contract test source was added to `tests/site-studio/public-asset-issuer-contract.test.js`; not executed. No multi-session PostgreSQL test or Edge integration exists yet.
- Commits: `cd11a57f5c363309ed381e3229954465943d4d5f`, `53157dbe16bd974fc50febbf47691aab41b3a703`, `eaf3a3c596e56a671ec8049c24824c80c0060bab`.
- No SQL applied, no function code changed/deployed, no database/storage/secret/flag/gateway/deployment/payment/Production change. PR #314 remains draft.

## Follow-up validation notes — 27 November 2026

- Fixed-window request/byte budgets have a boundary-burst caveat: adjacent windows can permit nearly twice the configured limit over a short interval. Thresholds must be conservative or the proposal must be replaced with a tested sliding-window design.
- Branch comparison at this checkpoint: 195 ahead / 0 behind the integration base. PR #314 is open, draft, unmerged.
- Vercel status checks lead to team-invitation pages; no successful build/deployment is verified. This does not establish a source build failure.
- No runtime tests were executed and no hosted resource was changed.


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


## RPC privilege-hardening assertions added — 27 November 2026

- Extended the isolated PGlite test source to inspect all three budget RPCs through pg_proc: each must be SECURITY DEFINER and pin search_path to pg_catalog, private.
- The fixture also asserts the counter table keeps RLS enabled and that anon, authenticated, and service_role cannot directly read/write the private counter table; service_role must interact through the narrowly granted RPCs.
- Test source commit: 8319736169daae33a8bf504832922e992f2a31eb.
- **Not executed.** These assertions are now part of the PGlite test but are not evidence that the test passes against PGlite or hosted PostgreSQL. Runtime validation, true concurrent-session tests, and Edge integration remain blocked.
- No SQL applied, Edge Function changed/deployed, Storage/database/secret/flag changed, payment/order action, deployment, merge, or Production access occurred.


## Storage metadata/download race — unresolved byte-accounting condition — 27 November 2026

- The proposed Edge sequence reads Storage `.info()` metadata, reserves `assetInfo.size`, then calls `.download()` and compares the returned object size afterwards.
- If the object can be replaced between metadata lookup and download, the post-download size comparison can reject the response but cannot undo bytes already fetched. The reserved byte count could therefore understate actual proxy egress for that request.
- Before Edge integration, establish and test an immutable-object/versioned-key guarantee across the info/download interval, or use a supported conditional/version-pinned download mechanism. If neither can be guaranteed, reserve the full configured per-object maximum (currently 3 MiB) before download and account for the conservative over-reservation in thresholds. Do not assume the upload size cap alone closes this race without verifying overwrite permissions and object lifecycle.
- Add a regression test for the chosen guarantee/accounting rule. Do not refund reservations after uncertain downloads.
- This is a design finding only; no Edge code, SQL, Storage policy, bucket, database, deployment, payment or production state was changed.


## Release sequencing guard — 27 November 2026

- Re-audit confirmed `supabase/functions/site-public-asset/index.ts` currently calls the public-entitlement RPC but does not call either `reserve_site_public_asset_request_budget` or `reserve_site_public_asset_bytes` before Storage access.
- Therefore, applying the abuse-budget SQL by itself does not meter the current handler; enabling public entitlement while this handler remains unchanged could permit unmetered proxy downloads.
- Added a prominent release-gate comment to the SQL proposal and a static contract test that requires the warning and verifies the handler remains unintegrated. This is a sequencing guard, not runtime proof or a substitute for Edge tests.
- Do not apply the budget SQL or enable the entitlement/public asset delivery path until both reservation RPCs are integrated in the required order, failures stop before Storage, and runtime tests pass.
- No Edge source, SQL deployment, database, Storage, payment, deployment, merge, or Production state was changed.


## Conservative byte reservation decision — 27 November 2026

- The private Storage proposal does not establish immutable object keys or a version-pinned `.info()`/`.download()` pair. It preserves existing upload/delete policies, and repository evidence does not prove that privileged upload paths cannot replace an object between those calls.
- Do not reserve `assetInfo.size` as the final byte-budget amount. Preferred candidate: keep `.info()` as a preflight rejection for missing/invalid/oversized objects, then reserve the full 3 MiB `MAX_ASSET_BYTES` for every request before `.download()`. This intentionally over-counts small assets but avoids trusting mutable metadata for the reservation.
- This approach is safe only if the Storage bucket's hard 3 MiB cap is confirmed to apply to every write path, including service-role/admin uploads, and legacy oversized objects are excluded. Verify the deployed Storage behavior and all upload code paths before relying on it. If the cap can be bypassed, the proxy remains disabled until immutable/version-pinned delivery or another hard bound is established.
- Add an Edge regression test that asserts the byte RPC receives the fixed maximum, and that `.download()` is unreachable after quota denial, RPC error, timeout, or stale-window retry. No Edge integration has been made.
- The SQL proposal's integration contract now records the conservative reservation candidate. No SQL, Storage, Edge, database, deployment, payment, or production state was changed.


## Upload-path inventory and hard-cap caveat — 27 November 2026

- Re-read the current branch's Site Studio upload path: SiteStudioWorkspace.jsx generates an opaque random ast_ key and calls Storage .upload(..., { upsert: false }). The account-deletion helper only removes Site Studio objects; it does not upload them. The current public asset Edge handler only calls .info() and .download().
- This supports insert-only application behavior but does not establish immutable objects: an owner with the existing delete policy can delete and recreate the same path, and a privileged Storage writer could have different behavior. Do not use metadata size as the reservation amount.
- The repository's initial bucket migration set site-studio-assets to 5 MiB. The inert private-storage proposal changes the bucket cap to 3 MiB; supabase/config.toml also declares a 3 MiB global local-stack limit, but that file is not proof of the live hosted project's effective limit or privileged-writer enforcement.
- Added a static contract test covering the known application upload path (upsert:false), the deletion helper's lack of upload calls, the original 5 MiB bucket migration, and the proposed 3 MiB cap. This inventories known source paths; it is not a hosted Storage behavior test and does not prove there are no external writers.
- Before relying on full-3-MiB reservations, verify the effective hosted bucket cap and behavior for all upload paths on disposable infrastructure. If any writer can exceed 3 MiB, keep public delivery disabled until a hard bound/versioned read is established.


## Budget-denial accounting regression coverage — 27 November 2026

- Extended the isolated PGlite test source to inspect persisted counters after project-level and global request-budget denials, and after project-level and global byte-budget denials.
- The assertions require a denied request/byte reservation to leave both global and project counters unchanged; this protects against partial accounting if a future SQL edit updates one scope before discovering the other scope is exhausted.
- The test remains unexecuted in this environment. No SQL runtime pass, PostgreSQL concurrency result, or hosted Storage cap verification is claimed.
- Source-only checkpoint. No Edge Function integration, SQL application, database/Storage change, deployment, merge, payment activation, or Production access occurred.

## Latest source checkpoint — 27 November 2026

- Added PGlite regression assertions that project/global request denials and project/global byte denials do not partially increment either shared counter.
- Cleaned up the static asset contract test to reuse the existing Supabase config fixture rather than loading the same file twice.
- These tests remain unexecuted. No runtime pass is claimed; the source assertions do not prove PostgreSQL multi-session concurrency or hosted Storage limits.
- Current branch remains `feature/payment-mechanism-preview-20261127`; PR #314 remains open as Draft against `integration/main-plus-bravo-20261127`.
- No Edge Function integration, SQL application, database/Storage change, deployment, merge, payment activation, or Production access occurred.

## Counter-table privilege and maximum reservation coverage — 27 November 2026

- Extended the PGlite runtime-test source to verify the exact 3 MiB reservation is accepted while a reservation above 3 MiB is rejected.
- Expanded direct-table privilege checks to cover SELECT, INSERT, UPDATE, and DELETE for anon, authenticated, and service_role. The intended access path remains the narrow SECURITY DEFINER RPCs only.
- Added a static contract test requiring this complete privilege matrix and exact-maximum coverage to remain in the runtime test.
- These tests are still source-only and unexecuted. Do not treat the assertions as a passing PGlite/PostgreSQL result or proof of hosted Supabase behavior.
- No Edge Function integration, SQL application, database/Storage mutation, deployment, merge, payment activation, or Production access occurred.

## Documentation consistency correction — conservative byte accounting — 27 November 2026

- Corrected older release instructions that still described reserving `assetInfo.size` or reserving requests before entitlement. Those statements contradicted the later security review.
- Authoritative Edge sequence is now consistently documented: public entitlement check → request-budget reservation → remaining project/publication/version/asset checks → Storage `.info()` preflight → full 3 MiB `MAX_ASSET_BYTES` reservation → `.download()`.
- Full-maximum reservation is conditional: prove the hosted hard 3 MiB cap applies to every upload path, including privileged/service-role writers, and exclude legacy oversized objects. If that proof is unavailable, keep delivery disabled.
- Updated the SQL function comment to describe full-maximum reservation rather than metadata-sized reservation.
- Source/docs only; tests remain unexecuted. No Edge integration, SQL application, database/Storage change, deployment, merge, payment activation, or Production access.
## ₹0 validation constraints — 27 November 2026

- Recorded a no-cost-only execution plan in `docs/SITE-STUDIO-PUBLIC-ASSET-ABUSE-CONTROLS.md`.
- PGlite may be run in a local environment or within the included personal GitHub Codespaces quota; do not configure a payment method or exceed included usage. GitHub documents 120 core-hours and 15 GB-month for personal Free accounts; a 2-core Codespace uses 60 hours for the full compute allowance. Stop/delete it after testing.
- Real PostgreSQL concurrency and rollback require multiple independent sessions. Prefer local PostgreSQL; do not substitute PGlite single-instance tests for real concurrency.
- The connected Supabase account does not show a clearly identified Bring My Web project. Do not use Company-001/Testing001 as a substitute or mutate any project. Hosted Storage cap remains unverified.
- No paid resources, test execution, SQL application, bucket changes, Edge integration, deployment, merge, or payment activation occurred. Do not bypass any validation gate; keep public asset delivery disabled until all three verification gates pass.

## Execution availability correction — 27 November 2026

- The available GitHub connection exposes repository read/write operations but no Codespaces create/open/terminal execution action. No Codespace has been created. The connected account's remaining included Codespaces quota is not visible here, so this assistant cannot guarantee a Codespaces session would stay within ₹0.
- GitHub's official current docs confirm personal Free accounts include 120 core-hours and 15 GB-month; a 2-core machine consumes 2 core-hours per active hour. When included quota is exhausted and no payment method is configured, additional use is blocked. This is a possible user-operated route only after the account owner checks remaining quota; it is not an execution result.
- The connected Supabase project inventory contains Company001/Testing001 projects but no project clearly identified as Bring My Web. No bucket settings were inspected or changed. Do not use an unrelated project.
- No local PostgreSQL service or Deno runtime is attached to this assistant's execution container. Therefore PGlite and true multi-session PostgreSQL tests remain unexecuted. Do not claim otherwise.
- There is no safe "bypass" for these validation gates. Until an existing no-cost runtime and the actual hosted project are available for verification, keep the limiter proposal inert and public asset delivery fail-closed.


## Hard fail-closed source guard — 27 November 2026

- Source review found a release-safety mismatch: the abuse-control documentation said public delivery must remain disabled, but the Edge handler could still proceed to Storage download if the entitlement RPC returned true. The handler did not call either proposed budget reservation RPC.
- Added an unconditional `503 asset_delivery_not_released` guard after request-reference validation and before Supabase client creation or any Storage access. This keeps the endpoint unavailable in source until request and byte reservations are integrated, runtime-tested, and the hosted hard 3 MiB cap is verified for every writer.
- Added a Node contract assertion requiring the guard to precede both Supabase client creation and Storage access.
- This is a source-only fail-closed change. The Node contract test has **not** been executed in this environment; PGlite and real PostgreSQL tests remain unexecuted, and hosted Storage cap verification remains blocked.
- The later limiter integration must deliberately replace/remove this guard only after all release gates pass. Do not remove it by itself.
- No deployment, merge, SQL application, database/Storage mutation, secret/flag change, payment/order action, or Production access occurred. Strict ₹0 spending maintained.


## Vercel read-only status check — 27 November 2026

- Read-only GitHub commit status for the documentation checkpoint reports both `Vercel – bringmyweb-preview` and `Vercel – bringmyweb` as `failure`; their target URLs lead to a Vercel team-invitation page, not build logs.
- Read-only Vercel inspection found the newest deployment record for this branch at source commit `1f4899dee1f63f2687b3fee88c4d1de7693d1488` in state `BLOCKED`, with Vercel's `team-configuration` troubleshooting link. The deployment event query returned no build events. This is not a successful Preview and does not establish that the source compiles.
- No deployment was manually triggered by this review. Git-connected Vercel status/deployment records appeared automatically after source commits; this review did not change Vercel settings or retry a build. Billing impact cannot be inferred from the blocked status alone.
- Do not attempt a deployment, change team membership, switch Vercel accounts, or alter project settings as part of this ₹0 source-only checkpoint. The account owner should resolve team access and confirm the plan/billing state before any future deployment.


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


## Payment checkout checkpoint — 27 November 2026

Latest source work: `feature/payment-mechanism-preview-20261127` now wires paid-plan selection to Razorpay Test Mode order creation and server-side verification. This is source-only, untested and undeployed. Do not enable checkout: adult merchant approval, private Test Mode credentials, and validated public entitlement enforcement are still required. Both Edge Functions now additionally require `DIMW_BILLING_PUBLIC_ENTITLEMENT_RELEASED=true`. Production/main and Testing001 runtime configuration remain untouched. Read `docs/SITE-STUDIO-PAYMENT-CONTINUITY.md` before continuing.


Follow-up on the 27 November Razorpay source work: Vercel Preview CORS is now restricted to the exact nine-character deployment ID hostname shape; checkout copy distinguishes source wiring from runtime readiness. Latest code remains untested and undeployed. See the payment continuity log.


PR #314 now targets `integration/main-plus-bravo-20261127` (302 ahead, 0 behind at the latest comparison); it remains draft/unmerged. Razorpay Test Mode source integration remains untested and undeployed.

## Latest payment-engineering checkpoint — 27 November 2026

Working branch: `feature/payment-mechanism-preview-20261127`; integration base: `integration/main-plus-bravo-20261127` (334 commits ahead, 0 behind at the latest comparison). The latest known Vercel build for `ce00a11366955347e022a900769eb964faae6e0e` failed in one of six billing SQL tests; five passed. The public entitlement helper is installed as a standalone PGlite statement and catalog-checked after dependent installation stages, so do not add duplicate helper DDL without evidence. Commit `1d5afc8c112f5dfafb1ac8341705d02882f32ab8` adds test-only wrappers that report the exact failing SQL statement (SQL text only; no bound values). It has not been run. The following documentation commits record this checkpoint: `fe19ed37ec8c4d4e3f186095900572dfc9ecd51d` and `86b63ad35cfe0e567503254235e4d90f836ec64f`. GitHub Vercel Preview checks currently fail with a Vercel team-access invitation URL; no new successful deployment is confirmed. Next action: run the targeted PGlite test on a zero-cost runner, inspect the labelled failing statement, and fix only the demonstrated cause. Keep Testing001/Production database, secrets, flags, Edge deployments, Razorpay orders, checkout activation and public entitlement rollout unchanged. Do not merge PR #314 or claim the payment flow is ready.

## Vercel Preview access finding — 27 November 2026

Latest branch diagnostic commit `1d5afc8c112f5dfafb1ac8341705d02882f32ab8` has a linked `bringmyweb` deployment in `BLOCKED` state. Vercel explicitly reports that the Git commit author lacks permission to create deployments for the project. The linked `bringmyweb-preview` project is also blocked for the same permission reason. This is not an application build result. Do not impersonate an authorized author or bypass deployment protections. A Vercel project/team administrator or already-authorized maintainer must resolve the permission through normal access controls. The SQL tracing test has not yet run and the failing SQL statement remains unknown. Details are in `docs/SITE-STUDIO-PAYMENT-CONTINUITY.md`. No Vercel membership, database, secrets, flags, Edge Functions, payments, or Production resources were changed.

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


## Payment checkout and entitlement live recheck — 28 November 2026

- Re-read PR #314 and the Vercel deployment using the connected Vercel project. PR #314 remains open, draft and unmerged; head is `41cad5500dfce728eaf0301a6a7808ed9d32c598`, base is `d4423b605991b0e603d96762787201e9c2c5a13d`. The latest Vercel Preview for this branch is **READY** at https://bringmyweb-kfqralad6-bhavishyacodzs-projects.vercel.app and deploys that exact `41cad55` SHA. This is frontend build/deployment evidence only, not a payment or entitlement release.
- Read-only Testing001 catalog check confirms `public.create_site_publishing_order(uuid,text,uuid)`, `public.complete_site_publishing_order(text,text,integer,text)`, and `public.get_site_publishing_order_checkout_context(uuid)` exist as SECURITY DEFINER functions with an empty search_path. The trial claim table, `public.get_my_site_publishing_entitlement(uuid)`, and `public.site_project_has_public_entitlement(uuid)` are still absent. The order-creation RPC definition independently derives the allowlisted plan amount/duration, verifies owner/project access, locks the project, uses an idempotent client request ID, and rejects legacy billing review/in-progress order conflicts.
- Retrieved deployed `create-site-publishing-order` source: active version 6. It returns 503 unless five explicit server approval flags are true and `RAZORPAY_MODE=test`; it also requires configured Supabase and Razorpay Test Mode credentials. The actual secret/flag values were not inspected. The function then calls the existing order RPC and returns 503 if that RPC fails or returns an incomplete order. Do not claim the observed 503 is definitely caused by one specific flag: the edge access log records HTTP 503 / EDGE_FUNCTION_ERROR but not the response JSON or branch-specific reason.
- Recent Testing001 logs show POST 503 responses from `create-site-publishing-order` version 6; OPTIONS preflight succeeds. A 404 for the missing owner entitlement RPC was also observed in the prior log check. No test order or payment was created.
- The deployed CORS helper still includes two legacy Render origins alongside the strict Vercel Preview hostname matcher. The current deployment workflow is Vercel-only; remove stale Render origins in source and add regression coverage before the next Edge Function deployment. This source cleanup was not performed in this checkpoint.
- `verify-site-publishing-payment` was separately redeployed earlier in this work at active version 7. That did not repair the order-creation 503, which originates in the separate version-6 create function. No additional Edge Function deployment occurred in this recheck.
- No Testing001 SQL/migration/RLS/storage/data/secret/flag change was made. No Production resource was accessed or changed. No Razorpay order/payment was created. No PR merge or new Vercel deployment was triggered.
- Release remains blocked on legitimate adult merchant representative, legal/terms and tax approvals; missing trial/public entitlement installation and validation; and diagnosis of the exact create-function 503 response. Never set approval flags merely to hide the UI warning. Any merchant onboarding/approval must be handled by an authorized adult representative.
- Next engineering work: correct the source CORS allowlist to Vercel-only with tests; run the full isolated Node/PGlite/Deno suite on a free authorized runner; validate the composed SQL against disposable PostgreSQL including real multi-session concurrency/rollback; review the public resolver/forms/assets/expiry path and legacy grandfathering; only then request separate approval for Testing001 migration/function rollout. Keep Production untouched and checkout fail-closed.


## 28 November 2026 — free Preview payment / entitlement checkpoint

- PR #314 remains draft and unmerged; branch head before this documentation update was `49280f3e229072c55274d09ddf8ec3c46a36cd39`. Documentation audit commit: `b2e7328f5f737d1b7c30b6a79daaebdf85029876`.
- Vercel Preview for the source head was READY: https://bringmyweb-9ifp5a0gy-bhavishyacodzs-projects.vercel.app (`dpl_4oG4L5mPeyV2Mi6PrPJsxobMNeJN`). Its successful build ran the npm prebuild chain, including billing Edge Function Deno checks, billing SQL/PGlite runtime tests, and Site Studio Node tests. This is not evidence of a real Razorpay transaction or real PostgreSQL concurrency.
- Testing001 order lifecycle RPCs exist, including idempotent 3-argument order creation, provider request claim/attach, checkout context, payment finalization, and webhook event finalization. Edge Functions ACTIVE: create order v7, verify payment v8, order webhook v6, reconciliation v6. Approval gates still prevent checkout; no secrets were inspected and no order/payment was created.
- Webhook source verifies raw-body HMAC and captured order/payment data; event ID + payload hash are persisted transactionally. Duplicate event IDs are acknowledged idempotently; payload collisions are rejected. Only source/PGlite/build coverage so far, not actual Razorpay delivery.
- The payment finalizer updates billing/order state but does not create a publication row. However public entitlement enforcement is not installed: missing trial claim ledger and owner/public entitlement RPCs; live `get_published_site` and anonymous project/publication RLS remain publication-based. Do not claim public access is safely entitlement-gated.
- Storage audit: `site-studio-assets` remains public, 5 MiB. Aggregate metadata preflight: 4 objects, all sizes known, none above 3 MiB (max 737,546 bytes). Private-bucket SQL proposal exists, but `site-public-asset` still hard-returns 503 and request/byte budget validation is not complete. Do not privatize the bucket or enable entitlement enforcement yet.
- Next: design a Preview-only test lane bound to one disposable Testing001 owner/site and unable to publish or grant public entitlement; run actual Razorpay Test Mode order/signature/capture/webhook/duplicate/reconciliation checks with adult account-holder Dashboard involvement; complete trial and entitlement rollout and private asset delivery with feature flag OFF initially; test expiry/unpublish and preserve legacy-review sites. No paid infrastructure.
- No Testing001 schema/RLS/Storage/data/secrets/flags changed. Production not accessed or changed. No live Razorpay mode, no real charge, no order/payment, no PR merge.

Full audit and detailed next steps: see the latest **Free Preview payment and entitlement safety audit — 28 November 2026** section in `DOCUMENTATION.md`.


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



## Latest Bring My Web payment checkpoint — 28 November 2026

- Working branch: feature/payment-mechanism-preview-20261127; PR #314 remains draft/unmerged.
- Testing001 now uses Preview-wide Test Mode order eligibility for all authenticated owners' own unpublished drafts, provided the saved template package/version/schema is registered. Current audit: 88 drafts, 7 owners, 9 registered template releases.
- Migration 20261128123000_site_test_payment_lane_multi_owner.sql is applied to Testing001 only. Ownership checks and anon denial verified; Test Mode finalizers remain separate from billing entitlements and publications.
- Existing Razorpay Test Mode Edge Functions are active (create v3, verify v3, webhook v2, reconcile v2). No secrets were inspected or changed; no real payment capture/webhook was performed. Adult merchant account holder supervision remains required for provider dashboard testing.
- PGlite Test Mode multi-owner/template coverage passed on commit 0531f2d; Vercel Preview was READY with 1,077 tests passing. Latest UI error-copy/test commits still need a new Preview build before the branch head can be marked deployed.
- Current QA ledger still has one prior pending order, zero paid orders. Production remains untouched; no Live Mode.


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


## Test Mode publication build and Testing001 reconciliation — 28 November 2026

- Reconciled the Test Mode publication commits: the prior implementation commits are ancestors of `feature/payment-mechanism-preview-20261127`; they were not lost or detached. Follow-up test-only fixes are committed on the same branch.
- Corrected two source-contract assertions so they match the migration's leading SQL comments and qualified `settings.singleton` predicate.
- Vercel Preview for commit `9f80b7f391355110f671caca6ea115afe89fe75a` is **READY**: `https://bringmyweb-d17xlc2x5-bhavishyacodzs-projects.vercel.app`.
- Build verification: **1,081 Site Studio Node tests passed, 0 failed**; **7 PGlite SQL runtime suites passed, 0 failed**; **6 Edge Function runtime tests passed, 0 failed**; Deno type-check of the billing Edge Functions passed; Vite build and postbuild completed.
- The PGlite Test Mode ledger test covers all 9 registered package releases (including the retained inactive imported-website release) and two synthetic owner accounts. It verifies cross-owner denial, separate order intents, captured-payment finalization, entitlement creation, version/publication creation, repeat callback, duplicate webhook, and unpaid-order no-entitlement behavior. This is isolated synthetic PostgreSQL evidence, not a hosted payment.
- Read-only Testing001 audit (`vctyqqzedytovfsayqae`): Test Mode lane flag is enabled; 9 package releases are registered; 2 orders remain `created`; 1 order is marked `paid/verified`. That paid order has **no** billing entitlement and **no** publication. The installed finalizer still returns only `applied, order_id`; the QA publication-blocker trigger is still enabled. The latest migration `20261128170000_site_test_payment_verified_publication.sql` is **not applied**, and the currently deployed Test Mode Edge Functions are older than the feature-branch source.
- This explains why a previous Test Mode callback could mark an order paid without publishing the website. Do not retry checkout on that existing paid order or assume it can be safely backfilled: the provider payment must be independently re-fetched and verified before any repair.
- No Testing001 migration, Edge Function, secret, flag, or customer data was changed in this checkpoint. No Production resource was accessed or changed. PR #314 remains draft/unmerged.
- **Next gate:** have the eligible adult merchant representative approve the isolated Test Mode provider operation and verify the Razorpay Test credentials/webhook configuration privately. Then review the 17:00 verified-publication migration against current Testing001 schema/data, apply it only to Testing001, deploy the matching four Test Mode Edge Functions with their shared dependencies, reconcile the existing paid order only after Razorpay API confirms captured amount/order/payment, and run a fresh Test Mode payment against a disposable eligible draft. Confirm the public URL returns the correct saved version and that duplicate/invalid/failed callbacks cannot grant publication. Production remains off-limits.


## Testing001 verified publication deployment — 28 November 2026

- Reviewed the verified-publication migration against Testing001 before applying it: 31 existing billing rows; zero rows violating the replacement trial-window check; zero invalid amount or plan IDs; zero duplicate Razorpay order/payment references; no tracked function dependents blocking replacement.
- Applied migration `20261128170000_site_test_payment_verified_publication` to Testing001 only. Verified the finalizer now returns `applied, order_id, project_id, slug, published_at` and the QA-only publication-blocker trigger is absent.
- Deployed current feature-branch Test Mode Edge Functions to Testing001 with their relative shared dependencies: `create-site-test-payment-order` v4 (JWT required), `verify-site-test-payment` v4 (JWT required), `razorpay-test-order-webhook` v3 (signature-authenticated webhook, JWT disabled), and `reconcile-site-test-payment-order` v3 (JWT required). No other Edge Functions were changed.
- The existing paid/verified order remains unrepaired: read-only audit confirms it has provider order/payment references, amount 70,000 paise (INR), plan `publish_3_months`, but no entitlement/publication and its project remains draft. It has not yet been independently checked against Razorpay.
- Review found the first migration's finalizer would reject a legacy paid/verified row with no publication. Added and applied follow-up migration `20261128180000_repair_verified_paid_test_order_publication`. It permits repair only for the exact already-recorded provider payment ID on a paid/verified order, only while the site remains an unpublished draft with a registered draft and no existing entitlement/publication. The trusted reconciliation Edge Function must first fetch the Razorpay order and exactly one captured payment matching the receipt/order/amount/currency. Wrong payment IDs are rejected. No order was repaired during migration application.
- Added a PGlite regression case for legacy paid/verified repair, including wrong-payment-ID rejection. The full Preview build/test run for this latest commit is pending.
- No Razorpay API request, new checkout, payment attempt, webhook replay, or publication repair was run. No Testing001 payment/order rows were changed. Production and its resources remain untouched.
- **Remaining external-provider gate:** because this is a merchant payment-account operation, the eligible adult merchant representative must control/authorize the Razorpay Test Mode verification and checkout. Do not disclose API secrets in chat. After that verification, the existing paid order can be reconciled; then a fresh eligible draft can be used for the new Test Mode checkout and public-URL check.


## Follow-up verification — 28 November 2026

- Applied `20261128180000_repair_verified_paid_test_order_publication` to Testing001 after the read-only audit identified the paid-without-publication legacy state. It keeps the existing paid row untouched and allows the trusted provider-reconciliation path to repair only the exact same recorded payment reference after Razorpay confirms one matching captured payment.
- PGlite regression coverage now exercises both a matching legacy paid/verified repair and rejection of a mismatched payment ID. Preview build for commit `3769081d0c1f84b41c69d3e15fb52ca5739bd2c8` reached Vercel **READY** at `https://bringmyweb-lpqbc3157-bhavishyacodzs-projects.vercel.app`; all 1,081 Site Studio tests passed, all 7 SQL runtime suites passed, all 6 Edge Function runtime tests passed, billing Edge Function Deno type-check passed, Vite build and postbuild passed.
- After both Testing001 migrations and the four Test Mode Edge Function deployments, the paid order remains `paid/verified` but still has no entitlement/publication; the two created orders remain unchanged. No provider reconciliation endpoint was invoked, so no legacy order was repaired and no new checkout was created.
- A browser-side public URL test cannot yet be performed because no new site publication exists. The Preview deployment itself is READY; that is not evidence that the paid customer's site is public.
- Razorpay provider verification and fresh Test Mode checkout remain an adult merchant representative operation. Do not expose credentials or reconciliation tokens in chat. Once the adult merchant representative has independently authorized and performed the provider-side verification, the trusted reconciliation path can be used for the existing order, followed by a separate fresh Test Mode checkout on a disposable eligible draft.


## Test Mode payment recovery implementation — 28 November 2026

- Working branch: `feature/payment-mechanism-preview-20261127`; PR #314 remains draft/unmerged. Production remains untouched.
- Added `20261128115000_site_test_payment_paid_order_reconciliation.sql`: legacy `paid` ledger rows with missing publication are now returned to the service-role reconciliation context; the attach RPC accepts only the identical provider order ID without downgrading paid status; order creation blocks a second payable order while a paid row awaits reconciliation.
- Added PGlite regression assertions for paid-row reconciliation visibility, same-provider-order confirmation, conflicting provider-order rejection, and blocking a second order. Added Node tests for valid/invalid webhook HMAC, order.paid payload checks, failed/mismatched payment rejection, unique receipt matching, and captured-payment reconciliation.
- The create-order Edge Function now surfaces only allowlisted database recovery codes; the UI explains paid-order recovery and plan-conflict states instead of collapsing them into `test_payment_order_unavailable`.
- Added `docs/SITE-STUDIO-TEST-PAYMENT-RECOVERY-HANDOFF.md` with the exact Test Mode webhook URL, expected `order.paid` event, secret variable names, and adult-admin reconciliation handoff. Secret values are not stored in GitHub or chat.
- A Vercel Preview deployment was started for the source checkpoint before the final regression-test and migration-timestamp follow-up commits. It is not evidence for the latest branch head. A new build must be run against the final SHA before calling this implementation build-verified.
- Not yet done: apply the new migration to Testing001; deploy the changed Edge Function; privately confirm Razorpay Test Mode webhook URL/event/secret and reconciliation credentials; reconcile the existing paid order; run real browser cancel/reopen; test actual webhook delivery; verify the public URL. No new payment was created and no Production resource was changed.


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


### Payment recovery runtime trace — 28 November 2026

See `docs/SITE-STUDIO-TEST-PAYMENT-RECOVERY-HANDOFF.md` for the full audit. The five Test Mode migrations (multi-owner, retry/reuse, verified publication, verified-paid repair, and paid-order reconciliation) are recorded as applied in Testing001. Live SQL function definitions include same-plan provider-order reuse and paid-order repair safeguards. Recent edge logs contain 503→200 checkout attempts on older function v6; this is not proof of current v8 cancel/reopen behavior. The current v8 function is ACTIVE, but no later browser trace has verified it. The existing ₹700 order remains paid/verified with no webhook received; its site remains draft with no entitlement/publication. Do not pay again. Adult administrator reconciliation and dedicated Test Mode webhook configuration remain release gates. PR #314 remains draft/unmerged and its 541-commit comparison requires a separate full review before merge.


### Independent security/payment audit — 28 November 2026

Additional Claude findings were cross-checked read-only against Testing001 and current source. Confirmed: AAL2 helper does not check JWT AAL; authenticated has broad TRUNCATE/TRIGGER/REFERENCES grants on finance/storage/organizer access tables; organizer application INSERT permits self-submission as approved; leaked-password protection advisor is WARN; owner initial setup Edge Function remains ACTIVE; generic webhook calls legacy publishing-order finalizer while dedicated Test Mode webhook calls the test-ledger finalizer; logs include generic webhook POST 503/P0002 and a newer POST 401. Eleven unindexed foreign keys are reported by performance advisor. Core privileged Test Mode mutation/finalization RPCs are restricted; owner-scoped reporting/context RPCs are SECURITY DEFINER but callable by authenticated with owner checks, so not every payment RPC is server-only. The fixture project setting is no longer enforced by live multi-owner RPC; this matches the all-authorized-accounts requirement, though the fixture config is stale. Do not auto-expire locally created provider orders while they may still be payable. See the full findings and safe remediation order in `docs/SITE-STUDIO-TEST-PAYMENT-RECOVERY-HANDOFF.md`. No live settings or production resources changed.


## 28 November 2026 — exact Testing001 authorization dependency trace

- Rechecked PR #314: draft/open/unmerged; head before this documentation commit was `4f7214b8dcecd64e0851c06d7dfce08e70406192`; comparison reports 545 commits ahead / 0 behind, 53 files, and `mergeable=false`. Do not merge.
- Read-only PostgreSQL inventory confirmed `private.is_platform_owner_aal2()` still delegates to `private.is_platform_owner()` without checking the JWT AAL claim.
- Enumerated all AAL2 helper policy consumers and separately enumerated direct non-AAL2 helper consumers. Finance SELECT/INSERT/UPDATE/DELETE and storage-settings SELECT/UPDATE policies call `is_platform_owner()` directly; changing the AAL2 helper alone will not cover them. Event DELETE also uses the non-AAL2 helper. Organizer-only registration/payment-evidence/storage exclusion predicates intentionally use `NOT is_platform_owner()` and must not be mechanically rewritten.
- Confirmed `authenticated` retains TRUNCATE, TRIGGER, REFERENCES on `platform_finance_entries`, `platform_storage_settings`, and `organizer_event_access`.
- Confirmed `applications_submit_own_autoactivated` allows an applicant to insert their own application with `status='approved'`.
- Added the exact policy dependency matrix and a test-first remediation boundary to `docs/SITE-STUDIO-TEST-PAYMENT-RECOVERY-HANDOFF.md`.
- Documentation commit: `6746726c3a91561f5d7e471b27c6f0d4b4a67be3`.
- No SQL, migration, Auth setting, Edge Function, Razorpay setting, deployment, or production resource was changed. The next implementation step is branch-only SQL contract tests and a reviewed migration after policy intent is confirmed; do not apply it to Testing001 yet.


## 28 November 2026 — organizer auto-activation trigger dependency

- Read-only Testing001 inspection found `organizer_applications_auto_activate` BEFORE INSERT trigger invoking SECURITY DEFINER `auto_activate_organizer_application()`.
- The trigger function unconditionally rewrites every inserted application to `approved`, clears review fields, and creates/activates an approved organizer workspace. Its comment says approval is temporarily disabled.
- Therefore a pending-only INSERT policy by itself would not restore manual approval. If manual review is re-enabled, the trigger/function must be safely retired or redefined in the same reviewed migration, together with the INSERT policy and regression tests. Preserve existing approved records and the transactional AAL2-gated `review_organizer_application` path.
- This may be intentional temporary product behavior. Do not change until the project owner confirms auto-approval should end.
- Detailed dependency and remediation notes added to `docs/SITE-STUDIO-TEST-PAYMENT-RECOVERY-HANDOFF.md`.
- Documentation commit: `5aa3751c33bd13c521e6cab7f6ead8f1dcf7391f`. No database, policy, trigger, function, or data was changed.


### Correction — owner authentication contract and withdrawn proposal (28 November 2026)

- Checked the authoritative migration `20261125192728_restore_password_only_owner_login.sql`: `private.is_platform_owner_aal2()` intentionally delegates to the trusted owner-role check only. The name is retained for compatibility; AAL2/MFA is explicitly not required by the selected BHAVISHYA owner login model.
- The branch-only proposal to change that helper to require JWT AAL2 was withdrawn and its migration/test files deleted before application. Do not restore MFA enforcement without explicit product approval and a full UX/security review.
- Corrected handoff notes: the helper-consuming policies and organizer review RPC are owner-role/active-account gated, not AAL2-gated.
- The excessive table DDL grants remain a read-only finding; no revocation migration was retained or applied pending dependency review and the normal migration workflow.
- No Testing001 or Production schema, Auth, payment, or deployment change was made.


### 28 November 2026 — SECURITY DEFINER RPC review

- Reviewed all 14 public-schema functions named by the Testing001 Supabase advisor. All have empty search_path and deny anon execution; all are authenticated-callable by design with per-function owner/account checks.
- No blanket revoke is justified. One concrete candidate gap: `create_site_test_payment_order` lacks the active-account write guard present in `create_site_publishing_order`. Prepare a new migration and regression test using the Supabase CLI workflow; not applied to Testing001.
- Reviewed the 14 RLS-enabled/no-policy tables. All 11 private tables have owner-only ACLs; the three public demo tables are postgres/service_role-only. No anon/authenticated SELECT or INSERT grants were found. These are not reasons to add client policies.
- Full function-by-function assessment and table inventory are in `docs/SITE-STUDIO-TEST-PAYMENT-RECOVERY-HANDOFF.md`.
- Read-only only: no DB, grants, Auth, payment, Edge Function, or Production changes.


### 28 November 2026 — table grant dependency review

- Reviewed RLS policies, ACLs, triggers, views, and FK dependencies for `platform_finance_entries`, `platform_storage_settings`, and `organizer_event_access`.
- Preserve authenticated SELECT/INSERT/UPDATE/DELETE because current owner-scoped policies support application access. No triggers, dependent views, or incoming foreign keys were found on these tables.
- Proposed removing only authenticated TRUNCATE/TRIGGER/REFERENCES. Added rollback-only local validation at `supabase/validation/platform_table_ddl_privilege_review_proposal.sql`; not executed and not a migration.
- No local Supabase CLI environment is available in this session, so no `supabase migration new` command was run and no Testing001 grant was changed.
- Also recorded candidate missing active-account write guard in `create_site_test_payment_order`; see detailed payment RPC review in the handoff doc.


### 28 November 2026 — unindexed foreign-key review

- Performance Advisor reported 11 unindexed foreign keys; catalog check confirmed no covering left-prefix indexes.
- Added rollback-only candidate-index validation at `supabase/validation/unindexed_foreign_key_review_proposal.sql` for eight useful FK indexes.
- Deferred three indexes on two singleton configuration tables (one row each); two fixture columns are legacy settings. Revisit if table cardinality/model changes.
- 32 unused-index warnings are not grounds for deletion under the current low-volume Preview workload.
- No index changes were executed; validation proposal only, no Testing001/Production schema changes. Details in the payment recovery handoff.


### 28 November 2026 18:24 IST — Preview/PR status

- Latest known READY Preview remains `https://bringmyweb-1h7ojwd0i-bhavishyacodzs-projects.vercel.app`, source `d30835de22964a97c7b991d4f22dda7c660f498d`; it predates the newest docs commits.
- Latest head `1d87c1069300267be90b191119a30c52937d1720` has Vercel status failures due to `build-rate-limit`; no fresh Preview for this head.
- PR #314 remains draft/open/unmerged; 570 ahead / 0 behind against integration base; 55 changed files. GitHub API mergeability fields are inconsistent (REST says mergeable but unstable; compact connector says false). Do not merge until checks and diff scope are reconciled.



### 28 November 2026 — payment audit correction and active-account guard

- Cross-checked the supplied Claude audit against current feature branch source. Current Test Mode checkout UI is implemented: it loads Razorpay Checkout, creates a Test Mode order, verifies the callback, and only reports success after server-confirmed publication. The button is gated by `VITE_SITE_TEST_PAYMENT_LANE_ENABLED`; deployed environment flag and full browser E2E remain unverified.
- The generic/live one-time order proposal is a separate path from the Test Mode ledger and UI. Live mode remains fail-closed. Legacy subscription preflight/webhook remain isolated for compatibility; do not remove without reviewing existing rows and dependencies.
- Test Mode refunds/disputes, scheduled reconciliation, tax invoices/receipts, and payment-success email remain future launch requirements. Test Mode webhook currently processes signed `order.paid` only.
- New source migration `20261128201500_site_test_payment_active_account_guard.sql` adds `private.is_active_account_for_write()` to Test Mode order creation. Edge Function returns safe HTTP 403 `account_unavailable`; UI explains it.
- PGlite and source-contract tests were extended for inactive-account rejection. Tests have not yet run; no local Supabase CLI/Docker runtime is available. Do not apply to Testing001 until isolated test execution and review.
- Vercel team plan is Hobby; latest PR checks currently show `upgradeToPro=build-rate-limit`. No new deployment attempted. Latest READY Preview remains on older SHA `d30835d`.
- Existing ₹700 Test Mode payment remains for adult merchant/project administrator reconciliation. Do not pay again or grant access manually. Production remains untouched.
- Full cross-check is in `docs/SITE-STUDIO-TEST-PAYMENT-RECOVERY-HANDOFF.md`.


### 28 November 2026 20:28 IST — payment validation checkpoint

- Added `npm run test:payment-validation` and `docs/LOCAL-SUPABASE-PAYMENT-VALIDATION.md` for isolated local validation. Not executed: this session has no local Supabase CLI/Docker/Postgres runtime.
- Added migration `20261128201500_site_test_payment_active_account_guard.sql` and inactive-account PGlite/source contract coverage. Testing001 read-only check confirms helper exists but deployed Test Mode order RPC still lacks the guard; new migration not applied.
- Existing ₹700 order remains paid/verified with webhook not received; project draft, no billing account/publication. No new payment or manual entitlement.
- PR #314 head `7695b81c3d7e8d2e00c7446506a90252104a808a`, 581 ahead / 0 behind, 57 files, 8,517 additions / 317 deletions; draft/unmerged/non-mergeable.
- Vercel Hobby plan's current checks fail with `upgradeToPro=build-rate-limit`; latest READY Preview is older SHA `d30835d`. No new deployment attempted.
- Merchant webhook routing and privileged reconciliation require an authorized adult administrator. Production untouched.


### 29 November 2026 — Site Studio schema-readiness and migration-order continuation

- Active working branch: `fix/razorpay-testing001-preview-cors`. Testing target remains Testing001 project ref `vctyqqzedytovfsayqae` through the Testing001 link only. Do not use the Supabase Primary link.
- PR #2 remains draft/open/unmerged. Latest checked head: `4f48e97ab30b56db3d941db9b15f6ab068da5cca`. GitHub reports Vercel status failure because of the Hobby build-rate limit; do not buy an upgrade or weaken CI. No workflow was triggered in this pass.
- Added source-only forward migration `20261129230000_site_form_submission_account_deletion_write_guard.sql` plus `tests/site-studio/form-inbox-account-deletion-guard.test.js`. It preserves owner/project predicates, adds `private.is_active_account_for_write()` to USING and WITH CHECK, asserts authenticated EXECUTE privilege, and does not broaden UPDATE(status). Not applied to Testing001 or Production.
- Added `docs/SITE_STUDIO_MIGRATION_ORDER_RECONCILIATION_NOV29.md`. It maps the four duplicate version-prefix groups (13:00, 14:00, 15:00, 16:00), the 16:00 dependency inversion, and the repeated payment-function replacement chain. The final 22:00 canonical payment migration still lacks expired paid one-time renewal; older 13:00 repair is overwritten by later function definitions.
- Corrected the asset-budget interpretation: the proxy serves no more than 3 MiB but reserves 5 MiB to cover the legacy public bucket fallback's 5 MiB ceiling and metadata race. The 5 MiB budget definition is compatible with the current Edge caller and PGlite test; the duplicate 3 MiB reservation definition is stale/incompatible. Do not replay both. No migration renumbering or deletion has been performed.
- Added `tests/site-studio/public-asset-budget-migration-order.test.js`; 10 direct source-contract assertions across the inbox policy and asset proxy/budget source were checked in an isolated JS assertion harness and passed. This is not a Node test-suite run, PGlite test, SQL replay, or concurrency test.
- Added `docs/SITE_STUDIO_EDGE_SERVER_READINESS_AUDIT_NOV29.md`. Payment create/verify/webhook/reconciliation Edge entrypoints lack a separate server-side schema-readiness check. Existing Test Mode and legacy billing approval flags are not schema readiness. The future readiness predicate must be enforced in DB RPCs, RLS/direct DML, Storage, and Edge entrypoints; keep account deletion cleanup available.
- Test Mode remains enabled. No payment, account, Auth, Storage, cron, Edge Function, release flag, SQL, or deployment operation was performed. No CI was run. Production remains untouched.
- Next safe work: finish source inventory of privileged SQL/Edge writers and Storage policies; reconcile all duplicate migration prefixes and dependency order; correct canonical paid renewal and expiry lock/deletion semantics; run full disposable ordered PostgreSQL replay and two-session concurrency tests before asking for explicit Testing001 migration approval. Readiness activation and deployment require separate approvals.

### 29 November 2026 — provider helper provenance and direct-write boundary audit

- Added `docs/SITE_STUDIO_DIRECT_WRITE_AND_PROVIDER_SOURCE_AUDIT_NOV29.md`.
- Found the current Edge-called Test Mode provider claim/fail/unknown helper bodies in `supabase/validation/site_studio_test_payment_ledger_proposal.sql`, and legacy publishing helper bodies in `supabase/validation/site_studio_one_time_orders_proposal.sql`. These are validation/proposal artifacts, not tracked migrations; they are not proof of the currently installed live bodies. The publishing proposal includes duplicate helper variants. The Test Mode proposal's fail helper can fail a `requesting` row and its helper bodies do not show the canonical user/project lock protocol; do not copy them forward without comparing live source and caller semantics.
- The focused recent migration pass found the current Test Mode attach/internal reconciliation source in `20261128115000_site_test_payment_paid_order_reconciliation.sql`, but did not find the other helper definitions in the 15 most recent migrations inspected. The exhaustive 106-file migration scan remains outstanding; do not claim those functions are absent from all migration history.
- Inspected all nine named payment/asset Edge handlers: provider/payment state transitions are RPC-backed; `site-public-asset` performs service-role SELECT/Storage reads plus budget/entitlement RPCs, with no direct table DML or Storage upload/delete in that handler set.
- Main browser workspace direct writes include owner-scoped project rename, status-only form-submission update, and direct Storage asset upload. Draft create/save and publish/unpublish use RPCs. Read/write boundaries are detailed in the new audit.
- `20261113100000_site_studio_active_account_write_guards.sql` adds active-account checks to owner direct-write RLS and the Storage upload policy, but that is not schema-install readiness. `20261129230000_site_form_submission_account_deletion_write_guard.sql` adds the deletion barrier to status updates. `20261129210000_site_studio_version_asset_delete_guard.sql` removes browser Storage delete policies; keep them removed. Storage upload policy still needs a distinct schema-readiness invariant in the design.
- No database or Storage changes, provider/payment operations, CI, deployment, or merge. Test Mode remains enabled; Primary remains off-limits; PR #2 remains draft/open/unmerged.
- Next safe work: exhaustively scan all 106 migration bodies and remaining Site Studio UI mutation paths; reconcile helper definitions and ACLs against Testing001 catalog; then design and test readiness enforcement across RPC, direct-write RLS, Storage upload, and Edge entrypoints. Do not apply SQL or deploy without separate approval.

### 29 November 2026 — Testing001 provider/RLS/Storage catalog reconciliation

- Reconfirmed Testing001 `vctyqqzedytovfsayqae` is ACTIVE_HEALTHY; used only the Testing001 link. No SQL writes were issued.
- Read-only catalog returned all ten current provider/reconciliation helper functions. All are postgres-owned SECURITY DEFINER with empty search_path and EXECUTE limited to postgres/service_role. The live definitions match the validation proposal bodies for the Test Mode claim/fail/unknown helpers and legacy publishing helpers. These helpers do not implement the later canonical user/project advisory-lock hierarchy; `get_site_publishing_order_reconciliation_context` also mutates stale requesting rows to provider_unknown. The Test Mode fail helper can mark a requesting row failed. Exact MD5s and definitions are in `docs/SITE_STUDIO_DIRECT_WRITE_AND_PROVIDER_SOURCE_AUDIT_NOV29.md`.
- Live grants confirm authenticated has no UPDATE privilege on `site_projects`, although the owner UPDATE RLS policy exists. `SiteStudioWorkspace.jsx` currently renames by direct UPDATE, so this UI action is blocked by missing table privilege. Do not solve with broad table UPDATE; prepare a narrow owner RPC/column-level design with account-deletion and schema-readiness checks.
- Live `site_form_submissions` status-only column grant is intact, but the current UPDATE policy lacks `is_active_account_for_write()`; source migration `20261129230000` has not been applied.
- Live Testing001 still has both authenticated Storage DELETE policies for public/private Site Studio asset buckets; source migration `20261129210000` has not been applied. Both Storage INSERT policies are owner + active-account guarded but lack a distinct schema-readiness check.
- Testing001 migration ledger still ends at `20261128205310`. Do not infer live effects from the uninstalled 29 Nov source migrations.
- No live schema/policy/grant changes, payment/provider operations, CI, deployment, or merge. Test Mode remains enabled. Primary remains off-limits; PR #2 remains draft/open/unmerged.
- Next: design narrowly scoped rename repair and schema-readiness placement across RPC/RLS/Storage/Edge, add contract tests, complete the remaining full migration and UI source scan, and run disposable replay/concurrency tests before requesting separate Testing001 approval.

### 29 November 2026 — applied provider migration source gap located

- Testing001 migration ledger records applied versions `20261127050231 site_studio_one_time_publishing_orders` and `20261128064423 site_studio_test_payment_ledger`, but the current Git tree has no matching migration source files (exact expected paths return 404). The validation proposal SQL contains helper bodies but is not an applied migration. This is now a specific missing-applied-source recovery task, not a claim that the helper functions are absent from the live DB.
- Current Edge caller behavior: both payment-order creators call fail only on provider HTTP 4xx; 5xx, network errors, malformed provider responses and attach errors go to provider_unknown. Keep this distinction in tests. Live helper functions still lack the canonical user/project lock hierarchy.
- Details and live catalog fingerprints are recorded in `docs/SITE_STUDIO_DIRECT_WRITE_AND_PROVIDER_SOURCE_AUDIT_NOV29.md`. Do not invent replacement migration SQL or rewrite history; recover exact source if possible, otherwise clearly label reconstruction.

### 29 November 2026 — branch/PR checkpoint after documentation work

- Latest branch HEAD: `dc3e763c81b3102fbb6c5207254e41e18991856e`. PR #2 remains open, draft, and unmerged; GitHub currently reports `mergeable=true` but `mergeable_state=unstable`. Latest PR metadata: 89 changed files, 13,066 additions, 205 deletions. Do not merge.
- Latest commit status remains Vercel failure: `Deployment rate limited — retry in 24 hours`. No CI or deployment was triggered. Render remains a possible alternate only after separate deployment approval.

### 29 November 2026 — readiness function and rename RPC checks

- Additional read-only Testing001 catalog searches found no dedicated Site Studio schema-install readiness function and no existing rename/update-site-project-name RPC. The only matching private readiness-named functions are publication/release gates, not schema completeness checks.
- Column-level checks confirm authenticated cannot UPDATE `site_projects.name`, `slug`, `status`, or `updated_at`. No safe pre-existing rename RPC is available; leave the bug unresolved until a reviewed owner-scoped, account-deletion-safe, schema-readiness-gated RPC is designed and tested.

- Follow-up Storage privilege check: authenticated has SELECT/INSERT/UPDATE/DELETE on `storage.objects`; both Site Studio upload and both Site Studio delete policies are present in Testing001. The owner-scoped delete paths are effective, not inert. Pending migration `20261129210000` is therefore a real safety blocker for version-referenced asset deletion; do not perform Storage object operations or deploy until the reviewed guard is installed and verified.

### 29 November 2026 — expanded Site Studio write inventory and readiness design

- Added `docs/SITE_STUDIO_SCHEMA_READINESS_GATE_DESIGN_NOV29.md`: a DB-owned, fail-closed readiness state/predicate design with enforcement points across owner RPC internals, direct-write RLS, Storage upload policies, public submission RPCs, Edge handlers, and privileged provider helpers. It preserves account-deletion cleanup, webhook/reconciliation recovery, expiry/pruning, Test Mode, and existing release gates as separately classified behaviors. Design only; no DDL or live changes.
- Extended `docs/SITE_STUDIO_DIRECT_WRITE_AND_PROVIDER_SOURCE_AUDIT_NOV29.md` with the broader UI mutation inventory:
  - Public submission RPCs: enquiry, review, form.
  - Owner RPCs: create/save draft, privacy config, publish/unpublish, support.
  - Owner direct writes: project rename (blocked by missing UPDATE privilege) and form-submission status (column-only grant, live policy missing account-deletion guard).
  - Direct Storage upload (upsert false); no browser delete path found in main workspace.
  - Platform-owner consultation inbox direct updates only status/call-time columns under AAL2 RLS; keep separate.
  - Profile access is read-only; owner Google unlink is an Auth identity action.
- Confirmed live `private.is_active_account_for_write()` takes the per-user advisory transaction lock before checking suspension/deletion state. Draft create/save, privacy save, publish, and unpublish private internals call it. This is account-deletion serialization, not schema readiness.
- Retrieved the live provider helper bodies. Claim/fail/unknown/attach and publishing reconciliation mutate order rows without the canonical user -> project -> order lock sequence. Publishing reconciliation context also mutates stale requests. Coordinate all helper fixes together only after recovering the missing applied migration source bodies.
- No database writes, Storage changes, Auth identity operations, provider/payment operations, CI, deployment, or merge. Test Mode remains enabled; Primary remains off-limits; PR #2 remains draft/open/unmerged.
- Next safe work: exhaustive source scan across all 106 migrations and remaining UI/Edge call sites; recover the two missing applied migration bodies from authoritative archives/history; then implement and test the readiness design on a disposable database only. No Testing001 migration until separate explicit approval.

### 29 November 2026 — exhaustive provider source scan closed

- Completed an exact-identifier scan of all 106 tracked migration SQL files and all 26 other tracked SQL files (132 total). Checked all three repository branches: `main`, `fix/pglite-test-dollar-quoting`, and `fix/razorpay-testing001-preview-cors`.
- Confirmed no tracked migration defines Test Mode provider claim/fail/unknown helpers or any of the five legacy publishing provider helpers/reconciliation context. Only Test Mode attach + internal reconciliation context are defined in tracked migration `20261128115000_site_test_payment_paid_order_reconciliation.sql`.
- The only tracked SQL files with the missing helper bodies are validation proposals `site_studio_test_payment_ledger_proposal.sql` and `site_studio_one_time_orders_proposal.sql`; the corresponding test only asserts existence/ACL. The missing historical migration filenames are absent from all branches. No tracked zip/tar/gz/database dump archive exists in this repository.
- This confirms original applied source is absent from all tracked SQL/branch trees, but not absent from the live database (the helpers are live in Testing001) and not proof that no external archive exists. Need an authoritative external backup or migration artifact; do not fabricate historical SQL or migration history.
- Detailed scan evidence is in `docs/SITE_STUDIO_DIRECT_WRITE_AND_PROVIDER_SOURCE_AUDIT_NOV29.md`.

### 29 November 2026 — Testing001 advisor triage and owner-auth clarification

- Read-only Supabase security/performance advisors on Testing001 returned: 17 RLS-enabled/no-policy INFO findings, 3 anon-executable SECURITY DEFINER warnings, 19 authenticated-executable SECURITY DEFINER warnings, 1 leaked-password-protection warning, 12 unindexed foreign keys, 32 unused indexes, and 4 multiple-permissive SELECT policy warnings.
- The 17 no-policy tables were checked for effective anon/authenticated table privileges: neither role has SELECT/INSERT/UPDATE/DELETE on the 14 private tables or three public demo tables. No direct table exposure was found in this check; keep private state behind privileged RPCs.
- Reviewed the three anon SECURITY DEFINER functions: `get_preview_published_site` (published project/version only, preview entitlement predicate), `get_public_site_availability` (small state string behind public-enforcement switch), and `site_project_has_public_entitlement` (boolean after published project and owner-binding checks). Public read EXECUTE appears intentional; preserve empty search_path and minimal outputs.
- **Correction to any earlier AAL2 wording:** `20261114204651` originally added JWT AAL2, but later applied migration `20261125192728_restore_password_only_owner_login` explicitly removed AAL2 and says password-only trusted-owner access is the chosen model. Live helper matches the later migration. This is not unexplained drift; admin controls are role/active-account protected, not MFA/AAL2 protected. Do not restore MFA silently; keep it as a separate security/product decision. Docs updated to correct the earlier inaccurate AAL2 description.
- Leaked-password protection is disabled; no Auth setting changed. The 12 FK, 32 unused-index, and 4 multiple-permissive-policy findings need workload/dependency review; no indexes or policies changed.
- Full advisor output and remediation URLs are recorded in `docs/SITE_STUDIO_DIRECT_WRITE_AND_PROVIDER_SOURCE_AUDIT_NOV29.md`.

- Completed a first-pass live ACL/body authorization triage of all 19 authenticated SECURITY DEFINER advisor findings. Owner endpoints bind to `auth.uid()`/owner IDs or trusted platform-owner checks; checkout context returns only the caller's order metadata; admin monitor/reminder require active BHAVISHYA owner; organizer payment review requires owning approved organizer and excludes platform owners. The 3 anon-executable functions are intentionally public read RPCs with published/preview/entitlement constraints. Details and limitations are in the audit doc.

### 29 November 2026 — current checkpoint after advisor triage

- Latest branch HEAD: `3647417d5e807559a03ff7771f0c24fb4bc435b2`.
- PR #2 remains open/draft/unmerged; GitHub reports mergeability unknown at the latest read. 90 changed files, 13,305 additions, 205 deletions.
- Latest commit status: Vercel failure remains `Deployment rate limited — retry in 24 hours`. No deployment or CI was triggered.

### 29 November 2026 — full UI scan and verified consultation-origin repair

- Completed a recursive scan of all 135 tracked JS/TS files under `src/site-studio/`. No additional direct table DML or browser Storage upload/delete path was found beyond the documented workspace, privacy settings, admin consultation inbox, and public RPC call sites.
- Verified Vercel production domain `https://bringmyweb-backup.vercel.app` and active Render service URL `https://bringmyweb-backup.onrender.com` (Render auto-deploy remains off; PR previews off).
- Deployed Testing001 `request-consultation` Edge Function is version 23 and its origin allowlist omitted both actual verified production domains, even though `TemplateOnDemandRequest.jsx` calls it. Added both exact domains to the branch source and added contract assertions in `scripts/check-supabase-edge-contract.mjs`. Re-fetched files to verify changes. No wildcard was added.
- The Edge change is source-only and **not deployed**; the live Testing001 function remains version 23 until separate explicit Edge deployment approval.
- The one-time `bhavishya-owner-initial-setup` function is deployed version 9 and remains restricted to the legacy preview Render origin. It changes Auth email/password for one verified legacy owner identity; left untouched because it is a sensitive one-time Auth operation.
- Full details in `docs/SITE_STUDIO_DIRECT_WRITE_AND_PROVIDER_SOURCE_AUDIT_NOV29.md`.

### 29 November 2026 — latest checkpoint after origin fix

- Latest branch HEAD: `bf037f2f465ce45b776dac942200f3e15d05f651`.
- PR #2 remains open, draft, unmerged; GitHub currently reports mergeability unknown. 92 changed files, 13,353 additions, 205 deletions.
- Latest commit status remains Vercel failure: `Deployment rate limited — retry in 24 hours`. No CI, Vercel deployment, Render deployment, Supabase Edge deployment, database migration, or merge was triggered by this continuation.

### 29 November 2026 — complete migration-directory source scan

- Fetched and searched all 106 tracked `supabase/migrations/*.sql` files at branch commit `75782272b92cf3eef7f1bc491090d9081eb57857` for eight provider helper definitions. None of the following appears in any tracked migration: Test Mode claim/fail/unknown; publishing claim/attach/fail/unknown/reconciliation-context.
- Confirmed the tracked migration does contain Test Mode `attach_site_test_payment_provider_order` and internal `get_site_test_payment_order_reconciliation_context` in `20261128115000_site_test_payment_paid_order_reconciliation.sql`.
- The eight missing definitions exist only in tracked validation proposal artifacts (Test Mode ledger proposal and one-time publishing proposal); these are not migration history. Testing001 live bodies match the proposal bodies inspected, but this does not recover original applied migration bytes. External archive/commit/backup recovery remains open.
- Existing `site_studio_one_time_orders.test.sql` checks legacy helper existence and ACL, not helper state-transition semantics or lock-order/concurrent deletion behavior. Add behavioral and two-session tests after coordinated redesign.
- Full scan scope and limitations are documented in `docs/SITE_STUDIO_DIRECT_WRITE_AND_PROVIDER_SOURCE_AUDIT_NOV29.md`. Do not fabricate or backdate a replacement migration.

### 29 November 2026 — duplicate migration dependency review

- Added `docs/SITE_STUDIO_MIGRATION_DEPENDENCY_REVIEW_NOV29.md` after reading all nine files in the four duplicate-version groups (13:00, 14:00, 15:00, 16:00).
- Confirmed exact-text DO repairs at 13:00 and 15:00 rewrite the canonical Test Mode finalizer; they are order-sensitive and can be overwritten by later function replacements. The 22:00 canonical finalizer currently drops the expired paid one-time renewal branch introduced by the earlier 15:00 repair.
- Confirmed two 15:00 asset-budget migrations replace the same three RPC signatures and shared table, but disagree on byte reservation cap: 3 MiB vs 5 MiB. Intended separation is 5 MiB reservation ceiling vs 3 MiB maximum served object; collapse to one canonical source.
- Confirmed the 16:00 entitlement activation migration depends on the 18:00 private bucket, 19:00 preview switch, and 16:00 bucket-guard function definitions; it sets `public_enforcement_enabled=true` and is a separately approved release action, not schema-only setup.
- Do not alphabetically rename/resequence duplicate migrations or edit live migration history. Build a complete dependency DAG, recover missing applied sources, then fresh-install/upgrade replay on disposable PostgreSQL.
- No SQL writes, setting changes, CI, deployment, or merge.

### 29 November 2026 — live public asset proxy budget reconciliation

- Inspected the actual `site-public-asset` Edge handler: it already calls request and byte reservation RPCs, after entitlement check and before Storage download. It reserves 5 MiB but serves only objects <=3 MiB.
- The 3 MiB budget migration's "Edge integration not implemented" comment is stale and its byte cap conflicts with the current handler. The 5 MiB budget variant is the correct reservation contract.
- Read-only Testing001 confirms live byte reservation accepts 5 MiB; request/byte/prune RPCs are service_role-only. Live legacy bucket `site-studio-assets` is public with a 5 MiB upload cap; Preview bucket `site-studio-assets-private` is private with a 3 MiB cap and image MIME allowlist.
- These live budget RPCs/counters exist even though the 29 Nov migration ledger does not record the 29 Nov source migration: migration-history drift, not permission to reapply. Details/fingerprints in the direct-write audit and migration dependency review.
- Keep 5 MiB reservation and 3 MiB served-object cap distinct; do not treat the legacy public bucket as private or remove it as a shortcut.

- Existing budget tests discovered: `tests/site-studio/public-asset-budget-pglite.test.ts` already exercises request/byte project+global ceilings, 5 MiB boundary, >5 MiB rejection, atomic counter behavior, ACL/search_path/RLS and pruning. It loads the 5 MiB validation proposal rather than migration source; Edge helper tests separately cover result mapping. No duplicate SQL test retained. Remaining gap: source parity between proposal/migration and full Edge-to-Storage sequencing plus real multi-session concurrency. Deno tests not run in this environment (Node only; no Deno/Postgres/Supabase CLI/Docker).

### 29 November 2026 — Vercel Production gate mismatch

- Read-only Vercel environment metadata shows Production `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY=true`, while Testing001 migration ledger remains at `20261128205310` and required 29 Nov schema/policy migrations are not applied. The deployed Production app uses this flag directly to decide whether the authenticated workspace can mount.
- Latest READY Production deployment is `dpl_GVLh4QZTQE5AbpfycfDBnZcK3hkc`, commit `7888861539ab884d28a0256d8ffcd1878a4984be`, alias `bringmyweb-backup.vercel.app`. It was created after the Production schema-ready variable was set. Treat this as a high-priority release-control mismatch until deployment build inputs are conclusively reconciled.
- Production `VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY=true` and `VITE_SITE_PUBLIC_ENTITLEMENT_ENFORCEMENT_ENABLED=true`; Preview branch also has both true. This means current Production/Preview builds should route public asset URLs through the gated Edge proxy rather than direct public Storage URLs. Legacy public bucket remains fallback.
- No env vars or deployments changed. Corrective action would require setting Production schema-ready false and a separately approved new deployment. Do not do either without explicit user approval; do not set the flag true again until database readiness is verified.

### Latest checkpoint — 29 Nov 2026

- Current branch HEAD: `0b9f4a555d46c1d6b4b271ccc5cc4b6974f36e40`.
- PR #2 remains open, draft, and unmerged; GitHub currently reports mergeability as unknown. 93 changed files, 13,550 additions, 205 deletions.
- Latest branch status is Vercel failure: `Deployment rate limited — retry in 24 hours`. No CI or deployment was triggered.


---

# Continuation checkpoint — Testing001 Edge deployment and schema barrier follow-up, 30 Nov 2026

- Current branch: `fix/launch-critical-safety-20261130`; current head at this checkpoint: `bda59b47c68f3c722c04f99edbfdb1a59969e75f`.
- PR #2 remains **open, draft, unmerged**. Do not merge or convert it from draft.
- Following explicit user approval, seven Edge Functions were deployed to **Testing001 only** and fetched back as ACTIVE: `razorpay-order-webhook` v11, `razorpay-test-order-webhook` v8, `verify-site-publishing-payment` v15, `verify-site-test-payment` v13, `reconcile-site-publishing-order` v12, `reconcile-site-test-payment-order` v11, and `delete-account` v18. Existing JWT verification settings were preserved.
- The seven deployed handlers now use the evidence-recording/fulfillment payment RPC split; `delete-account` includes storage-cleanup receipt/recovery calls. Deployment and source presence are verified; **end-to-end runtime behavior is not**. No post-deployment invocation evidence was found in the queried log window. Do not perform real payment or account-deletion smoke tests.
- Testing001 Site Studio schema readiness remains `false`; both payment-order INSERT guards remain enabled. New publishing/test-payment order creation remains blocked. Do not enable readiness without a separate explicit approval after the full verification gate.
- Corrected the schema-barrier contract test to read the actual file `supabase/migrations/20261130093043_site_studio_payment_creation_schema_barrier.sql`. Corrected the applied-barrier report to record the distinct Testing001 ledger version `20261130093929` without rewriting history.
- Updated `SITE_STUDIO_EDGE_DEPLOYMENT_AND_WRITE_BOUNDARY_RECONCILIATION_NOV30.md` and `SITE_STUDIO_LIVE_EDGE_SOURCE_PARITY_NOV30.md` with a superseding deployment appendix; their earlier inventories are historical snapshots.
- No CI/test run, migration apply, readiness activation, Render/Vercel deployment, Storage/Auth/payment configuration change, Primary access, or merge occurred. No real payment, webhook replay, or account deletion was invoked.
- Next safe work: continue source-to-live authorization/recovery review and prepare non-destructive runtime tests in a disposable environment. Preserve the unresolved 11 migration-source provenance gaps; do not invent historical SQL. Any CI run, Render/Vercel deployment, schema-readiness activation, or additional Edge deployment requires separate explicit approval.
