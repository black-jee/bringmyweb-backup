# Final Perfection Programme — Chat 01: Landing & Authentication

Status: in progress; not release approved. No deployments, migration installation, database writes, refunds, service activation, or merges are authorized.

## Frozen source checkpoint
- Master: e2c5dbae1247722c2a5542ee04984800798e4464
- Deployed unified Preview: 7135b3e7e9f0e8861c7b56a366598d9dbbc32eb7 (Vercel dpl_CzF9ZcBvJPisCGtXEqqEeG9kaDeX, READY).
- Master is six commits ahead of deployed Preview, in Support code and its workflow. Do not overwrite or cherry-pick unrelated Support work.
- Landing 24b03ff3598d4305bfddad408e35202f39dc8c82; Billing 5e067f388b3a4a44c9e88628173a7ee994a9e938; Studio b713d5096c7544d8f94328d46f7907abbf444150; Support 570b143839c379e7ae6c212d7a8366d260afec43; My Sites 5056b25c72d46eb5121fd83611610737a93702fb.

## Scope and ownership
Landing commercial/BusinessHome.jsx, commercial/business-home.css, commercial/landing-featured-templates.js; customer auth directory; SiteStudioApp.jsx auth-only coordination; auth and landing tests. Shared app shell, deployment config, affiliate capture/attribution, owner MFA, legal entry, template registry, workspace, billing and Support require explicit integration reconciliation. No changes to those financial or service implementations.

