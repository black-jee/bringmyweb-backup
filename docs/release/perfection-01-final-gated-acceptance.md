# Chat 01 — Final gated acceptance package
Date: 2026-12-12. State: PINNED FOR REVIEW ONLY; NOT final validated freeze, integration authorization, or release approval.
Source checkpoint da860e09af2c8ed0937acfc8ceebc50f5bf57c0c; implementation 86b2fe87a8e5f52ec73cb22ebed0972ca5ff63f5; source master 3e6059e63875dc0ab1d23fb10f7f433bfe805b1b. Chat 10 coordination checkpoint 0e0f0da356c4262b9a99dcd02eb8b201652cb829. Read its latest manifest: scoped freezes 02/05/07, six other candidates not frozen at its recorded review. Later heads below are observations, not certification. No direct message to other chats; coordination is through this repository record, for Chat 10 to consume explicitly.

## Exact reviewed package
Apply only with separate explicit approval on an isolated master integration branch, after rechecking every base/target blob, all workstream heads and shared hunks. No wholesale merge or force push. Hashes obtained directly from GitHub at source checkpoint, compared against source master.
| Path | Master blob | Candidate blob |
|---|---|---|
| src/site-studio/SiteStudioApp.jsx | 9b2e8d2619b9b7ba382a66f114bd8a5f17e277bc | d25b8068724a5522eddc2c2128a84cab51125e1f |
| src/site-studio/auth/SiteStudioAuthExperience.jsx | 4f0408b6bb9ead46bcfa4f3e8dec9fef676d72e5 | dbcfa8d91ae949cbfe141a2255a7df36887c2e4d |
| src/site-studio/auth/auth-routing.js | 84931193d145625e1f1f8affc152795ee82ce946 | a2023fff14fabec36c3dd097cf2963d841727fa3 |
| src/site-studio/auth/site-studio-auth.css | 28890f608cea9803b7b30d5da9736a55f4120486 | 63f1175f4fdeb44584c6690f45c14b6da794c552 |
| tests/site-studio/account-switch-runtime.test.js | 80ec42c36e600e2d081282cbfa7be0e57108e92c | c981a6e7829f93fbf83d8e63b59e3687c009f329 |
| tests/site-studio/auth-lavender-refresh.test.js | 7f25c080e766c513fc0f0fa602e8b38de72479b2 | 9d965e3c5245d9c2520733b1834dfbe619fa3cbb |
| tests/site-studio/auth-return-boundary.test.js | absent | 0a348dd8e1db313e961a203675a02e068969dc6e |
| tests/site-studio/auth-routing.test.js | 59570a7676da9f2f8dd63198d2f6c4af7e62f38f | 0fd3f264b9c24fa5ca3da7a1d2b53952d27a86cc |
| tests/site-studio/auth-ui-lifecycle.test.js | absent | 9a337d8cadd35a648178e61a433f7c0f5847a492 |

Four app files, five test files. Exclude audit docs from application patch (retain links), exclude redundant vercel.json replacement; use Chat 10 union of exclusions. Candidate vercel blob 09b427efa49ec8b27a7cc0d0d248151da2aa537b explicitly disables this branch; master blob 5d91aedbdcffb855abc340fc19c22910c913caf4. Zero push-triggered workflow runs and zero Vercel deployments for source checkpoint at inspection. No lockfile, package, workflow, SQL, provider, feature flag or financial edits in this package. No shared Workspace edit. Keep Assist code and current activation state unchanged.

## Concurrent head snapshot
02 2945431e9bacc6bd17c86b104ab37413fb859534
03 e9727ae94f9266e4b81f477aa9eecd0e4ec58ee0
04 7a90b13f9d2d3c6c3d99352ca1ed5265a7526bfc
05 823fcc666cdc6eb76ab92ee8951cec80f6d67a5c
06 0be6e4a8dadbc4d534c042a42ec839d38e3549ee
07 dd6de2f347800fd83621ba3849309292fe6a9a9a
08 d7707f2f0d7443ef17e1769bc24abd35c7e6a793
09 467b9ac5f34cb50ec1739a05522b998cb026410a
10 0e0f0da356c4262b9a99dcd02eb8b201652cb829
Master remains 3e6059e63875dc0ab1d23fb10f7f433bfe805b1b.
Recheck after other specialists finish. Some specialists ran separate CI under their own workstreams; this chat has not triggered any. Do not classify a workstream as frozen from commit title alone.

