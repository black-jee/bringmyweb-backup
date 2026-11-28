# BHAVISHYA Dashboard — Foundation

Date: 24 November 2026  
Branch: `work/dimw-universal-business-template-20261123`  
Status: foundation implemented in Preview source; authenticated browser acceptance remains pending.

## Purpose

A separate, private owner workspace for platform management. It is not part of the customer Site Studio dashboard and must not become a public customer navigation item.

## Foundation scope

- Dedicated entry route: `/bhavishya`.
- Separate lazy-loaded React application entry from the customer Site Studio application.
- Email/password sign-in only; no public sign-up, Google sign-in, or customer registration link.
- After session restore/sign-in, query the signed-in user's own `profiles.platform_role` and allow entry only when it equals `owner`.
- Deny non-owner sessions and provide sign-out.
- Clean responsive empty workspace headed **BHAVISHYA DASHBOARD**.
- No modules, customer data, billing controls, issue reports, reviews, or platform status widgets are added in this foundation.

## Security boundary

The client-side role check is a presentation/access gate, not a substitute for database authorization. Any future dashboard module must use server/RLS-enforced owner authorization for every read and write. Do not add client-side service-role credentials or bypass existing RLS.

The route is not linked from customer pages. Knowing the URL does not grant access. Only an authenticated profile with `platform_role = owner` renders the workspace.

## Route hosting

- The Render service is a standalone Static Site. Its `render.yaml` route declarations are not proof that dashboard rewrites have been applied to that already-created service.
- The build now materializes `dist/bhavishya/index.html` from the compiled app entry via `scripts/prepare-render-static-routes.mjs`, so Render can serve the route as a real directory entry without depending solely on a service-level rewrite.
- `package.json` runs this materialization as `postbuild`; a regression test verifies the generated route artifact.
- The `render.yaml` and Vercel route declarations remain for their respective configuration paths, but the Render artifact is the primary fallback for this standalone service.

## Planned modules

The Overview now lists the staged platform modules and clearly labels those that are not connected. Only the Website Problem Reports preview is currently available, and it is non-persistent. Websites, Customers, Template Manager, Forms & Enquiries, Billing, Reviews & Feedback, System Health, and Settings & Security remain planned or paused. No summary metrics are fabricated.

## Verification and release gates

- Automated source contract tests cover route isolation, owner-role enforcement, no public sign-up, responsive styling, and SPA rewrites.
- Render Preview build must pass the full release checks, Site Studio test suite, and Vite build.
- Manual signed-in owner and non-owner browser checks remain required. A real owner account must be used only through the existing authorized login; do not create fake users, borrow customer accounts, or mutate Auth data.
- Production and `main` remain untouched. No Supabase schema, RLS, Auth settings, customer records, or Billing data were changed.

## Continuity

Universal Forms & Privacy remains explicitly skipped at the user's direction. Billing remains safely paused with checkout disabled pending the previously documented external prerequisites. The next work after this foundation is authenticated acceptance, then only the first requested support/reporting module.


## Render Not Found correction — 24 November 2026

The live Render resource was confirmed as a standalone `static_site` service (`srv-dc26f8ou01pc73d8hn00`), not a Blueprint-managed resource. Therefore a passing source check for `render.yaml` rewrites did not establish that the live service had those rules applied. The build now emits a physical `dist/bhavishya/index.html` entry copied from the Vite app shell after build. This removes the route's sole dependency on an unverified dashboard rewrite. Automated artifact coverage is included; live HTTP verification is still required after deployment.


### Static SPA fallback hardening

The post-build route materializer also writes `dist/404.html` as a copy of the app shell. This provides Render's static-site custom 404 fallback for extensionless SPA routes such as `/bhavishya`, while the dedicated `dist/bhavishya/index.html` covers the directory form. The regression test checks both artifacts. A successful deployment still requires live route confirmation.


## Owner authorization reconciliation — 24 November 2026

