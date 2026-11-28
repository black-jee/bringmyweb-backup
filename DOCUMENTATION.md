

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

- Follow-up monitor corrections: the dashboard loads the full inventory so summary totals remain global while filters/search are applied locally; Paid includes active/grace and paused paid entitlements; paused trials retain their trial expiry; paused/grace records with missing expiry dates are flagged for review. Customer notification RPC includes expiry timestamp for display. Contract assertions cover these cases. Tests remain unexecuted; no deployment or database activation was performed.

## Website subscription monitor and in-app expiry notices — 26 November 2026

- Added a private BHAVISHYA dashboard screen for website subscriptions: search by website/owner/ID, filter trial/paid/expiring/paused/review-required records, inspect original start/expiry/payment data, and send a manual in-app reminder to a website owner.
- Added customer-facing in-website notification rendering in Site Studio. Delivery channel is in-app only; no email, SMS, WhatsApp or external notification is sent.
- The monitor also displays per-site notification count and latest notification event/time; customer Site Studio notification panels refresh every 30 seconds and show unread in-app notices.
- New automatic events are designed for 6 hours before expiry, 3 hours before expiry, and at expiry for both trial and paid entitlements. Each event is deduplicated by website + entitlement expiry + event type. Manual reminders remain separately available.
- Existing trial start/expiry timestamps are read-only in this proposal. Missing/inconsistent billing rows and legacy records appear as review-required; no trial is restarted and no customer website is mass-paused by this change.
- Source added on bravo-merging: WebsiteSubscriptionsPanel.jsx, site_studio_subscription_monitor_proposal.sql (proposal only), customer workspace notification integration, dashboard styles, and static contract tests.
- Not activated: SQL proposal has not been applied, scheduler jobs have not been created, entitlement expiry worker is not newly scheduled, and VITE_SITE_ENTITLEMENT_NOTIFICATIONS_ENABLED must remain OFF until the schema, scheduler and security review are approved. Dashboard RPC calls will report unavailable until activation.
- No Testing001 or Production database writes, no Edge Function deployment, no Render/Vercel deployment, no checkout activation, and no email configuration changes were performed. Automated tests have not yet been run in this session.
- Remaining release work: validate SQL against a disposable PostgreSQL/Supabase environment; test 6h/3h/expiry idempotency and manual reminder delivery; verify admin-only RPC authorization and owner-only notification reads; schedule both notification and existing expiry workers; reconcile existing legacy records before enabling public enforcement.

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

- The Reviews & Feedback screen now reads Help-page review submissions from the existing private `general_feedback` support-ticket flow, separately from published-site customer reviews.
- The dashboard Updates control polls protected owner RPCs every 30 seconds, displays pending counts, and announces newly detected submissions in-app.
- No ticket was copied/reclassified and no schema, feature-flag, production, or payment settings were changed.
- Regression tests were added. Preview release build/deployment and authenticated owner-session verification are pending.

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

Added [Publish Conversion Flow](docs/PUBLISH-CONVERSION-FLOW.md), defining the Publish → plan selection → trial or paid path, 24-hour trial reminders at 12h/3h/1h, server-enforced expiry, saved-content preservation, paid-before-publication invariants, and acceptance tests. This is a product/engineering contract only. The existing Billing screen still labels trial activation, checkout and expiry enforcement unavailable in Preview; the Publish callback still needs to be routed through the plan chooser. No payment, SQL migration, Edge Function deployment, checkout enablement, Testing001 customer-data change, or Production operation was performed. The latest Preview documentation build must be checked before reporting deployment status.


## Latest Billing SQL validation — legacy states and trial upgrade (25 November 2026)

The isolated PGlite runtime test now covers synthetic trialing, legacy-review and subscription-linked Billing rows. It verifies that a valid trial account can start the one-time order flow, that successful finalization preserves its original first-publication and 24-hour trial-expiry timestamps, and that the paid period does not begin before trial expiry. It also verifies that `legacy_review` accounts and accounts with an existing Razorpay subscription are rejected from the new one-time flow.

Render Preview deployment `dep-dc3ba35bedkc73dgli10` is LIVE on commit `d3f9a1f09d8153942e78c21daafad273d58d8569`. Verified build: Node 1,012 passed / 0 failed; Deno 6 passed / 0 failed; PGlite SQL 1 passed / 0 failed; seven Site Studio theme-isolation checks; Supabase Edge Function origin/authorization contracts; Vite production build. This remains synthetic SQL execution, not genuine multi-session concurrency, full Supabase Auth/RLS integration, browser E2E, or Razorpay delivery. Testing001 is unchanged, migration unapplied, payment functions undeployed, checkout disabled, Production untouched.

---


## Zero-cost one-time Orders SQL runtime test — verified 25 November 2026

Added a pinned PGlite 0.3.14 in-memory PostgreSQL-compatible execution test to the Render Preview prebuild. It executes the full proposal against synthetic schema fixtures and exercises pricing, idempotent order intent, provider claim/attach, payment finalization, duplicate finalization, webhook ledger idempotency, payload collision, renewal-period extension and payment-ID uniqueness. The first run caught two genuine SQL errors (ambiguous conflict target and hidden base-table reference under an alias); both were fixed and regression-guarded.

Render deployment `dep-dc3b765bedkc73dgigj0` is LIVE on commit `ddae10fe37834bfd80fec3f742bd3cce93ba1ce2`: Node 1012/0, Deno runtime 6/0, PGlite SQL 1/0, billing Edge Function type-check success, seven theme-isolation checks and Vite build success. Testing001 read-only compatibility check: 0/30 amount violations and 0/30 trial-window violations. This does not prove true multi-session concurrency or full Supabase Auth/RLS behavior. SQL remains unapplied, Edge Functions undeployed, checkout disabled, and Production untouched.

---
# Current authoritative engineering status — 25 November 2026

Pricing is **₹300 / 30 days, ₹700 / 90 days, ₹1,200 / 180 days**; one-time purchases with manual renewal and no automatic renewal. The 24-hour free trial is payment-method-free and once per account. This is the current user-confirmed pricing; historical ₹600 three-month notes below are superseded.

Latest Razorpay work is source-only. The four new one-time order/payment/reconciliation Edge Functions and the SQL proposal exist on the active work branch, but the SQL has not been applied to Testing001 and the functions have not been deployed. Checkout remains disabled.

Read-only Testing001 audit (25 Nov): project ACTIVE_HEALTHY; migration history ends at 20261124120810; no new order ledger/RPCs; 30 existing Billing rows (22 legacy_review, 8 trialing), all 30000 paise. None is a disposable test fixture. The adult account holder reports adding three Test Mode API secrets, but connected tooling cannot verify secret presence or values. Webhook secret and reconciliation token are separate.

Reviewed source includes server-side plan allowlisting, Test Mode key-prefix checks, authenticated owner/order lookup, checkout HMAC verification, provider-side captured-payment verification, signed order.paid webhook parsing, event/payment idempotency, and ambiguous-order reconciliation. The proposal adds order.paid to the private webhook event constraint; the currently deployed constraint does not yet allow it, so the webhook must not be deployed before the migration.

**Release gates still open:** validate the full SQL on a disposable PostgreSQL/Supabase environment; obtain a dedicated disposable authenticated owner/site fixture; review concurrency and failure recovery; then have the adult authorized merchant representative complete applicable account, terms and tax approvals. No Testing001 migration/function deployment, secret mutation, checkout enablement, real payment, customer data change, or Production operation occurred in the latest audit.

See [Razorpay Test Mode Delivery Checklist](docs/BILLING-RAZORPAY-TEST-MODE-CHECKLIST.md) and [Project Continuity — Start Here](docs/PROJECT-CONTINUITY/START-HERE.md) for the full handover.

---
## Historical billing engineering checkpoint — 25 November 2026 (pricing superseded)