## Evidence already available (do not double count or rerun blindly)
- Prior audit manifest perfection-01-landing-auth.md records 17 controlled JS test bodies, 9 native Node tests (including isolated test bodies), 8 route shapes/16 assertions, 60 Chromium static layout state/viewport checks; 94 scoped checks, not a native full-suite count. Earlier baseline evidence separately retained, not additive.
- Four actual historical landing screenshots inspected from CI 48964650002 / artifact 16613136141 at f3059fa; not current integrated authentication proof.
- Actual Testing001 read-only profile audit: 12 confirmed profile-less customers owning 53 sites; no profile backfill justified. Prospective display_name versus full_name/name fallback gap assigned to 06/09, not a proven current user failure. No new hosted investigation or write in this checkpoint.
- Pinned Supabase auth-js 2.71.1; no dependency update. In-memory recovery token snapshot might occur after SDK clears URL; verify real event ordering, no assumption that controlled fixtures settle it.
- Current local full checkout DNS blocker. Full React candidate not built or rendered here. No genuine provider login, email delivery, reset, or onboarding acceptance yet.

## Gate A — combined local/disposable CI (NOT authorized or executed)
Chat 10 owns execution. Preconditions: all nine specialist candidates reviewed with exact source refs and limitations, lease rechecked, explicit approval to assemble isolated integration candidate, separate explicit CI approval, no deploy triggers, all required secrets absent from synthetic jobs. Record exact integrated commit and run/job IDs. Prefer one reviewed combined workflow/run, reuse prior compatible results, no repeated full-suite jobs or automatic retry loops. If existing workflow is insufficient, review proposed workflow before any dispatch. No weaker assertions, skipped required tests, provider charges or hosted database targets. Run existing npm ci and npm run build (prebuild already calls release, runtime, site-studio and R2 checks; do not duplicate same suites unnecessarily). Existing test:site-studio includes all five pinned auth tests via glob. Preserve existing PostgreSQL/concurrency/financial checks and approved disposable DB only. No hosted fixture creation or network credentials. Capture full build output, pass/fail/skip counts, screenshots and test result artifact, exact commit and environment, independent reviewer.

Gate A acceptance cases (all OPEN for combined commit):
A01 full build, existing site-studio tests and all pinned auth regression files; zero unexpected failures/skips.
A02 exact pinned SDK with actual React browser against controlled network fixtures, valid implicit recovery, late mount after hash cleared, delayed event, expired/invalid response, stale stored account, bare recovery marker, mismatched callback, same-account USER_UPDATED, effect remount, sign-out and token refresh. Reject wrong account; valid link succeeds; no endless loading or leaked credentials. Test early/late timing without manufacturing a successful provider result.
A03 login/signup/forgot/reset inputs, validation, duplicate submission, neutral messages, retry, browser back/forward, Google request destination and cancellation/errors using simulated responses; assert explicit same-origin callback and sanitized return paths.
A04 full rendered React browser screenshots + interaction at 320x700,390x844,768x1024,1024x600,1440x900,844x390. Cover landing, login, signup, confirmation, forgot, reset, expired, success, error, loading, blocked, profile, first-time onboarding, supported MFA/CAPTCHA states only in fixtures. Check no overflow/clipping, touch controls, keyboard/focus order, reduced motion, accessible labels/status, busy state isolation, no private workspace before auth. Real application bundle, global CSS and route transitions required; static HTML fixture does not pass this gate.
A05 session A->B and stale async query, no project/draft/identity/affiliate leakage; deep-link template, inbox/project, publish/project, billing/profile/help/affiliate retain authorized route. Owner/project ID and active account checks must still deny cross-account access. Chat 02/03/04/05/06/07/08/09 cross-review.
A06 owner AAL1/AAL2 and customer/nonowner/suspended/deletion-pending/anon matrix; do not change legacy owner helpers globally. Coordinate separate Chat 09 disposable SQL and exact schema replay for legacy MFA/TRUNCATE gaps, retain Finance V2 safeguards. If required security gate remains open, do not freeze.
A07 actual negative checks for Test/Live separation, disabled features, payment/refund/payout gates, no secret in client, no production requests, no hosted data mutation. Verify all deployment exclusions and unchanged flags.
A08 independent review of full-size mobile/desktop/landscape artifacts, logs, changed file allowlist, dependency hashes and cross-feature invariants. Fail closed on missing artifact or unresolved defect.