**Correction after complete migration-list inspection:** The earlier note incorrectly compared the live helper against only the earlier password-only migration and queried two incorrect migration version IDs. Testing001's authoritative migration list includes `20261104184310 owner_password_only_login`, followed later by `20261114204651 enforce_aal2_for_platform_owner_reviews`. The latter's checked-in source explicitly restores the AAL2 requirement for the two owner review RPCs. The live `private.is_platform_owner_aal2()` definition matches that later migration. This is an intentional sequence, not evidence of current helper drift. The earlier mismatch conclusion is withdrawn.

The project has a separate, pre-existing migration-history mapping issue documented in `docs/DATABASE-SECURITY-AND-INTEGRITY-STATUS.md`; remote version IDs do not always match local source filenames. Do not treat that broader historical mapping issue as proof that this specific helper is drifted.

Current verified boundary: `private.is_platform_owner_aal2()` checks the trusted owner profile role plus JWT `aal='aal2'`. The BHAVISHYA shell itself currently performs only a client-side role check and contains no sensitive management actions. Any future sensitive module must use its appropriate server-side/RLS/RPC authorization and, where the existing contract requires it, AAL2. The shell's email/password sign-in does not itself complete an AAL2 challenge.

**Superseded preliminary note:** The initial read-only comparison incorrectly concluded that the live helper and active migration/test history were unreconciled. Do not rely on that preliminary conclusion.


## Owner access and provisioning boundary — corrected 24 November 2026

The earlier appended paragraph claiming an unresolved helper/source mismatch is withdrawn. It incorrectly compared the live helper with an incomplete/incorrect migration reference. The complete Testing001 migration list confirms the applied sequence:

1. `20261104184310 owner_password_only_login`
2. `20261114204651 enforce_aal2_for_platform_owner_reviews`
3. `20261114211953 guard_suspended_platform_owner_review_rpcs`

The checked-in source for `20261114204651_enforce_aal2_for_platform_owner_reviews.sql` defines `private.is_platform_owner_aal2()` as the trusted owner-role check plus JWT `aal='aal2'`. The live Testing001 helper matches that later migration. This is an intentional migration sequence, not current helper drift.

The live Testing001 project currently has one profile and its role is `organizer`; there is no owner profile. The organizer self-insert and update policies constrain the role to `organizer`, so self-promotion is not an approved path. The owner authorization path must remain protected.

### Safe owner onboarding

- Do not create an owner Auth user, change a profile role, grant elevated access, or change MFA/RLS settings as part of routine development.
- Do not promote an existing customer/organizer account or use a customer account as a test owner.
- Before any provisioning, an adult-authorised representative must confirm that a separate owner identity is appropriate and use the project's approved, auditable administrative process.
- Never request or store passwords, one-time codes, recovery codes, or other login secrets in ChatGPT, GitHub issues, or project documentation.
- If an authorised owner identity already exists, the adult representative can use the existing approved sign-in process. The user can report only whether such an account exists; no credentials are needed here.
- The current BHAVISHYA screen is only a UI gate and does not implement an MFA challenge. It has no sensitive management modules yet. Before adding sensitive owner functions, implement and test the required Supabase MFA/AAL2 flow and enforce authorization server-side/RLS/RPC for every protected operation.
- Until an approved owner identity and safe acceptance path exist, continue only with non-sensitive Preview source work and automated tests. Do not weaken the owner helper, profile policies, or access checks.

No Auth user/profile/role was created or changed, and no database, RLS, migration, MFA setting, customer data, Production resource, or `main` branch was modified during this work.


## Website problem reports — first UI preview slice (24 November 2026)

- Added an Overview navigation and a Website problem reports inbox concept to the private BHAVISHYA workspace.
- The preview lists the proposed visitor categories and clearly says that no submissions or storage are connected. It shows no fake report count or sample customer data.
- No public report route, customer navigation, database query, table, RPC, Edge Function, migration, RLS policy, Auth user, or role change was added.
- The existing `submit_site_enquiry` capability is for organiser enquiries and must not be reused for platform support reports. A separate minimal intake and owner-only read/update boundary must be designed before activation.
- Added regression coverage for the owner-only shell, preview-only disclosure, category list, and absence of report persistence calls.
- Details and the activation security checklist: [Website Problem Reports](WEBSITE-PROBLEM-REPORTS.md).
- This is UI/source work only. Render Preview deployment `dep-dc2pclbiu1ls73f62ag0` for commit `0c08a57dc01a1454ecd645a09ba4ad729ea0b42c` is LIVE. The immediately preceding code/test build reported 895 tests passed and 0 failed, followed by a successful Vite build. Authenticated owner browser acceptance remains blocked because Testing001 has no owner profile.


