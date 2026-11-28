# Bring My Web Platform Reviews — 25 November 2026

## BHAVISHYA Help-page feedback visibility and activity notifications — 25 November 2026

- Fixed the dashboard integration gap: the authenticated Help-page star review flow stores submissions as private `general_feedback` support tickets, not rows in `private.site_customer_reviews`. The Reviews & Feedback screen now loads the private support inbox and displays the Help-page feedback separately from published-site customer reviews.
- Selecting a Help-page submission opens its existing private ticket detail so the stored rating/feedback message can be read. No records were copied, migrated, reclassified, or made public.
- Added a BHAVISHYA Updates control that polls the existing AAL2-protected owner RPCs every 30 seconds, shows pending Help-page feedback and pending published-site reviews, and surfaces a new-submission notice when a new item arrives after the initial load.
- Notifications are dashboard/in-app only. No email, push, browser permission, or external notification delivery is claimed.
- Added regression assertions for feedback visibility, separation of the two review types, polling, and notification UI.
- Source, CSS, tests and continuity notes are Preview-branch changes only. No Supabase schema, customer data, feature flags, production resources, or payment settings were changed.
- Pending: execute the full Preview release test/build, confirm the Render Preview deployment is live, and verify with the owner’s authenticated AAL2 browser session.


## Scope
Add a private 1–5 star platform review option to the authenticated Help & Feedback page. This is feedback about Bring My Web itself, not a review of a customer's published website.

## Implementation in this branch
- Help & Feedback defaults to the review flow and offers a separate support-message flow.
- Reviews require a 1–5 star selection and an eight-character minimum message. The star selector supports mouse/touch and keyboard arrow/Home/End navigation.
- The rating is carried in the support ticket subject and message using the existing `general_feedback` category.
- Reviews are submitted through the existing authenticated `create_my_support_ticket` RPC. The caller cannot set a customer/owner ID.
- The existing BHAVISHYA Support inbox displays the review subject and message alongside the authenticated customer identity.
- Reviews remain private; there is no public display or external notification.
- Existing published-website customer reviews remain a separate feature and data flow.

## Activation and safety status
- The UI remains behind `VITE_SITE_CUSTOMER_SUPPORT_ENABLED === "true"`.
- The support database proposal at `supabase/validation/site_studio_customer_support_proposal.sql` remains proposal-only and its private database switch defaults to disabled.
- No SQL was applied to Testing001 or Production. No live data or authentication settings were changed.
- The rating is currently encoded in the ticket subject/message rather than a dedicated numeric database column. This avoids a schema change for this initial UI slice; a dedicated rating column and reporting can be considered after backend activation and database review.
- Do not enable the feature flag until the support proposal has passed disposable PostgreSQL validation, been reviewed against the target schema, and been applied through the approved migration process.

## Validation still required
- Added UI contract assertions for the review selector and keyboard navigation, plus PGlite coverage that submits a 4/5 review and verifies customer history and the AAL2 owner inbox. These tests still need to be executed on this branch.
- Run `npm run test:site-studio`, `npm run test:billing-sql-runtime`, and the full release build on this branch.
- Verify a signed-in customer can submit a review and only their own support history is returned.
- Verify the AAL2-protected BHAVISHYA inbox shows the review and no customer can access another user's submission.
- Verify mobile layout and keyboard/screen-reader star selection.


## Preview form visibility update
- The Help & Feedback review/message form is now rendered in Preview even while the support backend remains disabled, so users can see and interact with the 1–5 star selector and text fields.
- The Preview notice clearly states that submissions are not accepted or stored; the submit button remains disabled until the approved backend is activated.
- This is a UI visibility change only. No database switch, migration, Testing001 setting, or Production setting was changed.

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


## 26 November 2026 — BHAVISHYA owner MFA access repair

- Added a Preview-only authenticator-app flow to resolve the owner inbox `Owner access required` failure without bypassing the database AAL2 boundary.
- The dashboard verifies owner role first, then checks the current Supabase Auth assurance level. Below AAL2, private dashboard content remains hidden.
- First-time setup displays the Supabase-generated TOTP QR code and manual key; the owner must verify a current six-digit code before the dashboard opens. Returning sessions with an enrolled factor require a fresh TOTP challenge when their session is AAL1.
- No MFA factor, customer ticket, review record, RLS policy, or Production setting is changed automatically by source deployment.


## 26 November 2026 — TOTP enrollment retry fix

- Preview Supabase Auth logs confirmed `mfa_factor_name_conflict` from a prior unfinished enrollment.
- The app now cleans up only the same owner's unverified TOTP factor named `BHAVISHYA Dashboard` through `supabase.auth.mfa.unenroll()` before retrying enrollment. Verified factors and other factors are not touched.
- This is a Preview source change; the account holder must retry enrollment after deployment. No SQL, RLS, owner RPC, customer data, or Production changes.


## 26 November 2026 — Simple password-only BHAVISHYA owner access

- User explicitly chose simple login: username + password only, with no authenticator app, QR code, OTP, or Google sign-in button.
- Preview dashboard source removes the AAL2 enrollment/challenge gate and retains signed-in identity plus the trusted owner-role verification.
- Testing001 currently had a later AAL2 migration active: the private owner helper checked both owner role and JWT aal='aal2'. This contradicted the earlier documented password-only owner decision and caused owner inbox RPCs to reject password-only sessions.
- Added a Preview migration to restore the password-only helper behavior while preserving authenticated-only RPC execution, trusted owner-role checks, and active-account checks.
- Pending: apply the migration to Testing001 only; run dashboard/release tests; deploy Render Preview; verify Help feedback inbox, site review list/moderation, and notification bell using the password-only owner session. Production remains untouched.