Historical offer at this checkpoint (superseded by the user's later ₹700 three-month confirmation): **₹300 / 30 days, ₹600 / 90 days, and ₹1,200 / 180 days**, one-time with manual renewal and no automatic renewal; the 24-hour free trial is payment-method-free and once per account. The user later reconfirmed ₹700 for 90 days; that price is authoritative now. The shared server catalogue, order SQL proposal, pgTAP amount assertion and pricing regression use ₹600 / 60,000 paise; three-month saving is ₹300.

The one-time webhook now uses the existing private ledger with event-ID/payload-hash collision checks and atomic entitlement finalization. A JWT-protected checkout verifier reads the authenticated owner's stored order, verifies Razorpay checkout HMAC, retrieves the provider payment and checks exact ID/order/amount/currency before finalizing only a captured payment. All Razorpay API callers reject non-`rzp_test_` key IDs. The shared provider transport accepts an injected `fetch`; offline mock tests cover order creation, captured payment lookup, live-key rejection, unsupported paths and provider failures. These mock tests are not real Razorpay Test Mode transactions.

**Latest verified source commit:** `8283e7d4809b5242ec9fb1db66206fd4ac65f2ff`. Render Preview deployment is LIVE. Build checks: Node `1006 passed / 0 failed`; Deno runtime tests `6 passed / 0 failed`; Deno type-check completed for create-order, webhook, checkout-verifier, reconciliation and private-asset functions. SQL remains unapplied, Edge Functions remain undeployed, checkout remains disabled, and Testing001/Production were not changed. PostgreSQL/pgTAP, concurrency and race-condition validation remain release gates.

Historical offer at this checkpoint (superseded by the user's later ₹700 three-month confirmation): **₹300 / 30 days, ₹600 / 90 days, and ₹1,200 / 180 days**, one-time with manual renewal and no automatic renewal; the 24-hour free trial is payment-method-free and once per account. The user later reconfirmed ₹700 for 90 days; that price is authoritative now. The shared server catalogue, order SQL proposal, pgTAP amount assertion and pricing regression use ₹600 / 60,000 paise; three-month saving is ₹300. One-time webhook events now use the existing private ledger with event-ID/payload-hash collision checks and atomic entitlement finalization. A JWT-protected checkout verifier now checks the stored owner order, Razorpay checkout HMAC and live provider payment status/amount/currency before entitlement activation. All Razorpay API callers reject non-`rzp_test_` key IDs. Render Preview build `dep-dc390nkmds9s73d404l0` for commit `9f2256fef0ca8bc246f5a60911b356d1d49174dd` is LIVE. These are source-only changes: SQL remains unapplied, Edge Functions remain undeployed, checkout remains disabled, and Testing001/Production were not changed. PostgreSQL/pgTAP, concurrency and race-condition validation are still release gates.

Historical offer at this checkpoint (superseded by the user's later ₹700 three-month confirmation): **₹300 / 30 days, ₹600 / 90 days, and ₹1,200 / 180 days**, one-time with manual renewal and no automatic renewal; the 24-hour free trial is payment-method-free and once per account. The user later reconfirmed ₹700 for 90 days; that price is authoritative now. The shared server catalogue, order SQL proposal, pgTAP amount assertion, pricing regression and backend proposal now use ₹600 / 60,000 paise; the three-month saving is ₹300. The one-time webhook now records the provider event ID and SHA-256 of the verified raw body in the existing private webhook ledger and atomically finalizes the captured payment, with collision and duplicate-event protection. These are source-only changes: SQL remains unapplied, Edge Functions remain undeployed, checkout remains disabled, and Testing001/Production were not changed. A prior intermediate Render build exposed a stale savings assertion; that assertion was corrected in commit `fa057120a010ef7e839e1aa633c6b56c276fb538`. The latest complete source checkpoint still requires Preview build verification.

The user's explicit current pricing requirement is authoritative: **₹300 / 30 days, ₹600 / 90 days, and ₹1,200 / 180 days**, each a one-time purchase with manual renewal and no automatic renewal. The 24-hour free trial remains payment-method-free and once per account. This supersedes earlier historical notes that mention ₹700 for the three-month plan. Source catalog, order SQL proposal, pgTAP amount assertion, pricing regression and backend proposal have been aligned to ₹600 / 60,000 paise. SQL remains unapplied, Edge Functions remain undeployed, checkout remains disabled, and no Testing001 or Production changes were made. Render Preview verification is pending for this source correction.

# Bring My Web — Project Documentation Index

This file is the entry point for repository documentation and current project continuity.

## Current project direction

Bring My Web (DIMW) is a template-driven website builder. Site Studio is the active editor architecture. Template packages use versioned manifests, document schemas, application-owned renderers, shared editing experiences and the Stack Mode workspace.

## Required reading before project work

1. [Project Continuity — Start Here](docs/PROJECT-CONTINUITY/START-HERE.md)
2. [Documentation Map](docs/DOCUMENTATION-MAP.md) (when present)
3. Relevant product/architecture specifications linked from continuity.

## Active work branch

- `work/dimw-universal-business-template-20261123`


## Current roadmap — 24 November 2026

The current priority is **Razorpay Billing**, followed by the minimal private **BHAVISHYA DASHBOARD** foundation. Add customer-support and platform-management modules only later, one at a time. The Universal Forms & Privacy workstream is explicitly **skipped/paused for now** at the user's direction; preserve its existing source and records, but do not continue that workstream unless the user reopens it. This roadmap does not authorize Production deployment, a merge to main, live payment collection, or Production Supabase changes.


## Public entitlement SQL review — 25 November 2026

Corrected a PostgreSQL clause-order issue in the unapplied expiry-worker proposal (`LIMIT` now precedes `FOR UPDATE SKIP LOCKED`) and added static contract coverage. Also fixed the active-account helper regression matcher. These are preview/source-only changes; no database migration was applied, and checkout remains disabled. Latest verified Preview build: `dep-dc37uda3hkjc73dm2ea0` is LIVE on commit `d46213fec0f8b562a7f5c67053b59d6264f99efd`; 993 Node tests and 6 Deno tests passed, plus the Vite production build. See [project continuity](docs/PROJECT-CONTINUITY/START-HERE.md).

## Billing backend source correction — 25 November 2026

Static review found and corrected a stale active-account helper reference in the unapplied one-time-order SQL proposal. Both order-creation function definitions now use the existing serialized `private.is_active_account_for_write()` guard, with a regression contract test. This remains source-only; no SQL was applied, no Supabase function deployed, and checkout remains disabled. See [project continuity](docs/PROJECT-CONTINUITY/START-HERE.md) for the exact checkpoint.

## Razorpay publishing prices — 25 November 2026

The current customer offer is **₹300 for 1 month, ₹600 for 3 months, and ₹1,200 for 6 months**, with a one-time upfront payment and manual renewal (no automatic renewal). The 24-hour free trial remains payment-method-free and once per account. These are catalogue prices only: checkout remains disabled until the documented billing, entitlement, security, test and merchant-approval gates are complete. The updated source is Preview LIVE at `https://dimw-stack-preview-20261123-p0rm.onrender.com/studio` (commit `a82c5a967c0207dece895d6082f72b8edc39c628`); automated verification reported 988 Node tests and 6 Deno tests passed, plus the Vite production build. See [the one-time order backend proposal](docs/SITE-STUDIO-ONE-TIME-ORDER-BACKEND-PROPOSAL.md) and [project continuity](docs/PROJECT-CONTINUITY/START-HERE.md).

## Current initiative: Universal Form Library

The Universal Form Library is being designed as a shared, versioned catalogue of data-only form definitions with application-owned renderers and compatibility checks across supported templates.

Read in this order:
1. [Universal Form Contract V1 Proposal](docs/UNIVERSAL-FORM-CONTRACT-V1-PROPOSAL.md)
2. [Gemini Blueprint Review 2](docs/UNIVERSAL-FORM-LIBRARY-GEMINI-BLUEPRINT-REVIEW-2.md)
3. [Gemini Review 1](docs/UNIVERSAL-FORM-LIBRARY-GEMINI-REVIEW.md)
4. [Raw Gemini Responses](docs/GEMINI-FORM-LIBRARY-RAW-RESPONSES.md)

### Current implementation

- `src/site-studio/forms/form-contract.js` — strict v1 definition validator.
- `src/site-studio/forms/form-catalogue.js` — immutable in-memory catalogue with Contact and General Inquiry entries.
- `src/site-studio/forms/form-compatibility.js` — template/runtime compatibility evaluator.
- `src/site-studio/forms/form-template-capabilities.js` — explicit editor/public renderer, field, layout, theme and submission capability allowlist.
- `src/site-studio/forms/UniversalFormSection.jsx` and `universal-form.css` — shared form renderer and layouts.
- `src/site-studio/forms/form-submission.js` — allowlisted adapter to the existing enquiry payload.
- `src/site-studio/forms/form-insertion.js` — repeatable section creation and footer-safe insertion.
- `src/site-studio/editor/StackModeDirectWorkspace.jsx` — contextual form gallery and in-place form replacement UI.
- `tests/site-studio/universal-form-*.test.js` — contract, compatibility, submission, insertion, package and Browse coverage.

Phase 2 is implemented for DIMW Universal Business and LeadFlow Digital Agency. Browse uses the strict compatibility evaluator; other templates cannot insert forms until they register the repeatable section and shared editor/public renderer capabilities. Easy Editing remains unchanged. No generic response storage is claimed. Latest verified Preview source commit `b186e53ab64b3ea83a66ec6870375a72785c99b8`: 813 Site Studio tests passed, Vite build passed, Render Preview LIVE. See [Phase 2 Implementation](docs/UNIVERSAL-FORM-LIBRARY-IMPLEMENTATION-PHASE-2.md).

## Safety and release boundaries

- Work on the work branch and preserve production.
- Preview-first; do not merge or deploy without explicit authorization.
- Do not change production Supabase, RLS, migrations, Storage, Auth or customer data as part of this initiative.
- Do not add GitHub Actions or CircleCI workflows.
- Preserve existing Easy Editing and legacy `enquiry_form` behaviour.
- Clearly distinguish implemented code from proposals and unverified capabilities.

## Project continuity

The continuity document records current branch state, recent changes, decisions, risks and next actions. Update it whenever meaningful project work is completed.


### Stack Mode Form Library UI

The top Browse button has been removed. Select the existing Enquiry Form section or an inserted universal form to see a contextual plus control beside its design/layout choices. The plus opens the responsive Form Library modal. Stack Mode explicitly loads and scopes universal form CSS to protect the form preview from template style resets. See [Phase 2 implementation](docs/UNIVERSAL-FORM-LIBRARY-IMPLEMENTATION-PHASE-2.md) and the latest continuity notes.



### Stack Mode form gallery and replacement

The contextual form plus now opens a thumbnail gallery. Tapping a thumbnail opens a full-screen live preview with Back and Select form actions. Select replaces the selected form section's complete form data in place, retaining its section identity and avoiding duplicate sections or merged fields. Card/Minimal preset actions are removed from the Stack Mode form picker. See [Phase 2 implementation](docs/UNIVERSAL-FORM-LIBRARY-IMPLEMENTATION-PHASE-2.md).


The contextual plus opens a thumbnail-only gallery. Tapping a thumbnail opens a full-screen live form preview with Back and Select form actions. Select replaces the active form section's entire form definition in place; it never appends a second form or merges old fields. Stack Mode loads and scopes the shared form CSS. Latest verified Preview source: `596a0f69d03b429f2480c7fdaca27c73d4dbd0ac`; Render deployment LIVE; 814 Site Studio tests passed; Vite build passed. Manual authenticated Android/desktop visual QA remains pending.


### Universal Form Library — approved product direction (24 November 2026)

The user has directed implementation according to the complete specification recorded in [the decision sheet](docs/TEMP-UNIVERSAL-FORM-LIBRARY-DECISIONS-20261124.md). Decisions: Unified Responses Inbox; advanced field customization through a closed per-form approved field pool; appointment requests require manual confirmation only. Target six functional forms: Contact, Customer Feedback, Quote Request, Appointment Request, Product Inquiry, and Service Request. Preserve Easy Editing and legacy enquiry forms. Preview/Testing001 only; production and `main` remain untouched.

Important verified implementation gap: current v1 renderer only supports text/email/tel/textarea and current legacy RPC persists only contact fields plus a message. The new structured inbox therefore requires an additive, reviewed Testing001 schema/RPC path, immutable form/field snapshots, and owner-only status updates. Do not flatten all answers into the legacy message field or label unsupported forms functional. See [continuity decisions and staged plan](docs/PROJECT-CONTINUITY/START-HERE.md#universal-form-library--approved-direction-from-pasted-specification-24-november-2026).

### Form preview corrections and catalogue gap — 24 November 2026

- The full-screen form detail preview now uses a centered, single-column responsive layout so the form surface is aligned consistently on desktop and mobile.
- Closing the detail preview (close control or Escape) returns to **Choose a Form**. It no longer closes the entire library and drops the user back into the editor. Closing the gallery itself still returns to the editor.
- The gallery currently contains only **two starter entries: Contact Form and General Inquiry**. They are very similar in field structure and are not a meaningful variety of form templates. Expanding the catalogue is a known product gap and a next-phase priority; additional forms must be genuinely distinct and supported by the safe submission contract, not just renamed copies.


## Universal Form Library implementation progress — 24 November 2026

The Gemini specification has now been applied to the Stack Mode form workflow on the work branch.

Implemented:
- Six distinct, versioned, data-only definitions: Contact, Customer Feedback, Quote Request, Appointment Request, Product Inquiry, and Service Request.
- Strict definition validation, stable field IDs, approved field pools, locked-field rules, and conditional contact validation.
- Stack Mode gallery driven by each definition's actual field structure rather than two repeated generic thumbnails.
- Full preview and in-place replacement of the active form section. Existing saved legacy form IDs remain supported.
- Advanced Stack Mode field settings for title/description/submit label, approved-field add/remove/reorder, field labels/placeholders/required state, and option-label/add/remove controls.
- Shared responsive form renderer for the v1 field types. Preview submissions are simulated only.
- Easy Editing was not changed.

Important remaining work:
- The new public forms are intentionally not accepting submissions yet. The secure structured-response database/RPC path and owner-only Unified Responses Inbox are not implemented.
- Do not map unrelated answers into the legacy message field. Do not enable public submission until server-side form/version/field validation, published-site resolution, rate limiting, idempotency, and owner-only inbox access are implemented.
- The additive database migration has not been created or applied. Testing001 was inspected read-only; Production was not touched.
- Manual browser/mobile QA has not been performed.

Preview verification:
- Render preview service: https://dimw-stack-preview-20261123-p0rm.onrender.com/studio
- Preview branch: work/dimw-universal-business-template-20261123
- Live Render deployment commit: c35ff1634f7633feec5eb21ea6371749e45431c5
- Render test output: 824 passed, 0 failed.
- This is a preview deployment only; no production/main deployment occurred.


## Stack Mode browse and header interaction fixes — 24 November 2026

- Hidden-section restore controls now occupy reserved bottom breathing room in the canvas rather than covering live website copy; the restore dock has a bounded scroll area.
- The persistent glass topbar is hidden while the Header section is selected, so it cannot cover or intercept header editing.
- Stack Mode canvas and contextual browse panel now size against the mobile visual viewport (`100dvh`/`dvh`), constrain widths, use safe-area spacing and enable touch scrolling.
- Android/browser Back is handled within Stack Mode: it closes nested form preview/gallery, carousel manager, add-section library, and selected-section browsing in order; only the final Back returns to Easy Editing. The contextual X closes the selected-section panel back to the canvas.
- Regression coverage added in `tests/site-studio/stack-mode-browse-navigation.test.js`.
- Source is committed to the work branch only. Render deployment, automated test execution and real Android/browser visual QA must be verified separately before declaring these fixes live.


### Stack Mode browse fixes — Preview verification

- Render Preview is LIVE at https://dimw-stack-preview-20261123-p0rm.onrender.com/studio.
- Deployed source commit: `a4cd72d2723fd585fb3f2a9360692b1b756eab73`.
- Render release test run: **829 passed, 0 failed**; Vite build completed successfully.
- This verifies automated release checks and deployment only. Signed-in Android/browser visual QA is still pending; the changes must be checked on an actual phone before declaring the visual issues fully accepted.


### Stack Mode bottom dock separation — 24 November 2026

- Corrected the specific overlap between the Hidden Sections restore dock and the bottom contextual editor toolbar.
- While a section is selected, the hidden-section dock is offset above the toolbar's reserved maximum height, with separate desktop/mobile viewport bounds and safe-area spacing.
- The canvas reserves the combined dock footprint so the elevated Hidden Sections controls do not cover website content.
- This is a targeted positioning correction; it does not alter Easy Editing, the contextual toolbar actions, section visibility behaviour, or the previously reverted flex-layout attempt.
- Automated regression coverage asserts desktop/mobile separation rules. Actual Android visual QA and Preview deployment must still be verified before acceptance.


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


### Form insertion and customization UX — 24 November 2026

- Selecting a form in the gallery now returns Stack Mode to the live website canvas; it clears the selected section context instead of leaving the user inside form controls.
- Selecting an existing universal form shows a simple **Edit form** action. Advanced field settings do not render inline or open automatically.
- Edit form opens a centered, responsive customizer with a fixed header and its own touch-friendly vertical scroll area. The website preview remains behind it; Done, Escape, Android/browser Back, or tapping the backdrop closes it.
- Form edits continue to update the same section's data-only form configuration. The shared renderer and preview-first submission safety behavior are unchanged.
- Stack Mode only. Easy Editing, public submission/backend behavior, Production, Supabase and `main` are untouched. Automated tests/build and Render Preview deployment must be verified before calling this live.


## Privacy, Data Protection & Legal Readiness — 24 November 2026

- Added the implementation specification at [DIMW Privacy, Data Protection & Legal Readiness](docs/DIMW-PRIVACY-DATA-PROTECTION-LEGAL-READINESS.md).
- Defines the platform/customer role split, processing inventory, field-level transparency, consent evidence, purpose-based retention, deletion and backup lifecycle, rights/grievance workflow, private inbox controls, processor register/contracts, children/high-risk gates, tracking inventory, policy drafts, breach response, and publish gates.
- India-first legal baseline records the DPDP Act/Rules staggered commencement and requires checking the Official Gazette/corrigenda before release. It does not assume all provisions are already in force or that one retention period applies to all enquiries.
- This is a product specification, not legal advice or a compliance certification. Generated policies must remain drafts until owner verification and qualified legal review.
- No runtime code, database migration, Supabase project, production data, main branch, or published customer policy was changed. The work remains Preview-only.


### Privacy backend data model — 24 November 2026

- Added [DIMW Privacy Backend — Data Model & Secure Submission Architecture](docs/DIMW-PRIVACY-BACKEND-DATA-MODEL.md), based on read-only inspection of Testing001's Site Studio schema, RLS policies, legacy enquiry RPC, and rate-limit path.
- Confirmed the current `site_enquiries` table stores only name/email/phone/message; the legacy public RPC cannot persist the Universal Form Library's structured answer snapshots. The new renderer's structured envelope still needs a public submission adapter.
- Proposed additive, versioned privacy snapshots, structured submissions, consent evidence, retention rules, rights requests, and audit events. This is a design only; no migration or SQL write was executed.
- Preserve the existing legacy enquiry path. Universal public submissions remain disabled until the additive Testing001 backend and tenant-isolation/security tests are complete.



### Privacy contract and visitor-facing form notice — 24 November 2026

- Added `src/site-studio/forms/privacy-contract.js`: strict v1 validation for verified responsible-entity contacts, HTTPS policy URL, recipient categories, purpose-to-field mappings, owner-reviewed processing grounds, audience/high-risk gates, and purpose-specific retention triggers/periods.
- Added `buildFormPrivacyNotice` to create a versioned notice snapshot from the exact active field labels/required flags and purpose mappings. Added consent-choice validation that requires an affirmative choice only for purposes configured as consent-based; optional marketing remains separate and unchecked by default.
- The published Universal Form renderer now accepts an optional `privacyConfig`, displays the field/purpose/retention/recipient/contact notice when valid, and fails closed when a live form has no owner-approved notice. The two active template renderers pass the published document's `privacyConfig` property through to the shared form renderer.
- Added `tests/site-studio/privacy-contract.test.js` for valid/invalid mappings, retention, audience gates, consent vs reviewed-other-ground, and optional marketing.
- Important boundary: no privacy onboarding UI, persistent privacy-config table, publish RPC gate, structured submission endpoint, or inbox exists yet. No current published document has been migrated to carry `privacyConfig`; therefore the new notice will not magically appear on existing sites. Public Universal Form submissions remain disabled until the complete server-side pipeline exists. Legacy enquiry forms remain unchanged.
- No database migration or SQL write. Do not claim tests/build/deployment passed until verified on the Preview branch.


### Privacy notice contract — Preview verification

- Render Preview is LIVE at https://dimw-stack-preview-20261123-p0rm.onrender.com/studio.
- Latest verified code commit: 53b8ef61208ff09efba4abd77b1dd08924719dd2. Render deployment completed successfully; release prebuild and Site Studio suite reported 843 tests passed, 0 failed; Vite build completed.
- Verification is automated build/test and deployment only. Manual authenticated Android/desktop UI inspection is still pending. No privacy-config persistence or secure submission backend has been implemented, so this does not make public form submissions functional or establish legal compliance.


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


### Privacy setup UX — compact owner flow (24 November 2026)

- Reworked the Universal Form Privacy & Forms screen into a compact, mobile-first setup with three clearly labelled groups: responsible business, purpose, and recipients/retention, followed by owner review.
- Reduced visual clutter and repeated explanatory copy; field mapping is automatic and its full field list is tucked into a disclosure.
- Kept every v1 contract requirement and publish safeguard: verified business/contact details, HTTPS policy URL, rights route, actual recipients, owner-defined retention, processing-ground selection/review, adult-audience confirmation, and final owner review.
- No legal grounds, recipient categories, retention periods, contact details, or compliance claims are auto-invented. No backend/schema/RLS/production changes.
- Save and existing-site republish behavior are retained. Verification and Preview deployment are pending; no claim of browser acceptance.


### Privacy setup UX — verification result (24 November 2026)

- Render Preview service `dimw-stack-preview-20261123-p0rm` deployed the compact privacy setup source and latest documentation checkpoint successfully: LIVE at https://dimw-stack-preview-20261123-p0rm.onrender.com/studio.
- Render build ran the repository prebuild checks: 845 Site Studio tests passed, 0 failed; Vite production build completed and the deploy reached LIVE.
- Source changes are on `work/dimw-universal-business-template-20261123` only. `main` remains at `249d69cbd0975f62a030a976336810ec927ff7ee`; no merge or production deployment.
- Signed-in Android/desktop visual acceptance and a real owner save/republish flow are still pending.


## Razorpay billing foundation — 24 November 2026

- Started Workstream A on the active work branch. Re-verified branch head before implementation: `b1a811c880b27d479e235c2748f94395f1f8998d`; Render Preview service `dimw-stack-preview-20261123-p0rm` deployment `dep-dc2l7v60tbcc7384tfug` was LIVE on that source.
- Read the project continuity and billing architecture notes; inspected Site Studio ownership, publication and resolver contracts. Testing001 (`vctyqqzedytovfsayqae`) is ACTIVE_HEALTHY. Production Supabase was not accessed.
- Applied additive Testing001 migration `20261124091448_site_studio_billing_trial_foundation` and committed the matching source migration at `supabase/migrations/20261124091448_site_studio_billing_trial_foundation.sql`.
- Added one billing account per website, owner-only read access, a 24-hour trial record created only by the first INSERT into `site_publications`, and immutable first-publication/trial timestamps. Existing 22 publication rows were backfilled as `legacy_review` with null trial timestamps; no trial was reset or invented for existing sites.
- Added a customer-scoped `get_site_billing_status(project_id)` RPC. No browser writes, Razorpay credentials, checkout, webhooks, payment collection or public-site access gate have been added yet. Public resolver behaviour is unchanged.
- Testing used a transaction that created a temporary test site/publication and rolled it back. Checks covered first-publication timestamp capture, exact 24-hour window, republish timestamp preservation and rejection of trial timestamp edits. The rollback leaves no test project or publication.
- Tax treatment remains `unconfirmed`; checkout must remain disabled until the authorized adult account holder and appropriate adviser confirm tax presentation and merchant eligibility. Razorpay Test Mode only; no live payments.
- Existing Supabase advisor findings were unchanged apart from the expected unused-index notice for the newly created index. No new unindexed foreign keys or billing-specific security findings were reported.
- Next: complete owner-isolation/privilege verification, add minimal server-side Test Mode subscription/webhook handling with event idempotency, then build a compact owner billing view. Do not gate public websites until legacy-site treatment, merchant eligibility, tax wording and end-to-end entitlement tests are resolved.


## Razorpay Billing — Preview verification update (24 November 2026)

- Testing001 only: migration `20261124091448_site_studio_billing_trial_foundation` creates owner-scoped per-site billing state, starts the 24-hour trial only on the first publication insert, preserves first-publication timestamps on republish, and classifies existing published sites as `legacy_review` without inventing trial dates.
- Testing001 only: migration `20261124091631_site_studio_billing_owner_list_rpc` adds the authenticated-owner-derived, read-only `get_my_site_billing_statuses()` RPC. Direct customer writes remain denied.
- Site Studio now has a read-only Billing destination showing per-site billing status. It explains the planned ₹300/month price, makes tax treatment visibly unconfirmed, and states that checkout and recurring payments are disabled. No Razorpay credentials, checkout, payment collection, webhook processing, cancellation actions, or public-site access gating are enabled.
- Existing workspace contract tests were updated to account for the new Billing shell and navigation entry. The first failed Preview runs exposed stale assertions; those were corrected rather than weakening the underlying ownership/security checks.
- Latest Render Preview deployment: **LIVE**, commit `aa09e30bffea8dddb7b90b79d6a2cc9afd88a589`. Release checks: **848 passed, 0 failed**. Vite production build completed successfully.
- Preview URL: https://dimw-stack-preview-20261123-p0rm.onrender.com/studio
- Still outstanding: browser-authenticated visual/device QA, verified tax treatment and customer terms, adult account holder's merchant eligibility/KYC/account setup, Test Mode subscription creation, signed webhook verification/idempotency, reminders/grace/cancellation/refund flows, and a separately reviewed future access-gating rollout. Production remains untouched.


## Razorpay webhook intake — Testing001 checkpoint (24 November 2026)

- Applied Testing001 migration `20261124092716_site_billing_razorpay_webhook_ledger`: private RLS-enabled event ledger, no direct table access for browser roles or service_role, service_role-only RPC writes, no raw payload retention.
- Applied processor migrations `20261124093121_process_razorpay_webhook_events` and idempotent follow-up `20261124093248_process_razorpay_webhook_events`. They add ordered, idempotent event processing and the `authorized`/`completed` billing states.
- Event processing maps authentication, activation/charge, pending/failed/halted, pause/resume, cancellation and completion into the per-site billing status. It uses provider event timestamps plus same-second priority, preserves the original 3-day grace window, and ignores stale events and post-terminal payment events. `subscription.updated` refreshes provider status without inventing an entitlement transition.
- Testing001 Edge Function `razorpay-webhook` is deployed, **version 2**, with `verify_jwt=false` only because it independently validates HMAC over the exact raw request bytes. It enforces a 1 MB body limit, validates subscription-linked references, captures billing-period timestamps and processes events through service_role-only RPCs.
- The endpoint is **Test Mode only and fail-closed** unless `RAZORPAY_MODE=test` and `RAZORPAY_WEBHOOK_SECRET` are configured. No Razorpay secrets were added by this work. No subscription-creation endpoint, customer checkout, real charge, or public-site access gate is enabled.
- Transactional Testing001 checks verified insert/duplicate/collision behavior; authorized → active → grace → resumed → cancelled/completed transitions; the grace window is not restarted by a later halted event; stale and post-terminal events are ignored. All temporary test rows were rolled back.
- Supabase security review: the new private ledger appears as an informational RLS-enabled/no-policy finding by design; its direct privileges are revoked. Both webhook RPCs are executable only by `service_role`. Other reported security warnings are pre-existing and unrelated.
- Latest Render Preview: **LIVE** at https://dimw-stack-preview-20261123-p0rm.onrender.com/studio, source commit `aac5f07954c957a08678012da54af04f5944a283`. Release checks: **857 passed, 0 failed**; Vite production build succeeded.
- Production remains untouched. Merchant eligibility/KYC, tax treatment and final customer terms remain for the authorized adult account holder and appropriate professional review.

## Billing lifecycle and subscription preflight — 24 November 2026

- Applied Testing001 migration `20261124094000_expire_site_billing_grace_periods`. It adds service_role-only RPC `expire_site_billing_grace_periods(p_now)`, which moves only billing rows whose three-day grace deadline has passed from `grace` to `paused`. It does not unpublish a site, edit publication records, or delete drafts/content.
- Transactional Testing001 verification checked immediately before the deadline (no change) and at the deadline (status becomes `paused`). The publication-table row count remained unchanged. The fixture transaction was rolled back.
- Permission verification: anon and authenticated cannot execute the expiry RPC; service_role can. The function is **not scheduled yet**: pg_cron/pg_net are not enabled in Testing001. Do not imply grace expiry runs automatically until a reviewed scheduler is configured.
- Added and deployed Testing001 Edge Function `billing-subscription-preflight`, version 2, with JWT verification enabled. It validates the signed-in user, active account, exact site ownership and owner billing row, then reports readiness blockers.
- The preflight is read-only and fail-closed. It never calls Razorpay, creates a customer/subscription, records agreement acceptance, or starts checkout. It always returns `canStartCheckout: false` while customer agreement recording is unimplemented; tax treatment, approved terms, explicit checkout enablement and Test Mode configuration are also required. CORS is restricted to the Render Preview origin.
- Render Preview: **LIVE** at https://dimw-stack-preview-20261123-p0rm.onrender.com/studio, source commit `3f84b50f8cbefd4c1440d5cece4fbc05e20f6a79`. Release checks: **862 passed, 0 failed**; Vite production build completed in 3.21 seconds.
- Next: implement durable versioned customer-agreement acceptance and owner-visible terms only after the authorized adult account holder and appropriate professional review approve the tax treatment and exact terms. Then implement Test Mode subscription creation with request idempotency. Do not add live credentials or enable real payment collection as part of this stage.
- Production remains untouched; no merge to `main`.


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

- Re-verified the active work branch and Render service configuration. Render Preview remains attached only to `work/dimw-universal-business-template-20261123`; the latest pre-documentation deployment was LIVE at `dep-dc2o6ejifros73co80d0` for source/documentation commit `19dc13da9f6ac296a86f7512a6950189d5e9b37c`.
- Rechecked Testing001 read-only: 24 Billing accounts (22 `legacy_review`, 2 `trialing`), zero linked Razorpay subscriptions, zero grace accounts, and zero webhook-ledger rows. The named grace-expiry cron is active on `*/5 * * * *`.
- Confirmed deployed `razorpay-webhook` v3 is ACTIVE with JWT verification disabled and the expected source digest; `billing-subscription-preflight` v3 is ACTIVE with JWT verification enabled. The preflight source still hard-returns `canStartCheckout: false` and preserves legal, tax, adult-representative and agreement blockers.
- Read-only function metadata confirms the Billing webhook/expiry SECURITY DEFINER functions use an empty search_path. The current Supabase security advisor still reports the previously reviewed five authenticated-callable SECURITY DEFINER functions in older organizer/business workflows and disabled leaked-password protection. Its private-table/no-policy informational findings include the private Billing ledger and agreement table; these are intentional private-schema boundaries. No unrelated permissions or Auth settings were changed.
- Reviewed the Billing page's owner-status RPC, per-site status explanations, explicit separation between unpublishing and subscription cancellation, and mobile card layout. No concrete safe code defect was found that justified rewriting the stable Billing implementation.
- Latest Render build evidence before this documentation-only checkpoint: `883 tests`, `883 pass`, `0 fail`; all seven Site Studio theme-isolation checks and Supabase Edge Function origin/authorization contracts passed; Vite build completed. This remains automated verification, not authenticated browser E2E, a genuine linked-account test, or provider delivery.
- No database writes, migrations, function deployments, checkout, payments, Production calls, main-branch changes, or infrastructure additions were made during this audit.

**Next:** continue with targeted webhook concurrency/retry regression coverage and Billing UI browser QA when an authorized disposable test owner becomes available. Keep checkout disabled and do not use existing customer accounts as fixtures.

### Active webhook migration regression coverage — 24 November 2026

- Found test coverage drift: webhook ordering, row-lock sequencing, stale-event and terminal-state tests were reading the original processor migration (20261124093248) even though Testing001 now runs the replacement processor defined by 20261124121500.
- Updated tests/site-studio/razorpay-webhook.test.js so processor behavior checks read the latest applied replacement migration. Schema columns and service-role grants remain asserted against the foundational migration where those DDL statements actually live. Deferred-event behavior is now also checked against the latest processor.
- The first Preview attempt correctly failed because the privilege assertion was moved to the replacement function migration, which intentionally contains no GRANT statements. Corrected the test to keep that privilege assertion on the schema/privilege migration. No application or database behavior was changed.
- Final Preview deployment dep-dc2ocvc9v7es73bcpkrg, commit 6341a514d3e362d94d872f85d544ce1209d75a2a, reached LIVE. Render logs confirm 883 tests, 883 passed, 0 failed; all seven Site Studio theme-isolation checks passed; Supabase Edge Function origin/authorization contract checks passed; Vite build completed in 3.66s.
- This closes a static regression-test source-selection gap only. It is not a live concurrency test, linked-account integration, or genuine Razorpay delivery. No database writes, migrations, function deployments, payments, checkout, Production, or main-branch operations occurred.

Next: inspect webhook event-order tie-break behavior for equal provider timestamps/priorities and add a deterministic contract only if the desired business ordering is unambiguous.

### Equal-timestamp webhook ordering review — 24 November 2026

- Reviewed the active processor's timestamp/priority guard against Razorpay's official webhook guidance. Razorpay explicitly warns that webhook events may not arrive in event order and recommends handling out-of-order delivery. Source: https://github.com/razorpay/markdown-docs/blob/master/webhooks/best-practices.md
- The processor currently treats an event as stale when its provider timestamp is older, or when timestamp is equal and its event priority is less than or equal to the last accepted priority. Therefore equal-timestamp/equal-priority events use first-committed-wins. The provider event ID is used for deduplication; official guidance identifies it as a unique event identifier, not a chronological sequence.
- Priority collisions exist across semantically distinct event types (for example, cancelled/completed at 80, and charged/payment-captured at 50). Introducing lexical event-ID ordering or arbitrary type precedence would invent ordering semantics not established by the provider documentation. No production behavior or migration was changed.
- Added a focused source contract test making the current equal-timestamp/equal-priority behavior explicit and ensuring event IDs are not treated as sortable chronology. This does not claim deterministic provider ordering or live event concurrency.
- Safety decision: retain current guard until a trusted provider sequence/version or an authoritative subscription-state reconciliation contract is available. Any later change must include explicit terminal-state precedence and integration evidence, not a guessed event-ID sort.

### Razorpay subscription-state reconciliation research — 24 November 2026

- Verified Razorpay's documented subscription lookup: authenticated server-side `GET /v1/subscriptions/:id` fetches the current subscription record by its provider ID. The documented response includes the subscription `status`, `current_start`, `current_end`, and lifecycle timestamps. References: https://github.com/razorpay/markdown-docs/blob/master/api/payments/subscriptions.md and https://razorpay.com/docs/api/payments/subscriptions/fetch-subscription-id/
- Important distinction: Razorpay webhook payloads are event-time entity snapshots, not guaranteed current-state reads. A delayed `payment.failed` event may therefore carry a subscription snapshot that predates a later successful payment or lifecycle change. Payment entity `status` is not interchangeable with subscription entity `status`. Reference: https://hdfcbank-collectnow-docs.razorpay.com/payments/subscriptions/plugins/woocommerce/webhook-events/
- The webhook parser currently extracts `payload.subscription.entity.status` only when that subscription entity is present; payment-only events correctly leave provider subscription status null. Added a focused parser regression test to preserve that boundary. The new test passed in Render Preview deployment `dep-dc2ohuu0tbcc7389m5lg`: **885 tests passed, 0 failed**; Vite production build completed. This verifies source contracts only, not live provider reconciliation.
- Reconciliation design boundary: if implemented, fetch the current subscription only from a trusted server-side worker using the locally linked subscription ID and server-held Test Mode credentials; validate response identity and allowed provider status before applying a separately reviewed lifecycle mapping. Never call the provider from the browser, infer subscription state from a payment status, or let an old webhook snapshot overwrite a newer API read. Keep all credentials server-side.
- No provider API request was made, because Testing001 has zero linked subscriptions and no disposable fixture. No code path, migration, Edge Function deployment, account, webhook, checkout, payment, Production or main-branch change was made in this research step. Checkout remains disabled.
- Decision: the provider API supplies a viable authoritative read for future reconciliation, but implementation is deferred until a safe trigger/locking strategy, event-vs-fetch race handling, terminal-state mapping, and disposable Test Mode verification are designed. Do not change the current event processor based only on webhook snapshots.

#### Reconciliation API contract and ordering limitation (verified 24 November 2026)

- The official fetch-by-ID endpoint is `GET /v1/subscriptions/:id`, using HTTP Basic authentication with the API key ID and secret. The documented response includes `id`, `entity`, `status`, `current_start`, `current_end`, and `ended_at`; the documented response parameter list does **not** include a monotonic update timestamp or event sequence. Official reference: https://razorpay.com/docs/api/payments/subscriptions/fetch-subscription-id/ (endpoint lines 162–175; sample response 211–326; status and period fields 361–395).
- The fetch API's documented status values are `created`, `authenticated`, `active`, `pending`, `halted`, `cancelled`, `completed`, and `expired`. The current webhook processor also handles `paused` events, but `paused` is absent from this fetch endpoint's documented list. Do not assume the API response will return `paused`; unknown or inconsistent values must be quarantined for review, not mapped by guess. `expired` also has no approved internal Billing mapping yet.
- This means a simple "fetch then update if last webhook cursor unchanged" check is insufficient: a webhook can be durably received while the fetch is in flight and its processor can be waiting on the same account lock. A safe future design needs a reconciliation watermark plus a pending-event check under the account row lock, and must account for Razorpay's integer-second event timestamps. Events whose timestamp collides with the fetch completion second are ambiguous and must cause a fresh fetch/defer rather than being silently accepted or discarded.
- Proposed safe ordering: fetch remotely outside the DB transaction; capture request start and response completion times; call a service-only RPC that locks the account row, verifies the linked subscription ID and current reconciliation generation, checks for pending ledger events, and applies only a validated response. Persist the fetch completion watermark. Update the webhook processor to compare event time against that watermark: clearly pre-fetch events cannot overwrite the fetched state; same-second ambiguous events remain retryable for another reconciliation; clearly post-fetch events can proceed. This must be concurrency-tested before deployment. A stale worker must not apply after a newer reconciliation generation.
- Do not add this watermark or change processor logic yet: the same-second boundary and unknown `expired`/missing `paused` mapping need a reviewed policy and dedicated Test Mode concurrency fixture. No provider request, schema change, Edge Function change, or Billing write was made in this investigation.

#### Razorpay status-list clarification — 24 November 2026

- Correction to the earlier status-list note: the Fetch Subscription response-field enumeration lists `created`, `authenticated`, `active`, `pending`, `halted`, `cancelled`, `completed`, and `expired`, but Razorpay's own pause API examples return `status: paused`, and its webhook documentation explicitly defines `subscription.paused`. Therefore `paused` is a supported provider state; the omission is in that field's enumerated list, not proof that the state is invalid. Sources: https://razorpay.com/docs/api/payments/subscriptions/pause-subscription/ ; https://razorpay.com/docs/webhooks/subscriptions/
- The local applied Billing constraint already permits `authorized` and `completed` as well as `paused`; the canonical migration `20261124093248_process_razorpay_webhook_events.sql` adds these states. Do not create a duplicate constraint migration.
- Razorpay defines `expired` specifically as a subscription whose configured `start_at` passed before customer authentication; it cannot be used again. It is not the same as the platform's internal `paused` state (which is also used after the local payment grace deadline). Do not map provider `expired` to an internal state until the product lifecycle specifies how a customer obtains a replacement subscription.
- Added source regression coverage for the complete internal Billing status constraint and the paused webhook state. These are source tests; no database writes or provider calls were made.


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


### BHAVISHYA Render route correction — 24 November 2026

The Render Preview service is a standalone Static Site. A `render.yaml` rewrite source check does not prove that service-level rewrites are active. The build now creates `dist/bhavishya/index.html` after Vite compilation, with a regression test. See `docs/BHAVISHYA-DASHBOARD-FOUNDATION.md` and the latest `docs/PROJECT-CONTINUITY/START-HERE.md` note. Live route verification remains required.


### BHAVISHYA owner authorization reconciliation — 24 November 2026

**Correction:** The earlier drift conclusion compared the live helper with only the earlier password-only migration and queried incorrect version IDs. Testing001's migration list confirms `20261104184310 owner_password_only_login` was followed by `20261114204651 enforce_aal2_for_platform_owner_reviews`; the latter's checked-in migration restores AAL2 for owner review RPCs, matching the live helper. This specific helper is not currently shown to be drifted. A broader migration-version mapping issue is separately documented in `docs/DATABASE-SECURITY-AND-INTEGRITY-STATUS.md` and must not be confused with this helper sequence.

The BHAVISHYA shell currently has only a client-side owner-role gate and no sensitive management actions. Future owner modules must use server-side authorization; review operations must preserve the established AAL2 requirement and include a real MFA challenge flow. Testing001 currently has no owner profile. No account or role was created or changed.

**Superseded preliminary note:** The initial comparison omitted the later applied AAL2-enforcement migration and used incorrect migration version IDs. Its claim of unexplained helper drift is withdrawn.


Read-only Testing001 inspection found a mismatch between the live `private.is_platform_owner_aal2()` definition (role check plus JWT AAL2) and the active Preview branch's `20261101090000_owner_password_only_login.sql` migration (role-only). The branch test expects AAL2 enforcement. A read-only query found no matching rows for the two relevant versions in `supabase_migrations.schema_migrations`, so the live function's provenance remains unexplained. No migration, Auth, profile, role, RLS, or production change was made. Treat owner provisioning and sensitive dashboard modules as blocked until Testing001 catalog/history and dependent policies are reconciled. Details: [BHAVISHYA Dashboard Foundation](docs/BHAVISHYA-DASHBOARD-FOUNDATION.md).


## BHAVISHYA Website Problem Reports preview — 24 November 2026

The private BHAVISHYA owner workspace now contains a first UI preview for the Website problem reports inbox. It is intentionally non-persistent: no visitor intake, report storage, public route, or report query is connected. See [Website Problem Reports](docs/WEBSITE-PROBLEM-REPORTS.md) and [BHAVISHYA Dashboard Foundation](docs/BHAVISHYA-DASHBOARD-FOUNDATION.md). The existing Site Studio enquiry RPC is not a substitute for a platform-support report backend.


## Website Problem Reports backend contract — 24 November 2026

The separate visitor-to-platform-support report backend is specified but not implemented. Read [Website Problem Reports — Backend and Security Contract](docs/WEBSITE-PROBLEM-REPORTS-BACKEND-CONTRACT.md) before any migration or intake work. The existing organiser enquiry flow must remain separate.


### BHAVISHYA Overview expansion — 24 November 2026

The private owner Overview now includes connection-aware summary tiles and a staged module directory. Metrics remain explicitly unconnected rather than showing fabricated values; only the Problem Reports preview is clickable. Other modules are marked Planned/Paused. This is UI-only, with no database/Auth/Production changes. See [BHAVISHYA Dashboard Foundation](docs/BHAVISHYA-DASHBOARD-FOUNDATION.md) and the latest [project continuity](docs/PROJECT-CONTINUITY/START-HERE.md).


### BHAVISHYA Overview Preview verification — 24 November 2026

Render Preview deployment `dep-dc2plju0tbcc738biamg` for commit `7b9b7a00f9b5163c6307b78e700a7058f266efb4` is LIVE. The build reports 897 tests passed, 0 failed, all 7 theme-isolation checks passed, Supabase Edge Function origin/authorization release contracts passed, and Vite production build succeeded. Owner browser acceptance and real data connections remain pending; see project continuity.


## Website Problem Reports — backend preparation
Read-only Testing001 schema, RLS, helper, Edge Function, cron and pgTAP inspection is recorded in [Website Problem Reports — backend preparation and technical gap report](docs/WEBSITE-PROBLEM-REPORTS-BACKEND-PREPARATION.md). The report inbox remains a UI preview. No migration, SQL write, pgTAP enablement, Edge Function, secret, schedule or public intake was created. Migration authoring is blocked until the unresolved challenge/origin/rate/retention decisions are confirmed and a Supabase CLI is available to generate the canonical migration filename. Production and main remain untouched.


## Website Problem Reports backend source draft — 24 November 2026
The first backend implementation source slice is now recorded in [the Problem Reports backend preparation report](docs/WEBSITE-PROBLEM-REPORTS-BACKEND-PREPARATION.md): private-schema SQL proposal under `supabase/validation/`, pgTAP test source, dedicated fail-closed Edge Function, Supabase function config, and Node source-contract tests. This is not a live backend. No migration or database write was performed; no Edge Function or secrets were deployed/configured; public intake remains disabled. Canonical migration generation and executable pgTAP/Deno validation require the Supabase CLI and a local Supabase environment. Testing001 and Production remain untouched.


### Website Problem Reports source draft — Preview verification
The source-only backend preparation checkpoint `f27ef39fd5109004b31a91330126e6ca8e7c6d83` is LIVE on Render Preview as `dep-dc2pvvrobe2c73d99lq0`. The build reported 904 tests passed, 0 failed; all seven Site Studio theme-isolation release checks and the Supabase Edge Function origin/authorization contracts passed; Vite built in 3.45 seconds. This does not apply the SQL proposal or deploy the Edge Function. pgTAP and Deno validation remain pending.


### Website Problem Reports — second-pass source review
A second-pass review corrected partial rate-counter consumption on rejected submissions by making site, visitor and global counter updates atomic within a SQL subtransaction. The Edge Function now requires JSON content type, and a source-contract test guards the rollback behavior. These are unverified source-only changes pending the next Render build; pgTAP/Deno execution and all Supabase activation gates remain outstanding. See [backend preparation](docs/WEBSITE-PROBLEM-REPORTS-BACKEND-PREPARATION.md). No database, Edge Function deployment, secrets, Production or main changes were made.


### Second-pass Problem Reports Preview verification — 24 November 2026
- Final source commit `4147a2fa28df8c52fc425148b5d0fe0aec7f4a7d` is LIVE on Render Preview as deployment `dep-dc2q3s15vhsc738doj50`; the deployment commit matches the source checkpoint.
- Render build: **905 tests passed, 0 failed**. The new atomic rate-limit rollback source-contract test passed. All seven Site Studio theme-isolation release checks passed, and Vite production build completed in 4.04 seconds.
- The Preview service remains the static app only. The pgTAP SQL suite and Deno Edge Function tests have not run; no migration, Supabase function, secret, cron schedule, or public intake was activated.

 
### Website Problem Reports — expanded validation work
Expanded the source-contract tests to cover request origins/methods, Turnstile verification, payload/path validation, server-derived published-site resolution, and lifecycle/retention rules. Added 11 pgTAP ACL/catalog assertions for no direct writes and no public report tables. Testing001 was checked read-only and has no report schema/function/cleanup job; pgTAP remains uninstalled. No database or function activation occurred. See [backend preparation](docs/WEBSITE-PROBLEM-REPORTS-BACKEND-PREPARATION.md).


### Problem Reports Testing001 preflight
Added and executed a SELECT-only preflight against Testing001: **14/14 checks passed** for schema dependencies, authorization helpers, required extensions, and absence of report-object collisions. No writes occurred; pgTAP remains uninstalled and the report backend remains inactive. See [preflight SQL](supabase/validation/website_problem_reports_preflight.sql) and [backend preparation](docs/WEBSITE-PROBLEM-REPORTS-BACKEND-PREPARATION.md).


## Latest verified checkpoint — 24 November 2026

- Verified code checkpoint: `01d9806bb7cbee4a1fc01faa75f1e8fd285364f5`.
- Render Preview deployment: `dep-dc2reihl8j1s73ct5sjg`, status **LIVE** after final verification, exact commit match.
- Render test/build result: **912 passed, 0 failed**; all seven Site Studio theme-isolation release checks passed; Vite build completed in **3.39s**.
- Problem Reports source-contract suite: **15 checks passed**, including the new SELECT-only preflight contract.
- Testing001 read-only preflight: **14/14 checks passed**.
- No dedicated Deno runtime test file has been executed; the Edge Function source has not been deployed. The pgTAP suite has not been executed.
- No report migration, SQL write, pgTAP extension install, cron schedule, Edge Function deployment, secret, visitor form, inbox persistence, owner account, Production, or `main` change occurred.

**Next hard technical gate:** a real repository worktree with Supabase CLI, local Supabase/Postgres and Deno. Generate the migration with `supabase migration new website_problem_reports`, copy the reviewed proposal, execute local migration + pgTAP + Deno tests, and review all results. Only then request explicit approval to apply to Testing001. Keep public intake disabled until all acceptance and configuration gates are satisfied.

 
### Problem Reports final source hardening
Audit events now cascade with both project and published-version deletion and contain no report content, contact email, or visitor identifiers. Added source/pgTAP assertions and tightened the SELECT-only Testing001 preflight to include `site_versions.project_id`; the read-only preflight passed 14/14. Latest Render source suite passed 912/912. Database migration, pgTAP execution, Deno runtime tests and public intake activation remain gated. See [backend preparation](docs/WEBSITE-PROBLEM-REPORTS-BACKEND-PREPARATION.md).


### Problem Reports — expanded backend preflight (24 November 2026)
The read-only Testing001 preflight now covers 18 checks, including the cron schedule signature and all disposable pgTAP fixture dependencies; the latest execution passed 18/18. Render Preview is LIVE for commit 7f2679b411274bf82147f17e47510e2345135fdc with 912 passed, 0 failed. The canonical Supabase migration, local pgTAP execution, Deno runtime tests, Edge Function deployment, report form/inbox, and intake activation remain blocked on a proper local toolchain and review. No Testing001 or Production writes have occurred. See docs/WEBSITE-PROBLEM-REPORTS-BACKEND-PREPARATION.md.


### Problem Reports — Deno runtime tests (24 November 2026)
The request handler now has isolated Deno runtime coverage. Render Preview is LIVE at commit `3a64e8fab1e071f8114ef98be68251fde596c2b3` (`dep-dc2rtae0tbcc738flga0`): **3 Deno tests passed, 0 failed; 913 Node tests passed, 0 failed**. Testing001's read-only preflight passed **18/18**. These runtime tests mock Turnstile and the database RPC; they do not replace local Supabase/Postgres migration and pgTAP tests. No database changes, Edge Function deployment, or intake activation occurred. See `docs/WEBSITE-PROBLEM-REPORTS-BACKEND-PREPARATION.md`.


## Site Studio one-time publishing plan UI — 25 November 2026

- Added the canonical display catalog in `supabase/functions/_shared/site-publishing-plans.js`: free 24-hour trial, ₹300/30 days, ₹700/90 days, and ₹1,200/180 days.
- Paid plans are one-time purchases; automatic renewal is explicitly false. The trial requires no payment details and is intended once per eligible account.
- Billing screen now displays the four offers and existing per-site billing statuses. Checkout remains disabled; this is not evidence of a working payment gateway or enforced expiry.
- Added focused Node coverage in `tests/site-studio/billing-pricing-policy.test.js`.
- Product/backend contract: `docs/SITE-STUDIO-PUBLISHING-PLANS.md`.
- Important backend gaps remain: existing trial trigger is per-site rather than account-wide; existing Razorpay integration is subscription-oriented; one-time Razorpay Orders, server-side payment verification, entitlement gating and expiry unpublish still need implementation and tests.
- Keep the existing subscription-era records isolated for review. Do not enable checkout or change Testing001/Production until the one-time flow has a reviewed migration, SQL/pgTAP coverage and adult merchant/tax approval.
- Preview-only source changes. No Supabase migration was applied, no secrets were configured, and no Production resources were changed.


## Razorpay one-time order source preparation — 25 November 2026

- Added fail-closed Edge Function source: `supabase/functions/create-site-publishing-order/index.ts` (JWT owner endpoint, server-derived plan amount, Test Mode Orders API, provider response validation).
- Added signed Test Mode webhook source: `supabase/functions/razorpay-order-webhook/index.ts` (raw-body HMAC verification, strict `order.paid` validation, idempotent paid-order RPC).
- Added JWT settings for both functions in `supabase/config.toml` and static contract tests in `tests/site-studio/razorpay-order-edge-contract.test.js`.
- The order Edge Function is fail-closed until explicit checkout, terms, tax and adult-representative review flags are set. Those flags are not identity verification. No flags or secrets were set.
- Database RPCs are still only in `supabase/validation/site_studio_one_time_orders_proposal.sql`; that proposal has not been applied or locally validated. Edge Functions are not deployed.
- The Test Mode webhook parser and HMAC helpers are unit-tested; the full Edge Function integration, payment capture, entitlement gate, account-wide trial, expiry unpublish and end-to-end flow remain outstanding.
- No Supabase project was changed, no payment was initiated, and Production remains untouched.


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


## Account-wide trial claim proposal — 25 November 2026

A source-only account-keyed claim proposal and static contract test have been added. See docs/SITE-STUDIO-ACCOUNT-ENTITLEMENT-DESIGN.md for the scope decision comparison and safe integration gates. This does not replace the current per-project trigger, grant public entitlement, or authorize a migration. Scope (one selected site versus all owned sites) remains not approved; the safer recommendation is one selected site during the account's single 24-hour clock. No Testing001 or Production writes occurred.


## One-time payment finalizer hardening — 25 November 2026

The source-only one-time order finalizer now rejects NULL currency values as well as non-INR currency using PostgreSQL's `IS DISTINCT FROM` comparison. A focused source-contract test covers this guard, the paid-period extension rule and service-role-only finalization. A customer can choose a paid plan at publishing; if a same-site free trial is already active, paid time begins after the remaining trial period. This is not live checkout: the SQL is still an unapplied proposal, Edge Functions are undeployed, and Testing001/Production remain unchanged.


## Billing period boundary correction — 25 November 2026

- Corrected the proposed paid-period start as well as its end. Both now use the later of the existing paid expiry, the existing trial expiry, or the verified payment time.
- This prevents the Billing screen from retaining an old period-start date when a site buys an extension, and prevents an inconsistent row with both a paid expiry and trial expiry from shortening the queued entitlement.
- Added a regression contract test for the matching start/end boundary calculations.
- Source-only proposal; no database migration or live billing update was applied. PostgreSQL integration validation remains required.


## Reconciliation endpoint authentication correction — 25 November 2026

- Corrected the internal receipt-reconciliation endpoint's Bearer-token regular expression so it accepts the standard whitespace separator after `Bearer`.
- Added a source-contract regression assertion for the exact header parser.
- Render Preview deploy `dep-dc2vrap3lhoc73dem4sg` for commit `855e1c4594a8def2b8f3d89fb9a32ebc1c77d259` is confirmed LIVE after successful prebuild and frontend build.
- This Preview build does not compile or deploy Supabase Edge Functions and does not apply SQL or run pgTAP. No database or Razorpay provider operation was performed. Checkout remains disabled.

## Billing reconciliation type-check and Preview tests — 25 November 2026

- Added `test:billing-edge-runtime` to the Preview prebuild, running Deno 2.9.6 type-check against the receipt-reconciliation Edge Function.
- Render deploy `dep-dc2vsdobsu4s739nqdf0` completed successfully: Edge Function type-check passed, 3/3 existing Deno runtime tests passed, 963/963 Site Studio Node tests passed (0 failures), and the Vite build/static route preparation succeeded.
- The check does not deploy the Edge Function or validate/apply SQL. pgTAP remains unrun; checkout remains disabled and Production/Testing001 untouched.


## Billing proposal validation note — 25 November 2026

The one-time-order SQL proposal now preserves immutable trial timestamps when a trialing site is upgraded to a paid `active` state. Source-contract tests guard this behavior. This remains an unexecuted proposal; no database, Edge Function, payment provider, or Production change is authorized by this documentation update.


The paid trial-upgrade constraint correction is covered by a source-contract regression test. Render Preview deployment `dep-dc303do429is73fod34g` for commit `64364d9b3104ad542d9934223fde79c51968a40c` is LIVE; its build reported 964 tests passed and a successful Vite build. PostgreSQL/pgTAP and Edge Function deployment remain unverified.


The account-trial claim proposal now returns an existing owner claim before scanning historical billing rows, requires an active account for first-time claims, and blocks first-time claims when any prior billing row requires reconciliation. Regression contracts were added. The trial timestamp expression clarification is not a confirmed functional bug fix; the original OR expression already allowed valid trial-upgrade timestamps. All changes remain source-only and unexecuted against PostgreSQL.


Added a dedicated disposable-environment pgTAP proposal test at `supabase/tests/site_studio_account_trial_claim.test.sql`. It checks the owner-primary-key claim ledger, 24-hour window, RLS, SECURITY DEFINER configuration and direct-access privileges. It is not run against Testing001 or Production.


The Preview build now Deno-checks all three billing Edge Functions and includes a webhook security-order source test. Latest verified deployment: `dep-dc30660429is73foetk0` (commit `d5f7fb49a5d6b596052d0eb9d04d2fc129ce10ec`), LIVE; 966 tests passed, 0 failed. No SQL/pgTAP or Supabase Edge Function deployment occurred.


Latest billing Preview source checkpoint: deployment `dep-dc307n26bj7c73cfstk0` for commit `55c37c39b3aab19bb0de34209013328aed3f5b8c` is LIVE. Render reports 966 tests passed, 0 failed, Deno type-check of all three one-time billing Edge Functions, and a successful Vite build. The dedicated account-trial pgTAP file is authored but not executed. No Supabase functions deployed or database changes applied.


## Approved 24-hour trial scope — 25 November 2026

Option A is approved: one selected website per account receives the single 24-hour free trial. The claim is bound to its original project; retrying that project returns the immutable original claim, while another project under the same owner is rejected. Paid plans remain per-website. Source proposal and tests were hardened accordingly; no database migration or Supabase deployment was performed. See `docs/SITE-STUDIO-ACCOUNT-ENTITLEMENT-DESIGN.md` and `docs/SITE-STUDIO-PUBLISHING-PLANS.md`.


## Selected-site trial source verification — 25 November 2026

Approved scope A is implemented in the inert account-claim proposal and source-contract tests: one selected website per owner receives one 24-hour trial, with same-site idempotency and cross-site rejection including the concurrent insert-conflict path. Code checkpoint `637df74ad041d9a00ba0328e1f72c4a3aad52102` is LIVE on Render Preview (`dep-dc30be0429is73foi9ag`); build reported 966 Site Studio tests passed, 0 failed, 3 Problem Reports Deno tests passed, Deno checks for all three billing Edge Functions, and successful Vite/static route preparation. Latest docs checkpoint `87c222cc566f2eab0a04d94a210f3a5fea1940cc` is also LIVE (`dep-dc30bth3kesc73db0gbg`). SQL/pgTAP remain unexecuted; trial claim is not yet wired into publication, public entitlement enforcement/expiry and legacy reconciliation remain open. Checkout is disabled; no Supabase, Testing001 or Production mutation occurred.


## Trial claim canonical account guard alignment — 25 November 2026

The account-trial claim proposal now uses the repository's existing `private.is_active_account_for_write()` helper rather than an undefined `public.is_account_active_for_user(uuid)` reference. This preserves the established active-account check and per-user transaction advisory lock used by Site Studio writes. A source-contract test reads the actual migration to verify the helper definition and lock. PostgreSQL/pgTAP execution remains required; no SQL or database changes occurred.


## Selected-site trial publication integration proposal — 25 November 2026

Added an inert SQL proposal and source-contract test for wiring the owner-keyed trial claim into the existing first-publication trigger. The proposal binds the first 24-hour claim to the exact authenticated project and preserves existing billing rows. Tests also guard that republishing does not reset the trial. It is deliberately not activated: public slug/RLS access remains publication-only and `site-studio-assets` is a public bucket, so expiry enforcement would be bypassable until all public data/form/asset paths and unpublish cleanup are addressed. No SQL, Supabase or Production changes occurred.


## Selected-site publication integration source verification — 25 November 2026

Source commit `91fd00d660137d8cd65670d8b576df4948c97e99` is LIVE on Render Preview (`dep-dc30fbsmkgac739pkvb0`). The build reports 972 Site Studio tests passed, 0 failed; 3 Problem Reports Deno runtime tests passed; Deno type-check of all three one-time billing Edge Functions; and successful Vite/static route preparation. The first-publication trigger integration remains an inert SQL proposal. Public slug/RLS and public asset delivery are not entitlement-gated, so expiry cannot safely enforce the trial yet. No database, Supabase deployment, Testing001, Production or payment changes occurred.


## Public entitlement and expiry proposal — 25 November 2026

Added an inert canonical entitlement/expiry SQL proposal and static source-contract tests. It covers anonymous RLS reads, the published-site RPC, public privacy snapshots, both public form/enquiry write paths, and bounded idempotent unpublishing while preserving content. The rollout flag defaults OFF and legacy-review sites remain accessible pending explicit grandfathering approval. Public assets remain in a public storage bucket and the frontend still uses `getPublicUrl()`, so private-bucket signed-URL delivery is a mandatory blocker before activation. See `docs/SITE-STUDIO-PUBLIC-ENTITLEMENT-AND-EXPIRY.md`. No SQL, Supabase, storage, Testing001 or Production changes occurred.


## Private asset delivery source preparation — 25 November 2026

Added a JWT-protected public asset URL issuer, shared asset-reference validator and Deno tests; it verifies the current publication and entitlement, limits requested IDs to assets referenced by the published document, and returns 60-second signed URLs with no-store headers. Added an inert private-bucket/owner-read proposal and asynchronous public/editor frontend resolvers behind the unset `VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY` flag. No Edge Function deployment, storage setting change or SQL application occurred. The feature must remain disabled until the complete asset flow is tested on disposable Supabase and Preview.


## Public asset proxy revision — 25 November 2026

Replaced the source-only signed URL issuer with `site-public-asset`, a no-store image proxy that rechecks the canonical entitlement predicate, active publication/version and asset reference in the current published document on every request before streaming the private object. This avoids public bearer signed URLs and stale image caching. Owner/editor preview uses authenticated owner-signed URLs. The feature flag remains unset/false; the storage bucket remains public; no SQL or Edge Function deployment occurred.


## Public entitlement and expiry follow-up — 25 November 2026

The entitlement proposal now verifies the project is actually published before considering billing; the expiry worker cannot run until the rollout flag is explicitly enabled and now covers missing billing rows plus expired/paused/cancelled states using publication-row locks. The private asset owner-read proposal checks active-account status. The public image proxy uses per-request entitlement checks and no-store responses. All source-only; no SQL/storage/Supabase deployment.


## Expiry/payment concurrency guard — 25 November 2026

The proposed expiry worker revalidates current billing status and expiry timestamps in its UPDATE predicate and drives unpublish/draft changes only from successfully transitioned or still-missing billing rows. This avoids stale expiry selection overriding concurrent payment/renewal. Static contracts added; no database changes occurred.


## Public entitlement pgTAP proposal test

Added `supabase/tests/site_studio_public_entitlement_enforcement.test.sql` as an isolated-local validation suite for the entitlement/expiry proposal. It is not executed; no disposable PostgreSQL stack is available. No Testing001 or Production database change occurred.

## Latest public entitlement checkpoint — 25 November 2026

Render Preview deployment `dep-dc310qi0h27s73cl5kig` (commit `916c2aeaa4dacd5523183c08f65e26524a60f2c8`) is LIVE. Build reports 988 Node tests passed, 0 failed; 6 Deno runtime tests passed, 0 failed; Deno type-check command covered all four relevant Edge Functions; Vite build and Render static route preparation succeeded. Public entitlement/expiry SQL, private asset storage SQL and pgTAP remain proposals only. Public asset Edge Function is source-only/undeployed; bucket remains public; feature flag is not enabled; expiry scheduler and legacy policy remain unresolved. Production and Testing001 remain untouched; checkout disabled.


## Public asset proxy operational gate

Before deploying the unauthenticated public image proxy for customer traffic, add an abuse/rate-control layer and request/egress monitoring. The existing entitlement, asset-reference, MIME and size checks do not replace rate limiting. The proxy remains source-only and undeployed.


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


## Private Bring My Web platform reviews — 25 November 2026
- Draft implementation and activation checklist: `docs/PROJECT-CONTINUITY/2026-11-25-PLATFORM-REVIEWS.md`.
- Authenticated Help & Feedback now includes a private 1–5 star review flow about Bring My Web itself. It remains distinct from public reviews customers leave on their own published websites.
- Reviews are submitted through the existing authenticated customer-support RPC and appear in the AAL2-protected BHAVISHYA Support inbox, with the rating included in the ticket subject and message.
- Star selection supports touch/mouse and keyboard navigation. UI contract and PGlite review-submission coverage have been added.
- PR #301 / branch `work/platform-review-system-20261125` is still draft. Tests have not yet been executed on that branch; do not merge or enable the feature until the prescribed checks pass.
- Support SQL remains proposal-only, the database-side support switch defaults to disabled, and no Testing001 or Production database changes have been made for this feature.


- Help & Feedback Preview now displays the private platform-review stars and message fields while clearly keeping submission disabled until backend approval; see `docs/PROJECT-CONTINUITY/2026-11-25-PLATFORM-REVIEWS.md`.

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


## BHAVISHYA dashboard inbox navigation — 25 November 2026

The Customer Reviews view is now reachable from the primary navigation and the overview quick-access tile. The all-reviews filter passes an unrestricted status argument. The review and private support inboxes remain feature-flagged pending verified backend activation; website-owner enquiries/forms remain owner-scoped and must not be exposed in the platform-owner dashboard. See [Project Continuity — Start Here](docs/PROJECT-CONTINUITY/START-HERE.md) for the exact checkpoint and release boundaries. Tests and Preview deployment are pending.

## BHAVISHYA notification-centre UX refinement — 25 November 2026

- Reworked the Updates panel into a readable activity centre with separate open Help-feedback and pending published-site review counts, a recent activity list, status/time context, explicit loading/empty/error states, and a manual refresh control.
- The existing 30-second polling cadence and first-load notification baseline are preserved. New activity still produces an in-app toast; no email, SMS, push or WhatsApp delivery is claimed.
- Existing AAL2-protected RPCs, owner checks, review feature flag, support/review data separation, and Preview-only scope are unchanged. No database, customer records, auth settings, payment settings, or production resources were changed.
- Added source-contract assertions for the new activity feed and refresh behavior. Runtime/build and authenticated owner-session visual verification are pending.
- Branch: `work/bhavishya-notification-ux-20261125`, based on `work/unified-platform-20261125`.


## BHAVISHYA payment-system audit checkpoint — 26 November 2026

- Added `docs/SITE-STUDIO-PAYMENT-CONTINUITY.md` with the current branch/deployment state, source-vs-deployed payment architecture, Testing001 aggregate snapshot, test evidence, security blockers and exact next action.
- Verified `bravo-merging` and `work/unified-platform-20261125` are identical at `7ffa27750da5d85a6c0d16e6eed1483cadcd92e7`; Render Preview still tracks the old work branch.
- Read-only Testing001 snapshot: 98 projects, 31 billing rows (22 legacy review, 9 trialing), 67 projects without billing rows. One account has nine trial rows; 19 legacy-review projects remain published. No billing or customer data was changed.
- One-time order SQL, trial claim, entitlement enforcement and one-time Edge Functions remain source-only. Checkout/trial activation remain disabled. The public asset bucket remains public and is a release blocker for entitlement enforcement.
- No migration, Edge Function deployment, provider request, payment, production or customer-data mutation occurred.


## Integration-branch follow-up — 26 November 2026

- PR #306 (documentation-only payment audit checkpoint) was squash-merged into `bravo-merging` as commit `0325c1aac0cd1c9e836bc470c634fe1efb1c718d`.
- At audit start, `bravo-merging` and `work/unified-platform-20261125` were identical at `7ffa27750da5d85a6c0d16e6eed1483cadcd92e7`. After PR #306, `bravo-merging` is one documentation commit ahead; the old work branch remains unchanged.
- Render Preview still tracks `work/unified-platform-20261125`, so it has not deployed the new documentation commit. No Render setting was changed.


## Final audit branch checkpoint — 26 November 2026

- Documentation PR #307 was squash-merged into `bravo-merging` as `36d14a98880afe03db70c5f0b81cca264f481834`.
- `bravo-merging` is now two documentation-only commits ahead of `work/unified-platform-20261125`; the shared code base remains the same at `7ffa27750da5d85a6c0d16e6eed1483cadcd92e7`.
- Render Preview continues tracking `work/unified-platform-20261125`; its live deployment is still commit `7ffa27750da5d85a6c0d16e6eed1483cadcd92e7`.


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


## BHAVISHYA live overview metrics — 26 November 2026

- Connected the Overview summary to the existing owner-only `admin_list_site_entitlement_monitor` RPC in Testing001.
- Overview now shows total websites, distinct customers with websites, published websites, active trials, paid websites and records requiring review. It refreshes every 30 seconds and displays an unavailable state rather than fabricated counts if the RPC fails.
- Added a pure summary helper and unit tests for distinct-owner counting, paid/paused classification, publication counts and review counts.
- The RPC was inspected read-only and confirmed to require `private.is_bhavishya_platform_owner()`; no database changes or customer writes were made.
- Source and tests committed to `bravo-merging`. Test execution and a fresh Vercel Preview build remain pending; do not call this change deployed until a READY deployment for the new commit is confirmed.
- Production, Render, live Razorpay, `main`, and customer records were not changed.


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

- **27 November 2026 payment follow-up:** fixed a permission mismatch in the proposal for `site_project_has_public_entitlement`: the private `site-public-asset` Edge Function calls it with a service-role client, so the RPC now explicitly grants `service_role` execution. Added SQL and Node regression assertions. Source-only; tests not executed, no SQL applied, no Edge Function or deployment changed. See `docs/SITE-STUDIO-PAYMENT-CONTINUITY.md`.

- **27 November 2026 trial-eligibility correction:** account-trial claim and status proposals now treat any other project publication owned by the account as legacy history requiring reconciliation, even if that project has no billing row. Added a PGlite regression fixture and source-contract assertion. Tests not executed; proposal remains unapplied. See `docs/SITE-STUDIO-PAYMENT-CONTINUITY.md`.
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

- Source review confirmed the privacy migration already replaces the original four-column `public.get_published_site(text)` function with the five-column contract (`project_id`, `project_name`, `document`, `published_at`, `privacy_configs`). The public-entitlement proposal uses the same five-column shape, so its `CREATE OR REPLACE` does not attempt an incompatible return-type change.
- Added a source-contract regression that compares the proposal with the installed privacy migration and asserts the five-column shape remains identical. It also asserts the proposal does not drop/recreate the RPC.
- Test source commit: `614689ff29711b7c3f6f3f484c9abe00e936851c`. **The test was not executed.** No Node/PGlite/PostgreSQL/pgTAP/Deno runtime test was run. No SQL was applied, deployment/merge performed, or hosted resource changed.


## Follow-up — RPC contract test regex correction — 27 November 2026

- Final source inspection caught over-escaped dots/parentheses in the newly added SQL RPC-name regexes. Corrected the patterns to match literal `public.get_published_site(text)` function syntax.
- Correction commit: `74c3ae4f54c29067e1e4b40d134ad2683fa97088`. The test remains **not executed**; only its source text was inspected. No deployment, merge, SQL, storage, flag, payment, or Production action occurred.


## Follow-up — multiline SQL contract regex correction — 27 November 2026

- Corrected the final over-escaped multiline matcher in the five-column RPC contract test so it uses the intended `\\s`/`\\S` regular-expression tokens rather than matching literal backslashes. Source commit: `dda5910f0c7a9ea1e02285a5ad51f7b43cb93837`. Test remains unexecuted; no runtime validation or hosted operation occurred.


## Public asset abuse-control architecture decision — 27 November 2026

- Added `docs/SITE-STUDIO-PUBLIC-ASSET-ABUSE-CONTROLS.md`. It records the current proxy's missing request/byte limits and monitoring, and sets a no-go gate for customer traffic until shared atomic per-project/global request and byte budgets, bounded work, alerts, and failure-closed behavior are designed and validated.
- IP throttling is deliberately not implemented: reviewed Supabase documentation demonstrates X-Forwarded-For usage but does not establish the complete trusted-header contract for every hosted Edge Function ingress path. Do not adopt the legacy registration function's XFF fallback. Require explicit platform confirmation or a controlled ingress before using an IP identity.
- Source/doc commit: `d8d43aa0bb7ba7a6d3cb460bd205d618af2d3393`. This is an architecture decision only; no limiter SQL/code, Edge deployment, secret, flag, bucket, gateway, Preview, or Production change was made. Runtime tests were not run.

## Shared public asset abuse-budget proposal — 27 November 2026

- Added inert SQL proposal `supabase/validation/site_studio_public_asset_abuse_budget_proposal.sql` with private fixed 60-second counters and service-role-only RPCs for atomic per-project + global request reservations and conservative full-maximum byte reservations.
- Request budget must be reserved only after public entitlement succeeds, but before subsequent project/publication/version/Storage lookups. After Storage metadata preflight, reserve the full configured 3 MiB per-object maximum—not `assetInfo.size`—before download. A denied budget maps to 429; RPC failure/timeout maps to 503; neither path may continue to Storage. This byte strategy depends on proving the hard cap covers all writers.
- Both RPCs lock the global row before the project row, providing a simple strict global ceiling and consistent lock order. This intentionally serializes calls on one global row and is a throughput risk that must be benchmarked in disposable PostgreSQL before approval.
- Counters retain 48 hours; a bounded service-role cleanup RPC is included but is not scheduled. No IP identity is included pending trusted-ingress confirmation. Thresholds remain caller-supplied server constants in the future Edge integration; no values are approved yet.
- Added static source-contract assertions to `tests/site-studio/public-asset-issuer-contract.test.js`. They have **not been executed** and do not prove PostgreSQL atomicity.
- Source commits: `cd11a57f5c363309ed381e3229954465943d4d5f` (proposal), `53157dbe16bd974fc50febbf47691aab41b3a703` (null-parameter guards), `eaf3a3c596e56a671ec8049c24824c80c0060bab` (test source).
- No handler integration, SQL execution, database, Edge, bucket, secret, flag, gateway, Preview, Production, payment, deployment, or merge change occurred. PR #314 remains draft.

## Follow-up validation notes — 27 November 2026

- Fixed-window caveat recorded in the SQL proposal: traffic can burst across adjacent window boundaries (approaching twice the configured limit). Limits must account for this, or the design must move to a tested sliding-window algorithm.
- Current branch comparison before this documentation checkpoint: 195 commits ahead, 0 behind `integration/main-plus-bravo-20261127`. PR #314 remains open, draft, and unmerged.
- Vercel checks on the then-current PR head resolve to team-invitation pages and report failure; this is an access/invitation status, not evidence of a successful or failed source build.
- No project test suite was executed. No deployment, merge, hosted SQL, Edge deployment, bucket/flag/secret/gateway change, payment operation, or Production access occurred.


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
- The intended future insertion points remain: request reservation immediately after successful public entitlement and before subsequent project/publication/version/Storage lookups; after `.info()` preflight, reserve the full 3 MiB `MAX_ASSET_BYTES` before `.download()`. Quota exhaustion must stop with 429; RPC/backend failure must stop with 503.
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


## 27 November 2026 — Razorpay Test Mode checkout source integration

The payment plan chooser now has source-level Razorpay Checkout integration: server-created order → `rzp_test_` validation → browser checkout → server-side signature/payment verification. Both Edge Functions require Test Mode plus the original approval flags and the new `DIMW_BILLING_PUBLIC_ENTITLEMENT_RELEASED` gate. A constrained Vercel Preview CORS rule was added. This work is on `feature/payment-mechanism-preview-20261127`; it has not been tested, deployed, or activated. Testing001 secrets/flags, database, orders, Production and `main` remain untouched. See `docs/SITE-STUDIO-PAYMENT-CONTINUITY.md` for release blockers and commit IDs.

## 27 November 2026 — entitlement PGlite failure instrumentation

The latest Vercel Preview for commit `ce00a11366955347e022a900769eb964faae6e0e` remains failed: five billing SQL tests passed and the entitlement PGlite test failed with a missing-function error. The public entitlement helper is installed separately and catalog-checked after each SQL installation stage; the exact failing runtime statement is not yet known. Added test-only SQL tracing in `tests/site-studio/entitlement-pglite.test.ts` (commit `1d5afc8c112f5dfafb1ac8341705d02882f32ab8`) so the next run reports the exact SQL statement without logging bound values. The continuity log was updated in commit `fe19ed37ec8c4d4e3f186095900572dfc9ecd51d`. This diagnostic change has not been executed. GitHub reports Vercel Preview checks as failures because the Git author lacks access to the Vercel team; no successful deployment is evidenced. Branch comparison against `integration/main-plus-bravo-20261127`: 334 ahead, 0 behind. No Testing001/Production SQL, secrets, flags, Edge deployments, orders, payments, checkout activation or publishing changes were made.

## 27 November 2026 — Vercel Preview permission finding

Vercel's live deployment lookup shows the latest `bringmyweb` Preview for commit `1d5afc8c112f5dfafb1ac8341705d02882f32ab8` is `BLOCKED` because the Git commit author lacks permission to create deployments. The linked `bringmyweb-preview` project is also blocked for the same reason. This is an access authorization failure, not a source build result. A Vercel project/team administrator or authorized maintainer must resolve this through normal access controls; do not impersonate an authorized author or bypass deployment protection. The exact PGlite failing statement remains unknown because the diagnostic test has not run. See `docs/SITE-STUDIO-PAYMENT-CONTINUITY.md`. No Vercel access settings, hosted databases, secrets, payment settings, or Production resources were changed.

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


## Free Preview payment and entitlement safety audit — 28 November 2026

Scope: Testing001 (`vctyqqzedytovfsayqae`) and the Vercel Preview branch only. This was a read-only database/function audit plus a review of the current Vercel build. No database, Storage, Edge Function, secret, flag, payment, order, publication, or Production change was made.

### Verified Preview build
- PR #314 remains open, draft, and unmerged. Current head: `49280f3e229072c55274d09ddf8ec3c46a36cd39`.
- Vercel Preview deployment for that exact SHA is **READY**: https://bringmyweb-9ifp5a0gy-bhavishyacodzs-projects.vercel.app . Deployment: `dpl_4oG4L5mPeyV2Mi6PrPJsxobMNeJN`.
- Its build ran the repository `prebuild` chain: release contracts, problem-report Deno runtime tests, billing Edge Function Deno checks, billing SQL/PGlite runtime tests, and Site Studio Node tests. The build completed successfully. This is automated source/runtime-test evidence, not a real Razorpay transaction or hosted PostgreSQL concurrency proof.

### Current Testing001 order and payment backend
- The following live RPCs exist: `create_site_publishing_order(uuid,text,uuid)`, `claim_site_publishing_provider_request(uuid)`, `attach_site_publishing_provider_order(uuid,text)`, `get_site_publishing_order_checkout_context(uuid)`, `complete_site_publishing_order(text,text,integer,text)`, and `complete_site_publishing_order_from_webhook(text,text,text,integer,text,timestamptz,text)`.
- The deployed Test Mode functions are ACTIVE: `create-site-publishing-order` v7, `verify-site-publishing-payment` v8, `razorpay-order-webhook` v6, and `reconcile-site-publishing-order` v6. The order and verification handlers still require the explicit release flags; the source does not provide a Preview-only test lane yet. No secret values were read.
- Order creation is idempotent by client request ID and a database claim serializes provider calls. The webhook validates the raw-body HMAC, checks captured order/payment details, records event ID plus payload digest, and calls the transactional finalizer. Repeated event IDs are deduplicated; conflicting payload reuse is rejected. These guarantees are supported by source contracts and the successful PGlite/build chain; real provider delivery has not yet been exercised.
- The payment finalizer changes the billing/order ledger only; it does not create or update a publication row. Therefore a successful test payment does not itself publish a site. However, the broader no-public-exposure guarantee is NOT yet proven because the live public resolver and RLS policies still use publication state without checking the new entitlement predicate.

### Trial, public entitlement, and asset blockers
- Missing in Testing001: `private.site_account_trial_claims`, `private.claim_site_account_trial(uuid)`, `public.get_my_site_publishing_entitlement(uuid)`, `public.site_project_has_public_entitlement(uuid)`, and `public.get_public_site_availability(text)`.
- The trial-claim, first-publication integration, publish guard, and public entitlement/expiry SQL remain validation proposals; they have not been applied.
- Live `get_published_site(text)` does not check billing entitlement. Anonymous RLS policies on `site_projects` and `site_publications` currently expose rows when the publication is marked published. Enquiry/form write paths also need the proposed entitlement guards before the entitlement rollout can be enabled.
- `site-studio-assets` is still public with a 5 MiB limit. A read-only object-size preflight found 4 objects, all with known sizes, none above 3 MiB; the largest is 737,546 bytes. This means the private-bucket proposal's size precondition currently passes, but it does NOT authorize applying it.
- The private-asset frontend path and SQL proposal exist, but `site-public-asset` still contains an unconditional HTTP 503 release gate. Its request/byte budget, public asset issuer, private bucket migration, and both frontend paths must be validated together before the bucket is made private or entitlement enforcement is activated.

### Free next steps and safety rules
1. Add a Preview-only Test Mode path restricted to a dedicated disposable Testing001 owner/site. It must be incapable of creating a production/public entitlement or publishing a site. Do not set legal/tax/adult approval flags to simulate approval.
2. Use that fixture to test Razorpay Test Mode order creation, checkout signature plus captured-payment verification, signed webhook delivery, duplicate delivery, altered-payload collision, and reconciliation. A real provider order/payment remains pending until the adult account holder performs the Test Mode Dashboard step.
3. Complete and execute the account-wide trial and owner entitlement tests; validate transaction rollback and concurrent claims against disposable PostgreSQL before any hosted rollout.
4. Complete private asset delivery, confirm the 3 MiB hosted cap, then apply the entitlement/read/form/asset/expiry rollout to Testing001 with the feature flag OFF first. Test unpublished, expired, paused, paid, trial, and legacy-review cases before any controlled flag activation.
5. Keep Production and live Razorpay locked. No paid infrastructure is required for source/PGlite tests; use existing free Preview capacity only.

No Razorpay order/payment was created. No Testing001 schema, RLS, Storage, secrets, flags, or data were changed. Production was not accessed or changed. PR #314 remains draft and unmerged.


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



## 28 November 2026 — Preview-wide Test Mode payment lane

- Implemented a Testing001-only expansion from a single configured fixture to all eligible authenticated owners' unpublished drafts. Checkout requires project ownership via auth.uid(), draft status, no published/billing history, and an exact registered package/version/schema match. All 9 registered template releases are supported for existing drafts.
- Read-only Testing001 audit: 88 draft sites across 7 owner accounts; 88 have registered package releases. After excluding sites with existing billing/publication history and one unresolved Test Mode order, 75 drafts are currently eligible for a new order across all 7 owners and all 9 templates. create_site_test_payment_order now checks ownership + registered template and no longer restricts checkout to fixture_project_id. The global private Test Mode lane remains enabled; legacy fixture binding remains preserved.
- Added migration 20261128123000_site_test_payment_lane_multi_owner.sql and applied it to Testing001 only. Grants verified: authenticated can execute; anon cannot. Test Mode order creation remains idempotent and one unresolved order per site.
- Existing Edge Functions remain ACTIVE: create order v3, verify payment v3, webhook v2, reconciliation v2. Server-side Test Mode gates and signature verification remain in place. Test finalizers do not create paid billing entitlements or publications.
- Added PGlite coverage for multiple owners, owner isolation, all 9 registered template releases (including inactive registered release), and the existing order/webhook idempotency and no-entitlement invariants. Vercel Preview for application source commit cc33a2c is READY at https://bringmyweb-git-feature-payment-m-e0c188-bhavishyacodzs-projects.vercel.app (deployment dpl_9fuzmkWvPyxmbn8ZXFfhmi84WDZR). Build result: 1,077 tests passed, 0 failed.
- Existing QA ledger: 1 order, still created / verification pending / webhook not received; 0 paid. No new order was created during this rollout. No secrets read/changed, no actual provider capture or webhook delivery, no Live Mode, no Production change.
- Continue by building the latest branch head on Vercel Preview, then verify the universal plan chooser and owner-scoped history for the signed-in owner. Any actual Razorpay Test Mode transaction/dashboard activity must be supervised by the authorized adult merchant account holder.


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


# 28 November 2026 — Test Mode verified publication checkpoint

The Test Mode payment/publication implementation commits are present in the feature branch history. Two test-contract assertions were corrected. The Preview deployment for source commit `9f80b7f391355110f671caca6ea115afe89fe75a` completed successfully at `https://bringmyweb-d17xlc2x5-bhavishyacodzs-projects.vercel.app`.

Verification on that source: 1,081 Site Studio Node tests passed; 7 PGlite SQL runtime suites passed; 6 Edge Function runtime tests passed; billing Edge Function Deno type-check passed; Vite build and postbuild completed. The Test Mode PGlite suite covers all 9 registered package releases and two synthetic owner accounts, including ownership isolation, unpaid-order no-entitlement, captured-payment publication, repeat callback and duplicate webhook behavior.

Testing001 was inspected read-only. Its Test Mode lane is enabled and it has 9 registered package releases. The payment ledger currently has 2 `created` orders and 1 `paid/verified` order. The paid order has no billing entitlement and no publication. The installed SQL finalizer still returns only `applied, order_id`, the QA publication-blocker trigger remains enabled, and migration `20261128170000_site_test_payment_verified_publication.sql` is not applied. Deployed Test Mode Edge Functions are older than the current branch source. This is the live reason a prior callback can be marked paid without publishing a website.

No Testing001 migration, Edge Function, secret, flag, order, payment, or customer data was changed in this checkpoint. No Production resource was accessed or changed. Do not retry the already-paid order or backfill it until Razorpay API independently confirms the exact captured payment/order/amount.

Next release gate: obtain approval from the eligible adult merchant representative for the isolated Razorpay Test Mode provider operation; privately verify Test credentials and webhook configuration; review and apply the verified-publication migration only to Testing001; deploy the matching Test Mode Edge Functions and shared dependencies; reconcile the existing paid order only after provider verification; then perform a fresh Test Mode checkout on a disposable eligible draft and confirm its public URL serves the correct saved version. PR #314 remains draft/unmerged.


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