## Initial inventory and evidence
Public marketing landing, business-goal and featured-template CTAs; email/password signup and signin; email confirmation; Google OAuth; forgot/reset password; optional Turnstile; profile access gate; session restore, sign-out, return destinations, callback errors; owner MFA boundary; affiliate referral and legal entry boundaries; workspace onboarding and deep-link handoff. Routes /, /login, /signup, /forgot-password, /reset-password, /studio and /studio/* are present. Actual provider round trips, onboarding walkthrough and UI evidence remain unverified.

## Verified source defect
Protected /studio deep links render sign-in in place. The previous auth form used only the next query parameter, so a direct path or page selection was replaced by /studio. Candidate preserves the intended same-origin Studio destination, keeps explicit next validation, excludes callback credentials, and adds targeted unit cases. No authorization policy is modified. Tests are not yet executed on a full checkout.

## Gates
1. Complete inventory and cross-feature map.
2. Verify functional and security behavior; distinguish source, fixture, browser and provider evidence.
3. Root causes and conflicts; coordinate shared ownership.
4. Correct only reproduced defects.
5. Inspect every existing auth interior and responsive state.
6. Focused and combined validation without unnecessary CI.
7. Independently recheck exact branch, diffs and artifacts.
8. Freeze only after passing acceptance; master integration by separate approval.

## Pending blockers
Actual Testing001 Google round trip, confirmation/reset email delivery, session and onboarding browser evidence, full regression and independent recheck. Existing service flags and financial safeguards must remain unchanged. Deployment excluded in vercel.json; Render manifest is pinned to another branch.

## Evidence recorded 12 December 2026
- Candidate implementation commit 295bed9fac25d31dd7703e5641124ca179479197; exact source blobs for auth-routing.js (3e68cd92472f112496b387384bafef9421840091) and auth-routing.test.js (70a5a9fecb917cdc53de33d6f5ab26271eb3dd1a) copied into local Node test fixture and independently matched with git hash-object. Actual node --test tests/site-studio/auth-routing.test.js: 10 passed, 0 failed, 0 skipped. This is a focused unit run, not a full checkout/build or live browser.
- Source review: SiteStudioWorkspace initializes screen and template selection from the URL, confirming direct protected deep links lose meaningful navigation state in the prior auth UI. Existing workspace ownership, project restoration and financial/feature gates are unmodified.
- Historical GitHub Actions jobs for 48962934721 (landing, mock external traffic), 48964650002 (consolidated build and synthetic cross-feature/browser matrix), and 48976364624 (Assist and financial contracts) all completed successfully. These are prior-commit results, not new branch certification.
- Read-only Testing001 inspection: project ACTIVE_HEALTHY; profiles RLS enabled; SELECT self or AAL2-authorized owner; INSERT and UPDATE constrained to own organizer profile. 12 Google identity records exist, but they do not establish present Google provider round-trip readiness. 12 auth users lack a profiles row; no enabled profile-creation trigger observed on auth.users (the enabled noninternal trigger is the refund deletion guard). The existing customer access resolver tolerates absent profiles. Treat missing profiles as a compatibility investigation, not grounds to create profiles, weaken policies, or change the database.
- Remote candidate ref verified, vercel.json explicitly false for this branch, Vercel branch deployment count 0 at inspection. Render manifest points to another branch. No CI dispatch, deployment, DB write, or service activation performed.
- Full checkout inaccessible in this execution environment (GitHub DNS unavailable). Existing provider confirmation, mobile/desktop browser interaction and actual visual inspection, full regression, independent acceptance and final freeze are still open. Do not classify this candidate as integration-ready until those gates pass.

## Detailed audit continuation — 12 December 2026
- Master head at inspection: 3e6059e63875dc0ab1d23fb10f7f433bfe805b1b; seven commits ahead of original source checkpoint, touching Assist and SiteStudioWorkspace. All ten perfection branches exist. Chat 02 head 21c8c35918da4f6082b17b212b82ed29cc993f70 touches the shared workspace; Chat 07 head 606ceb7ca19c3da8b478120cb9a4239b1f9d8048 touches affiliate-client. Chat 10 head 0ed51268eacc40dca43bf6263a445f62fd10cdd8 owns master coordination. Do not edit their files here.
- Testing001 read-only SQL: 12 profile-less users (10 Google, 2 email), all confirmed and previously signed in, owning 53 site projects; 2 legacy profiles (owner/organizer). No missing-profile account requires a legacy profile to own a site. Installed get_my_customer_identity left-joins profiles and separate names, checks active account and confirmed email. Installed update_my_customer_display_name supports a separate name record when profile absent, with active-account write guard. Legacy profiles have organizer-specific policies and foreign keys. No backfill or schema changes justified. No writes made. An initial read-only query assumed owner_id and failed; corrected to actual owner_user_id.
- Signup submits display_name metadata; installed identity fallback reads full_name/name, not display_name. No current missing-profile user has only display_name metadata. Record prospective compatibility gap for Chat 06/09; no database change or speculative frontend workaround. Email confirmation redirect currently relies on provider defaults (no explicit emailRedirectTo), unlike Google and reset requests. Current allowed redirect list, SMTP delivery and provider session round-trip remain unverified; do not change provider settings based on source alone.
- Reviewed auth UI source and CSS for signup, login, forgot password, recovery/expired recovery, Google loading, CAPTCHA retry, owner MFA, error/success states, blocked and restore-timeout views, and Profile & security. Responsive CSS switches at 760px, uses focus-visible and reduced-motion styling. No rendered screen inspection or live provider session in this pass. Existing optional CAPTCHA stays off unless configured, and AAL2/financial constraints remain untouched. Account-switch harness exists; fresh execution pending.
- Reproduced a verified defect using Node v22.16.0 and exact prior routing blob 3e68cd92472f112496b387384bafef9421840091: an explicit next path or stored return target containing OAuth tokens passed the central sanitizer. Fix centralizes callback-key exclusion across direct and indirect return paths, including token_hash, without loosening origin or Studio path restrictions. Four targeted Node tests passed (0 failed), including encoded callback key, same-origin normal routes and malicious external targets. Tested candidate source blob 1bc85b6f83f88d564d9d6c791f3ed751290c1c18 and new test blob 0a348dd8e1db313e961a203675a02e068969dc6e. Full suite, build, actual browser/mobile, Google and email acceptance remain open; not integration-ready.
- Potential recovery-state edge case: URL recovery marker alone can select recovery screen before SDK event; do not change recovery or MFA authorization until controlled SDK lifecycle tests validate correct callback handling, including expired links and existing sessions.