## BHAVISHYA owner MFA challenge — 24 November 2026

- Read-only Testing001 inspection confirmed `private.is_platform_owner_aal2()` checks both the trusted owner role and JWT `aal='aal2'`; `private.is_active_account()` checks ban/suspension state and pending account deletion.
- BHAVISHYA now checks the owner profile before displaying the MFA step. For an owner session below AAL2, it lists verified TOTP factors and uses Supabase Auth challenge/verify before allowing the owner shell to render. No factor enrollment, account creation, role change, or database change is performed.
- This is a frontend session flow, not the backend authorization boundary. Every future report inbox read/update must still enforce owner+AAL2 and active-account checks inside the database/API.
- No owner profile exists in Testing001, so authenticated browser acceptance remains unavailable. Source regression tests cover the challenge flow and ensure this UI does not enroll factors.
- Supabase MFA docs consulted: [TOTP MFA guide](https://supabase.com/docs/guides/auth/auth-mfa/totp) and [AAL JavaScript reference](https://supabase.com/docs/reference/javascript/auth-mfa-getauthenticatorassurancelevel).
## Overview and module directory — 24 November 2026

The private owner workspace now has a more useful Overview layout:

- Four connection-aware summary tiles for websites, customers, open reports and templates. Values remain an em dash with explicit pending-connection labels; no fake zero counts, sample customer records or estimated operational metrics are shown.
- A staged module directory for Website Problem Reports (preview only), Websites, Customers, Template Manager, Forms & Enquiries, Billing, Reviews & Feedback, System Health, and Settings & Security.
- Only the Problem Reports preview tile is actionable. Other modules are clearly labelled Planned or Paused and do not imply that backend operations exist.
- Responsive desktop/mobile styling, keyboard focus treatment, and explanatory disclosure that live metrics wait for verified permission-safe data sources.

This is presentation-only work. No customer/platform queries, schema, RLS, RPC, Edge Function, Auth settings, owner provisioning, production resources or main changes were made. Automated regression coverage was added; run the complete release suite and verify the resulting Render Preview deployment before calling this slice live.


## Website Problem Reports backend source preparation — 24 November 2026
The Problem Reports workstream now has source-only backend artifacts: private-schema SQL proposal, pgTAP tests, a dedicated fail-closed Edge Function, exact-origin function config, and Node source-contract tests. The inbox remains a non-persistent UI preview. The public function is not deployed; `REPORT_INTAKE_ENABLED` is not configured; no visitor report form is linked. No database changes, owner identity changes, Production changes or `main` changes were made. Read [the backend preparation report](WEBSITE-PROBLEM-REPORTS-BACKEND-PREPARATION.md) before continuing.


## Email/password + MFA source verification — 25 November 2026

The current Preview source now uses `supabase.auth.signInWithPassword` rather than Google OAuth. It still checks the exact authorised owner email and `profiles.platform_role = owner`, then requires a verified TOTP challenge to reach AAL2 before showing the dashboard. The regression suite asserts that no public registration or Google-only sign-in path exists.

The current Render Preview build for commit `32e9806af1a7d47595f4003ebfdef1a5db28d2b9` passed 1,015 Node tests, 6 Deno runtime tests, the one-time-order PGlite SQL test, release checks and Vite build. Deployment `dep-dc3bq54mds9s73d5pam0` is LIVE. This is not real owner login acceptance: the authorised adult account holder must confirm that email/password sign-in is enabled for the existing owner account and securely set/reset its password outside ChatGPT. The existing owner profile and verified MFA factor are still required.

No Auth user/profile/role, MFA/provider setting, database, Testing001, Production, or `main` branch was changed. The dashboard's admin data modules and support inbox are still placeholders; no admin operation should be treated as available until its server-side owner+AAL2 authorization is implemented and verified.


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
