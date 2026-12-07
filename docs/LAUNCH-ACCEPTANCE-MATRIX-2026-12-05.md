## Production routing acceptance completed — 2026-12-08 IST

Render deployed revision 34a10635b48d706ad5735b6b02029067757d3108 remains live. Initial closed Production browser run 47916801748 attempt 1 passed 4/10; three deep links returned non-200 on both viewports. Owner configured Render SPA rewrite /* to /index.html. Retried only failed job using same exact workflow revision, attempt 2 success, job 146971199256: 10/10 routes HTTP 200 across 390 and 1440, auth screens accessible, anonymous gallery unavailable, legacy owner route closed, nonexistent public site unavailable, no JS errors or unexpected sensitive requests. No further deploy necessary for routing. This is not paid customer activation.

Shortest remaining path: verified backup/restore before approved closed R2 installation; resolve previously denied Worker staging through provider-authorized review (no alternate submission or bypass); verify actual secure image lifecycle; confirm monitored support contact and merchant policy requirements; approve reviewed Live role-grant package only when its prerequisites are satisfied, then separately enable corresponding release switches and frontend readiness. Exact Live customer role artifact remains review-only; all 30 API signatures closed from earlier 60/60 actual catalog preflight. Owner requests no delay of frontend Production deployment for pending upgrade quote, which is already satisfied; no unverified upgrade activation or waiver of the independent storage/backup/merchant gates inferred. No additional CI, deploy, grants, secrets or SQL changes in this documentation checkpoint.

---

## Closed Production frontend deployment — 2026-12-08 IST

Owner approved Render workspace and changed service branch to preview/ui-reconstruction-20261206. Existing static service srv-dc5s4vu1egvs73d3ourg retains autoDeploy no, correct repository, npm ci && npm run build, dist. Saved explicit Production target and publishable key, private asset delivery true, public entitlement enforcement true; frontend schema readiness, trial, test payment, R2 read/upload/ready and notifications false. No secret keys added. Manual deployment dep-dcbhl5e7bikc73dj4nlg exact commit 34a10635b48d706ad5735b6b02029067757d3108 reached live at 2026-12-07T20:45:23.76865Z. Build logs verified R2 130/130, Vite build and Render static fallback materialization. Comparison with last full validated source 89d2461 showed only QA scripts/workflow/request and documentation changes. This is a closed frontend deployment, not customer checkout readiness. Added narrowly scoped anonymous browser smoke against the actual Render origin; only synthetic public read RPC permitted and all write/auth submissions blocked. Runtime result pending. No Production database release gates enabled, no payment activation, no auto deployment, no hosting upgrade.

---

## Recovered actual hosted API acceptance — 2026-12-08 IST

The existing hosted-public-api-boundary workflow and check-hosted-public-api-boundary.py already contain the approved public-key-only, GET-only, no-redirect, synthetic-input probe. Recovered GitHub Actions run 47839036688, exact probe revision 8d9e9676794afee59d8c56a2701759d993deaac5, completed successfully on 2026-12-07 at 14:12 UTC. Verified actual job logs: Testing001 3/3 and Production 11/11 (14/14 total). Production public wrapper returned false for nonexistent project, unknown published site and reviews returned empty, closed Live history/refund/entitlement RPCs denied HTTP 401/42501, private table/RPC/payment evidence/refund/support schemas rejected HTTP 406/PGRST106. This supersedes older notes claiming the direct hosted HTTP check has never run. No repeat CI necessary unless schema configuration or relevant permissions change. Current read-only closed Production preflight also returned 60/60, all ten release switches closed; this is not Live checkout acceptance. No API keys added or printed, no new CI, writes or deployment. Actual upgrade quote fixture remains ineligible until 2026-12-08 20:55:14.707146 IST; do not manipulate dates. Customer support contact still requires owner confirmation.

---

## Native Storage first-launch alternative review — 2026-12-08 IST

Actual read-only hosted catalog and aggregate inventory, not historical proposal status. Production has one private site-studio-assets-private bucket, 3 MiB max/object, JPEG/PNG/WebP/AVIF allowlist, zero objects. Testing001 private bucket same configuration, zero objects; legacy public bucket has four objects totaling 1,274,308 bytes; payment-evidence bucket empty. No unknown object sizes in either aggregate. Do not delete or alter legacy objects. Production storage.objects has exactly two application policies (authenticated owner SELECT and INSERT, matching active account and owned project; INSERT strict asset path) and two managed triggers (delete protection and update timestamp). No browser UPDATE/DELETE policy, but no aggregate per-customer or shared upload quota in the actual INSERT policy or application trigger. Source SiteStudioWorkspace.jsx optimizes each image to 3 MiB, uses upsert false and signed owner preview; when R2 is explicitly selected, it does not silently fall back. Public delivery uses separate entitlement-checked proxy. A 3 MiB object limit alone does not bound total storage for open signup. Native bucket therefore not a verified bounded replacement for R2 for public paid launch. Do not change flags, weaken policies or attempt an alternative route to the restricted Worker staging operation. Prefer resolving existing R2 restriction rather than building an additional backend. A separate bounded native-storage pilot would need explicit scope and demonstrated server-side capacity enforcement, complete lifecycle and deletion acceptance. No SQL mutation, storage write, CI run, deployment or additional charge. This review does not establish actual upload acceptance.

---

## First-launch scope freeze — 2026-12-08 IST

Owner requests minimum complexity and accelerated first launch. No new feature work or repeat successful acceptance without relevant regression. Four existing templates, account login, editor/save, safe asset handling, trial, three paid durations and publication management remain core. Keep advanced owner dashboard, extra templates, analytics, ticket inbox, optional CAPTCHA rollout and other enhancements deferred unless required to address a demonstrated launch-blocking risk. Keep server-side authorization, payment verification/idempotency, expiry, deletion safeguards and release switches intact. Optional CAPTCHA remains unconfigured; review existing Auth rate limits and abuse exposure before deciding its release disposition. Never interpret this scope freeze as permission to weaken security or activate untested features.

Minimum release path: (1) resolve provider restriction or explicitly choose a verified bounded alternative for assets; prove actual upload/read/save/replace/deletion; (2) finish outstanding payment lifecycle acceptance including eligible upgrade quote and safe failure/recovery, retain all payment gates; (3) establish working Auth and customer support contact, owner-approved truthful policies and applicable business/legal details; (4) verify recoverable Production backup, exact remaining required installation and HTTP access boundary; (5) select commercially permitted hosting and approve Live credentials/webhook verification and final deployment. Support ticket inbox may remain off: existing specification requires owner inbox and backend gates, so use a real monitored contact and reviewed manual refund/grievance process instead, after owner confirms contact. Do not use a disposable login email as support identity. No new paid resource authorized. No production-ready claim until core gates pass. No CI run, deploy, SQL change or payment performed by this scope decision.

---

## Latest customer-only Preview acceptance — 2026-12-08 IST

READY Vercel Preview https://bringmyweb-backup-dm3yode62-black-jee.vercel.app, exact deployed commit 89d246108edfd2841316759fc1855e2ee434ff6a. Full CI 47898948741 passed (1486/1486 Site Studio, 130/130 R2 Node tests, full frontend build, Testing001 anonymous R2 HTTP checks). Anonymous browser CI 47905673603 passed 16/16 at 390px and 1440px, including signup/login/recovery displays, anonymous template denial, closed legacy owner entry on both URLs, no unexpected sensitive requests, no CAPTCHA request while unconfigured, and no JS errors. Authenticated read-only CI 47909626926 passed both jobs: request validation 11/11, policy 4/4, sandbox/service-worker isolation, actual dedicated Testing001 password login HTTP 200 twice, four-template exact inventory and controls, layout, network policy, page-error checks on both viewports. Gallery-only scope; no fresh template creation, OAuth, signup submission, billing, payment, or R2 lifecycle acceptance claimed. Earlier integrated browser results remain historical evidence. No need to repeat this gallery acceptance absent a relevant code or hosting change.

Remaining independent blockers: actual image lifecycle (provider staging restriction unresolved), eligible upgrade quote after 2026-12-08 20:55:14.707146 IST, remaining customer journey acceptance, CAPTCHA-enabled runtime and custom SMTP verification, restorable Production backup, commercial hosting, Production HTTP schema boundary, business/legal/support readiness and Live payment activation. No Production changes, no additional workflow dispatch or deployment in this evidence checkpoint.

---

## Owner dashboard evidence — 2026-12-08 IST

Owner supplied Razorpay dashboard screenshots showing TEST mode. Payments list contains captured transactions for all three current plan prices. Orders list displays all four previously unresolved Testing001 provider orders: two INR 300, one INR 700, one INR 1200, each matched by provider order reference suffix and amount; each displays zero payment attempts. The corresponding database rows were created, verification pending, webhook not received, no provider payment ID or finalized publication. This supports abandoned/unattempted checkout classification at the time of observation; no captured-payment discrepancy is indicated for these four. The order-status column is not visible in the screenshot and the Razorpay connector's order lookup returned an internal error, so no independent API reconciliation or terminal status assertion. Preserve records and normal reconciliation safeguards; no manual cancellation, refund, capture, entitlement grant or deletion. Do not repeat payments to obtain evidence already available. No screenshots or provider identifiers stored in this public repository. No CI dispatch, deployment or Production change.

---

## Actual Testing001 payment evidence by plan — latest 2026-12-07 checkpoint

Read-only aggregate queries against private.site_test_payment_orders (not the legacy private.site_publishing_orders, which is empty in Testing001). This supersedes the "not demonstrated" historical plan-level ledger statuses in rows 6 and 7 below; do not create duplicate test orders just to establish paid ledger evidence.

| Plan | Paid | Created without attached payment | Invalid amount/currency/duration |
| --- | ---: | ---: | ---: |
| INR 300 / 30 days | 5 | 2 | 0 |
| INR 700 / 90 days | 4 | 1 | 0 |
| INR 1200 / 180 days | 2 | 1 | 0 |
| Total | 11 | 4 | 0 |

11/11 paid orders have unique provider order IDs, unique provider payment IDs, paid timestamps, finalized version IDs and finalized publication timestamps. All eleven are verification_status=verified and webhook_status=processed. All eleven finalized versions exist in public.site_versions and match the recorded owner/project. Recorded duplicate-event count total 18; no duplicate provider order/payment IDs among paid rows. This is hosted database evidence of prior Test Mode verification and fulfillment across every plan, not independently fetched Razorpay capture evidence, a fresh browser checkout acceptance, or proof of all webhook failure/replay scenarios. Four created orders still have provider order IDs, no attached payment or finalized version; do not infer unpaid/canceled provider status without reconciliation. Preserve exact paid upgrade fixture; no early eligibility change. No provider call, payment/refund, database mutation, CI dispatch, Production change or deployment. Aggregate only; no customer or provider identifiers committed.

---

## Current release disposition — 2026-12-07 (late checkpoint)

Supersedes the stale pending statuses and old Preview references below, retaining the historical record. Actual GitHub Actions run and job/step conclusions rechecked; no new CI run or deployment requested. Source acceptance is not automatically browser acceptance. Production remains closed.

Current READY Preview: https://bringmyweb-backup-a10nckk07-black-jee.vercel.app (app 1315cb814b260e7dc6b2268cbd3904862196212a). Full CI [47867762216](https://github.com/black-jee/bringmyweb-backup/actions/runs/47867762216) success. Authenticated read-only browser [47869472324](https://github.com/black-jee/bringmyweb-backup/actions/runs/47869472324) success. See R2-SCOPED-QA-FIRST-STAGE.md for hosted evidence and limitations.

| # | Customer journey | Current Testing001 evidence and outstanding acceptance |
| --- | --- | --- |
| 1 | Signup and Google login | Password login passed; fresh signup and Google OAuth submission not established by this checkpoint. |
| 2 | Template selection and creation | Four gallery templates passed on mobile/desktop; exact disposable draft creation passed [47851361943](https://github.com/black-jee/bringmyweb-backup/actions/runs/47851361943). Browser editor journey not fully established. |
| 3 | Edit/save | Exact disposable save/reload step passed in 47851361943; full browser editor acceptance remains distinct. |
| 4 | 24-hour free trial | Actual disposable trial and republish step passed [47853724140](https://github.com/black-jee/bringmyweb-backup/actions/runs/47853724140). |
| 5 | INR 300 plan | Test order/replay step passed [47854553887](https://github.com/black-jee/bringmyweb-backup/actions/runs/47854553887), explicitly no capture during CI. Subsequent owner simulated checkout and independently read Testing001 paid ledger recorded in scoped checkpoint. No Live charge. |
| 6 | INR 700 plan | Pricing display and fixture contracts covered; actual capture/fulfillment not demonstrated. |
| 7 | INR 1200 plan | Pricing display and fixture contracts covered; actual capture/fulfillment not demonstrated. |
| 8 | Republish | Actual trial republish passed in 47853724140; paid-period republish/expiry invariant remains separate. |
| 9 | One-template restriction | Fixture and exact identity protections covered; actual customer negative journey remains. |
| 10 | Checkout cancellation/recovery | Same-intent order replay passed in 47854553887; full cancellation/recovery not established. |
| 11 | Duplicate-payment prevention | Same-intent replay and fixture concurrency covered; provider-side duplicate capture rejection not independently established. |
| 12 | Upgrade/proration | Offline quote QA [47873410905](https://github.com/black-jee/bringmyweb-backup/actions/runs/47873410905) succeeded; actual quotes job skipped. Exact paid fixture starts 2026-12-08 15:25:14.707146 UTC (20:55:14.707146 IST); do not change dates. Run eligible read-only quote scope after that instant, then separately authorize actual Test upgrade. |
| 13 | Webhook failure/recovery | Fixture coverage only for adverse runtime cases; provider recovery acceptance pending. |
| 14 | Billing/refund review | Authenticated billing/history read passed; actual refund review and provider reconciliation pending. |
| 15 | Expiry/renewal | Fixture and earlier scheduler evidence; actual paid-period expiry/renewal not established. |
| 16 | Support | Intentionally disabled by release flag. Must provide reviewed customer contact route and policy before charging. Do not silently enable. |
| 17 | Deletion/privacy | Fixture coverage; actual image-aware deletion and retention lifecycle remain pending. |

### Independent release gates

- Production template parity installed migration 20261207171700 (4/4 active), three approved reconciliation function updates completed, all ten Live payment functions match reviewed source. Actual closed preflight 60/60 and R2 compatibility 13/13. No repeat migrations or Edge updates.
- Backup deferred while other work proceeds, not waived as release prerequisite. Public GitHub repo/unprotected branch: no Production DB password or dump in repo/CI. See docs/production/MANUAL_BACKUP_GATE_20261207.md. Closed R2 installation remains backup-gated.
- R2 offline scoped artifact [47870009258](https://github.com/black-jee/bringmyweb-backup/actions/runs/47870009258) passed. Existing Worker remains closed. Actual Cloudflare credential handshake and stage-one/later lifecycle unverified. Provider staging blocked; do not bypass, enable broad flags or claim actual upload tested.
- Commercial hosting eligibility, owner business/legal disclosures and support channel, Production private schema HTTP boundary/Auth settings, Live credentials and signed webhook verification remain release gates. Existing Vercel Hobby Preview is QA only. No paid upgrade, hosting switch or deployment approved here.
- No Production writes, customer data mutations, secret changes, charge, CI dispatch or new deployment in this checkpoint. No new runtime result claimed.

---

## Latest launch acceptance disposition — 2026-12-07

READY Preview: https://bringmyweb-backup-e80w7e67n-black-jee.vercel.app, exact application revision 1100682f9de496ecf5c4c52142382a71ccf61fc7. Full CI 47832540914 passed 1,703 tests; integrated read-only authenticated browser CI 47834307606 passed on 390px/1440px. Latest anonymous browser CI [47836894030](https://github.com/black-jee/bringmyweb-backup/actions/runs/47836894030) job 146690083962 passed ten browser route/device checks, zero failures, and eight hosted recovery permission checks (six RPC HTTP 401/42501 denials, two private-schema HTTP 406 denials). Exact QA source 1980011ed3c67a05dd457f083278245c29082f0b. Signup page, login/password visibility, password-reset page, anonymous template-gallery restriction, missing public website and layout checks passed; no signup, password reset or OAuth submission. No new application deployment or customer data mutation. Read-only payment history and existing sign-in evidence are partial acceptance only, not completion of all 17 journeys. The original historical matrix below is retained.

Outstanding: dedicated disposable Testing001 account (10 total users, zero newly confirmed empty non-owner accounts in four-hour check), provider credential handshake and real R2 lifecycle, actual signup/Google OAuth, create/edit/save/reload, trial/publish, checkout/upgrade/recovery/refund/expiry/deletion and support disposition, Production package installation and release. Razorpay provider reconciliation remains blocked. Vercel team plan could not be verified: both list/get team return no billing or plan field. Official Vercel Hobby documentation and terms restrict Hobby to non-commercial use (https://vercel.com/docs/plans/hobby ; https://vercel.com/legal/terms). Confirm eligible hosting before paid launch; no plan upgrade or hosting change authorized/performed. Production untouched. Do not call the commercial product launch-ready based on green CI.

---

## Four-template Production parity and authenticated QA preparation — 2026-12-07

- Read-only Production catalog reconfirmed: current create_site_draft checks active package identity, version and schema, with active-account write guard. No client INSERT/UPDATE/DELETE/TRUNCATE on package releases. SkillBridge and BioStudio manifests both exact 1.0.0/schema 1. Historical baseline 004 was intentionally preserved.
- Prepared review-only SQL supabase/proposals/production-launch-template-parity.sql (blob 5f680bc569b39d19472801f85d5bb350b1a8b935), commit 392ef84b9e35fe068b5836f22090e3f5c53d4c14. Transactionally adds only missing SkillBridge and BioStudio, refuses drift or explicitly disabled releases, confirms four active identities and retains no-client-write ACL. No hosted installation or release flag change.
- CI 47785207049 green: disposable PostgreSQL 17 historical modules 001-005, twice-applied idempotent proposal, four launch-template create/load/save, stale revision and template-identity rejection, foreign owner reads/writes denied, unknown/wrong version rejected, anonymous creation denied, inactive release not silently enabled. This is a database contract fixture, not authenticated customer acceptance or live Production deployment.
- Commit 6f7c72d5d8c771fe65e082f50cdf7806b6cf4878 adds scripts/preview-authenticated-policy.mjs, its four tests, scripts/check-preview-authenticated.mjs and manual-only .github/workflows/bringmyweb-preview-authenticated.yml. Pinned to READY Preview 9y1q42ulr and Testing001. Two mobile/desktop authenticated gallery checks planned; only password login/refresh and whitelisted reads; block mutations, checkout, uploads, other origins and Production, no service key, no traces or sensitive logs. CI 47785537905 green, 4/4 request-policy tests and syntax check, template fixture replay also green. Actual authenticated browser execution NOT performed. Requires a dedicated confirmed non-owner Testing001 QA identity, protected GitHub environment bringmyweb-preview-qa restricted to reviewed code/branch, BMW_QA_EMAIL and BMW_QA_PASSWORD configured directly as environment secrets. Never paste secrets in chat. Manual dispatch workflow must be available through approved default-branch workflow configuration; current branch-only file is preparation, not an enabled dispatch path. No merge or new secret-bearing run authorized/performed. Existing full 17-item acceptance remains pending.
- Razorpay read retry again failed internally; Vercel team API still omits billing/plan. No provider-side verification or commercial hosting eligibility confirmation. No paid upgrade or Production write.
- Existing deployed application source remains 9c8f627; subsequent commits are test/review/doc-only and do not require redeploying unchanged frontend. Controlled Preview remains https://bringmyweb-backup-9y1q42ulr-black-jee.vercel.app. No new application deployment in this session.
- Next gates: secure R2 Testing001 bindings and corresponding Edge cleanup secret, authorized dedicated QA login, authenticated end-to-end image/payment/support/delete tests, provider reconciliation, Production parity approval (templates, Edge functions, R2 and Live gates), final commercial hosting eligibility. Do not mark commercial launch ready.

---

## Verified Preview and stored-orphan safety release checkpoint — 2026-12-07

- Durable abandoned retry SQL 99209be3fbf631951fe300f5237c326e412c426c, commit 64c02bb, CI 47777191659 green. Installed Testing001-only migration 20261207080656_r2_preview_validated_abandoned_retry_rotation. Five-minute leases, unattempted-first ordering, separate retry table avoids permanent-fence receipt trigger, FK cleanup, RLS and no client grants. Hosted service-only empty batch verified.
- Stored orphan SQL f1830e883102e270068c9e88cce71ee36bd45e9a, commit ea6d849, sequential CI 47778033859 green. Integrated 20-module candidate source 1527e7e65b5e607a27b54bdfbc801fab18c785df, manifest 9c8f62703c96b810fb756e761b37186ffdc9ccb7. Closed Worker CI 47778888137: 49/49 tests, 20-module compile, 7/7 closed HTTP cases and both scheduler smoke checks. Integrated CI 47778888015 passed all stages including actual concurrent PostgreSQL sessions: save first protects referenced image; quarantine first prevents stale reference. Seven-day grace measured from terminal stored receipt, unknown receipt time ineligible, all drafts and historical versions checked, decoded treeJson, durable claim, reintroduction guard, both provider budgets, HEAD before finalization.
- Installed exact validated Testing001-only stored-orphan schema as 20261207081847_r2_preview_validated_stored_orphan_reference_protection, transactional preflight confirmed all 125 drafts and 50 versions parse with no R2 references; counts unchanged. Three writer/stored-at triggers enabled, three orphan RPCs service-only with empty search_path. Zero reservations, orphan jobs and retry rows. Empty batch smoke passed. No real asset deleted.
- Cloudflare accepted inactive version 5 f95637eb-9517-4601-a590-4b30c0f4753a after checking SHA-256 for all 20 compiled modules. Readback all eight flags false, empty origins, Preview bucket only, no secrets, original v1 at 100% traffic, public and version URLs disabled. No Cron activation. Actual customer R2 upload/cleanup acceptance remains pending; do not equate tests or staging with activation.
- NEW Vercel Preview READY: https://bringmyweb-backup-9y1q42ulr-black-jee.vercel.app, deployment dpl_4eUn34iVBojXwbTUx9i6xgTARxpq, exact commit 9c8f627, target Preview (null API target), Testing001 Supabase URL confirmed, frontend R2 upload false, Test Mode true. Build/deployment completed; bundle warning 588.44 kB minified workspace chunk (performance review needed). Existing Production deployment dpl_DYUdGTCrxLUB7tfqZZEZrnhJYHSi on f2d7bc0 unchanged. No Git auto-deployment link created.
- Post-deployment smoke commit 298da385 and CI 47779936814 passed: 10/10 anonymous Chromium mobile/desktop tests on new Preview, 6/6 new recovery RPC HTTP 401/42501 denials and 2/2 private table HTTP 406/PGRST106 denials. No login/signup submission, customer editor, actual upload or checkout exercised. Do not mark authenticated acceptance complete.
- Testing001 payment ledger read: 14 Test Mode orders, 10 paid/verified, four created/pending, zero invalid plan amounts or missing payment id/paid timestamp among paid records; zero actual upgrade orders. Test Mode setting enabled. 25 public Test-payment-name RPCs, zero Live-payment-name RPCs. Razorpay connector still failed internally; no provider reconciliation or real payment attempted.
- Production access RESOLVED using second Supabase account (Testing001 link includes exact gttcbcmwibafbvkebhhh). Read-only audit: 37 Production ledger entries vs 146 Testing001; baseline histories intentionally separate, do not replay test ledger. Production 27 private and 11 public tables, all RLS enabled, zero direct client grants on private tables; security advisor warnings remain (3 anonymous security-definer, 12 authenticated security-definer, leaked-password protection). Production has 12 active Edge functions; delete-account and manage-user-accounts absent from inventory, R2 registry absent. Production active packages only DIMW Universal Business and LeadFlow; SkillBridge and BioStudio absent. Registry source confirms these four active launch templates and Testing001 has all four releases. Production Live checkout, upgrade, refund, trial, private delivery and entitlement enforcement settings all false. Several Live payment RPC grants intentionally unavailable while closed. Never enable flags or grant access without approved exact release package and acceptance.
- Remaining blockers: provision Testing001-only SUPABASE_PUBLIC_KEY, SUPABASE_SERVICE_KEY and R2_CLEANUP_TOKEN securely via provider dashboards (no values in chat/repo; align cleanup token with authorized Testing001 Edge configuration); dedicated QA identities and full authenticated 17-item customer acceptance; real provider Test Mode reconciliation, four pending orders, upgrade/refund/expiry/browser verification; production template/Edge/R2 parity and approved final release, commercial hosting plan and cost eligibility. Existing Vercel Preview is controlled QA only, not a commercial launch. No Production writes, real transactions, customer deletion, database reset or paid upgrade.

---

# BringMyWeb launch acceptance matrix

Status is recorded per environment. A source or fixture test never counts as a
customer acceptance result.

| # | Journey | Testing001 Test Mode | Production Live Mode | Evidence required |
| --- | --- | --- | --- | --- |
| 1 | Signup and Google login | Pending QA account | Pending | Browser recording and Auth log |
| 2 | Template selection and website creation | Pending QA account | Pending | Draft and owner isolation check |
| 3 | Website editing and saving | Pending QA account | Pending | Revision save and reload |
| 4 | 24-hour free trial | Pending QA account | Pending | Server entitlement and public URL |
| 5 | ₹300 plan | Pending QA card | Pending Live payment | Verified payment evidence |
| 6 | ₹700 plan | Pending QA card | Pending Live payment | Verified payment evidence |
| 7 | ₹1,200 plan | Pending QA card | Pending Live payment | Verified payment evidence |
| 8 | Active-entitlement republish | Fixture covered | Pending | Expiry unchanged after republish |
| 9 | One-template restriction | Fixture covered | Pending | Rejection for another template/site |
| 10 | Checkout cancellation and recovery | Fixture covered | Pending Live payment | Same-order recovery, no second order |
| 11 | Duplicate-payment prevention | Fixture covered | Pending Live payment | Concurrent order rejection |
| 12 | Upgrade and proration | Fixture covered | Pending Live payment | Server quote and captured upgrade |
| 13 | Webhook failure and recovery | Fixture covered | Pending Live webhook | Evidence replay and fulfillment |
| 14 | Billing history and refund review | Test Mode RPC installed | Pending Live package | Owner-only masked history/review |
| 15 | Subscription expiry and renewal | Fixture covered | Pending | Scheduled expiry and new entitlement |
| 16 | Customer support | Pending QA account | Pending | Customer ticket and owner isolation |
| 17 | Account deletion and privacy | Fixture covered | Pending | Asset cleanup and retained finance history |

## Current gate

Testing001 has the Test Mode payment/history/refund functions. It does not yet
have the Live SQL RPCs or the independently named Live functions. The Live
functions are intentionally locked to the Production project and Razorpay Live
Mode, so Testing001 cannot be used for a positive Live-charge test.

## Read-only Testing001 boundary check

On 5 December 2026, anonymous execution was denied for both Test Mode payment
history and refund-review RPCs; authenticated execution was granted. The
installed `private.site_publishing_orders` constraints contain the fixed plan,
amount, currency, duration, provider-reference and status checks, but no
`payment_mode` constraint. This confirms that the Live package is not
installed in Testing001 and that no Test Mode payment can be mistaken for an
installed Live entitlement lane.

Before the Production Live rows may start, deploy the separately named Live
functions and install the SHA-pinned Live payment package in the approved
Production procedure. Keep all release flags false until the Test Mode rows
are evidenced with a dedicated QA account.
