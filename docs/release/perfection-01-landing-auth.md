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