## Gate B — real Testing001 provider acceptance (separate approval; not a CI success substitute)
Only after Gate A, explicit authorization for isolated exact-commit Preview and provider-specific human tests. No deploy, signups, sends, credential changes, challenge activation or account mutation now. Dedicated authorized test identities and mailboxes, no customer accounts, no Production, no secrets/tokens/OTP/reset URLs in logs/screenshots, no paid usage, no payment/order/refund operations. Read-only checks of current configuration first; if redirect allowlist, SMTP, Google OAuth or account setup is incompatible, report and seek explicit approval instead of modifying. Do not use service-role impersonation or bypass MFA/CAPTCHA. Separate human acceptance record for each result:
B01 genuine Google consent/account selection, exact approved Preview origin returns to /studio and intended route; cancel and retry; no wrong account or Production redirect.
B02 email signup with confirmation required: real confirmation message received, neutral UI, link returns to exact approved origin, verified account enters correct workspace. Duplicate/no-session/error cases remain safe. Authorized identity only. Coordinate display-name fallback 06/09.
B03 genuine password recovery request, actual email delivery, correct account, exact Preview return, valid reset and success with approved disposable credential change, subsequent login; expired/used/invalid link denied, marker-only and other account stale session cannot access reset form, account isolation and SDK timing verified. No reuse of live secrets.
B04 first-time onboarding: authenticated customer sees only enabled templates, selected BioStudio/SkillBridge destination preserved, account/profile is correct, no unsolicited project creation or publishing; if creating draft or changing data needed, separate approval. Returning customer receives intended workspace, no inappropriate repeated tutorial.
B05 real sign-out, refresh, Google/email account switch, authorized existing project selection, profile/security, disabled or restricted feature state; no stale project or financial data. Use read-only existing projects unless explicitly approved otherwise.
B06 real rendered full candidate mobile and desktop, compare to Gate A artifacts, cover all reachable auth screens and user-controlled provider journeys. Inspect actual results; distinguish human device from emulation.
B07 owner access/MFA only under approved existing capabilities and dedicated operator acceptance; do not activate services or touch Production. Unavailable/gated paths documented, never claimed as passed.
Required evidence per case: exact commit, deployment ID/approved origin, viewport/device, actor category (no personal data), timestamp, result PASS/FAIL/BLOCKED/NOT RUN, redacted screenshot or nonsecret log, reviewer, defect/commit if applicable. All B cases currently NOT RUN. Provider acceptance requires explicit approval separate from combined CI and separate deployment permission; no action now.

## Gate C — decision
Chat 10 reconciles source allowlist and required acceptance records. Any mandatory failure, unavailable required provider acceptance, unresolved security gap, wrong origin, missing evidence, or head movement invalidates final freeze. Keep candidate pinned, fix verified defects only with narrow regression, recheck scope. No merge, deployment, migration, database change, service activation or Production action without explicit separate approval. Current decision: REVIEW PACKAGE READY; FINAL ACCEPTANCE BLOCKED. This document is the Chat 01 input for one combined run after readiness, not an executed test or an integration authorization.
