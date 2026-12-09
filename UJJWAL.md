## Existing asset adoption isolated validation — 2026-12-08 IST

Commit 6ea55b1a5022c8bdfca5e27b2711cea675758a89 adds one targeted disposable PG17 test runner and workflow for the nonempty-bucket adoption candidate, pinning the original owner/ACL fixture and exact candidate. It checks preservation of the object metadata snapshot, two existing slots counted, retry without duplicate allocation, wrong owner, invalid path, oversized object, disallowed MIME, absent size, per-owner overflow, atomic rollback after injected late failure, existing authorization/owner capacity tests and parallel global last-slot allocation. Run 47939001448 started; do not count pass until completed job logs verified. No actual image transfer, hosted installation, backup or Production changes. Existing owner deferral remains in force. No further unnecessary payment CI. Merchant approval, support contact and policy inputs remain unresolved.

---

## Deferred storage adoption candidate and policy drafts — 2026-12-08 IST

Prepared review-only supabase/proposals/native-site-asset-upload-quota-adoption.sql derived from previously tested empty-bucket proposal blob 6746fd884cb3d16a2361b5af7615faceadc73256. Existing empty-bucket candidate retained unchanged. New variant requires approved maintenance and independently verified quiescence including old signed upload capabilities and privileged writers, locks metadata/project tables, validates path, ownership, image MIME/size and global/per-owner bounds, seeds only private application reservation rows, verifies postconditions before commit. No managed Storage records changed. This variant is untested and not authorized for hosted execution; full disposable SQL tests, hosted Storage API acceptance and backup/restore remain prerequisites. Owner deferred actual storage testing/installation; no CI initiated.

Added docs/production/MERCHANT-POLICY-DRAFTS.md with unpublished pricing/digital delivery, terms, privacy, cancellation/refund and contact copy. Unverified merchant identity, support email, legal and refund/tax decisions explicitly marked as release blockers, not public placeholders. Current Razorpay transaction connector has no merchant onboarding status or webhook configuration action; provider approval cannot be confirmed from it. Official merchant terms and review guidance checked 2026-12-08. No changes to reviewed website, provider account, Production gates or secrets. Prior policy review remains valid.

---

## Existing image reconciliation and merchant policy gap — 2026-12-08 IST

Production private asset metadata read-only inspection: 2/2 canonical paths, exact project-owner matches, valid size and allowed MIME, one owner with two objects; both saved-draft text references matched, no immutable version/published text matches. Text matching is a conservative indicator, not authoritative reachability; preserve both. New read-only supabase/verification/native-storage-adoption-preflight.sql aggregates eligibility, owner count and draft/version matches without exposing IDs or paths; executed exact SQL on Production, result verified. Existing quota candidate still requires empty bucket and MUST NOT be installed unchanged. Proposed safe future adoption: maintenance window and verified no old signed capabilities/in-flight transfers; lock/revalidate metadata and project ownership, atomically seed private reservations for existing canonical paths at full ceiling, then enforce restrictive reservation policy; reject any drift/invalid ownership/capacity; actual hosted API and backup/restore acceptance before approved installation. At observed counts, two reservations would use 6 MiB logical ceiling; 148 platform slots, 10 owner slots remain, not guaranteed available physical capacity. Owner deferred actual upload/installation/backup; no changes or deletion.
 
Inspected current source auth/landing/App for terms/privacy/refund/support links; none found in searched files, no dedicated legal routes in main.jsx, support UI disabled. Added review-only docs/production/MERCHANT-POLICY-FIRST-LAUNCH.md with product facts and owner-input gaps, manual contact approach, no invented contact/refund/tax timeline. Razorpay merchant terms reviewed at https://razorpay.com/terms/. Merchant website under review per owner; no approval or Live keys verified. Production untouched. No CI or deploy initiated.

---

## Concurrent webhook validation GREEN; hosted launch recheck — 2026-12-08 IST

Run 47936550574 (head 6a94d80fcfe0a9fb44f261ccd2f1f0f2825d860b, job 147038622315) completed SUCCESS: six concurrent independent deliveries per base and upgrade lane; exactly one evidence insertion and one fulfillment per lane, six deliveries counted, capture recovery with checkout closed, exact single 90-day entitlement. Full schema replay, 37 fingerprints, 24 grants, 7 exclusions, rollback, bundle stage and Deno typecheck green. This completes the planned isolated concurrent delivery verification, not actual Razorpay delivery. No more repeated CI without a relevant change.

Read-only actual Production recheck on gttcbcmwibafbvkebhhh: original closed preflight 60/60, no failed checks; classifier absent; zero Live base and upgrade orders. NEW storage baseline: private site-studio-assets-private bucket contains 2 objects totaling 84,624 bytes, sizes known, created 2026-12-07 20:51:42–20:51:58 UTC. Earlier empty-bucket assumption is stale. Existing review-only native quota installer expressly rejects any existing object, so do not apply it as-is, delete assets, or weaken the guard. Before any approved quota rollout, reconcile existing object ownership/path and reference state, account/global reservation capacity, signed upload capability and in-flight upload boundary; produce a reviewed atomic adoption plan or other bounded safe storage design and actual hosted API acceptance. Owner deferred storage installation/testing; no mutation undertaken. R2 stays off. Backup deferred, not completed. Merchant approval, Live credentials, monitored support contact/approved policies and actual customer acceptance remain outstanding. Next Production step after prerequisites and explicit approval: install closed classifier, verify 61/61, deploy exact pinned canonical handler while checkout remains closed, verify single provider subscription and hosted source, apply atomic grant package only after prerequisites, separately approve gates and controlled real payment. No secrets, grants, payments, deployed source, objects or provider settings changed. No extra CI/deploy triggered.

---

## Full-schema release validation green; concurrent delivery test — 2026-12-08 IST

Run 47934637736 (head 01c6e563, job 147031932573) completed successfully: 37 hosted fingerprint comparisons; full payment schema replay, trial and upgrade lifecycle; actual unified classifier lifecycle; exact 24 grants, seven excluded, 93 role/signature checks; enabled gate and repeat grant rejection; late-error atomic rollback; five-file deployment bundle staging and Deno typecheck. First delimiter retry failure corrected; no Production write. Commit 6a94d80fcfe0a9fb44f261ccd2f1f0f2825d860b adds six independent concurrent service-role delivery sessions per base and upgrade lane; tests exact one evidence insertion, one fulfillment, six counted deliveries, late provider attachment, closed-checkout capture recovery and one 90-day entitlement. Run 47936550574 in progress; no concurrency success claimed until logs confirm. No Production changes, R2 activation, provider subscriptions, secrets or real payments. Razorpay merchant review pending owner report.

---

## Full-schema webhook release validation checkpoint — 2026-12-08 IST

Run 47934424174 at 6004e501 passed 37/37 hosted fingerprint comparisons, existing trial lifecycle and 30-RPC role checks, existing upgrade integrity and the new full-schema actual base/upgrade classifier lifecycle, including webhook-source capture and replay. Atomic 24-grant package executed after closed preflight and late-error rollback tests; overall run failed in the newly added role assertion due to a malformed SQL dollar delimiter generated by string replacement. First attempted correction 3ac68dac did not correct the delimiter; its run 47934609979 must not be treated as a pass. Corrected named SQL delimiters at 01c6e563765c97519cf1c7c7d2df63818fbe12fa, verified source contains four matching named delimiters. Same workflow now stages the exact five-file pinned deployment bundle and Deno-checks its entrypoint. Check final exact-head run before claiming success. No additional deployment, database writes, permissions, provider settings, real payments or secret changes. Production remains closed. Multi-session full-schema concurrency still pending.

---

## Unified Live full-schema and atomic permission candidate — 2026-12-08 IST

Commit 6004e501e5b86bd1d03595e3e9d18a9a75d3e51d adds offline pinned assembler scripts/assemble-unified-live-grants.py, full-schema isolated runner scripts/test-unified-live-webhook-pg17.py and actual base/upgrade lifecycle classifier fixture. Existing frozen baseline and eleven-module payment package replay are reused; candidate classifier is installed only in disposable PG17. Planned checks: 61/61 closed preflight; exact 24 grants and 93 effective role/signature checks; seven excluded signatures; reject enabled gate and repeated grant release; rollback on injected late error; actual base and upgrade identity, amount, evidence and fulfillment recovery; old upgrade lookup and customer classifier denied. The scoped workflow unified-live-webhook-pg17.yml is not yet verified successful. Offline stage-unified-live-webhook.py pins five exact source files, rewrites only the two reviewed shared imports and emits a SHA256 manifest in a new output directory; it has not been executed or typechecked in this continuation. No Production changes, no provider or secret modifications. Actual concurrent full-schema races, hosted delivery and merchant approval remain pending.

---

## Unified webhook isolated validation passed — 2026-12-08 IST

Focused CI [47933827734](https://github.com/black-jee/bringmyweb-backup/actions/runs/47933827734), job 147029033864, exact code b2094603ba91a039e7f9376edbc9038e48529a35: PostgreSQL 17 classifier/ACL fixture passed, Node 16/16, Deno signed-request 21/21, Deno entrypoint typecheck passed. Initial run 47933688274 failed on private-schema name resolution in test assertion; corrected fixture to check catalog OIDs and actual denied reads, not permissions or classifier. New review-only RELEASE-PLAN.json and closed-after-classifier.sql under supabase/proposals/live-webhook-routing/ pin validated source, retain 12 customer and 12 Edge grants, replace legacy upgrade webhook context with classifier in planned service grants, seven excluded signatures, 31 total. Reviewed all ten repository Live entrypoints; old upgrade webhook alone references retired context. The new 61-check preflight is for post-install closed state only; original 60-check hosted plan unchanged. No full production schema replay/concurrency or actual signed provider delivery yet. No Production writes, secret/subscription changes, payment, deployment, or approval claim. Merchant review pending per owner.

---

## Focused Live webhook validation package — 2026-12-08 IST

Commit 2771476580c562f7746298014ee78c858a1f1a34 adds injectable signed handler used by the review-only entrypoint, 21 signed-request/mock-RPC test cases, a disposable PostgreSQL 17 classifier/ACL test fixture and one targeted workflow .github/workflows/live-webhook-routing.yml. Covers independently generated HMAC, raw body tampering, invalid mode/project/config, missing event ID, malformed/noncaptured/wrong order, size bound, both lanes, duplicate deliveries, unknown/collision retry and evidence/fulfillment errors. SQL fixture uses actual reviewed classifier SQL with minimal ledger schemas; verifies closed install ACL, service-only invocation, direct table denial, customer denial, Live/Test separation, ambiguity and late attachment. It is not full production-schema replay or concurrency/real payment acceptance. Local environment lacked PostgreSQL, Deno and GitHub network resolution; no new test result claimed. Workflow is scoped to candidate files, no full application rebuild; check exact run for success before continuing. No hosted function, database grant, secret, deployment, provider subscription or payment changed.

---

## Canonical Live webhook routing candidate — 2026-12-08 IST

Owner reports Razorpay website review pending (estimated 24 hours). No provider approval or Live credentials confirmed. Read-only Production check: zero base Live orders, zero upgrades, zero cross-ledger matches; classifier absent. Verified actual ledger columns and four hosted evidence/fulfillment result signatures. Candidate commit ce0541c2a9b39f8a3e523b107824fe27cd94a89a adds five review-only files in supabase/proposals/live-webhook-routing/. Single proposed canonical order.paid endpoint uses existing signature helper and base webhook secret, exact persisted provider-order classifier across two ledgers, rejects unknown/ambiguous order routes with retryable response, checks amount/currency, evidence and fulfillment identities for both lanes, retains base account-unavailable recovery and duplicate idempotency. Initial 14-case prototype passed, revised persisted core passed 16/16 isolated mocked JS cases; no Node CI, signed-handler E2E, Deno typecheck or disposable PG17 tests run. Classifier SQL closes all API-role grants; no hosted install. Next: PG17 ACL/classification/replay and concurrency verification, signed handler tests, rebaseline closed preflight/role plan, reviewed service-only grant and exact approved deployment bundle. Do not configure overlapping subscriptions, enable checkout or alter existing secrets. No Production writes, new deployment, payment, paid infrastructure or deliberate CI run. Initial GitHub tree assembly failed because of a wrong response property; corrected and verified candidate saved.

---

## Production Live credential and webhook preflight — 2026-12-08 IST

Read-only continuation at exact repository head `83c4ff9943276112eabd442d6e3e9084bcf49d52`. Render service srv-dc5s4vu1egvs73d3ourg latest deployment dep-dcbhl5e7bikc73dj4nlg is live on 34a10635b48d706ad5735b6b02029067757d3108; autoDeploy=no, autoDeployTrigger=off. Production gttcbcmwibafbvkebhhh is ACTIVE_HEALTHY and accessible through the connected account labeled Testing 001 (select exact project ID, not Testing001 database). Primary connection lists only Dukaan Daar and denies Production reads. Fresh execution of supabase/verification/production-live-closed-preflight.sql against Production returned 60/60 true: all 10 DB release gates closed, 30 RPC ACL/security checks, 11 private financial table checks, five schema checks and no Test orders/evidence. No grants or flags changed.

Ten Live payment functions ACTIVE; seven JWT-protected, three webhook signature-authenticated. All 10 hosted index.ts entrypoints exactly match the pinned branch source. The three reconciliation handlers are already v2 (reconcile-site-live-publishing-order, reconcile-my-site-live-publishing-order, reconcile-site-live-payment-upgrade-order); other seven v1. This supersedes older v1-only snapshots; shared dependency parity not fully rechecked in this continuation.

Actual deployed environment reads require RAZORPAY_MODE=live, RAZORPAY_LIVE_KEY_ID (rzp_live_ prefix), RAZORPAY_LIVE_KEY_SECRET, RAZORPAY_LIVE_WEBHOOK_SECRET, RAZORPAY_LIVE_UPGRADE_WEBHOOK_SECRET; Supabase URL/anon/service-role supplied by runtime. Internal operator reconciliation additionally requires DIMW_LIVE_BILLING_RECONCILIATION_TOKEN; not a customer checkout credential. Customer create handlers also require DIMW_LIVE_CHECKOUT_ENABLED and all five DIMW_BILLING_* approval/release variables true; keep closed. Secret names/values cannot be inventoried by the current Supabase connector; do not infer presence from source. Razorpay connector fetch_all_orders failed internally; merchant status, connected provider mode and existing webhook subscriptions are unverified. Owner should check dashboard names/presence only and configure Live API ID/secret directly, never disclose credentials. Do not overwrite existing working keys blindly or enable checkout.

New webhook configuration blocker: both razorpay-live-order-webhook and razorpay-live-site-publishing-webhook parse order.paid and call the same base evidence and fulfillment RPCs with RAZORPAY_LIVE_WEBHOOK_SECRET. Do not subscribe both. The upgrade webhook parses the same order.paid event and uses RAZORPAY_LIVE_UPGRADE_WEBHOOK_SECRET; unknown upgrade context returns HTTP 503. Since event subscriptions deliver all paid orders of that event type, registering base and upgrade separately without verified lane routing risks wrong-lane retries and provider disablement; base handler also lacks an explicit safe wrong-lane dispatch. Do not create or enable subscriptions yet. Before customer launch, prepare and test one canonical signed order.paid entrypoint with durable exact order-lane classification (or equivalent proven routing), duplicate/replay protection, retry for unresolved real orders, no wrong-lane fulfillment, and correct evidence recovery; obtain separate approval for any needed Edge deployment. Do not acknowledge an unresolved order as harmless. Verify existing provider subscriptions and alert email in dashboard before changes. Source: deployed webhook entrypoints and https://razorpay.com/docs/webhooks/ ; provider retry guidance https://razorpay.com/docs/webhooks/best-practices/.

Owner defers R2, Testing001 actual image upload, Production backup/storage installation, extra frontend deployment, upgrade quote wait, support ticket feature. R2 stays disabled; safe native storage acceptance/backup, remaining authenticated customer journeys, merchant/billing/terms/tax/representative approvals, monitored support contact, reviewed grants and approved release/controlled Live payment remain mandatory as applicable. No customer or payment readiness claim. No Production writes, new CI run, deploy, secret change, new payment or paid infrastructure in this continuation.

---

## Deployed Preview initial-route performance and lazy-load boundary — 2026-12-07

QA revision 860589ebd98ef4dda3020e2f9d476b4e4841bc23; CI [47842193680](https://github.com/black-jee/bringmyweb-backup/actions/runs/47842193680) job 146708471459 success. Ten anonymous route/device checks against exact READY Preview 1100682. Fresh contexts with request interception and service workers blocked: six same-origin JavaScript resources, 113102 encoded/363572 decoded bytes and 13557 encoded CSS bytes on signup/login/reset/protected template entry. Missing public site: 108716 encoded/348069 decoded JS bytes and 3633 encoded CSS bytes. None of ten anonymous routes fetched private workspace, owner dashboard or advanced/professional editor chunks. Observed mobile/desktop elapsed through initial UI/control/layout checks in ms: signup 1156/377, login 748/405, reset 412/301, protected templates 313/346, missing public site 1010/1013. Navigation TTFB 112–151ms. These are one-off unthrottled CI browser samples, not Core Web Vitals, real-device measurements, published customer site performance, or authenticated editor benchmark. External requests blocked by QA policy; no data mutations. Build 1100682 workspace JS 568.77 kB minified/129.21 kB gzip and CSS 521.38 kB/77.51 kB gzip remain candidates for measurement-driven optimization; not an anonymous-entry download. No application changes or redeployment. Testing001 remains ten users with no recent confirmed empty non-owner fixture. Actual authenticated mutation acceptance remains blocked.

---

## Guarded Live customer permission release candidate — 2026-12-07

Review-only assembler scripts/assemble-live-customer-grants.py, implementation 287a2a7480c77f9c668495822f7ac356a6daa651 and fixture correction d63ecac6cf4481d4f84369f2114606a4ac460a1b. Exact role review, customer plan and 60-check closed hosted preflight source pinned. Atomic SQL locks release settings and base order/evidence tables, requires 60/60 closed checks, grants only 12 customer and 12 Edge RPCs, verifies all 90 effective role permissions across 30 signatures, excludes six operator/retired RPCs and does not flip any flag. CI [47841037215](https://github.com/black-jee/bringmyweb-backup/actions/runs/47841037215) job 146704444883 passed isolated PostgreSQL 17 actual invocation, cross-owner denial, raw financial table denial, closed flags, rejection with enabled checkout or existing grants, and atomic rollback after deliberate late failure. Initial run 47840789772 failed at 59/60 because bare PG17 lacked Supabase's extensions schema; corrected only isolated fixture to supply the missing schema with no API CREATE, retained all checks. Hosted HTTP run [47839036688](https://github.com/black-jee/bringmyweb-backup/actions/runs/47839036688) previously passed 14/14, including Production closed history/refund/entitlement denial and private schema rejection. This is not hosted grant approval or deployed function-body parity proof. Before use, verify exact target, reviewed hosted function bodies and deployed handlers, current provider and customer acceptance, and release approval. No grants, credentials, release switches or customer records changed in either hosted project. Testing001 still ten users and zero recently confirmed empty non-owner fixture accounts. Production remains closed.

---

## Complete Production R2 package pins — 2026-12-07

Revision 81782715414c29919c16e08b900bab9bb811f500 validated in CI 47839157880 (job 146697929660) and 47839157974 (job 146697928567), both success. Closed assembly verifies 11 core modules plus four overlays: install guard, budget allocation, closed ACLs, direct Auth deletion guard. Separate --service-release output verifies exact 18-RPC service grant SQL; never included in closed assembly. R2 deletion Edge bundle verifies substituted Production gate against exact reviewed Git blob. Offline tests reject all 16 modified SQL inputs without emitting SQL and one modified deletion-gate input without creating a bundle. Existing fixture PG17 rollback, trial/payment role and storage permission/recovery tests passed; deletion 46/46 runtime tests. SQL and Edge functionality unchanged, no hosted deployment. Concurrent unrelated branch commit 8d9e967 preserved using compare-and-swap branch update; no force push. Latest approved application Preview remains at 1100682.

Release order (review only, not deployment authorization): complete dedicated Testing001 fixture and provider acceptance first; verify commercial hosting and release approvals; compare current Production ledger to reviewed packages, never replay installed migrations; install closed atomic R2 package only after target/backup/dependency verification; provision separate closed Production bucket/Worker and verify credential binding; independently validate the service RPC grant package and R2-aware delete-account bundle, retain customer/legacy operator exclusions; confirm no exposed storage paths before enabling any frontend/Worker/database flags. Live payment role and template release packages are separately gated. Actual Production Live keys supplied securely by owner last, verify actual checkout, then enable approved release. Do not activate any feature before dependencies are satisfied. Testing001 still ten users and zero newly confirmed empty non-owner accounts. Disposable fixture and provider credential handshake remain blockers; no real customer image, checkout or deletion acceptance claimed. Production untouched.

---

## Latest launch acceptance disposition — 2026-12-07

READY Preview: https://bringmyweb-backup-e80w7e67n-black-jee.vercel.app, exact application revision 1100682f9de496ecf5c4c52142382a71ccf61fc7. Full CI 47832540914 passed 1,703 tests; integrated read-only authenticated browser CI 47834307606 passed on 390px/1440px. Latest anonymous browser CI [47836894030](https://github.com/black-jee/bringmyweb-backup/actions/runs/47836894030) job 146690083962 passed ten browser route/device checks, zero failures, and eight hosted recovery permission checks (six RPC HTTP 401/42501 denials, two private-schema HTTP 406 denials). Exact QA source 1980011ed3c67a05dd457f083278245c29082f0b. Signup page, login/password visibility, password-reset page, anonymous template-gallery restriction, missing public website and layout checks passed; no signup, password reset or OAuth submission. No new application deployment or customer data mutation. Read-only payment history and existing sign-in evidence are partial acceptance only, not completion of all 17 journeys. The original historical matrix below is retained.

Outstanding: dedicated disposable Testing001 account (10 total users, zero newly confirmed empty non-owner accounts in four-hour check), provider credential handshake and real R2 lifecycle, actual signup/Google OAuth, create/edit/save/reload, trial/publish, checkout/upgrade/recovery/refund/expiry/deletion and support disposition, Production package installation and release. Razorpay provider reconciliation remains blocked. Vercel team plan could not be verified: both list/get team return no billing or plan field. Official Vercel Hobby documentation and terms restrict Hobby to non-commercial use (https://vercel.com/docs/plans/hobby ; https://vercel.com/legal/terms). Confirm eligible hosting before paid launch; no plan upgrade or hosting change authorized/performed. Production untouched. Do not call the commercial product launch-ready based on green CI.

---

## Final Preview scoped test preparation and hosted release recheck — 2026-12-07

Exact scoped QA revision 5ee838cf30119fa463c563312956ae7f7a218557, CI [47836276720](https://github.com/black-jee/bringmyweb-backup/actions/runs/47836276720), job 146687935827 success. Review-only 22-module temporary QA artifact now pinned to READY Preview https://bringmyweb-backup-e80w7e67n-black-jee.vercel.app, application commit 1100682. Previous Preview origin explicitly denied in both unit and compiled tests; original Worker and deployment untouched. Live database read-only rechecks: Production payment/release 60/60, Production R2 compatibility 13/13, Testing001 R2 activation preflight 42/42; 115/115 combined. Testing001 Test Mode ledger: ten paid orders with provider order/payment IDs and finalized website versions; four created orders with provider order IDs but no payment or finalized versions. Razorpay connector failed internally on provider order lookup; no provider status established, no reconciliation, refund, new order or entitlement changes attempted. Testing001 has ten users and zero newly confirmed empty non-owner accounts in the two-hour check. All safe non-mutating preparation remains separate from real customer acceptance; next prerequisite is newly designated disposable account and secure provider credential handshake/scoped activation. Production untouched, no paid upgrades or secret changes.

---

## Integrated read-only acceptance on the new Preview passed — 2026-12-07

CI [47834307606](https://github.com/black-jee/bringmyweb-backup/actions/runs/47834307606), job 146681194283, passed against the exact new READY Preview deployed at commit 1100682. Actual Testing001 sign-in and gallery passed on mobile 390px and desktop 1440px, four templates and eight full template previews, 24 device-size selections, workspace dashboard, exact ₹300/₹700/₹1200 plan prices and 30/90/180-day durations, billing status/history, profile security, closed support gate, eight authenticated R2 service-only denial checks, no blocked unexpected requests and zero page errors. Read-only scope; no existing project mutation, new signup, new checkout or image upload, publication, cleanup, or account deletion was attempted. Existing QA identity has at least two projects; do not use it for destructive or mutation acceptance. A separate disposable fixture and scoped Worker credential/runtime acceptance remain outstanding. Production untouched.

---

## Full build and exact closed-feature Preview deployment — 2026-12-07

Full CI [47832540914](https://github.com/black-jee/bringmyweb-backup/actions/runs/47832540914), job 146674885069, passed at 1100682f9de496ecf5c4c52142382a71ccf61fc7. 1,703 tests passed: 1,475 application Node tests, 41 R2 Deno + 130 R2 Node tests, and 57 other Deno backend tests. Pinned Testing001 Edge candidate and actual deletion entrypoint type checks passed; Vite build and eight hosted anonymous R2 permission checks passed. Vite emitted a nonfatal >500 kB chunk warning; this does not establish browser performance. Vercel deployment dpl_EJTSqCuaRWMywdHwizwpvkAN4LTP confirmed READY, target null (Preview), exact 1100682 commit, URL https://bringmyweb-backup-e80w7e67n-black-jee.vercel.app. Preview upload flag false, read flag absent/default disabled, Production readiness false, Test payment/trial lane and billing history enabled. Automatic Git integration remains disconnected. No Production deployment or settings changed.

QA-only revision 67203103c4701c325d835e5b61211b11beba2962 replaces exact older Preview origin with new pinned deployment and adds combined read-only scope (four template previews, workspace/billing/profile/support gate, authenticated R2 denial); no application source or deployment changes. Trigger contract 47834307720 passed, integrated browser CI 47834307606 started; do not claim browser acceptance until final result is checked. Existing QA identity still has multiple projects, Testing001 ten users and no recently created confirmed empty non-owner fixture. Do not modify existing QA websites; actual image upload/receipt/save/publication/replacement/cleanup, provider credential handshake, customer mutation acceptance and Production release still pending. The scoped R2 test Worker remains a review-only artifact and its origin pin must be separately updated before any approved deployment to the new Preview. No Live keys or paid upgrades.

---

## Production R2 frontend candidate wired and isolated validation green — 2026-12-07

Exact source e2c835fcdddb7f79968294509fe096edc6fad8ea. Workspace and public app now select exact Preview or Production R2 endpoint via shared release resolver. Production requires VITE_SITE_R2_PRODUCTION_READY=true, Production schema readiness, public entitlement enforcement, private delivery, exact Production project and Worker origin plus normal R2 read flag. Upload requires read. Defaults stay false; no environment changes. Existing Preview pairing preserved. Both direct browser transports reject wrong JWT issuer, non-authenticated role and anonymous sessions before transmitting bearer; client claims are only routing guard, actual Worker Auth verification remains authoritative. Public links contain no credentials. No fallback of R2 references to legacy storage. CI [47831853385](https://github.com/black-jee/bringmyweb-backup/actions/runs/47831853385) job 146672506690 success: 259 runtime tests (7+16+41+25+13+130+27), including six new frontend production/routing test groups and actual build-guard subprocess checks; nine SQL replay stages, both real PostgreSQL concurrent save/quarantine directions, eight hosted Testing001 anonymous permission checks. Full Vite build and authenticated positive image lifecycle not run in this checkpoint. Production Worker endpoint is proposed, not deployed. Testing001 still ten confirmed users and zero recently created empty non-owner users; no disposable test account selected. No hosted modifications, deployments, secret changes, paid upgrades or Live payments. Remaining: separate disposable Auth fixture, approved scoped Worker/provider handshake, actual upload/save/read/publish/replacement/cleanup, full release build and Preview deployment. Production release remains separately authorized.

---

## Production R2 service RPC release candidate verified — 2026-12-07

Exact candidate 4dde4acf37beb818d63c68a6a5ef84b0eb910c06, CI [47830710423](https://github.com/black-jee/bringmyweb-backup/actions/runs/47830710423), job 146668523203 completed success. New review-only 14-service-rpc-release.sql is separate from the atomic closed installation. Requires exact 30-function/six-trigger closed inventory, empty reservations/deletion jobs, Production baseline, empty search paths and closed release flags. Grants precisely 18 used public R2 RPC signatures to service_role; raw sessionless reserve and legacy mark-stored remain denied, private helpers and six private RLS tables remain inaccessible to all API roles including service_role. Seven reviewed static invoker RPCs changed to definer context to avoid direct registry grants. This is scoped RPC permission design, not a dedicated restricted Supabase credential: service_role retains other existing privileges and trusted provider receipts are still an operational dependency. Disposable PG17 tests verified actual session reservation, receipt, owner authorization, metadata, operation and delivery budgets, no unpublished public read, denied raw reservation/legacy receipt/table access, cleanup claims/resume and stale-claim rejection, simulated confirmed DELETE/HEAD and fence receipts, empty manifest, and rejection of repeat grant installation. Prior trial/payment/R2/budget/atomic rollback suites passed. No real storage provider calls or customer data changes. Actual hosted Production read-only verification: 37 migrations, zero R2 tables, both existing delivery budget RPCs service-executable; tested client denials true. No hosted grants or release flags changed. Node20 checkout action deprecation warning is nonfatal. Testing001 still has ten confirmed users, zero recently created confirmed empty non-owner users; no disposable account selected. Authenticated image lifecycle remains blocked on new dedicated fixture and scoped provider deployment. Do not treat CI as full launch readiness.

---

## Scoped temporary R2 QA build — 2026-12-07

Exact commit d8201b0aca8826102803cc7e75ee73c34ca52e36, CI [47829706335](https://github.com/black-jee/bringmyweb-backup/actions/runs/47829706335) job 146665070833 completed success. Six scope unit test groups and two compiled integration test groups passed; 20 original pinned modules + two review-only wrapper modules compiled and hashed, artifact 16064227612, three-day retention. Exact Testing001 Worker host and existing Preview origin, two synthetic asset IDs and one explicit fixture owner/project, verified Auth owner, max 30-minute window, recheck after Auth, existing live-session/project/quota/receipt authorization preserved. Rejects unrelated paths, public reads, recovery, cleanup, foreign origin, malformed or expired scope and wrong owner. No scheduled handler. No deployment or new secret. Original application Worker source untouched. Remaining prerequisites: owner-created separate confirmed non-owner Testing001 identity (current protected QA account has multiple existing websites), fresh unpublished fixture project and tested cleanup plan, provider-side secure credential handshake and authorized scoped Worker deployment. Do not replace the current protected QA credentials unless owner specifically authorizes; use separately protected fixture credentials. No actual image upload, save, publishing, replacement, cleanup, live credential validation or Production modification performed.

---

## Real authenticated Testing001 R2 permission boundary verified — 2026-12-07

Exact source f15059db62110ef2a16b36b700e8240b9ad6f104; CI [47828528231](https://github.com/black-jee/bringmyweb-backup/actions/runs/47828528231), validate-request job 146661008071 and authenticated-gallery job 146661197226 completed success. Earlier transient Playwright response capture failed twice (47827671888, 47827966474). Fixed by capturing the public apikey from the intercepted exact Testing001 Auth request and reading only the persisted access token from the exact Preview origin and exact Testing001 storage key after navigation. No refresh token, raw session, user identity, credentials or traces printed or persisted. Real HTTP 200 Auth login and verified Auth user/non-owner profile on 390px mobile and 1440px desktop. Four service-only R2 read/manifest RPCs explicitly rejected authenticated calls with SQLSTATE 42501 on each device (8/8 total): owner read authorization, asset metadata, public read document, account cleanup manifest. Four-template gallery passed 2/2; zero page errors and unexpected intercepted requests. Separate template parity CI 47828528485 success.

Important scope limit: the configured QA account already owns at least two projects (inventory category only). It is not proven disposable or empty; do not use it for destructive account deletion, trial consumption, project replacement or recovery tests. An explicitly dedicated empty test identity or isolated synthetic test resource is required before mutation acceptance. This is authenticated database API boundary evidence, not a positive Worker key handshake, object upload/read, publishing or cleanup result. Existing Worker remains closed; prior 42/42 hosted preflight and three encrypted secret names are not proof of runtime credential validity. No storage activation, Production modification, new payment or real customer data change. Continue with a short-lived isolated credential handshake and explicitly bounded synthetic image lifecycle; no broad routing or deletion activation just to obtain a passing test.

---

## Production R2 account-deletion candidate verified — 2026-12-07

SQL source 7970ccc9f74ad317414e45c3828fd2710163b8d1, CI [47826410395](https://github.com/black-jee/bringmyweb-backup/actions/runs/47826410395), job 146653782297 completed success. Atomic closed package includes direct Auth before-delete guard with owner/budget advisory locks and pending reservation denial (in addition to durable job guard). Bounded owner-scoped list_site_r2_account_cleanup becomes SECURITY DEFINER with empty search path, all API EXECUTE grants remain revoked at closed installation, no broad table ACL. New fixture proved direct Auth and job removal denied with pending reservation, only matching owner/job manifest returned after temporary service-only grant, unrelated owner unchanged, empty manifest permits Auth removal; test grants/data rolled back. Prior payment/storage/atomic rollback tests passed again. New Auth guard is the sixth trigger; 30 new functions including 29 previously inventoried R2 functions plus the direct Auth guard, all API roles denied. No real Auth deletion or provider cleanup occurred.

Separate review-only six-file R2-aware customer deletion artifact built with pinned base sources, exact Production Supabase target, proposed exact Production Worker host, separate endpoint/token secret names, no Preview fallback, JWT required. Original private-only and Preview packages unchanged. Dedicated manifest checks enforce owner identity, UUID, R2 asset ID, state, duplicates and batch size; worker success plus empty database recheck required before Auth or legacy storage removal; 409 and timeouts preserve durable retry. Post-Auth resume uses same gate. Initial Deno type-check failed on optional test parameters; fixed in 9942d92ec2dc3970cbbd16734da012e1f452134b. CI [47826559158](https://github.com/black-jee/bringmyweb-backup/actions/runs/47826559158), job 146654300321 success: 28 existing Deno tests + 11 Node tests + seven new Deno test groups, 46/46, package build passed. No operator UI or operator Edge deployment included; an approved Production operator recovery mechanism and service-only grants still required. Do not deploy candidate until exact Production Worker credentials, reviewed release grants, compatible schema and authenticated Preview QA are complete; a missing/closed manifest fails closed. Hosted Production unchanged: 37 ledger entries, zero R2 tables, zero new Auth guard. No live secret, deployment, customer data change or paid upgrade.

---

## Separate closed Production R2 Worker build verified — 2026-12-07

Exact source 73802da00bbcc662263500b1370830579c45fb18. Corrected Preview manifest/validator migration list and exact budget SQL pin to match the existing Testing001 42-row preflight; original 20 Worker source modules and Preview config unchanged. New Production-only build script derives its artifact from the same exact Git-pinned source modules, performs strict compile-time adapter/entrypoint transformations, pins backend https://gttcbcmwibafbvkebhhh.supabase.co, rejects legacy/swapped credential types and Preview target leakage, and does not expose runtime environment switching. Proposed names bringmyweb-assets-production (both Worker and private Standard bucket); wrangler.r2-production.toml points to the separately generated artifact and sets all eight flags false, origins empty, workers.dev/preview URLs false, no schedules/routes or plaintext secrets. Names are review candidates, not existing resources. No frontend origin or account deletion change yet. Production backend must use its own dedicated modern publishable/server keys and cleanup token; format checks alone do not prove project binding or runtime credential authorization.

CI [47825554009](https://github.com/black-jee/bringmyweb-backup/actions/runs/47825554009), job 146650846326, completed success: 49/49 existing recovery tests; 20-module Production compile and SHA-256 inventory, 4/4 new Production/Preview boundary test groups (exact Auth/RPC destinations, correct headers, legacy/swapped key rejection, disabled routes and both schedules make no network/storage/credential access); exact Production config and 18 unsafe mutation rejections; Preview compiled 7/7 closed routes and both schedulers closed. Separate artifacts uploaded: r2-closed-worker 16062881202 and r2-production-closed-worker 16062288686 (3-day retention). Release inventory sync 47825554588 success. Full R2 isolated regression [47825554156](https://github.com/black-jee/bringmyweb-backup/actions/runs/47825554156), job 146650847104 completed success: 232/232 runtime tests (7+16+41+25+13+130), all nine SQL replay stages, both actual PostgreSQL concurrent save/quarantine directions, 8/8 hosted Testing001 anonymous HTTP permission checks. Intentional stale-reference rejection in concurrency fixture is expected. No new hosted Cloudflare resources, bucket, Worker, deploy, routing, secrets, database change or paid upgrade. Production Worker artifact is validated but not installed and not customer-ready. Next: Production-specific Edge deletion integration and service-only release grants review, secure exact frontend/Worker origins, positive authenticated Preview upload/save/read/publish/replace/cleanup and runtime handshake, provider billing verification and explicit Production authorization before activation.

---

## Shared Cloudflare R2 budget partition — 2026-12-07

Application ceilings: Preview 1,000,000,000 reserved bytes, 100,000 Class A, 1,000,000 Class B per UTC month; Production 7,000,000,000 bytes, 700,000 A, 7,000,000 B. Combined 8 GB / 800k A / 8m B, leaving 20% margin against the currently documented Standard free allowance of 10 GB-month / 1m A / 10m B (https://developers.cloudflare.com/r2/pricing/). This is a conservative partition, not an account-wide provider billing guarantee: management calls, other clients/buckets, provider storage metadata and permanent markers, provider billing rounding, billing-period differences, Worker usage and other metered services remain outside these app counters. Keep buckets Standard and private, verify actual billing and monitor actual usage before activation; do not infer zero charges. Current Cloudflare account inventory: one Preview bucket, zero stored/uploaded object payload/metadata bytes at readback, subscription billing endpoint still 403. All eight Preview Worker flags false, empty origins, no cron, public/version routing off, v10 unchanged at 100%.

Candidate source f4ff453e5a2012d0686b8e990557d5c4ea8c3942. Initial run 47824715099 failed only in synthetic Preview fixture SQL quoting; corrected without removing checks. CI [47824861092](https://github.com/black-jee/bringmyweb-backup/actions/runs/47824861092), job 146648425523 completed success. Both lanes passed exact storage cap/overrun, Class A and B limit/counter integrity; existing payment, R2 behavioral and atomic closed-install/rollback suites also passed. Preview fixture used actual previous catalog function definitions in a synthetic Preview-shaped DB, not full hosted Preview parity. Production overlay included before final closed ACL revocation in atomic candidate; no Production execution.

Installed exact tested Preview-only SQL blob 392b39a6c3af01212fd46bef4ce7d6b05e3c438b using guarded migration 20261207125513_r2_preview_validated_shared_budget_partition in Testing001 vctyqqzedytovfsayqae. Ledger 148->149, four function cap checks and service-only ACL readback passed, zero reservations/bytes/month counters unchanged; historical counters not reset. Expanded hosted activation preflight 42/42 (previous 37 plus migration and four limit checks). Production ledger remains 37, zero R2 tables. No Worker activation, secrets, customer data writes, Production change, new bucket or paid upgrade. Remaining storage gates: actual provider billing verification, dedicated Production Worker and separate bucket/credentials/origin, deletion recovery integration, and authenticated Preview image lifecycle/credential handshake. Live payment keys still last.

---

## Production R2 atomic closed-install candidate validated — 2026-12-07

Exact source 9dcd0d0070acc7cf33fb663d979043ec1f6e0cbe, CI [47823331453](https://github.com/black-jee/bringmyweb-backup/actions/runs/47823331453), job 146643167521 completed success; actual logs reviewed. New review-only assembler combines the eleven exact Git-pinned R2 modules inside one transaction, with an environment/closed-release/absence/deletion pre-install guard and a final explicit ACL closure. All 29 new functions (20 public, nine private) deny all three API roles (87 checks), six registry tables have RLS and no API-role table/column permissions, and five triggers remain enabled. No broad service-role project SELECT or existing deletion RPC permission change. Two separate disposable network-isolated PostgreSQL 17 replays succeeded, including the prior R2 behavioral and payment regressions. Actual closed service/client calls denied; legacy draft creation and empty-registry deletion job completion remained functional; unregistered R2 references rejected. A malformed existing document intentionally failed the final guard and left zero R2 registry tables; correcting the synthetic document allowed a clean atomic retry. No real data modified. Node 20 checkout deprecation warning remains nonfatal.

Hosted Production read-only preflight rerun 13/13. No hosted installation, credentials, deployment, grants or feature activation. Candidate still blocked pending shared Cloudflare budget allocation, exact Production Worker/bucket/origin and tested account deletion recovery integration, authenticated Preview image lifecycle and explicit approval. SQL candidate is intentionally unusable by API roles until a separately reviewed release package. No claim of complete production readiness.

---

## Production R2 isolated full-baseline replay passed — 2026-12-07

CI [47822623348](https://github.com/black-jee/bringmyweb-backup/actions/runs/47822623348), exact source 7147d6356cc4f9fc227a93ad44ffc7a59f595a60, job 146640742618: completed success; reviewed actual logs. Fresh network-none PostgreSQL 17 container, Unix socket and fixture DB guard, exact Git blob pins. Replayed 20 historical baseline modules, owner bootstrap plus nine payment/publication migrations, atomic 11-module Live payment candidate, then all 11 R2 modules (three Production adaptations and eight previously reviewed sources). Existing trial lifecycle, 30 RPC/90 closed-role/90 intended-role checks, 11 payment RLS tables and Live upgrade integrity passed. New synthetic R2 fixture passed six registry/RLS tables, 20 service RPCs and client-denial/search-path checks, no broad service project SELECT, invalid/expired/revoked sessions, cross-owner denial, oversized/duplicate reservations, terminal receipt and metadata, owner read, unpublished/paused/closed delivery denial, active trial read, referenced-image protection, quarantine reintroduction denial, wrong cleanup claim denial, durable deletion barrier and manifest. Test grants and synthetic data rolled back. No external storage writes, no hosted credentials. CI checkout action emitted Node 20 deprecation warning (runner used Node 24); no failures. No claim of full Production equivalence: Auth/Storage are fixture stubs and no actual provider, browser, expiry race or production R2 paid-image lifecycle tested.

Read-only Production rerun after CI: 13/13 expected closed baseline checks, 37 migrations, zero private R2 tables, all three asset release settings false. No hosted mutations. SQL replay is validated, but not a closed-install package: service grants, shared account-wide Cloudflare quota, separate Production Worker/bucket/origin and Edge deletion integration remain launch blockers. Keep Preview and Production separate; do not run these proposals on hosted resources.

---

## Testing001 migration gaps installed — 2026-12-07

- Isolated PostgreSQL 17 validation CI 47818232473 green. Exact historical SQL for active owner guard and bounded retention cleanup was applied only to Testing001 after validating prerequisites and current schema. New hosted versions 20261207121732 testing001_validated_active_platform_owner_guard and 20261207121743 testing001_validated_form_retention_purge_rpc. Both source bodies match exact Git blob SHA-1 calculated over stored migration SQL. Hosted ledger now 148. No purge invocation, cron setup, customer deletion or data mutation. Form rows and deletion jobs stayed zero. Verified active guard, unchanged owner ACL, service-only purge ACL and pinned empty search_path. R2 preflight still 37/37.
- Read-only SQL-body audit: 40 of 55 exact-version files and 62 of 70 same-name/different-version files are byte-identical to hosted single stored SQL statement. Two additional files exactly match the newly installed versions. Thus 104/139 exact body matches to the selected Testing001 ledger records; 23 version/name matches are not byte-identical and require provenance/supersession review. Remaining 12 filenames classified in docs/HOSTED-MIGRATION-RECONCILIATION-20261207.md. This is a historical ledger comparison, not a current schema equivalence claim.
- Production ledger 37 unchanged. Nine payment/publication migrations exactly match repository blob hashes. 28 other entries do not match a single raw SQL file in migrations/ or production-baseline/ under this comparison (includes rendered baseline and assembled atomic package; not evidence they were unapplied or unsafe). Do not replay them. Production template registrations, R2 package and approved activation still outstanding.

---

## Preview billing-history configuration — 2026-12-07

- Authenticated run 47814323698 passed mobile gallery and My Sites dashboard but timed out at billing history. Actual Testing001 edge log aggregate for that test window confirmed billing status and detail requests occurred once each and payment history was not requested. The old Preview lacked VITE_SITE_BILLING_HISTORY_ENABLED.
- Reviewed hosted get_my_site_publishing_payment_history: STABLE, SECURITY DEFINER, empty search_path, authenticated-only customer access, auth.uid ownership filtering, bounded results and masked references. Vercel rejected branch-specific env creation because Git is deliberately disconnected; configured the non-secret true flag for Preview only, verified R2 upload remains false and Production Test payment lane false. No Production settings changed.
- Explicit Vercel Preview dpl_8vvUhz91ZQTscA4Dx3UbxASRPFXj, source d473ee6ca2b0a98b853455b6c6781971d00a7987, target null, READY at https://bringmyweb-backup-2doqiccl8-black-jee.vercel.app. Updated exact QA origin pin; workspace/billing/profile retest pending. No relaxation of read-only network policy; no customer mutations, payment operations or Live activation.

---

## Full template preview acceptance — 2026-12-07

- Hosted authenticated CI 47813839696 green: all 8/8 full template preview interactions across 390px mobile and 1440px desktop; 24/24 device control selections; exact route identity; return navigation; zero JavaScript errors and zero unauthorized requests. CI 47813839728 trigger contract and 47813839884 isolated Production template parity also passed. No website writes.
- New explicit read-only workspace scope checks customer dashboard, billing RPC/plan details/payment history HTTP success, three frozen paid prices and durations, 24-hour trial display, mobile drawer, profile controls, support history or closed release gate. No checkout, update, upload, deletion or payment mutation permitted.
- R2 runtime credentials, actual uploads, full customer lifecycle and payment reconciliation remain pending. Production remains closed.

---

## Authenticated Preview gallery verified — 2026-12-07

- Actual customer account sign-in on the pinned Testing001 Preview succeeded (HTTP 200) on 390px mobile and 1440px desktop. Four exact launch template IDs, both action controls per card, no horizontal overflow, zero unauthorized network requests and zero JavaScript errors. CI 47813231446 completed success, 2/2 browser checks. Trigger contract 47813231625 green.
- Earlier failures were caused by the QA runner using an incorrect gallery route and Playwright 1.58.2 accessing navigator.serviceWorker in opaque sandboxed frames. Correct return route /studio?page=templates and pin Playwright 1.64.1. Regression verifies sandbox allow-scripts without same-origin, service workers blocked, and real page errors detected by negative control. No application security weakened.
- Existing owner-approved Testing001 email/password account only for non-destructive testing. No website, payment, account deletion, upload, or publishing mutations. Next explicit read-only scope exercises all four full previews and device controls; full lifecycle and actual R2 credential runtime verification remain pending.
- Temporary Testing001 credential probe Edge endpoint was closed with JWT-required unconditional 404 version 2 after connector blocked Worker probe staging. No activation or Production changes. Do not imply runtime handshake passed.

---

## Owner credential configuration verified — 2026-12-07

- Active Cloudflare Worker v10 bedb21af-3423-4a46-88d9-8cab532d6861 at 100%, all three required binding names verified as secret_text: SUPABASE_PUBLIC_KEY, SUPABASE_SERVICE_KEY, R2_CLEANUP_TOKEN. No secret values displayed or retrieved. Owner previously corrected plaintext service key configuration in v8, then v9 verified encrypted replacement; revocation of the prior key cannot be independently verified through available connector.
- Actual active Worker content read back through content/v2: 20/20 exact module SHA-256 matches to validated CI job 146551199096; no module additions or drift after owner configuration. Correct private Preview R2 bucket, eight feature flags false, empty allowed origins, workers.dev and version preview routing disabled, zero cron schedules.
- Testing001 hosted R2 SQL preflight rerun: 37/37 passed. Owner reports both Edge secrets set (R2_CLEANUP_TOKEN and R2_CLEANUP_ENDPOINT), but available Supabase tools cannot list secret metadata or independently confirm matching values. Runtime key authorization and token equality still need controlled positive checks. Do not treat secret binding names as proof of functioning credentials.
- Next: controlled Preview-only runtime credential and cleanup handshake verification; dedicated synthetic QA account and authenticated upload/save/read/publish/replacement/cleanup acceptance before opening customer access. No Production activation, paid upgrade or Live key requirement.

---

## R2 staged credential checkpoint — 2026-12-07

- Source f685a89d9c3f1e973db0c40e8ee1485335bef7d8 supports modern Supabase secret keys in apikey without a bearer JWT; customer authentication still uses the public key plus actual user JWT. CI 47796423446, 47796423543 and 47796423482 passed, including 49 Worker recovery tests, seven compiled closed-route checks and full isolated R2 validation.
- Cloudflare staged v6 900f1702-24ec-478d-b3c4-e3735dddc96b with no credentials. Staged v7 cae9cc28-078b-4fae-8875-3581ace7a31a now includes the enabled modern Testing001 publishable key as SUPABASE_PUBLIC_KEY (encrypted secret binding). The exact 20 CI-built module SHA-256 values were verified again before version upload. Verified v7 binding names only, eight feature flags false, allowed origins empty, correct private Preview R2 bucket. Active traffic remains v1 2561245b-d0cf-4876-b260-12c3b1d01050 at 100%; public routing and preview URLs disabled. No activation.
- Remaining storage bindings: SUPABASE_SERVICE_KEY (dedicated Testing001 server secret) and R2_CLEANUP_TOKEN (matching 32-byte random hex token in Worker and Testing001 Edge secret store). The active v1 has no new secret binding. Preserve the v7 source and existing public binding when preparing the next inactive version; do not deploy or enable routes merely to configure secrets. Verify matching Edge R2_CLEANUP_ENDPOINT separately. Never put server credentials or QA passwords in chat or Git.
- QA trigger contract CI 47794903409 passed 6/6, but authenticated gallery execution still requires a dedicated confirmed non-owner account and protected GitHub environment secrets. Razorpay targeted order-payments lookup remains unavailable. No real payments, customer data mutations, Production changes or paid upgrades. Live keys remain last.

---

## Release inventory synchronization — 2026-12-07

- Source commit 4670a7902e6bf257e92ccac197bb975ee7bfd7a5 synchronizes the reviewed Testing001 Edge manifest to the six actually deployed functions: create base v17, create upgrade v3, delete-account v22, manage-user-accounts v20, reconcile base v14 and reconcile upgrade v3. All six ACTIVE, JWT required, 29/29 deployed file occurrences exactly match repository sources. The manifest is a review-only subset, not a complete inventory of all deployed Edge functions.
- Both reconciliation functions and the bounded Test transport are now included in the offline dependency checker. No hosted code was changed. The R2 candidate now explicitly requires all six hosted migration versions, including durable retry and stored-orphan protection, and the offline checker rejects missing migration pins or drift from the hosted SQL preflight. Existing 20 Worker source pins and closed configuration are unchanged.
- Actual read-only Testing001 R2 preflight rerun: 37/37 passed. CI snapshot: R2 isolated validation 47793693269 in_progress; Release inventory sync (offline) 47793693326 success; R2 closed Worker build 47793693103 success. No Worker deployment, routing or flags changed.
- Remaining hard blockers are not resolved by inventory sync: secure R2 binding setup, dedicated non-owner QA identity and authenticated acceptance, Razorpay provider verification, and explicit Production approval. No secrets exposed, no data modifications, no paid upgrades, no Vercel redeployment.

---

## Closed Production Live customer launch permission checkpoint — 2026-12-07

- New read-only supabase/verification/production-live-closed-preflight.sql was executed against exact Production project gttcbcmwibafbvkebhhh: 60/60 passed (30 exact RPC security/closed ACL checks, 11 private payment table RLS/table/column checks, five schema CREATE privilege checks, ten disabled flags, two exact inventory checks, two no-Test-mode checks). No mutations. All 30 actual hosted SECURITY DEFINER functions use pg_catalog,public,private,auth,extensions; fixture uses empty search_path. The five schemas deny CREATE to all three API roles, but this does not establish complete SQL body equivalence or replace pre-activation search-path review.
- CUSTOMER-LAUNCH-ROLE-PLAN.json separates 12 reviewed customer RPCs and 12 service-only RPCs from six excluded operator/retired RPCs. This is a review-only plan, not an executable grant package. Owner-only refund operations stay closed for customer-only first launch; customer refund-review requests still require the intended customer grants and a manual review process.
- Commit 5956c09aa88d07b7e7d8d01087e76ba3093ce502 adds repeatable preflight and CI contract. First CI 47792754407 failed on two new test assertion errors (29 literal call occurrences, ACL string token interpreted as SQL command); corrected by d1196fdca9dcfd2b97cd7f45b5dc1bd4b75b8854 without changing preflight or permissions. Final CI 47792877600 green, 3/3 contract tests covering all 29 direct call sites and three dynamic base checkout helper RPC names, role plan, read-only SQL contract.
- Still required: secure R2 credentials and actual synthetic customer upload/acceptance, dedicated QA identity, Razorpay provider evidence, approved merchant/legal prerequisites, actual Production target-specific grants/deployment approval and final integrated Preview. No Production writes, grants, release switches or financial operations performed. No application frontend change or unnecessary Vercel redeploy.

---

## Production Live reconciliation release candidate — 2026-12-07

- Read-only Production verification: ten expected Live payment Edge functions are ACTIVE v1; seven JWT-protected handlers and three signature-authenticated webhook handlers have expected verify_jwt settings. All 10 entrypoint files and 33 shared file occurrences matched the prior repository checkpoint b6eb3422690fc6e92cb1b1d4f349edb68b4c6140 exactly (43/43). All ten release flags remain false: checkout, upgrade, trial, refund operator, public asset enforcement, private asset delivery, preview publishing, enquiries, forms, reviews. All 30 reviewed payment/trial RPC signatures remain closed to anon, authenticated and service_role. Do not grant or enable them yet.
- New candidate commit 6ae3e4055bb9501d2440a3092891625ca0395e26 hardens three Live reconciliation handlers without touching the deployed Test lane. Bounded streamed provider responses (250000 bytes), exact provider URL/GET paths and Live key prefix, known provider order identity, duplicate capture review, fully-paid amount and valid capture date checks. Internal base recovery no longer describes attempted/uncertain payments as unpaid. Updated exact SHA-256 pins and new helper pin in FUNCTIONS.md; historical SQL package unchanged.
- Isolated CI 47790995986 passed Node regression/package contracts and all three Deno type checks. No Live provider request, no Production changes or activation. Three hosted Live v1 reconciliation functions now intentionally differ from the newly validated candidate; must explicitly approve and deploy the new candidate before opening checkout. All other reviewed hosted Live source remains matched to prior checkpoint. No need for a Vercel redeploy: frontend source unchanged.
- Remaining launch gates: dedicated authenticated QA, R2 secure configuration and actual upload tests, pending Test provider order verification, Production-specific approved integration and final Preview acceptance. Keep Live credentials and release switches closed.

---

## Testing001 payment reconciliation deployment — 2026-12-07

- Previously validated source at da4109be0968221f35f1f8fcaa67739e4a5524d1 (CI 47789377373, 43/43 tests and both Deno checks) deployed to Testing001 vctyqqzedytovfsayqae only. Prior deployed entrypoints and unchanged shared files matched the previous reviewed source before replacement.
- reconcile-site-test-payment-order v13 -> v14; reconcile-site-test-payment-upgrade-order v2 -> v3. Both ACTIVE, verify_jwt true. Fetched hosted source after deployment; exact 8/8 file content matches including new bounded read-only transport, correct dependency inventories.
- Commit 87ba356e99218ed03907a08aab64688c5e0e3ef5 extends existing hosted gateway smoke. CI 47790105690 green: 8/8 missing/invalid bearer checks HTTP401, covering both reconciliation functions and both account management/deletion functions. No valid customer token or actionable request body sent.
- Actual payment ledger aggregate remains 10 paid (all 10 have payment IDs and finalized versions), 4 created (no payment IDs or finalized versions). No provider order status verified, no real reconciliation or entitlement mutation. No Production changes or paid upgrade. Preview application source unchanged, so no new Vercel deployment needed.
- Remaining gates: secure R2 credential provisioning, dedicated QA account and authenticated acceptance, four pending orders' provider verification, approved Production integration and final integrated Preview. Do not mark commercial launch ready.

---

## Test payment reconciliation transport hardening — 2026-12-07

- Source commit a24040ff50d361373cd85949853fc6d132808e89: both Test Mode reconciliation endpoints now reject wrong Supabase project and use a shared read-only provider transport with a 250000-byte response limit, exact Razorpay URL and query validation, Test key checks, timeout and redirect denial. Upgrade reconciliation additionally rejects inconsistent known provider order ID, invalid fully-paid amounts, duplicate captured payments and invalid capture dates. No shared Live provider transport changes.
- First CI 47789250117: 43/43 Node tests passed; Deno check failed resolving upstream type dependency. Commit 2d06a49c91035946d4d1a353301afe5a77f24185 enables the existing project convention --node-modules-dir=auto without suppressing checks. Retry CI 47789377373 status at documentation: completed, conclusion success. No hosted deployment performed; exact source and type validation plus deployed Testing001 verification remain required before release.
- No payment, entitlement, Production or customer data mutations; no real Razorpay reconciliation. Four pending orders remain unresolved. Credential configuration and authenticated acceptance remain hard blockers. Existing Preview unchanged.

---

## Single-job operator recovery checkpoint — 2026-12-07

- Prepared a manual Testing001-only recovery utility (scripts/recover-existing-deletion.ts and scripts/recover-existing-deletion-cli.ts); no new public endpoint, no owner dashboard, no scheduled operation. Exact project, exact UUID confirmation and mandatory R2 gate; no Auth administration exposed to recovery core. SQL must prove Auth absence and an existing durable deletion job. R2 recheck, Storage removal receipt and job completion remain mandatory.
- Commits 097dfc15d94a69ccd3b7de0d9ac98701bf399dd9 and ad49d4208d361c84309b4f41eadba9ab72678418. CI 47788461759 and 47788615715 green; final seven isolated tests and entry-point typecheck passed. No secret-bearing execution or real customer deletion. Production deliberately rejected by utility; a future Production-specific version needs explicit approval, compatible R2 boundary and hosted acceptance.
- Actual read-only deletion-job inventory: Testing001 0, Production 0, including Auth-present and Auth-absent categories. No recovery job to execute.
- Read-only Testing001 payment inventory: 10 paid/verified orders, 10 processed webhooks and attached finalized versions; four created/pending orders with provider order IDs, no local payment IDs, no webhook or finalized version. Targeted Razorpay fetch_order failed internally; provider status and mode remain unverified. No order cancellation, replacement, refund or entitlement mutation. Never infer non-payment from absent local evidence.
- Remaining hard blockers unchanged: dedicated QA identity and protected credentials, R2 secret configuration/activation, actual provider verification, authenticated acceptance, Production release approval. No new deployment because no customer application source changed.

---

## Customer-only Production deletion release candidate — 2026-12-07

- Commit d8fb16f967d5fefd3725cff87a6ddc3d829f3dda prepares a six-file pinned, JWT-required `delete-account` Edge candidate at supabase/production-packages/customer-deletion-v1/CANDIDATE.json. Production-only, private Supabase storage only. No Edge deployment, no customer deletion, no database writes.
- Actual read-only Production preflight (supabase/verification/production-customer-deletion-preflight.sql): 11/11 passed; five exact service-only RPC signatures/return types, private deletion job ACL/RLS, owner/unresolved-payment protection, private bucket and absence of legacy objects/R2 registry/session-upload RPC. The R2 gate intentionally applies only to Testing001; Production must gain an independently validated R2 deletion barrier before any R2 activation.
- CI 47787589415 green: six pins and six drift rejection controls, 28/28 Deno deletion/sign-in tests, 11/11 Node CORS/R2-deletion-gate tests. Three new Production-specific mocked tests verify private-only deletion, storage failure preserving Auth, and post-Auth recovery using only private manifests. This is not hosted customer acceptance.
- Legacy manage-user-accounts is excluded from first launch because it has owner dashboard and organizers dependencies absent in Production. Its two missing privileged recovery RPCs are not dependencies of the customer self-deletion endpoint. Do not deploy the legacy management function or restore owner dashboard.
- Existing blocker: dedicated QA credentials, secure R2 bindings, real provider verification, and explicit Production approval. No paid changes. Customer deletion deployment requires compatible storage mode and safe operator recovery, then dedicated QA acceptance. Existing Preview unchanged.

---

## Verified R2 credential preflight — 2026-12-07

- Commit b8a98c37cfee3f86d03621a3fb9b2fe6dfdb81bf adds reusable read-only SQL; actual hosted Testing001 results 37/37 passed (22 exact RPC/ACL, 6 RLS/table and column privilege, 6 migration and 3 trigger checks).
- Current Cloudflare v5 inactive, original v1 100%, no secret bindings or schedules, no workers.dev or version-preview routing. No activation attempted.
- Actual deployed Testing001 delete-account and manage-user-accounts sources both verified to use R2_CLEANUP_ENDPOINT and R2_CLEANUP_TOKEN through createR2DeletionGate. Required endpoint is https://bringmyweb-assets-preview.blackjee-learn.workers.dev (no path/query). Token must match Worker secret, never committed or logged.
- Testing001 has 10 confirmed identities (9 Google, 1 email); no dedicated QA identity established. Connector cannot create supported Auth admin users or provision Supabase Edge secrets. Keep existing accounts unchanged. No secret retrieval, no Production write, no customer data mutation, no paid upgrade. Latest Preview unchanged.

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

## Scheduled R2 recovery closed candidate staged — 2026-12-07

- Source 1bb54c22e54bedfe0bbeb0dc5acd34de04c05f68, manifest c91f600fedb706542d5a4b192a456f52bdc5db1e. Actual CI https://github.com/black-jee/bringmyweb-backup/actions/runs/47775804055 passed 36/36 recovery tests, 19-module compilation, 7/7 closed HTTP cases and one compiled scheduler smoke. Integrated CI https://github.com/black-jee/bringmyweb-backup/actions/runs/47775804141 passed all stages including seven PG17 stages and hosted anonymous permission checks. New scheduler uses three exact opt-in flags; default no backend access. Failed row no longer blocks later items in same batch; persistent oldest-eight starvation still requires DB retry design.
- All 19 compiled transport SHA-256 digests checked during Cloudflare upload. Accepted inactive version 4 bf1101b5-f3e4-484b-aca8-2274b1f441de; startup 1 ms, fetch and scheduled handlers. Readback confirmed Preview bucket only, all seven flags false, no secret bindings, empty origins, original v1 2561245b-d0cf-4876-b260-12c3b1d01050 at 100%, workers.dev and version URLs disabled. No Cron created or activated. No customer asset read/delete or Production change.
- Testing001 live catalog: authenticated has no table INSERT/UPDATE/DELETE on projects, drafts' immutable versions, publications or privacy snapshots (four tables checked); both anon and authenticated have zero writable columns on those four tables. Publication billing trigger verifies owner/project/version on inserts and active publishes; immutable publication identity on update. Privacy snapshot trigger derives owner/project/version from version and matches draft privacy configuration. These defenses reduce cross-owner risk; additional RPC adversarial tests remain needed.
- Stored orphan cleanup inspection: actual save_site_draft_internal accepts any JSON object and updates document under account write mutex; publish_site_version_internal copies draft to version with account/project locks. There is no proven R2 reference reintroduction guard in the inspected save path. Quota cleanup is currently restricted to account deletion. Do NOT enable active stored orphan deletion based on age or a single reference scan: a later save could reintroduce a retired/quarantined key. Next design must serialize claim with every document writer, protect all retained draft/version references (including embedded treeJson strings), reject newly saved references to absent/quarantined/retired assets, retain durable claim through provider deletion/HEAD and prove concurrency with fixtures. Until then only abandoned reservations have a recovery candidate; customer stored images remain protected from new cleanup paths.
- Still blocked: credential provisioning, authenticated QA and Test Mode checkout, Production connector access/parity, commercial plan confirmation, final Preview and release authorization. No paid upgrade, Production mutation or real payment.

---

## Launch continuation: validated scheduler proposal and remaining gates — 2026-12-07

- Actual commit 72a9f5667429a32e2b4493605f1bd642077d372e adds the bounded closed recovery scheduler proposal and 12 local tests (12/12). Both focused CI runs succeeded: closed Worker build https://github.com/black-jee/bringmyweb-backup/actions/runs/47774858707 and R2 isolated validation https://github.com/black-jee/bringmyweb-backup/actions/runs/47774858856 (all seven PG17 stages and hosted anonymous boundary). Scheduler remains separate from the Worker and no Cron is enabled. The deployed closed candidate stays version 3, e7b9bb8d-818c-4585-9d7e-4dcd7610fce7, pinned to c88f698.
- Live Testing001 catalog: 33 private tables, zero without RLS, zero with direct anon/authenticated SELECT/INSERT/UPDATE/DELETE grants. Three recovery RPCs service-role-only with empty search_path. Security advisor returns 26 INFO (RLS with no policies), 3 anon SECURITY DEFINER WARN, 28 authenticated SECURITY DEFINER WARN and 1 leaked-password-protection WARN. Do not mechanically grant policies or revoke legitimate RPCs. https://supabase.com/docs/guides/database/database-linter?lint=0028_anon_security_definer_function_executable and https://supabase.com/docs/guides/database/database-linter?lint=0029_authenticated_security_definer_function_executable ; password remediation https://supabase.com/docs/guides/auth/password-security#password-strength-and-leaked-password-protection.
- Inspected live definitions of the three anon RPCs. Availability returns only an availability status, entitlement RPC joins matching project/publication/version owners; preview published-site RPC joins project and version IDs and checks entitlement but lacks explicit owner equality for publication/version/privacy snapshot joins. Existing Testing001 rows show zero publication/version or privacy owner/project mismatches; separate FKs do not themselves guarantee composite ownership. Review existing trigger and write-path authorization and add adversarial cross-owner isolated tests before any change; no exploit or leak established. No hosted SQL modifications made in this checkpoint.
- Production Supabase connector's Primary account currently lists only Dukaan Daar, not gttcbcmwibafbvkebhhh; both production read SQL and migration listing denied. Restore access to the exact Production project before parity audit. Razorpay connector read failed internally; reconnect/verify Test Mode separately. No transaction or refund attempted.
- Vercel team API does not return plan in available team data; Hobby is noncommercial. Confirm current plan in dashboard before launch or select a compliant no-cost alternative, not an unauthorized upgrade. Current Preview READY at https://bringmyweb-backup-zejv7yse1-black-jee.vercel.app (34db3d4), anonymous browser smoke previously 10/10, authenticated acceptance still unproven. Comparison to latest implementation head shows no frontend src change since Preview, only R2 proposal/runtime, CI, checks and docs; this is not a substitute for final acceptance. No new Vercel deployment.
- Keep all release gates closed. Next safe work: secure credential provisioning via dashboard only (do not paste values into chat), disposable QA identities in Testing001, scheduler integration and anti-starvation retry validation, stored-orphan cleanup with reference protection and concurrency tests, authenticated 17-item acceptance, full final Preview validation, Production parity and exact rollback package. No paid upgrade, no Production writes or activation.

---

## Verified Preview and R2 final closed-lane checkpoint — 2026-12-07

- Expanded isolated validation 47755141748 succeeded on 55d9ce825819c74e48a7a2f735925e59f15093f3: actual logs 225/225 runtime tests (7 provider harness Node + 11 Worker mock + 39 Deno + 25 account deletion + 13 adapter + 130 focused), 14/14 closed-config checks, 7/7 candidate inventory/rejection checks, six PostgreSQL17 stages, 8/8 hosted HTTP permission checks (seven service-only RPCs all HTTP401/42501, private schema HTTP406/PGRST106). No failed or skipped release checks in this isolated job.
- Actual R2 proof result 6/6, schedule removed, absolute expiry verified before deleting exactly 8 synthetic objects; final prefix empty. Deleted ONLY separate temporary bringmyweb-r2-provider-proof Worker, verified absent; original bringmyweb-assets-preview and blackjee Workers remain. No real asset/marker deletion.
- Final Testing001 catalog read: zero R2 reservations, permanent fences, deletion jobs. Fence SQL installed at 20261207051523, core RPC SQL at 20261207042854, deletion Edge v22 and management v20 remain verified. Hosted app Worker remains closed and not the new full candidate.
- Preview https://bringmyweb-backup-zejv7yse1-black-jee.vercel.app READY, verified 34db3d4 application code; full Site Studio 1455/1455, browser smoke 10/10 (47754742401), Edge unauthorized HTTP 4/4 (47751462974), isolated suite above. Production latest Vercel deployment still dpl_DYUdGTCrxLUB7tfqZZEZrnhJYHSi on f2d7bc050a08736d01a492bc710490f4ab9aae1a. No Production writes, no auto deploy link, no paid plan changes.
- RELEASE STATUS: Preview available for QA on legacy private Supabase assets. Not public-production-ready and R2 is NOT customer-active. Remaining blockers: approved secure credential installation (Supabase connector lacks secret write/auth admin action; do not transmit tokens in chat or source), deployment of verified full Worker and end-to-end authenticated asset lifecycle including active-account uncertain PUT/orphan cleanup, dedicated QA identity and the 17-item authenticated/customer acceptance matrix including Test Mode payment/upgrade/cancel/refund/expiry; production schema/template/Edge parity, commercial hosting eligibility, legal/retention and Live payment checks. Do not count anonymous browser smoke as customer acceptance. Production stays closed.


---

## Verified Preview, real provider recovery and Testing001 fence schema — 2026-12-07

- Vercel Preview READY: https://bringmyweb-backup-zejv7yse1-black-jee.vercel.app, dpl_5NNnrcKu6nArMWr8MNA5QPzEzQzc, commit 34db3d4, Testing001 only; actual build succeeded. R2 uploads/read disabled, legacy private Supabase storage remains default. Production alias not changed.
- Browser workflow 47754742401 succeeded: 10/10 real Chromium anonymous cases, 390x844 and 1440x900, signup/login/forgot-password/unauthenticated studio/templates/unknown publication. Password toggles, layout, page errors and prohibited writes checked. No signup submission, real identity, checkout, editor or authenticated acceptance performed.
- Real R2 concurrency proof 6/6 passed, status 200, all outcomes true; actual zero-byte metadata confirmed. Temporary schedule removed at 05:13:01 UTC; retain synthetic lock until 05:18 UTC expiry, then clean exact known test keys. No public endpoint enabled.
- Technical retention assessment for closed Testing001 schema: fence proposal stores only project/asset identifiers, random claim and confirmed boolean, no owner id or image contents; 10,000 permanent-marker cap includes pending claims. Live R2 lifecycle has only incomplete multipart-abort policy (no object expiration). Markers cannot be removed or expired while delayed writes remain possible. Existing operation budgets remain in force. No legal compliance determination, no account-wide billing guarantee, no real marker creation approved; public launch requires documented retention policy and budget review. Actual Testing001 preflight zero reservations/retired keys/deletion jobs. Installed exact previously PG17-validated proposal d90aad5438f86bd272cb9bf3e08b3d414f5f296c with transaction-level ACL assertions as migration 20261207051523_r2_preview_validated_uncertain_put_fence. Hosted registry count zero, both new RPCs service-role only with empty search_path; nonexistent claim/finalizer denied under service_role in rollback smoke. No customer data changed.
- Added two new anonymous fence-RPC HTTP denial checks to existing script and integrated it in isolated validation, alongside previously added private provider and closed-candidate tests. New focused CI initiated; no result claim before observed. 
- Remaining: secret configuration (connector exposes no Supabase secret-management action or authenticated QA account creation), actual application Worker bundle deployment/verification, authenticated browser acceptance, R2 active-account/orphan lifecycle work, retention and commercial hosting release decision, Production parity/Live checkout. R2 activation remains blocked. No Production change or paid upgrade.


---

## Real provider concurrency proof passed; browser runner compatibility fix — 2026-12-07

- Actual Cloudflare receipt (retrieved at 05:12:38 UTC) status 200, code proof_passed, scheduledTime 1796620252000; all six results true: singleConditionalWinner, markerFirst, writeFirst, race1, race2, race3. Independent R2 listing confirmed eight exact synthetic objects: once and duplicate size 3; marker-first, write-first and race-1/2/3 size 0, application/octet-stream, custom r2FenceClaim=synthetic-proof; result.json size 185. This verifies provider conditional-create and marker races in the tested cases, not full hosted application behavior.
- At 05:13:01 UTC removed the temporary Worker schedule and read back schedules=[]; workers.dev and preview URLs disabled. Retain synthetic lock and receipt until absolute expiry 05:18 UTC; clean only known synthetic test objects after expiry, verify no in-flight work. Do not delete actual permanent fences. Application Worker still closed.
- Preview dpl_5NNnrcKu6nArMWr8MNA5QPzEzQzc READY, exact 34db3d4; Vercel build logs confirm preview env validation and Vite build success. First browser workflow 47754556064 failed before browser execution because ubuntu-latest resolves Ubuntu 26.04 and Playwright 1.58.2 does not support Chromium on it. Pin runner to ubuntu-24.04, preserving test expectations. New run pending, no browser pass claimed.
- No Production changes, new paid service or R2 feature activation. Retention/credential design, actual authenticated acceptance and permanent fence SQL remain separately gated.


---

## Verified latest Preview deployment and browser acceptance candidate — 2026-12-07

- User requested completion of remaining Preview scope. Confirmed exact application code unchanged from full green ef81365 (only docs, proof harness, validation workflows and closed Worker configuration changed). Vercel project bringmyweb-backup, Testing001 URL and public publishable key verified in Preview env without printing values; test payment/trial/private asset gates true, Production schema and R2 upload false, R2 read absent. No Git integration/auto-deploy enabled.
- Created one explicit Preview deployment of 34db3d44f9373a2c60f6d98108b74d9731efd5fd, dpl_5NNnrcKu6nArMWr8MNA5QPzEzQzc, https://bringmyweb-backup-zejv7yse1-black-jee.vercel.app. Deployment status READY, exact commit verified, target null (Preview), build logs show Preview configuration check succeeded and Vite built. No Production alias reassignment.
- Added focused real Playwright anonymous smoke CI against exact deployed URL. Five routes x two viewports, no account creation/login/payment, all mutating HTTP blocked except known public read RPC; tests check signup/login/forgot/auth guard/password visibility, unavailable public website, layout and JS errors. Actual result pending. No user credentials included; authenticated customer journey still unverified.
- R2 provider proof prefix empty at 05:10:21 UTC; no actual provider receipt yet. Scheduled test remains private and bounded. Keep R2 inactive. Commercial public launch remains blocked by hosting eligibility (Vercel Hobby) and Production readiness. No paid upgrade or Production changes.


---

## Closed R2 deploy configuration regression — 2026-12-07

- Checked Cloudflare proof namespace at 05:02:39 UTC, before scheduled run: zero objects, no receipt. Do not infer a provider pass. Separate scheduled proof Worker and its schedule unchanged.
- Corrected checked-in wrangler.r2-preview.toml to workers_dev=false and preview_urls=false, matching the live disabled application Worker. Cloudflare official docs confirm workers_dev=true on redeploy can restore the public route, and preview_urls controls version URL exposure. All five feature flags remain false, origins empty, exact Preview-only R2 binding unchanged.
- New strict Python TOML configuration guard verifies exact reviewed configuration and rejects 13 unsafe mutations (public/version URLs, extra routes, env overrides, schedules, wrong bucket, secret in plaintext config, wildcard origins and five enabled feature flags). Actual local 14/14 checks passed; exact tested TOML/checker blobs 8dc731ae562326a63d440dd2208678ccd0d433d8 and 93f51b9d9aac91cf0f49399b74a373346e843504. Integrated guard and seven existing provider harness mock tests into future isolated CI. No fresh CI run requested for this config-only checkpoint.
- No production mutation, app redeploy, new secrets, paid service, or R2 activation. Provider receipt, schedule removal, synthetic cleanup, retention review and actual release remain pending.


---

## Live isolated R2 proof Worker deployed — 2026-12-07

- Cloudflare API successfully created separate bringmyweb-r2-provider-proof Worker with exact verified modules from 8f630dc: scheduled wrapper ce8bc6e71e57e6e2ce339a2a63787cb2da1bac86 and proof e4b8b56e7f16e89dbd2356c25022d148cfd7c422. Preflight verified Worker name absent and synthetic prefix empty. Bound only existing bringmyweb-assets-preview bucket, no secrets or external services.
- Read-back confirms workers.dev and preview URLs both disabled, cron "5,10,15 5 7 12 *", start 2026-12-07T05:04:00Z and expiry 2026-12-07T05:18:00Z. Scheduled attempts at 05:05/10/15 UTC (10:35/40/45 IST), one-shot lock and immutable receipt avoid repeat proof writes. After absolute expiry, scheduled events cannot touch storage; remove schedule after result verification. No promise of unattended assistant follow-up.
- Provider result is NOT yet observed. Next read exact prefix __bringmyweb_validation__/20261207-provider-proof/ and result.json via Cloudflare management API, verify status 200, code proof_passed and all six boolean outcomes plus actual marker metadata. On absence/failure report accurately; do not claim live pass. After test window and/or schedule removal, verify no running invocation before removing only the known synthetic test keys (once, duplicate, marker-first, write-first, race-1, race-2, race-3, result.json). Keep permanent real asset fences untouched. Do not delete unrelated objects or app resources.
- Application Worker/Production unchanged, no feature activation or paid upgrade. Billing-read scope remains missing; actual provider billing not verified. Full app build 47750622553, isolated CI 47749265204 and Edge smoke 47751462974 remain verified.


---

## Private scheduled R2 provider test wrapper — 2026-12-07

- Re-ran exact prior provider harness locally: four passed; added three tests for a private scheduled wrapper, seven total passed on Node 22.16.0. Verified original blobs e4b8b56e7f16e89dbd2356c25022d148cfd7c422 and c87c276ce24b5e0e3a73056373220cc9c4646f4e. New wrapper/test exact blobs ce8bc6e71e57e6e2ce339a2a63787cb2da1bac86 and 03622938535b844be93b1597f75233a45388f72f.
- All HTTP requests return 404. Scheduled event must match exact cron and short absolute UTC window (maximum 15 minutes), enabled flag, and event/current timestamps. Original proof retains conditional one-shot lock. Wrapper records immutable synthetic result.json only after execution, and skips repeat completed receipt; never deletes any keys. No app route exposure or caller-selected inputs.
- Cloudflare reconnect read verified, billing read scope unavailable; no paid upgrade. Direct HTTP DNS unavailable. Use separate temporary scheduled Worker with existing empty Preview-only R2 namespace; no public route or secret. Provider success requires independent receipt verification, then remove schedule and clean only confirmed synthetic keys. Do not treat local tests as actual provider proof. Application Worker and Production untouched.


---

## Isolated R2 provider proof candidate and completed Edge HTTP smoke

- Post-deployment run 47751462974 passed all four missing/invalid bearer checks against Testing001 delete-account v22 and manage-user-accounts v20 (HTTP 401 each).
- Cloudflare connection reverified; Workers list accessible, application Worker workers.dev/preview endpoints disabled. Billing subscription endpoint still returns 403 without billing:read. No paid plan changes, no Browser Run invocation.
- New review-only provider proof script exercises two simultaneous conditional creates, marker-before-write, write-before-marker, three concurrent marker/write pairs and late conditional rejection, exact marker metadata; only fixed synthetic namespace, no caller-selected keys, no customer access. Disabled by default, requires expiry within 15 minutes, exact originless empty POST and durable one-shot lock; never deletes objects. Local Node 22.16.0 mock validation 4/4 passed; source/test blobs e4b8b56e7f16e89dbd2356c25022d148cfd7c422 and c87c276ce24b5e0e3a73056373220cc9c4646f4e. This is not provider evidence until actually invoked on Cloudflare. A temporary isolated test Worker is separate from app release; do not expose app routes. Confirm source and cleanup plan, use limited operations, verify provider results and disable test endpoint before exact synthetic cleanup.
- No Production changes or R2 feature activation.


---

## Live R2 management-plane smoke and Edge post-deployment checks — 2026-12-07

- Real Cloudflare R2 management API: account-level stored object/byte metrics initially zero; test prefix __bringmyweb_validation__/20261207-083b442/ initially empty. Used only two explicitly named synthetic keys outside the application's canonical project UUID / asset namespace. Roundtrip.bin: 10-byte PUT acknowledged, GET returned 10-character text (not a byte buffer; no exact byte-comparison claim), listed size/MIME correct, exact synthetic object removed and absence confirmed. Marker-test.txt: PUT, exact ASCII content GET, exact size, zero-byte replacement with application/octet-stream, exact synthetic object removal and final absence all succeeded. No customer object read, modified or deleted; no permanent production marker created or removed.
- The management REST API does not expose conditional PUT in its documented upload parameters. These real sequential tests do NOT verify the Workers binding's conditional-write race, custom marker metadata, or permanent-fence protocol. Real Worker concurrency test remains required. No new Worker or bucket, no endpoint or secret changes; R2 flags stay disabled. Only a handful of operations, no paid upgrade.
- Added focused Testing001-only post-deployment HTTP CI for the two deployed Edge functions, using the existing publishable key, empty JSON, missing/invalid bearer and exact HTTP 401 expectations; no action, confirmation, identity or customer record supplied. One small push-triggered validation run requested by substantive addition, no full build rerun or deploy. HTTP result pending. No Production changes.


---

## Testing001 deletion Edge deployment verified

- Continued after owner approval in context; target vctyqqzedytovfsayqae only. Preflight confirmed migration 20261207042854 installed, zero R2 reservations and zero deletion jobs. Both prior hosted packages inspected, versions delete-account 21 and manage-user-accounts 19, JWT required. Deployed exact pinned source from full green build 47750622553 / ef81365, using b9788ae documentation checkpoint. No payment function changed.
- delete-account v22 ACTIVE, JWT true, all 6 uploaded files matched retrieved hosted contents. Bundle SHA256 9fe9e656563b339db4aa75c94c3873d8299527aa909697735848235310b400dc. manage-user-accounts v20 ACTIVE, JWT true, all 4 uploaded files matched retrieved hosted contents. Bundle SHA256 e68aac7aec8a5a3e8f612a00beba59923dd79f228bce2745b46728e6a48e2883.
- Post-deploy database check: zero R2 reservations, zero deletion jobs, migration prerequisite present. No account deletion invoked, no new hosted HTTP invocation or authenticated disposable-account acceptance performed. Old hosted source inspected before change, but no separate persistent rollback bundle created in this checkpoint. Existing CI account-deletion and Deno entrypoint results remain verified. Missing/invalid token HTTP smoke still needed.
- No Worker configuration or secrets changed, no R2 release flags enabled, no Vercel deployment, no Production changes. Next gates: non-destructive post-deploy HTTP smoke, real isolated R2 provider race and retention checks, secure Worker setup, full browser acceptance, Preview release. Vercel Hobby commercial eligibility unresolved.


---

## Full application CI green and pinned Testing001 release package — 2026-12-07

- Actual full build run 47750622553 on ef81365ff1e2c111bf27d3a09de38982c71d222d succeeded, including 1455/1455 Site Studio tests, 130/130 R2 Node tests, 39/39 R2 Deno tests, 25/25 account deletion tests, all other prebuild stages and Vite build. Four previously failing frontend assertions passed. Hosted API boundary 6/6 passed. Separate isolated run 47749265204 remains green (218 tests and six PG17 replay stages).
- Read-only Cloudflare settings: ASSETS bound to bringmyweb-assets-preview, R2_UPLOAD_ENABLED=false, zero Worker secrets, public endpoint and preview URLs disabled. No new configuration or activation.
- Reverified exact hashes of both pending Testing001 deletion bundles against CI candidate tree, preserved JWT verification and migration prerequisite; prepared docs/R2-TESTING001-EDGE-RELEASE.md with deployment order, rollback/source verification and safety barriers. No deployment performed; separate deployment authorization required. Real R2 races/retention, credentials, browser acceptance and Preview deployment remain outstanding. Production unchanged.


---

## Full validation failure review and contract correction — 2026-12-07

- CI 47750300677 on 6104ffc: pinned Edge bundle verifier passed all four bundles and five rejection controls; actual delete-account/manage-user-accounts Deno entrypoint checks passed. Hosted Testing001 HTTP boundary 6/6: all five R2 RPCs returned HTTP 401 / 42501 for anonymous calls, private schema rejected HTTP 406 / PGRST106. Full application build stopped at Site Studio suite (1451/1455 passed, 4 failed). No claim of full build success.
- Inspected all four failures and the actual corresponding code. Replaced outdated static expectations with precise checks for validated publicationDraft handoff and current binding (no untrusted receipt spread), mixed R2/legacy asset routing with live helper test for camel/snake/imported references and disabled R2 isolation, registered template preview selection, and current-request-only loading completion. No tests removed or skipped. No runtime code altered in this correction. New full validation run required; results pending.
- Read-only comparison of hosted delete-account v21 and manage-user-accounts v19 with pinned candidate confirms existing dependencies unchanged and handler/shared workflow changes limited to R2 cleanup gate, exact manifest hashes verified. JWT retained. No deployed functions changed in this checkpoint; wait for full validation before release. No Production changes or R2 activation.


---

## Full build and Testing001 Edge release validation — 2026-12-07

- Deployed Testing001 delete-account v21 and manage-user-accounts v19 remain older source packages without R2 cleanup gate; JWT verification enabled on both. Do not activate uploads before these handlers are validated and updated. No deployment performed.
- Refreshed all four existing Testing001 Edge manifest inventories from exact current repository blob IDs; added R2 gate dependency to both deletion handlers, pinned observed hosted versions and installed R2 migration prerequisite. The recursive import verifier will check exact dependency completeness in CI. Preserved existing JWT/target/SQL safeguards; added missing R2 prerequisite negative control. Updated prebuild static deletion-call contract for required cleanup gate rather than relaxing recent-auth checks.
- Local direct hosted HTTP unavailable (DNS failed). Added Testing001-only CI anonymous denial probes for all five new RPCs and private schema, using existing public publishable key, synthetic zero UUIDs, strict 42501/PGRST106 outcomes, no body logging or Production calls. Added exact Edge entrypoint Deno check and pinned manifest verifier to full build workflow. Existing full prebuild retained; Preview push trigger limited to edits of the workflow itself (not ordinary application changes), so one substantive workflow change starts validation. No automatic deployment or paid upgrade.
- Results pending; no claim of full build, Deno entrypoint or hosted HTTP success before CI. Prior isolated 218/218 and six PostgreSQL replay stages remain verified for code commit 80842b3. All R2 flags remain closed.


---

## Verified isolated CI and Testing001 RPC installation — 2026-12-07

- Actual GitHub Actions 47749265204 succeeded on 80842b3138c2ba3ce6b4bc8cf2298e1f52ec67fc. Logs: 11 Worker entrypoint Node tests, 39 Deno Worker/core/adapter tests, 25 Deno account deletion tests, 13 Node adapter/transport tests, 130 Node focused regression tests: **218 total passed, zero failures**, and all six PostgreSQL 17 replay stages succeeded. This is not full application/browser acceptance.
- Testing001 vctyqqzedytovfsayqae PG17.11: checked catalog and entitlement predicate, no R2 reservations, retired keys or deletion jobs before installation. Installed four validated additive proposals (five service-only RPCs) via recorded migration 20261207042854_r2_preview_validated_read_cleanup_session_receipts. Exact source proposal blobs: read c482fad6dcd6eca11a5b9fbffca20a4d434e8744; cleanup be2562503a688b2b1b4e81285c0296f55a6b4b90; session 8174fd6fc58da1a3e5605c32954408e2b1264cbc; receipt d7d8154087fbac14fe27fbd4aed65d51a01f83ed. Applied as a combined migration (outer transaction wrappers removed, ACL assertions appended); ledger confirms version/name. This is Testing001-only, not a Production migration.
- Hosted catalog verified all five RPCs have empty search_path, anon/authenticated execute denied and service_role allowed. Service-role rollback-only negative smoke query confirmed owner authorization false, public document null, missing job null, missing session reservation false, missing receipt null. R2 reservations still zero.
- Deliberately did NOT install permanent-fence proposal or enable any flags: real provider race and permanent retention review remain open. No Worker/Edge/Vercel deployment; no customer data changes, no Production changes, no paid upgrade. Remaining: hosted API boundary, full frontend build/acceptance, real isolated R2 testing, reviewed recovery release, function/Worker integration and Preview release.


---

## R2 CI correction — 2026-12-07

- Actual isolated CI 47748962940 failed at Deno type checking TS2322 in Worker line 42: optional cleanup fence default null inferred as null-only. Node Worker entrypoint mock suite passed; subsequent Node, Deno account deletion and PG17 checks skipped. Do not report skipped checks as green.
- Added explicit JSDoc types to the existing cleanup coordinator, including optional async boolean-returning fence. No runtime behavior, security boundary or test expectation altered. Local strict TypeScript check (allowJs/checkJs, ES2022, NodeNext) passed with a fixture accepting the actual callback/null union, omitted fence, and rejecting wrong callback return type. Exact coordinator blob 27d7cf48e623fc440b56958f78e0336f50884f95 verified before branch update. Deno runtime confirmation requires CI.
- Trigger one focused validation run by the substantive fix, no skip-ci; no deployment or hosted database mutation. All release gates remain closed until actual validation. Production unchanged.


---

## Isolated release validation candidate — 2026-12-07

- Before CI, verified latest branch e8b727a56d3bcc7b861686508e31d2c49dba552b, workflow active, no newer run than 47685849823 (older 4b7246e). Reviewed all 14 workflow triggers: isolated R2 workflow is the push-triggered validation for this branch and these file paths; no deployment step in it. Vercel Git deployment context returned no linked projects, with team on Hobby. Commercial hosting terms are a separate release blocker; no paid plan or migration authorized or performed.
- Added existing account-deletion Deno integration suite to focused R2 workflow (previously omitted), corrected read fixture to use an actual R2 namespace identifier accepted by browser/Worker, and added explicit foreign-project authorization assertions. SQL and Deno tests are not yet executed in this turn. Commit intentionally omits skip-ci to invoke the existing focused push trigger, interpreting the continued validation request as authorization for one run. No additional deployment/CI workflow requested. Await actual result before marking green.
- No hosted SQL or Worker flags changed. All R2 release gates stay closed; production and customer records untouched.


---

## Workspace callback identity and publication handoff — 2026-12-07

- Hardened selection-race fix: save, upload and publish callbacks capture the rendered draft binding (owner/project/draft/lease), then reject callbacks whose binding no longer matches the active reference. Reopening even the same site invalidates old callbacks. Publication handoff retains trusted identity, accepts only matching draft and current/next revision, and copies only document/revision. Draft creation now finishes its load scope before exposing editor and refreshing the dashboard.
- Actual local Node 22.16.0: 14/14 focused tests passed, including seven existing request lifecycle and seven new draft identity/publication tests. New exact helper/test blob IDs 0a7369ab19689bb79cbcd51b30d526a99c2e85d2 and f57b4567dabb36ff9bfe4ac7bd3037741191a893. UI wiring is not full browser validation. Server-authorized publication still requires existing entitlement/revision checks; this guard is not a replacement for them.
- No new CI run on candidate; workflow dispatch unavailable via connector. Full repository build, PG17/Deno replay, hosted R2, Testing001 and browser acceptance remain pending. No hosted mutations/deployments; all R2 flags disabled. No Production changes.


---

## Workspace selection race guard — 2026-12-07

- Found a race where the image lease began after the draft query, allowing an older request to replace a newer website. Added request-level scope independent of image lease disposal and start it before draft creation, open, preview and route restoration. Commit the loaded draft and resolved image URLs together only if current; stale errors/finally cannot update current UI. Navigation and sign-out invalidate requests and revoke URLs. Guard late editor saves and legacy image upload responses against switching.
- Actual local Node v22.16.0: seven new request-lifecycle unit tests passed; exact helper and test blobs 3e6155fae1f5d287f686cf527a2adc28176d93d7 and 46f1dfc466c5d01f07eab2349435ce759b3905e8. JSX integration reviewed but NOT built or browser-tested; save/upload may complete server-side after navigation, but stale responses cannot replace the selected draft. No cancellation/rollback of committed writes is claimed.
- No new isolated GitHub Actions run seen on this candidate; manual dispatch unsupported by connector. No CI dispatch, deploy, SQL installation or Production mutation. R2 flags remain false. Next gate full repository build and isolated SQL/Deno validation, then real browser acceptance.


---

## R2 direct browser transport hardening — 2026-12-07

- Verified latest branch and Actions: no new workflow run on current candidate. Last successful isolated workflow remains 47685849823 on earlier 4b7246e. Manual dispatch is unavailable through the connected GitHub API. Do not equate the older green run with current acceptance.
- Direct owner/public read and upload transport now use the same exact approved HTTPS origin and canonical lowercase project UUID / reserved R2 asset namespace. Reject foreign Worker origins, nondefault ports, malformed tokens, unsupported/empty/oversized images and already-aborted uploads before network access. A malformed 201 receipt or 408 is treated as uncertain; no automatic retry. Existing upload tests updated for strict R2 identifiers and bearer shape.
- Actual local Node 22.16.0: 42/42 passed (9 direct read, 5 direct upload, 9 mixed asset, 10 thumbnail/build guard, 9 deletion gate). Four new transport tests. Copied original sources matched repository blob IDs; changed source/test blobs verified before branch update. Added direct upload suite to isolated CI.
- No hosted calls from the tests. No CI dispatch, production modification, deployment, customer deletion or additional infrastructure costs. PostgreSQL/Deno/hosted R2 and browser acceptance still required. All release flags remain disabled.


---

## R2 verified endpoint and release preflight — 2026-12-07

- Read-only Cloudflare API confirmed account workers.dev subdomain blackjee-learn, and bringmyweb-assets-preview script public endpoint and preview URLs both disabled. Approved eventual origin https://bringmyweb-assets-preview.blackjee-learn.workers.dev (not currently accessible). Managed R2 public domain disabled. Bucket lifecycle contains only enabled Default Multipart Abort Rule (604800 seconds), no object expiration rule returned. No change to Cloudflare configuration.
- Fixed a credential routing risk: Preview browser endpoint and server cleanup gate now pin the exact verified hostname instead of accepting same-named Workers on any account. Added three lookalike-account regression tests; all 28 affected local Node tests passed, including existing mixed assets, thumbnail and deletion gate tests. Exact five tested blobs verified before branch update. No full suite rerun in this checkpoint.
- GitHub Actions R2 isolated validation workflow active (443239667), last observed successful run 47685849823 on older 4b7246edb4bca9454b5657301f107c3827dcacfb. Connected GitHub tool does not support manual workflow dispatch (GET-only fetch and rerun tools). Owner may initiate one isolated workflow via Actions UI on preview/ui-reconstruction-20261206; do not use artificial unrelated commits or rerun old code to claim current validation. No new CI run, deployment, SQL installation, customer data mutation or Production change. All R2 flags remain disabled. PostgreSQL/Deno, hosted concurrency, marker retention, installation and browser validation remain open.


---

## R2 entry-point validation — 2026-12-07

- Fresh Node 22.16.0 rerun: 122/122 retained local tests passed, no failures or skips. New full Worker entry-point mock suite: 11/11 passed. Total 133 local test passes, not a full repository run. Verified exact current TypeScript Worker/core/adapter and helper sources by Git blob hashes. TypeScript 5.8.3 isolated noEmit (allowJs, checkJs false, ES2022/DOM, NodeNext) passed, not a full application typecheck or Deno runtime.
- Actual Worker invocation uses synthetic requests, mocked Supabase REST/Auth and in-memory bucket. Tests assert release flags, live session reservation and conditional PUT sequence, duplicate refusal, twice-checked private access and public entitlement, unauthorized cleanup, ordinary deletion receipt, disabled reserved recovery, and enabled fence without ordinary delete. No live network, real credentials or objects touched.
- Added verified test file with blob 2d95fbfb8e37a66795c3aa6ec8f7fadb4d828cb5; isolated workflow pins Node 22.16.0 and executes the suite. No CI dispatch; local Deno and PostgreSQL unavailable. Hosted SQL replay, Deno runtime, real R2 concurrency/retention, Testing001 installation, browser acceptance and Preview deployment remain open. All release flags remain disabled. No Production changes.


---

## R2 gated fence integration — 2026-12-07

- Connected permanent uncertain-PUT fencing to the internal account-cleanup coordinator, behind separate R2_UNCERTAIN_FENCE_ENABLED=false. Reserved objects never enter ordinary DELETE. Durable claim precedes budgeted marker PUT, budgeted HEAD, exact marker metadata confirmation and finalization. Empty manifest must still be independently confirmed. Existing stored/quarantined cleanup is unchanged.
- Actual local Node v22.16.0 rerun: 122/122 retained and new tests passed (includes 11 new tests: 8 fence adapter, 3 cleanup coordinator). Exact tested blob IDs verified before moving branch. No live R2 operation performed; Worker TypeScript, PostgreSQL, real concurrency, retention and browser acceptance are unverified.
- All R2 release flags remain false. No CI dispatch, hosted SQL install, deployment, data deletion or Production change. Remaining blocker: validate actual provider atomicity, lifecycle/retention and release workflow before enabling fencing or uploads.


---

## R2 uncertain PUT fencing prototype — 2026-12-07

- Review-only protocol: replace uncertain key with a permanent zero-byte marker, never DELETE it. Cloudflare documents conditional write conditions evaluated at commit, atomically (https://developers.cloudflare.com/r2/reference/consistency/). A previous conditional create either commits first and is overwritten, or commits after the marker and fails. This assumes every image write uses conditional create and every operator/lifecycle path preserves fences. No hosted proof yet.
- Added bounded 10,000-marker database claim registry, service-only claim/finalizer and receipt-blocking trigger. Keep reserved state while claimed to exclude ordinary deletion. Exact claim finalization records durable marker and retired key before releasing image-byte reservation. No owner ID stored in registry; project/asset/claim metadata remain permanently, requiring data retention/privacy approval. Physical object count/overhead, lifecycle policies, out-of-band access, stale Worker versions, quota and real R2 race testing remain open. Never remove a marker merely because time passed.
- Actual local Node 22.16.0: 10/10 new pure mock tests passed; Git blobs 8db19c6ea2275871ce9e686b4fae6b869952eb5d and ac61e4c5a9257e7654782e9b07f3fba20955da0b. Added isolated SQL fixture (not executed). No Worker wiring or hosted deployment. R2 flags remain false. This is not complete recovery; existing cleanup still safely blocks uncertain PUTs. No CI dispatch, DB change or additional infrastructure costs.


---

## R2 terminal PUT receipt — 2026-12-07

- Fixed known-success PUT/deletion race: previous mark_stored rejected a completed PUT if deletion started before confirmation, leaving it stuck as uncertain. New review-only service-role receipt RPC records acknowledged successful immutable PUT under owner/budget locks even during deletion, but returns cleanup_pending rather than usable success. Existing read authorization denies deletion/suspension. Worker calls this receipt only after strict true from single conditional PUT.
- Actual local Node 22.16.0 rerun: 95/95 retained local tests passed; 6/6 new receipt tests passed. Exact source/test Git blobs 4640bf213fa809faf6af59d520594f6369ca8d36 and f11da693ed5c4c2e16dcd37525fbe277e8f5af3c. Updated Deno core tests and disposable PG17 fixture; those have not run. Local psql/Deno unavailable.
- Remaining critical blocker: genuinely unknown PUT outcomes (timeout, crash or lost acknowledgement) have no terminal proof. Do not claim them, delete, free quota, or infer terminal state from HEAD absence or age. Require an independently validated fencing/reconciliation protocol before enabling new uploads. No hosted SQL, CI dispatch, deployment, customer deletion or Production change. All R2 flags remain false.


---

## R2 session-aware upload reservation — 2026-12-07

- Release review found that the Worker previously verified the bearer with Auth but did not check its live session at the reservation boundary. Added request-local verified session binding, owner/namespace/size validation and new service-only transactional reservation proposal. Worker uses the new RPC; it locks the owner and matching unexpired auth.sessions row before calling existing quota reservation. Revocation before reservation is denied; an already-started upload still follows existing durable uncertain-PUT rules.
- Actual local Node v22.16.0: reran 87/87 existing retained tests and ran 8/8 new upload-authorization tests. Exact source/test blobs 0239199ad973b5d17494f07badd2d91290aece2e and 09eb81e27e9c734280d5168fb3c8a77629e95918. New PostgreSQL fixture covers valid, missing, expired, foreign and revoked sessions, reserved namespace, ACL and quota row count. PostgreSQL replay, Deno Worker and hosted acceptance remain unexecuted; Node tests use injected Auth/RPC mocks.
- No release flags changed. No hosted migrations, CI dispatch, deployment, deletion or Production change. Install order now includes read authorization, cleanup manifest and session upload proposals before enabling any R2 lane. Next: authorized isolated CI and fix resulting failures; then Testing001 installation and browser acceptance. Do not activate R2 uploads until uncertain-PUT recovery is independently resolved and validated.


---

## R2 thumbnail and hosted build guards — 2026-12-07

- Added per-card scoped R2 thumbnail resolution with four unique private image limit, owner-session check, late result suppression, scope revocation on unmount/sign-out and no shared R2 Blob cache. Existing legacy thumbnails render first; failed or excess R2 images may use placeholders. This limit is intentional for dashboard performance and request budgets.
- Added hosted build guard: no Production R2 activation, no upload without read delivery, reject malformed flags or unapproved Preview endpoint. All release flags remain disabled.
- Actual local Node v22.16.0 rerun: 78/78 retained tests passed (68 recent R2 + 10 earlier audit); 9/9 new thumbnail/build guard tests passed. New exact source/test blob IDs 69c6107ad460c31dd9d95e995f7694c370ded27f and 113c97f7e53d5209a8cff8f93b94e70b7f313382. JSX integration/full browser/build not executed. Added disposable PostgreSQL cleanup manifest fixture to existing workflow; SQL not executed. No Deno/PostgreSQL local binary, no CI dispatch, no hosted DB mutation or deploy.
- Remaining release gates: full isolated validation, read/cleanup SQL approval and Testing001 installation, worker + deletion functions deployment, actual owner/public/private browser journeys, expiry and cross-tenant checks. Production remains unchanged.


---

## R2 deletion gate connection — 2026-12-07

- Connected the Testing001-only mandatory manifest check to self-service delete-account and protected manage-user-accounts deletion/recovery. R2 cleanup runs after durable preparation and payment checks, before any Storage removal or Auth removal. Recovery uses the same gate; no Auth deletion in recovery. Non-Testing001 retains existing behavior.
- Empty durable manifest needs no credentials or Worker call. Nonempty manifest requires trusted configured Worker origin, dedicated 256-bit cleanup secret, single POST, exact confirmation and independent empty-manifest recheck. Missing RPC, pending rows, bad configuration, or errors prevent deletion. Deploy order MUST install and validate manifest RPC before updating Testing001 deletion Edge Functions; otherwise even empty-account deletion fails closed. No secrets configured.
- Actual local Node v22.16.0 gate tests: 8/8 passed. Verified exact Git blob IDs 107c7c7a0a65f32fbcd84c7f568042fa78401ddd and 1476270793a01509b2cbe65a826f3e6a08119f0c. Added three Deno integration tests and adjusted existing operator contract assertion; these were not executed. SQL, Worker, Deno and browser tests still pending. No CI dispatch, hosted SQL application, deploy, deletion or Production change. All R2 release flags remain false.


---

## R2 account cleanup coordinator — 2026-12-07

- Added bounded account cleanup coordinator: exact owner/key/state validation, max eight reservations per batch, duplicate rejection, stored and persisted quarantined claims only, no deletion of uncertain reserved PUTs, final empty-manifest recheck. Local Node test run 10/10 passed; verified blobs e236156d75da26a08428a6fb57f0e0b665ca27b0 and 61f8c254be0d22e278efb4d49e6940e0921da1bd.
- Added review-only service-role manifest RPC, requires a persisted deletion job even for empty results, orders uncertain reservations last. Added backend adapter and gated internal POST Worker route with dedicated random 256-bit hex secret, no browser Origin/body, no public CORS, and durable cleanup claim/DELETE/HEAD/finalize core. Route remains disabled. SQL and Worker integration NOT runtime-tested; no secrets configured.
- Existing shared account deletion and operator recovery still need to call trusted coordinator and independently verify an empty manifest before Auth removal/completion. Multi-batch or uncertain PUT returns pending; never infer absence from elapsed time. No hosted SQL changes, object deletion, deployment, CI dispatch or Production modifications. All R2 flags remain false.


---

## Scoped editor upload integration — 2026-12-07

- Connected the editor upload callback to a gated R2 lane. Requires explicit upload flag, valid Preview-only read endpoint and current owner/project lease. Uses cryptographic UUID, reserved ast_r2_ identifier, MIME/size limit, exact session owner, single PUT and matching confirmation; returns scoped local Blob URL only after success. No automatic retry or cross-backend fallback. Existing Supabase path remains default.
- Transport now accepts abort signal, omits credentials, refuses redirects and reports network interruption as uncertain. Actual isolated local Node v22.16.0 tests: 9/9 upload orchestration passed, verified source/test blobs 11e3e02b28d461714a9b312fc92227271bc44551 and ea883287c54394594ca2da8ae232373ccc11cb43. The tests inject mock transport, session and lease; changed transport and JSX integration have not been runtime-tested in this checkpoint.
- Inspected current delete-account Edge Function and shared completeAccountDeletion/resumeAccountDeletion. Existing sequence prepares durable job, removes Supabase manifests, then deletes Auth before completing the barrier. R2 needs an independent trusted cleanup coordinator, service-only owner-bound job enumeration and confirmation BEFORE Auth deletion, plus support for persisted recovery after Auth absence. Uncertain PUT reservations must remain quarantined/pending; never free quota on time alone. No deletion code deployed or customer data modified.
- All R2 flags remain disabled; no CI dispatch, no deployment, no Production changes. Remaining: implement and verify cleanup coordinator, build guards, SQL/Deno and full browser acceptance, thumbnail parity, and controlled Preview release.


---

## R2 mixed read integration — 2026-12-07

- Connected mixed legacy/R2 read resolution to active editor/private preview and both public renderer entry points. Preview-only R2 reads require explicit flag, Testing001 exact URL, private delivery and canonical configured dedicated Worker origin. No new upload path enabled; existing uploads stay on Supabase. Reserved R2 identifiers never go to legacy Storage. Disabled lane omits R2 images while preserving legacy resolution.
- Owner reads use scoped object URLs, exact current session owner, abort/revoke on replacement, workspace cleanup and sign-out. Thumbnail cache intentionally omits R2 images (no shared Blob URLs). This is a deliberate temporary preview limitation, not completed thumbnail parity.
- Actual local Node v22.16.0: 8/8 new mixed resolver tests passed; exact blobs 261a7775a7fa45055a00a863e1c80676fed98980 and e928ba9ff77f79c2a8d42749d07b38a3d9dd48d7. JSX runtime, React lifecycle, full regression, SQL replay and hosted behavior not validated in this checkpoint. Existing config flags remain off; no CI dispatch, deployment, database mutation or Production change.
- Remaining: full SQL/Deno validation, browser editor/routing acceptance (including navigation and sign-out races), upload integration, deletion reconciliation and storage budget validation, then separate approved Preview release. Do not enable R2 before these pass.


---

## R2 private preview lifecycle and public renderer parity — 2026-12-07

- Found independent launch blocker: actual `SiteStudioPublicApp.jsx` lazy public renderer map omitted SkillBridge and BioStudio. Added both exact registry IDs with their existing default-exported Template.jsx components. Added four-launch-template static regression contract. No browser build or deployed acceptance yet.
- Prepared `r2-image-scope.mjs` for mounted private previews: abort previous scope, revoke object URLs once, reject late results, deduplicate and resolve serially, bound asset count, revoke partial results. Actual local Node 22.16.0: 8/8 new lifecycle tests passed; exact blob IDs 7186f47bbb1a733691a21c730899b8e5b946f399 and 73b144310c5e10439b9872cdb2cdda6bd5cebb79.
- Added lifecycle tests to existing runtime and isolated workflow commands; no CI dispatch. Public renderer contract added but not run in this checkpoint. Workspace integration still needs scope adoption and thumbnail cache isolation; no R2 upload or read flags enabled. Existing Supabase image path unchanged. No deployment, database modifications, customer data mutations or Production changes.


---

## R2 browser transport and SQL fixture — 2026-12-07

- Prepared client transport `src/site-studio/r2-read-client.js`: reserved R2 asset ID namespace (ast_r2_), HTTPS origin-only endpoint validation, header-only owner authentication, no redirects/credentials/cache, bounded streamed image responses with strict MIME/length and no retries. Returns Blob; editor still must manage object URL lifecycle. Endpoint must be supplied only from trusted deployment config. Existing Supabase uploads/resolution unchanged.
- Actual local Node v22.16.0 regression: 25/25 passed (8 new transport tests plus 17 existing local routing/authorization tests). New files verified by Git blob IDs 2c3c9e204c079b4064080f84da17193e3b9e45ad and 26d2cf9752e425fd94ceb66988e5d5bf05cb683d.
- Added disposable PG17 read authorization fixture and connected it to existing isolated CI; checks stored state, owner/session mismatch, expiry, proof gating, legacy denial, flags, publication and deletion, ACL. Uses a synthetic proof stub, not real payment confirmation. No local PostgreSQL/Deno available; fixture NOT run, no CI dispatch and no hosted SQL installation. No deploy or Production changes. Editor connection remains blocked on runtime/SQL verification, trusted endpoint configuration, object URL lifecycle, cleanup and full browser acceptance. All R2 release flags remain false.


---

## R2 Worker route integration — 2026-12-07

- Connected owner GET /v1/assets and public GET /v1/public-assets to existing read core, verified authorization and bounded R2 adapter; PUT remains separate. All three flags remain false in wrangler.r2-preview.toml; allowed browser origins empty. Exact HTTPS origin/method/header CORS, no credentialed CORS, no shared cache, no bearer on public route.
- Reuse shared per-project/global minute request and byte budgets before monthly R2 Class B reservation and GET; both lanes use maximum-size conservative reservation. Existing SQL RPC definitions inspected in Testing001. No database changes.
- Actual local Node v22.16.0: 17/17 passing (9 routing and 8 prior authorization tests), mocks only. Tested routing source/test Git blob IDs a95b7656a4d18062f36df09f6c3ebe5caa2c938e and b13a00772364fb4ae4fa0326c58701f665f756fe. Worker TypeScript/Deno integration and SQL replay NOT executed in this checkpoint; no CI dispatched or deploy performed. Browser/editor connection, deletion integration, and real R2 acceptance pending.

---

## R2 read authorization remediation — 2026-12-07

- Added review-only `supabase/proposals/r2-read-authorization.sql`: owner read requires a stored asset, current project ownership, active account, a matching unexpired auth.sessions row and no deletion job. Public read candidate requires current immutable publication, stored asset, verified trial/paid entitlement and explicit enforcement/private delivery flags; legacy_review is denied. Service-role-only functions, fixed search path, no browser grants. SQL not installed or replayed.
- Added `read-authorization.mjs` and integrated methods into the Preview backend adapter. Upstream Auth verifies token before decoding session claims, exact subject/session/project/asset binding, exact boolean confirmation, exact asset reference via existing shared collector. Eight fresh isolated Node v22.16.0 tests passed; local blob IDs 7c39503acbaf0070c3fc4e4739d076c4cb0f374d and c397a95bd19ee2d6832a3a0563070d50c7c15291. Tests mock RPC/Auth and collector; do not certify SQL/hosted authorization.
- Existing Testing001 catalog confirmed auth.sessions id/user_id/not_after, existing service-only R2 RPC grants, and public/private asset enforcement flags true. Service_role does not have SELECT on auth.sessions or billing release settings, hence narrow service-only definer predicates rather than broad table grants.
- CI test commands extended; no CI dispatch, deployment, R2 writes, Production changes or account mutations. Worker routes and browser delivery, exact-origin CORS, public request/byte budgets, cleanup integration, SQL replay and real two-user E2E remain pending. R2 customer upload must remain disconnected until those pass. Existing Supabase image path unchanged.


---

# CURRENT REMEDIATION CHECKPOINT — 2026-12-07

## Remediation checkpoint — 2026-12-07 (after independent audit)

- **Testing001 template registration repaired:** added only the missing `tpl_biostudio_v1 / 1.0.0 / 1` active identity. Read-back confirms all four launch templates active, 11 total releases (previously 10), no BioStudio drafts yet. No existing release or customer data removed.
- Confirmed deployed `private.create_site_draft_internal` requires the exact active release identity; prior missing record raised `site_package_unavailable`.
- Executed the idempotent reviewed SQL in `supabase/proposals/launch-template-release-registration.sql` in Testing001 after initial insertion. Success; no migration history entry created (data-only operation). Production registration remains pending separate release approval; do not apply automatically.
- Actual read-only PostgreSQL role probes: anon and authenticated can read the active BioStudio release; anon cannot select drafts or insert release rows; authenticated cannot update release or billing account rows. Inspected owner RLS predicates and write checks on projects/drafts; full two-user browser/API isolation is not yet verified.
- **R2 integration source gap confirmed:** `SiteStudioWorkspace.jsx:1320–1342` uses Supabase Storage for upload and signed preview; no R2 client call. `site-asset-urls.js` resolves only Supabase Storage/Edge proxy. `supabase/proposals/r2-assets/worker.ts` accepts PUT only; `read-core.ts` is review-only, not a deployed HTTP endpoint. Keep R2 disabled in actual customer UI until authorized owner/public delivery, CORS, cleanup and browser acceptance are proven. Do not write images to an inaccessible backend.
- Full customer acceptance and Production release remain NO-GO. No Production changes, deployment, CI dispatch, payment or purchase. Original audit score is historical; do not raise it solely for a single metadata fix.


---

# INDEPENDENT LAUNCH AUDIT — 2026-12-07 IST

**NO-GO — 40/100 evidence-weighted Production readiness.** See [LAUNCH-AUDIT.md](./LAUNCH-AUDIT.md) for severity, evidence, costs, exact remediation order and 20-gate tracker (3 verified, 17 open/partial).

- Frozen audited implementation: `5eceaf3394c18bde9fff8f6abdf2e57d2391083a`; Preview READY. Production READY at different commit f2d7bc0; do not promote.
- Production read-only access recovered via alternate authorized connection. RLS enabled 11/11 public tables; Testing001 26/26. Policy isolation still requires actual two-user tests.
- Four frontend active templates, but BioStudio release identity missing from both databases; SkillBridge missing from Production. Fix additive release registration and validate four customer flows.
- Production checkout, upgrade, refund operator, trial and public asset/submission gates remain closed; do not switch them on. Production delete-account function absent; Production R2 not installed in inspected inventory.
- Production expiry cron active, last 20 runs successful. Testing001 9 paid/3 created test order rows; zero upgrade orders and R2 reservations. No provider reconciliation result (Razorpay connector failed twice).
- Fresh isolated Node tests against Git-verified source: 10/10 pass. R2 isolated CI success at earlier SHA. Latest Vercel build complete, workspace 618.67 kB; full browser/CI rerun and live gateway not independently validated. Container DNS prevented clone/browser access.
- Vercel Hobby commercial restriction is a launch consideration; verify plan/alternative without buying infrastructure. Legal/support/backup/restore remain release gates.
- Audit is documentation only: preserve existing historical notes and customer data. Do not merge, deploy, enable payment gates, apply Production SQL or purchase services without separate authorization. Continue remediation in audit order, not by adding features.

---

# CURRENT RELEASE CANDIDATE CHECKPOINT — 2026-12-06

This supersedes earlier Preview UI checkpoints. Freeze new features and minor optimizations; focus on customer acceptance and release configuration.

- Branch: `preview/ui-reconstruction-20261206`.
- Validated implementation SHA: `2f1eb4f83938546532eb48811578d6735bc2abb0`.
- Vercel Preview: https://bringmyweb-backup-re4e3s6oo-black-jee.vercel.app (deployment `dpl_GRK28iDQArCGwrER9ovfpgbJFMWk`, READY, target null).
- Verified build logs: 1429 Site Studio tests passed, zero failures; Vite 5.51s. Previous gallery CSS test failed after moving styles; assertions were retargeted to the actual deferred stylesheet, not removed.
- Workspace JavaScript 574.09 kB (gzip 131.07), down from 743.24 kB (gzip 183.23). Workspace CSS 571.50 kB (gzip 84.76), down from 584.21 kB. Deferred thumbnail renderer 167.03 kB (gzip 50.98). Chunk-size warning remains; no claim of measured browser speed.
- Actual preset thumbnails use template renderer and exact selected preset, isolated sandbox, deferred shared renderer, stable mobile/desktop viewport. Form library insertion is disabled for launch one; existing form editing remains available. Optional gallery detail CSS retained separately behind the flag.
- Automated build is not authenticated browser acceptance. No manual acceptance result is claimed for this candidate.
- Payment implementation frozen: do not reconstruct completed logic. Testing001 prior read-only audit confirmed RLS on 26/26 public tables and nine paid test orders; no upgrade orders observed. Production access was denied, so installed live package, secrets and live checkout are not verified. Never expose secrets.
- No Production deploy, merge, database write, live payment activation or paid infrastructure upgrade in this UI pass. Do not rebuild solely for documentation.

## Remaining release acceptance (not yet verified)

1. Authenticated mobile and desktop: signup/sign-in, logout, menu, gallery, website creation and opening.
2. Editor: actual distinct preset covers, Apply/Cancel, undo/redo, save/reopen persistence, image upload, responsive layout, existing form editor.
3. Customer journey: private preview, eligible trial, publication, republish, expiry preservation, paid checkout/cancel/recovery, billing, support and profile.
4. Confirm Production access and exact installed schema/functions, environment boundaries, live credentials/webhook configuration and approved real-payment acceptance before public release.
5. No changes to customer records or Production release without the corresponding authorization.

---

# CURRENT PREVIEW RECONSTRUCTION CHECKPOINT — 2026-12-06

This checkpoint supersedes earlier branch and deployment status for the Preview UI reconstruction only. Historical payment and database safeguards remain in force.

- Branch: `preview/ui-reconstruction-20261206`
- Validated and deployed implementation: `772e6331787f686f07559c5e65b3299eb5554e2e` (82 reconstruction commits).
- Vercel deployment: `dpl_2sM3cG2bw8BaJBw2T7QoR3Q7L8Xx`, READY, Preview only.
- Preview: https://bringmyweb-backup-nk492tlmr-black-jee.vercel.app
- Private dashboard route: /bhavishya
- Vercel build logs: 1410 Site Studio tests passed, zero failures; Vite compilation 4.77s.
- Previous failed Preview `c390723`: obsolete Save/Publish label assertions; corrected without changing upload or validation guards.
- Layout cover model now extracts meaningful authored labels from section-specific collections and skips empty collections. Four new regression tests cover fallback, distinct service shape mappings, and preservation of customer content and IDs.
- No Production deployment, merge, database mutation, or paid infrastructure changes in this pass.
- Remaining: authenticated mobile and desktop checks (drawer, selected item sheet, Done versus Save changes, keyboard, upload races, layout visual fidelity, optional removal), actual browser performance, and template-renderer variant support verification. READY is not proof of browser acceptance.
- Continue from the current branch head; do not repeat completed validation or rebuild solely for this documentation update.

---

# CURRENT AUTHORITATIVE CHECKPOINT — 2026-12-04

**This section supersedes any conflicting branch, PR, deployment, payment, or database status in the historical handover below.** The older sections are retained as historical evidence and must not be treated as the current operating state.

## Current working scope

- Repository: `black-jee/bringmyweb-backup`
- Active working branch: `feat/payment-entitlements-proration`
- Latest implementation checkpoint: `ce6073c60de9f1e1dc421d7ca633e197fdbbec53`  
- Separate existing PR #11: [open, draft, unmerged](https://github.com/black-jee/bringmyweb-backup/pull/11). It has head `fix/production-gmail-workspace-access` and base `fix/strict-paid-publication-gate`; do not merge, close, or retarget it.
- Preview/Test Supabase: Testing001 `vctyqqzedytovfsayqae`.
- Production Supabase: `gttcbcmwibafbvkebhhh`. Keep it untouched.
- Vercel auto-deploy remains disabled. No deployment or live payment activation is authorized by the current first-launch work.

## User-approved first-launch direction

Ship the smallest reliable customer experience: My Websites, editor/save/preview, publish and republish, clear website-specific billing, safe one-time checkout and proration, basic profile/security, and basic support intake. Defer advanced analytics, duplication, AI support, advanced admin/SLA tooling, team collaboration, notification customization, and integrations marketplace.

Business rules:
- ₹300 / 30 days; ₹700 / 90 days; ₹1,200 / 180 days.
- One account-wide 24-hour trial for the first eligible website only.
- One entitlement is bound to one website/template. Editing and republishing do not reset or extend expiry.
- No automatic renewal; manual renewal only.
- Expiry pauses public publishing but preserves website content and editor access.
- Upgrade credit is calculated server-side in integer paise from unused value; a successful upgrade starts a full new target duration. A failed upgrade preserves the current entitlement.
- Closing Razorpay checkout is not proof of payment failure. Unknown provider state must remain recoverable; never create a second payable order until the original is reconciled.
- Payment activation requires server-side verified captured-payment evidence. Browser callbacks alone are not proof.

## Changes committed in this first-launch pass

- `71028ce8def8323422682e74fa3b539ae9d48a12` and `03e97dd1d20002ec42acd10ab896d3bde1ca58f1`: corrected all upgrade-reconciliation response calls to pass the request origin, preserving the endpoint's CORS response contract.
- `2ca8f24b20ee80c5a12e0e7ee5ea5638e4cb4352` and `3333ebcb6f5ceadefabeeda7373806de732d9c8b`: added and corrected a regression assertion for reconciliation response origin handling.
- `686ba909b3a7e8a2b1048aab297ac92be60e7203`: added Edit, Preview, Billing & Plans, and contextual Report a Problem entries to each website's three-dot menu.
- `f9f0e7111e03fb6b53f27e17384050a679f59039` and `c3d1f591c6ecbbfb70ede1d93827b62d231fc4cf`: improved the customer Billing & Plans overview with owner-scoped billing detail reads, plan/dates, remaining time, latest recorded amount/date, and a Manage This Website action. Support opened from a website preselects that website.
- `cc726437fdb1e2b0c836e410f73cb9388209a97a`: added static contract coverage for the first-launch billing and contextual support UI.
- `e6c982464151d8842de022a8b6ee00523992f9bc` / `5c859a71ed5c90b861bee47e48a8ead793316de5`: confirm the exact server-created Razorpay amount if the proration quote changes before order creation; declining leaves the same order recoverable and does not open checkout.
- `c1774439630ef7e0a4bdbde830179e0a85e5b032` / `2db6bfcac701d929074d036c12011619b5a3c221`: mark duplicate verified upgrade evidence as processed during idempotent replay, with a PGlite assertion.
- `39926d5638d057b73471f5300c4a25105b21bb77`: removed the unsafe `abandoned` status from the upgrade order proposal.
- `2e42a6f653281fe00dd25bc4285e7d3d89a6159a`: added proposal-only owner-scoped payment-history RPC with masked provider references.
- `5781736ce978d808c181d36216268d030ada3cca`: added feature-gated payment history UI; keep `VITE_SITE_BILLING_HISTORY_ENABLED` false until the proposal is approved and installed in the intended environment.
- `f78734231ee20aa311ca89cbef710192dc01ab38` / `652f13f68a342abea7dd965330142782aeaa49df`: added PGlite coverage for owner isolation and masked payment references. This test has **not** been run.
- `5781736ce978d808c181d36216268d030ada3cca` and `80a4f3b1c768a6fdb215d7793ac92f48c411fa87`: added the gated Payment History section and corrected paused/trial billing copy.
- `b585bfa4e656ec988407a95e5c96653c7500f4e2` / `bbe8bd2f461f41c83a608652486c9a7aa4660e78`: documented disabled-by-default billing-history and customer-support frontend release flags in `.env.example`.
- `c0dfc3ba6c2f15cb61f3e9cd33f90dc049f6ead7` / `0db64eeb2034f5617259b320b3519c11e1e4160b`: documented the Razorpay order lifecycle constraint and the required confirmation when the authoritative proration amount differs.
- `71e695df32d0a622dc4d57a2d2fd63a3ee0feb2f` / `518d7faa7aa53751c0048ce2fdfabe83cc31b7ea`: reconciliation now recognizes an already-paid upgrade after a lost browser response and searches Razorpay orders by exact receipt instead of only the newest 100 orders.
- `0fe6af640dddbb93d84b83880776d981186e6a78`: upgrade quotes now require the exact source plan/amount/order/payment to match a paid row in `private.site_publishing_orders`; a billing row alone cannot generate proration credit.
- `e60523dd061d67cd633974b5cb7aaa947f83e09b`, `c098daaff3a00e62e1e25b9847d8f8274261ca91`, `6c4a1c6b1e752e0c06182f0de81bda08bce7d449`, `ee752367173b7b31d02c0906f3384febd4ba3a1f`, `80e0bd49a2982efa6265c29e32e9db817a5a4f52`, and `90919e601b620f2ae5db3424f3c54e2801f6da09`: added PGlite and static contract coverage for paid-order recovery and rejection of proration when source payment evidence is missing. Tests remain **not run**.
- `c95d8699190036895210fe4639f50aaa6f5c9235`, `b523b515bcd8f498143f5c9c64a6ba445560343c`, `2e1a937fed53ca51398cdad150043621b97f0676`, `ffa4ac168a29e449b61d661d6f3fb1e5af7e2a77`, and `7f6d19d3381f19bff3d29b552b2ed247b40880ee`: added upgrade entries to payment history, explicit recovery-state labels, and PGlite/static contract coverage. Tests remain **not run**.
- `e7aaea7409dc66fdda55e18bc005568a0d5b6c57`: made payment-history row keys distinguish publishing and upgrade entries even when masked receipt references collide.
- `952a59e2af6dcc634d53aef58cd4fa2f65f3bb4b`, `16c4d202ff1920169597d0c30af15b01b0ce016b`, `ba0a330592ae551fd4383c88b9fb9318af762782`, `355cbe2cb1f6a1dbf1fb8d7e105c86bf332e5634`, `2517f865531b2c29e854e1184f6ed97b4a7d3ec4`, `3c96bb902a1be8d2c8a2701fb32ca79ebef1d529`, `43bd45e4344443855493db6c46899f3f983d611a`, `e13d153691136fa8f8fb34e637adcb0a54c62c0c`, `6f36d5550a1a22055f16d08b857878ceffe54c0a`, `4ef47aca0b93b51885a62162641537b58f86fb5d`, and `bf7176c13182ac05214fabcbf9461ca9bcb6ff13`: added idempotency conflict handling, paid/failed retry recovery, helper ACL hardening, regression coverage, a focused validation workflow, and its first contract-regex correction. The first workflow run failed before SQL/type-check stages; tests remain unverified.

## Verified boundaries and outstanding work

- No database migration or SQL proposal has been applied in this pass.
- No Testing001 or Production data was written.
- No deployment, live checkout, or payment activation was performed.
- No GitHub Actions workflow was triggered for the latest checkpoint commit. Static source-contract checks were inspected and passed, but no build, Node unit test, PGlite test, or browser E2E result is claimed.
- The upgrade quote/order/finalizer SQL remains proposal-only and must be validated against the exact disposable PostgreSQL 17 schema before any approval request. The quote now additionally requires a matching paid row in `private.site_publishing_orders` with the same owner, project, plan, amount, provider order ID, and provider payment ID.
- Upgrade reconciliation context includes `paid` orders so a lost browser response after successful finalization can be recovered as active without another provider call. For provider-order creation timeouts, reconciliation filters Razorpay's Orders API by the unique local receipt rather than scanning only the newest 100 orders.
- Customer payment history now includes both first-purchase publishing orders and prorated upgrade orders. It displays the actual amount charged for an upgrade, masks provider references, and distinguishes `preparing`, `awaiting_payment`, `checking_payment`, `failed`, and `paid` rather than collapsing every non-final state into generic processing. The RPC remains proposal-only and is gated off by default.
- Upgrade source-credit eligibility now requires matching immutable paid-payment evidence from either the first-purchase ledger or a prior paid upgrade ledger. The internal integer-paise proration helper has direct execution revoked from API roles.
- Upgrade reservation idempotency keys are now bound to one target plan. A cross-plan reuse returns a conflict; an already-paid retry returns a recoverable paid state; only a definitively rejected `failed` reservation is marked terminal so the browser can safely generate a new request key.
- Upgrade finalization now permits a newer published content version of the same template package while checkout is open. It still rejects a missing publication or a changed template package. Captured payment fulfillment is not blocked by disabling future Test Mode orders, and an existing idempotent reservation remains retrievable after new-order gates change.
- Customer payment history now returns a stable internal `order_id`; the UI keys rows by project, order kind and order ID, so masked receipt collisions cannot duplicate React keys. Provider references remain masked.
- Razorpay provider transport now permits only the upgrade receipt-filtered Orders lookup shape (`orders?count=100&receipt=upg_<32 lowercase hex>`), which the reconciliation Edge Function uses to find an older timed-out order by its exact local receipt. Other arbitrary receipt filters remain rejected. Added Node tests for the exact allowlist.
- Added dedicated upgrade webhook tests for raw-byte HMAC, strict `order.paid` parsing (paid order, captured payment, exact amount/currency/order binding), gateway `verify_jwt=false`, and evidence-before-fulfillment retry behavior. The focused workflow now includes these tests.
- Added `.github/workflows/payment-upgrade-focused-validation.yml`. Latest focused run `47406023847` completed **successfully**: Node source-contract tests, all three disposable PGlite tests, and Deno type-checking for the four upgrade Edge Functions passed.
- Added `.github/workflows/payment-upgrade-postgres17-validation.yml`. PostgreSQL 17 run `47405289974` completed **successfully** against a disposable `postgres:17` service for the proposal SQL. After assembling the atomic install package, run `47405539362` also completed **successfully**, applying that exact package transactionally and verifying quote, reservation, captured evidence, finalization, same-template republish, schema/checkout gate recovery, idempotent paid retry, and owner-scoped masked payment history.
- Both validation workflows use synthetic fixtures and disposable databases only. No remote Supabase URL, API key, or Production credential is configured; no proposal was applied to Testing001 or Production.
- The exact atomic approval package is `supabase/validation/site_payment_upgrade_install_package.sql` (Git blob SHA `58cf4a81568950b8e2c4264168e3a19770933375`). It wraps the order, quote, and payment-history proposal files in one transaction; `tests/site-studio/payment-upgrade-install-package.test.js` ensures it stays synchronized. The review manifest is `supabase/validation/SITE_PAYMENT_UPGRADE_INSTALL_PACKAGE.md`.
- The new upgrade reservation RPC also enforces `private.site_studio_schema_installation_ready()` for new orders, but retrieves an existing idempotency row before checking that gate. This mirrors the live Testing001 payment-order readiness barrier while preserving recovery for existing orders.
- Read-only Testing001 catalog review confirmed the expected existing project/version/publication/billing/one-time-order columns and the existing `private.site_studio_schema_installation_ready()` barrier. Its readiness marker was true at inspection time. The new upgrade reservation RPC now enforces this barrier for new payable orders, but checks idempotent retries first so existing orders remain recoverable if readiness later closes. The two upgrade ledger tables are absent from Testing001; none of the proposal SQL has been applied.
- Full payment receipt/history is not yet exposed in the customer workspace; the current billing overview shows the latest recorded payment only. Do not imply downloadable receipts exist.
- Support is currently basic ticket intake/history. Server-derived payment/event snapshots, customer-agent replies, and advanced admin triage remain deferred.
- Payment history UI is hidden unless `VITE_SITE_BILLING_HISTORY_ENABLED=true`; its RPC exists only in `supabase/validation/site_publishing_payment_history_rpc_proposal.sql`. Do not enable the flag until the exact proposal is approved, installed, and verified in that environment.
- Full downloadable tax invoices are not implemented. Payment history displays masked order/payment references only; do not call those references downloadable invoices.
- Razorpay's documented Orders API exposes `created`, `attempted`, and `paid` states; `created` remains until a payment attempt and `attempted` remains until capture. The documented Orders API endpoint list does not provide an order-cancel operation. See [Razorpay Orders API](https://hdfcbank-collectnow-docs.razorpay.com/api/orders/). Once a provider order exists, keep that exact order recoverable and block a different payable plan; checkout dismissal is not a terminal failure. Do not introduce an `abandoned` state unless Razorpay provides a documented, verified non-payable terminal operation.
- The new direct billing detail read selects from `public.site_billing_accounts` under its existing owner RLS policy; retain the owner filter and never expose provider secrets or raw payment payloads.
- Continue only on `feat/payment-entitlements-proration`. Keep PR #11 open/draft/unmerged. Do not apply schema changes, change Production settings, enable live payments, or deploy without the corresponding explicit approval.

## Next work sequence

1. The atomic SQL package and review manifest are ready. Do not install until explicit approval names Testing001 and package Git blob SHA `58cf4a81568950b8e2c4264168e3a19770933375`. Production installation requires separate approval.
2. Keep `VITE_SITE_BILLING_HISTORY_ENABLED=false` until the payment-history RPC is installed and verified in the relevant environment.
3. After separate approval to install the proposal in Testing001, run Preview browser E2E for first purchase, upgrade proration, provider uncertainty/recovery, duplicate/delayed webhooks, same-template republish during checkout, and payment-history rendering.
4. Independently review live Razorpay Test Mode credentials/webhook wiring and customer browser behavior without creating real customer charges.
5. Prepare a separate Production snapshot/readiness report and exact Production SQL package. Do not install, enable live payments, or deploy without explicit Production approval.
6. Tax invoices remain unimplemented; do not represent masked payment-history references as invoices.

---

# UJJWAL — BringMyWeb Development Handover

**Last updated:** 2026-11-30  
**Purpose:** Single handover document for the next development session. Read this file before changing code, database objects, payment flows, or deployments.

## 1. Product outcome — do not reinterpret

The Publish action must feel immediate and must complete the real customer outcome:

1. User clicks **Publish**.
2. Show exactly four choices:
   - **24-hour free trial** — ₹0, exactly 24 hours from successful activation; once per account and tied to the first eligible website.
   - **1 month** — ₹300, 30 days.
   - **3 months** — ₹700, 90 days.
   - **6 months** — ₹1,200, 180 days.
3. Trial needs no payment details. Paid plans are one-time payments, manual renewal, no auto-renew.
4. Trial activation publishes the selected saved draft immediately after the database confirms the claim.
5. Paid activation publishes only after server-side Razorpay Test Mode signature verification and provider-confirmed captured payment.
6. A failed/cancelled/unverified payment never publishes the site.
7. At the exact entitlement deadline, public access stops automatically. Keep the website, editor, content, and assets saved; only publication becomes private/draft.
8. A second website on the same account cannot claim another free trial; it requires a paid plan.
9. Avoid needless loading/spinners and duplicate clicks, but never show success before the server confirms it.

## 2. Project boundaries

| Item | Value |
|---|---|
| GitHub repository | https://github.com/black-jee/bringmyweb-backup |
| Working branch | `fix/razorpay-testing001-preview-cors` |
| Branch head at handover | `15e6b524e236104226f102805ae2769f056571d0` |
| Existing PR | https://github.com/black-jee/bringmyweb-backup/pull/2 |
| Supabase environment | **Testing001 only** |
| Supabase project ref | `vctyqqzedytovfsayqae` |
| Supabase link | `link_6b0b1289671c8191a8e5f83c325cbd58` (Testing 001) |
| Vercel project | `bringmyweb-backup` |
| Vercel project ID | `prj_8ssIkUpidHowa24kTzdVVfRX0UwL` |
| Vercel Preview | https://bringmyweb-backup-git-fix-razorpay-testing001-f8a5f3-black-jee.vercel.app |

**Hard rules**
- Never touch the Primary/Production Supabase project.
- Never run real/live payments. Razorpay must remain in Test Mode.
- Keep PR #2 open, draft, and unmerged.
- Do not delete, overwrite, or reclassify existing customer sites or billing records.
- Do not weaken RLS, CI, payment verification, rate/byte limits, or account-deletion guards to make a test pass.
- Do not claim a deployment, test, or CI run passed unless its actual result was inspected.
- Do not ask the user to re-enter credentials/secrets. Never put secrets in this file, commits, logs, or client code.
- No paid infrastructure upgrades or Supabase branches without checking cost first.

## 3. Current verified state

### Git / PR / Preview
- PR #2 is open and its stated scope is the Preview Razorpay checkout CORS helper and its regression test.
- Last verified branch commit: `239bd7be48408c74f24baf90c14c2c717dec54b5`.
- Previously reported Preview deployment was READY at the URL above. Recheck the exact deployment before claiming current readiness.
- Do not merge PR #2.

### Payment integration
- Test Mode Edge Functions are deployed:
  - `create-site-test-payment-order` v10
  - `verify-site-test-payment` v10
  - `razorpay-test-order-webhook` v7
- Standard publishing functions also exist; do not confuse their subscription-era flow with the Preview one-time Test Mode lane.
- Test Mode database switch was verified as enabled in `private.site_test_payment_lane_settings`.
- The Test Mode payment finalizer validates exact order/payment references and amount/currency, and publishes the selected saved draft atomically. Confirm the deployed function version and current database function definition before changing it.
- Existing Razorpay webhook endpoints are already configured in Test Mode. Do not recreate them.
- Vercel frontend feature flag `VITE_SITE_TEST_PAYMENT_LANE_ENABLED` was not configured at the last check. Do not enable it until the entitlement, public-access, and asset-delivery paths are safe and tested.

### Testing001 database
- Project status was verified `ACTIVE_HEALTHY`, PostgreSQL 17.
- There are **19 currently published sites**.
- `site_billing_accounts` had **31 rows**: **22 `legacy_review`**, 9 `paused`.
- Existing `site_billing_accounts` constraints currently accept amounts 30000/70000/120000 INR and plans `publish_1_month`, `publish_3_months`, `publish_6_months`.
- Test payment lane setting: enabled.
- Existing scheduled function `public.expire_site_publication_entitlements(timestamptz, integer)` exists. It locks a bounded batch, pauses expired billing rows, sets publication false, and returns projects to draft while retaining saved versions/content.
- Current first-publication trigger is still the old per-site trigger: `AFTER INSERT ON site_publications`; it inserts a trial row for each first-published project. This does **not** enforce one trial per account.
- Missing at last check:
  - `private.site_account_trial_claims`
  - `private.claim_site_account_trial(uuid)`
  - `public.get_my_site_publishing_entitlement(uuid)`
  - `public.get_public_site_availability(text)`
  - `public.site_project_has_public_entitlement(uuid)`
- `public.get_published_site(text)` currently returns a published site without checking the billing entitlement.
- Storage bucket `site-studio-assets` is currently public. It contains 4 objects (~1.27 MB total; largest ~0.74 MB). Only an owner DELETE policy was seen in the inspected policies, but the bucket's public setting itself exposes public object URLs.
- Public asset Edge Function `site-public-asset` is deliberately hard-disabled (503) pending request/byte abuse controls and end-to-end validation.
- Do not make the bucket private until the public proxy and both asset URL/render paths are deployed and verified. Otherwise existing published websites can lose images.

## 4. Existing source proposals and migration references

Read and review these before modifying SQL; several are explicitly **proposal-only**, not applied migrations:

- `supabase/validation/site_studio_account_trial_claim_proposal.sql`
- `supabase/validation/site_studio_selected_site_trial_publication_integration_proposal.sql`
- `supabase/validation/site_studio_public_entitlement_enforcement_proposal.sql`
- `supabase/validation/site_studio_publish_rpc_entitlement_guard_proposal.sql`
- `supabase/validation/site_studio_one_time_orders_proposal.sql`
- `supabase/validation/site_studio_private_asset_delivery_proposal.sql`
- `supabase/validation/site_studio_public_asset_abuse_budget_proposal.sql`

Already present in Testing001 migration history include:
- `site_studio_billing_trial_foundation`
- `site_studio_entitlement_lifecycle`
- `site_studio_entitlement_expiry_idempotency`
- `site_studio_one_time_publishing_orders`
- Test payment ledger, retry/reuse, verified-publication and paid-order-reconciliation migrations.

Do not reapply already-recorded migrations. The local migration filenames and remote migration versions have had naming/timestamp drift; use `list_migrations` and inspect live function/table definitions before each change.

## 5. Critical code-review finding — do not blindly apply the trial trigger proposal

The current proposal `site_studio_selected_site_trial_publication_integration_proposal.sql` has an owner check that compares `new.owner_user_id` with `auth.uid()` for publication inserts/updates. The paid Test Mode finalizer calls the database using the service-role Edge Function context, where `auth.uid()` is null. Applying that proposal unchanged can reject a legitimate paid publication.

Before applying the trigger integration:
1. Design a narrowly scoped and testable service-role path for the trusted payment finalizer.
2. Preserve owner checks for normal authenticated client publication.
3. Keep the paid path limited to the already verified order/project/owner context; never trust a client-supplied role or owner ID.
4. Test both authenticated trial publication and service-role paid publication.
5. Test retries, concurrent claims, and true-to-true publication updates.
6. Ensure the existing immutable trial timestamp trigger is respected.

This is a real blocker, not a reason to bypass authorization.

## 6. Safe implementation order

1. Re-read this handover and current branch/PR state.
2. Capture a pre-change inventory of migrations, constraints, RLS policies, triggers, scheduled jobs, 19 published sites, 31 billing rows, and Storage objects. Keep customer PII and secrets out of Git.
3. Establish a recoverable snapshot/rollback path before schema changes. The available Supabase connector exposes migration listing and SQL, but no direct database export/backup operation. Do not claim a full backup exists unless independently verified. Prefer an approved provider backup or a verified data export; migrations must be transactional and have a tested reverse/restore plan.
4. Add the account-wide immutable trial claim and owner-scoped entitlement-status RPC.
5. Correct and test the first-publication trigger for trial and trusted paid-finalizer paths.
6. Add the canonical public entitlement predicate and public availability hint with enforcement disabled by default. Preserve `legacy_review` sites while grandfathering is unresolved.
7. Wire the publication RPC/one-time paid finalization consistently. Keep exact prices and durations server-derived.
8. Implement request and byte ceilings for the public asset proxy. Test all asset URL resolution paths.
9. Only after proxy validation, migrate Storage safely and verify all current public sites still render.
10. Enable public entitlement enforcement only after read, write, asset, review, enquiry, form, and expiry paths all use the same entitlement predicate.
11. Connect the Publish UI and frontend feature flag; verify trial/paid activation and expiry with Test Mode and synthetic test accounts.
12. Run targeted tests, full CI once, inspect actual logs, deploy Preview, and recheck all acceptance criteria. Keep PR #2 draft/open/unmerged.

## 7. Acceptance tests — all required

- New eligible account sees trial and three paid plans.
- Trial claim is atomic, idempotent for the same site, and impossible for a second site on the same account.
- Trial ends at claim timestamp + exactly 24 hours (not midnight/calendar-day rounding).
- Trial site becomes private at expiry while draft/content/assets remain saved.
- Each paid plan maps server-side to exact amount and duration: ₹300/30d, ₹700/90d, ₹1,200/180d.
- Invalid signature, failed/cancelled payment, wrong amount/currency, wrong owner/project, or non-captured payment never publishes.
- Duplicate webhook/finalizer calls do not create duplicate entitlements or publications.
- A successful Test Mode payment publishes the exact selected draft and returns the public URL.
- Existing 19 sites and all 22 `legacy_review` billing records remain unchanged and accessible under the grandfathered policy.
- A public Storage URL cannot bypass expiry after private asset delivery is activated.
- Expiry worker is bounded, idempotent, and does not delete content.
- No live Razorpay mode, Production database, Production domain, or existing billing record is changed.
## 8. Session status / next developer action

**User approval:** On 2026-11-29, user explicitly approved continuing the reviewed migration work on **Testing001 only**. This does not authorize Production changes, real payments, PR merge, or unreviewed destructive changes.

**Schema migrations applied to Testing001 only (server-recorded versions):**
- `20261128190550` — `site_studio_account_trial_claim`
- `20261128190727` — `site_studio_selected_site_trial_publication_integration`
- `20261128190836` — `site_studio_public_entitlement_enforcement`
- `20261128191744` — `site_test_payment_expired_entitlement_renewal`

The trial trigger was adapted before application: normal authenticated publication is still owner-bound, while the trusted service-role paid finalizer is recognized through the signed JWT role claim. The public entitlement enforcement singleton remains **OFF**. The bucket remains public and the asset proxy remains hard-disabled. Frontend trial and paid buttons remain gated; do not turn them on yet.

**Verified transactional tests (all rolled back; no synthetic records persisted):**
- Owner entitlement RPC returns `eligible` for a genuinely new draft.
- Trial claim succeeds once, same-site retry is idempotent, and a second project on the same account is rejected.
- Trial publication trigger creates the immutable 24-hour claim and billing window; the second-site publication is blocked.
- Service-role Test Mode finalizer can atomically create a paid entitlement and publish the exact saved draft; a retry returns `applied=false`.
- New second-site Test Mode order creation returns the correct server-derived amount/duration.
- Test Mode order creation for an expired-trial billing row returns the correct paid-plan order (the test row/order were rolled back).
- Anonymous visitor access was tested in a transaction with public enforcement temporarily enabled: all 19 current sites remained visible because all 19 have `legacy_review` billing rows.
- Full expired-trial paid-finalizer renewal (including the publication UPSERT) still needs a complete transactional end-to-end test. Do not mark this acceptance item passed yet.
- Final post-test inventory: 19 published sites; 22 `legacy_review` and 9 `paused` billing rows; 0 trial claims; 0 synthetic orders; 0 synthetic billing rows. Enforcement flag remains OFF.

**Advisor baseline after these migrations:** private-schema RLS-without-policy findings remain intentional for service-only tables; the new public SECURITY DEFINER helpers are intentionally callable by anon/authenticated because they return only public-safe availability/boolean information, while the owner status RPC checks `auth.uid()`. Existing advisor warnings remain documented; do not mass-revoke intended RPC access. Performance advisor currently reports 12 unindexed foreign keys, 32 unused-index notices, and 4 multiple-permissive-policy notices.

**Backup limitation:** no direct database export/backup operation is exposed by the connected Supabase tools. The migrations are additive or replace policy/function definitions, and the data invariants above were rechecked, but this is not a full external backup. Do not perform destructive data/storage changes without a verified provider backup/export route.

**Next action:** finish and test expired-trial paid finalization end to end; then implement the trial button using the owner-scoped entitlement read and `public.publish_site_version(p_site_draft_id,p_expected_revision)`. Next finish the full expired-trial paid-finalizer renewal test, then build and test public asset abuse-budget controls and the proxy before making Storage private. Keep all feature flags OFF until those end-to-end checks pass. Update this file after every material change with commit SHA, migration version, actual test results, and deployment URL.


## 10. Latest pre-change verification (2026-11-29)

- Publication integrity preflight: 19 published rows; **0** project-owner mismatches, **0** missing version references, **0** version-owner mismatches.
- Site inventory: 107 projects total, 19 currently in published status.
- Billing inventory reconfirmed: 22 `legacy_review`, 9 `paused`; no billing rows were edited.
- Storage inventory reconfirmed: 4 objects, 1,274,308 bytes total, 0 objects with unknown size metadata.
- Security advisor baseline includes private-schema RLS-without-policy informational findings (expected for service-only private tables), intentional authenticated SECURITY DEFINER RPC warnings, and leaked-password protection disabled. These findings must be triaged individually; do not mass-revoke legitimate owner RPC access.
- Performance advisor baseline includes 11 unindexed foreign keys and unused-index notices. Do not add unrelated schema work to the Publish release.
- This was the pre-migration inventory baseline; subsequent migration and test outcomes are recorded in Section 11.
- Supabase connector does not expose a direct database export/backup operation. Do not describe the in-database state as a full backup. Before a schema migration that can affect customer visibility, confirm a provider backup/export route or maintain an explicitly documented, tested rollback plan. No Supabase branch was created (no paid branch/compute introduced).


## 12. Latest continuation (2026-11-29)

**Additional migration applied to Testing001:** `20261128192208` — `site_studio_publish_activation_release_gate`.

- The private trial-claim primitive, public Test Mode order creation RPC, and paid finalizer now require `private.site_billing_enforcement_settings.public_enforcement_enabled=true` before creating/activating a new entitlement. This is a database-side gate, not merely a frontend flag.
- The singleton remains **false**. A rolled-back test confirmed both a trial claim and a paid Test Mode order are rejected with `site_publishing_entitlements_not_released` while the gate is false.
- The frontend now has a real trial activation handler calling `public.publish_site_version(p_site_draft_id,p_expected_revision)`. It validates the server response, sets the public link, refreshes My Sites, and shows the 24-hour expiry.
- Frontend release gates require all of:
  - `VITE_SITE_TRIAL_ACTIVATION_ENABLED=true` for trial activation,
  - `VITE_SITE_TEST_PAYMENT_LANE_ENABLED=true` for paid Test Mode checkout,
  - `VITE_SITE_PUBLIC_ENTITLEMENT_ENFORCEMENT_ENABLED=true`,
  - `VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY=true`.
  None of these flags were enabled by this session. Do not set them until the private asset proxy is fully released and the database enforcement singleton is deliberately enabled.
- The paid checkout feature flag is now additionally constrained by the public-entitlement and private-asset flags. This prevents accidental checkout activation while a direct public Storage URL could bypass expiry.
- The Vercel Preview build for latest code commit `15e6b524e236104226f102805ae2769f056571d0` was still BUILDING at the last check; recheck the deployment and actual build logs before claiming it is ready.
- PR #2 remains open, draft, and unmerged. Production remains untouched.


## 13. Asset proxy limiter integration (2026-11-29)

**Testing001 migration applied:** `20261128193326_site_studio_public_asset_abuse_budget`. The design reference is now updated at `supabase/validation/site_studio_public_asset_abuse_budget_proposal.sql`; the applied migration is tracked in `supabase/migrations/20261129150000_site_studio_public_asset_abuse_budget.sql`.

- Added private 60-second fixed-window request and byte counters with atomic global-then-project row locks.
- Both reservation RPCs are service-role-only; direct table grants are revoked for anon, authenticated, and service_role. Counter cleanup is bounded and older than 48 hours; no scheduled cleanup job was created.
- Updated the Edge proxy to verify public entitlement before consuming budget, reserve request capacity before project/version/Storage reads, inspect object metadata, reserve the full **5 MiB bucket upload ceiling** before download, and serve only supported image types up to 3 MiB.
- The real bucket currently allows 5 MiB uploads. The proxy reserves 5 MiB conservatively but rejects assets over 3 MiB. This avoids under-accounting if metadata changes between inspection and download. Future private release still requires the reviewed bucket migration to lower the actual cap to 3 MiB.
- Concurrent Testing001 RPC check: two simultaneous request reservations against a per-project limit of 1 returned exactly one `true` and one `false`; two simultaneous 5 MiB byte reservations against a 5 MiB ceiling returned exactly one `true` and one `false`. Synthetic counter rows were deleted immediately after the test.
- Edge Function `site-public-asset` deployed to Testing001, version 1, ACTIVE. It checks the database-side delivery gate before Storage access. The gate is false, so the endpoint remains closed.
- A further guard migration `20261128193640_site_studio_asset_delivery_bucket_guard` was applied. Both the publication release gate and Edge delivery gate now require: entitlement enforcement enabled, private asset delivery enabled, bucket `public=false`, bucket file cap exactly 3 MiB, and the expected image MIME types. The current bucket is still public with a 5 MiB cap, so both gates remain false.
- The asset budget SQL is present in two historical Testing001 migration entries (`site_public_asset_proxy_budget` and `site_studio_public_asset_abuse_budget`). The latter is the reviewed version with 5 MiB reservation; do not remove or rewrite migration history.
- Vercel build failures were traced to stale contract tests that still expected the proxy not to call its budget RPCs and expected a 3 MiB reservation. Those tests were updated to match the deployed integration and the 5 MiB conservative reservation.
- No Storage bucket visibility, upload limit, or object was changed. All 19 existing published sites remain intact. No Production changes were made.
- Latest code commit at this update: `b61ac5b27fe6efd8082a1e398dc06742a7794f69`. The Preview build triggered by the latest changes still needs a final status/log check.


## 14. Preview build dependency-age blocker (2026-11-29)

- The failed Preview build was traced to Deno 2.9's default 24-hour dependency-age rule rejecting the transitive `npm:@babel/traverse@^7.29.16` resolution used by the Deno runtime test graph.
- Added root `deno.json` with the 24-hour age gate retained for all dependencies and a single exact-package exception for `npm:@babel/traverse`. The whole age gate was not disabled.
- Added a Node contract test to ensure the 24-hour policy and exact exception remain intentional.
- This is a narrow supply-chain tradeoff to avoid waiting for the package age window; re-evaluate the exception once the Deno dependency graph is locked/reproducible. Do not broaden the exclusion.
- Latest commit for this fix: `ca3d1b4ac0a6b76445b5f82d759de7688fa7e36a`. Preview build result must be checked from Vercel logs before declaring green.


## 15. Preview test follow-up (2026-11-29)

- The Deno 24-hour dependency-age blocker is resolved narrowly: the Vercel build passed the Deno test setup and continued into the SQL/runtime and Node test suites. The 24-hour default remains active except for exact package `npm:@babel/traverse`.
- The first completed Node test run reported **1,084 passed / 2 failed**. Both failures were stale assertions after the legitimate trial activation path was added:
  1. `app-contract.test.js` previously forbade every client `publish_site_version` call. It now asserts that only the dedicated owner-scoped trial handler calls it; the editor's generic Publish callback still only opens plan selection.
  2. `advanced-editor-integration.test.js` previously included the trial handler in the generic editor callback slice. It now scopes the assertion to the editor callback alone.
- Fix commits: `d0a6d3ac3db13c4fa8aa44c555534eb2acc230b7` and `e74eaa436e94b4e265b78bd8cfd522a21e4f646f`.
- The next Vercel Preview deployment for commit `e74eaa436e94b4e265b78bd8cfd522a21e4f646f` was queued at the last check; no successful build or READY deployment is claimed yet.
- Testing001 data invariant recheck: 19 published sites, 22 `legacy_review` billing rows, 9 `paused` rows, 0 trial claims, 0 synthetic orders, 0 synthetic budget rows.
- The new public asset Edge Function is active but returns unavailable until its database delivery gate is satisfied. Both database release gates remain false. The Storage bucket is still public with a 5 MiB limit. Do not enable any frontend flag or publish trial/paid entitlements yet.
- PR #2 remains open/draft/unmerged; Production remains untouched.


## 16. Verified Preview build (2026-11-29)

- Vercel deployment `dpl_87VfTrG2Cq9cX1JutG21uPHMUnr4` for code commit `e74eaa436e94b4e265b78bd8cfd522a21e4f646f` reached **READY**.
- The Vercel commit status is **success**.
- The build ran the Deno edge tests/type checks, all seven PGlite billing/entitlement/asset-budget SQL suites, and the Node Site Studio suite. The Node suite reported **1,087 passed, 0 failed**. The PGlite SQL stage completed and the build proceeded to the Node suite, so it passed.
- Preview alias: `https://bringmyweb-backup-git-fix-razorpaytesting001-f8a5f3-black-jee.vercel.app`.
- PR #2 is still open, draft, and unmerged. Latest code commit with a verified READY build is `e74eaa436e94b4e265b78bd8cfd522a21e4f646f`. The latest branch commit after the code build is documentation-only; no application code changed after the READY build.
- This is a Preview deployment only. It is not a Production deployment and does not mean trial/paid publishing is released.


## 17. Preview-only private asset delivery (2026-11-29)

**Migrations applied to Testing001:**
- `20261128193640_site_studio_asset_delivery_bucket_guard`
- `20261128194539_site_studio_preview_private_asset_bucket`
- `20261128194915_site_studio_preview_publish_activation_switch`

**Isolation design (important):**
- Vercel Production uses the same Testing001 Supabase project URL, so the existing shared `site-studio-assets` bucket must not be made private.
- Created a separate `site-studio-assets-private` bucket: private, 3 MiB max object size, JPEG/PNG/WebP/AVIF only.
- Existing `site-studio-assets` remains public with its original 5 MiB limit. No objects were moved or deleted. All four existing objects remain in the legacy bucket.
- Preview uploads use the new private bucket. Owner previews sign URLs from the private bucket and fall back to legacy public URLs only for pre-existing draft assets.
- Preview public pages call `get_preview_published_site`, which checks a Preview-specific entitlement predicate regardless of the global Production enforcement switch. All 19 existing legacy-review published sites remain visible.
- The public asset Edge Function checks Preview entitlement, consumes request and byte budgets, reads private-bucket assets first, and falls back to the legacy public bucket only for older objects. It returns no-store responses. Function version 2 is ACTIVE.
- Account deletion now removes objects from both buckets; private paths are tagged in the existing deletion manifest with the `private:` prefix so retries remain compatible with old jobs.
- Added a separate `preview_publishing_enabled` switch. Current Testing001 settings are:
  - `private_asset_delivery_enabled=true`
  - `preview_publishing_enabled=false`
  - `public_enforcement_enabled=false`
- Therefore Preview image delivery is enabled, but trial claims and paid Test Mode orders remain blocked at the database layer. The frontend trial and paid-checkout flags are also still absent/off. No payment can be initiated through the UI yet.
- Vercel `VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY=true` and `VITE_SITE_PUBLIC_ENTITLEMENT_ENFORCEMENT_ENABLED=true` are scoped only to the Preview branch `fix/razorpay-testing001-preview-cors`. Production environment variables were not changed.
- A transactional check confirmed asset delivery can be enabled while both Preview publishing and global enforcement remain disabled.
- Storage inventory before private-bucket release: four legacy objects, all under 3 MiB; one belongs to a currently published site. The new private bucket is empty. No anonymous SELECT policy exists for the private bucket; owner upload/read/delete policies are scoped to project ownership.
- Current invariants: 19 published sites, 22 legacy_review billing rows, 9 paused rows, 0 trial claims, 0 synthetic payment orders, 0 synthetic budget rows. No Production bucket or data changes.

**Verified Preview build:**
- Deployment `dpl_8FKQhgndywsFsFtEAvbBrcrQoTYN` reached **READY** for code commit `46d1f73005f6c57ba456949d355aca0d0d39d2ea`.
- Vercel commit status: **success**.
- Node Site Studio suite: **1,088 passed, 0 failed**.
- Deno Edge tests: **7 passed, 0 failed**.
- PGlite SQL/runtime suites, including one-time orders, entitlement, trial expiry, and asset budgets, completed successfully.
- Preview URL: `https://bringmyweb-backup-git-fix-razorpaytesting001-f8a5f3-black-jee.vercel.app`.
- PR #2 remains open/draft/unmerged. Production remains untouched.

**Next:** perform a browser-level check of a public legacy image through the proxy and an owner preview using a private-bucket upload; then keep the publishing switch off until Production-vs-Preview public-site isolation is fully verified. Do not enable trial or paid UI flags yet.

## 9. Useful URLs

- Repository: https://github.com/black-jee/bringmyweb-backup
- PR #2 (keep draft): https://github.com/black-jee/bringmyweb-backup/pull/2- Preview: https://bringmyweb-backup-git-fix-razorpay-testing001-f8a5f3-black-jee.vercel.app
- Supabase project: https://supabase.com/dashboard/project/vctyqqzedytovfsayqae


## 18. Live activation isolation and payment reconciliation audit (2026-11-29)

**Latest branch/deployment recheck**
- Branch: `fix/razorpay-testing001-preview-cors`.
- Latest branch commit observed: `88afe379955ce18ebe25c0a49a639fdb51424e30` (documentation-only).
- Latest Preview deployment: `dpl_HLT9uTec8UM11X9M3DmwxHDDjEAR`, **READY**, alias `https://bringmyweb-backup-git-fix-razorpaytesting001-f8a5f3-black-jee.vercel.app`.
- Preview root returned HTTP 200 and the Vite HTML shell. This is not a browser-JavaScript or asset-proxy smoke test.
- Edge Function `site-public-asset` is ACTIVE v2 with `verify_jwt=false`. Direct HTTP asset delivery was not verifiable through the available fetch path; do not claim image proxy success yet.

**Current Testing001 database recheck**
- `public_enforcement_enabled=false`
- `private_asset_delivery_enabled=true`
- `preview_publishing_enabled=false`
- Test payment lane setting `enabled=true` (database setting only; frontend checkout remains gated).
- 19 published projects; 22 `legacy_review` billing rows; 9 `paused` billing rows; 0 account trial claims.
- Current Test Mode ledger contains **2 `created` orders and 1 `paid` order**. The paid row is a verified ₹700 / 90-day order, but its project remains `draft`, has no publication row, and has no matching billing entitlement row. This is a real reconciliation blocker. Preserve it; do not delete it, create another payment, or report the paid publishing flow as passed.
- Existing legacy Storage bucket still has four objects; the private Preview bucket has not yet been proven through an actual browser upload/render test.
- These counts supersede older handover statements that said zero test orders. Do not assume the test ledger is empty.

**Confirmed Production/Preview publication collision**
- The Production public app still calls `public.get_published_site`.
- Its current helper `public.site_project_has_public_entitlement` returns `true` early while `public_enforcement_enabled=false`, after checking the ordinary `site_publications` row and project/version ownership.
- The Preview trial UI currently calls `public.publish_site_version`, which writes to the shared `public.site_publications` table. The Test Mode paid finalizer `public.complete_site_test_payment_order` also writes to that same table.
- Therefore enabling the Preview gate and UI flags now would allow newly Preview-published rows to be resolved by the Production app's legacy resolver. The Preview-specific `get_preview_published_site` does not prevent this cross-environment visibility.
- Do **not** turn on `preview_publishing_enabled`, `VITE_SITE_TRIAL_ACTIVATION_ENABLED`, or `VITE_SITE_TEST_PAYMENT_LANE_ENABLED` until this is fixed.

**Required next implementation — keep Production resolver unchanged**
1. Add a Preview-only publication record/table in the private schema, keyed by project and owner and bound to a specific immutable site version. Do not insert Preview trial/paid publication rows into shared `public.site_publications`.
2. Add an owner-authenticated Preview trial publication RPC that validates draft revision, claims the single account trial, creates the immutable 24-hour billing entitlement, and writes only the Preview publication record atomically.
3. Change the Test Mode paid finalizer to write only the Preview publication record after the existing Edge Function independently re-fetches and verifies the captured Test Mode payment. Keep webhook/finalizer idempotency.
4. Change the Preview public resolver and Preview entitlement predicate to read the Preview publication record. Keep the Production `get_published_site` path and its shared publication table unchanged.
5. Update expiry processing so a Preview expiry disables only the Preview publication record while preserving the project, draft, versions, editor access, and assets. Public access must fail closed even if the expiry worker is delayed.
6. Ensure Preview asset proxy checks the Preview publication record plus current entitlement; direct Storage URLs must not bypass expiry.
7. Add SQL/PGlite tests proving: Preview publication never creates a shared `site_publications` row; Production resolver cannot see a Preview-only publication; Preview resolver can; exact 24-hour expiry blocks Preview resolver; content/assets remain; paid Test Mode finalization is idempotent.
8. Reconcile the existing verified ₹700 / 90-day paid Test Mode order only after the new Preview-only finalizer is deployed and the reconciliation Edge Function revalidates provider payment. Never charge again for that order.
9. Only after browser asset delivery and all acceptance tests pass, enable the Preview database switch and Preview-only Vercel flags.

**Safety**
- No Production Vercel deployment, Production environment-variable change, Primary Supabase project, live payment, customer billing row, or existing publication row was changed during this audit.
- PR #2 remains draft/open/unmerged.

## 19. Production publishing activation — user-approved direction (2026-11-29)

**This section supersedes the earlier Preview-only / Production-not-authorized instructions in Sections 2, 8, 17, and 18.** The user explicitly clarified that this is a test system and directed us to stop spending time on Preview-versus-Production isolation, use the Vercel Production deployment, and make the publishing flow work. The active app continues to use the already-configured Testing001 Supabase project `vctyqqzedytovfsayqae`; the Primary Supabase project was not changed. Razorpay remains Test Mode only.

### Production deployment
- Vercel Production deployment: `dpl_GaxTBbkC1mV5h3b3KbcWiD4HHVxw`.
- Status: **READY**.
- Commit: `9c2badc10a7b59da3b1786a57223621a47adb14f`.
- Production aliases include:
  - https://bringmyweb-backup.vercel.app
  - https://bringmyweb-backup-black-jee.vercel.app
- Production root returned HTTP 200. A known published-site path also returned the Vite HTML shell with HTTP 200. These fetches do not execute client JavaScript and are not proof of a full browser-rendered website.
- Vercel project SSO protection was disabled because the project had `all_except_custom_domains` protection and no custom domains; public customer websites on the Vercel aliases must be reachable without a Vercel team login.
- Runtime error scan for the deployment's initial window: no runtime errors found; no error/fatal runtime log entries returned.

### Production-only frontend environment flags enabled
All five were created for the Vercel **Production** target before the deployment:
- `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY=true`
- `VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY=true`
- `VITE_SITE_PUBLIC_ENTITLEMENT_ENFORCEMENT_ENABLED=true`
- `VITE_SITE_TRIAL_ACTIVATION_ENABLED=true`
- `VITE_SITE_TEST_PAYMENT_LANE_ENABLED=true`

The Preview branch-scoped variables remain separate and unchanged. The Production bundle now uses the entitlement-aware public resolver and the private-first asset delivery path. The existing Preview-named resolver/release gate is being reused as the single shared publishing lane; this is not a separate database or a separate Preview-only product.

### Testing001 database activation
- `private.site_billing_enforcement_settings` now has:
  - `private_asset_delivery_enabled=true`
  - `preview_publishing_enabled=true` (reused as the shared publishing activation switch)
  - `public_enforcement_enabled=false` (the legacy resolver's global switch remains off; the deployed Production frontend calls the entitlement-aware resolver instead).
- Live checks returned `site_preview_publishing_release_ready()=true` and `site_public_asset_delivery_is_enabled()=true`.
- Existing `site-studio-assets` bucket remains public and unchanged; new uploads use `site-studio-assets-private` (private, 3 MiB, JPEG/PNG/WebP/AVIF). The Edge proxy reads private assets first and falls back to legacy public assets for existing objects.
- The `site-public-asset` Edge Function is ACTIVE v2 with `verify_jwt=false`; its code checks current entitlement, request/byte budgets, referenced asset IDs, and object metadata before serving.
- A live SQL check confirmed the entitlement-aware resolver returns an existing `legacy_review` published site. The public HTTP fetch returned the SPA shell only; an actual image response through the Edge proxy and a browser-rendered owner preview remain unverified.
- Expiry cron job `select public.expire_site_publication_entitlements();` is scheduled every minute. The public resolver independently checks entitlement timestamps, so expiry does not depend solely on the worker.

### Verified plan policy
The shared plan source currently defines:
- Trial: ₹0, 24 hours, no payment method, once per account, one website.
- 1 month: ₹300, 30 days.
- 3 months: ₹700, 90 days.
- 6 months: ₹1,200, 180 days.
- Paid plans are one-time, manual renewal, no auto-renewal.
- Trial and paid frontend flags are now enabled in Production. A complete real-browser user activation has not yet been demonstrated in this session.

### Existing Test Mode order reconciliation — still outstanding
- Current Test Mode ledger: **2 `created` orders and 1 `paid` order**.
- The paid order is a previously verified ₹700 / 90-day Test Mode order with stored provider order/payment references and a successful verification timestamp. Its project is still draft and has no publication or billing entitlement row.
- The paid-order repair guard in `public.complete_site_test_payment_order` was updated by the Testing001 migration `site_test_payment_verified_paid_order_repair` so a verified paid order can be repaired without requiring a pre-existing billing row; the entitlement period is anchored to the original paid timestamp and an already-expired order is rejected.
- A direct SQL attempt to run the finalizer was rejected by the publication trigger because the trigger requires the trusted service-role JWT claim. Do not bypass that trigger or claim the order is repaired.
- The deployed `reconcile-site-test-payment-order` Edge Function is ACTIVE v7 and independently re-fetches the Razorpay Test Mode order and captured payment. It requires server-side service-role and reconciliation-token credentials; those credentials are not available through this connector, so the recovery endpoint has not yet been invoked.
- Preserve the paid order. Do not charge again or create a substitute payment to hide this unresolved reconciliation.

### Remaining acceptance work
1. Perform a real browser sign-in and verify the Publish modal displays the four options and the trial/paid buttons work.
2. Complete one eligible account's 24-hour trial activation and confirm its public URL renders; confirm a second website on that account cannot claim another trial.
3. Complete one fresh Razorpay **Test Mode** payment for each paid plan as needed; confirm captured payment publishes the selected site and exact server-derived duration. Never use Live mode.
4. Invoke the authorized server-side reconciliation path for the already-paid ₹700 Test Mode order; do not create a second charge.
5. Test an actual image response through `site-public-asset`, both a legacy public-bucket asset and a new private-bucket asset, and confirm expiry blocks public access while content remains saved.
6. Recheck Production runtime logs and all 19 legacy published sites after browser tests.
7. Keep PR #2 open, draft, and unmerged.

**Current truth:** Production deployment is READY and the database/frontend publishing gates are enabled. The Publish system is activated for Production, but full browser-level trial, fresh-payment, and asset-delivery acceptance is still outstanding. The existing verified paid order is preserved but not yet repaired.


## 20. Preview checkout CORS and trial activation repair (2026-11-29)

**User-reported failures**
- Preview checkout displayed: `The Preview could not prepare a verified Razorpay Test Mode order. Failed to send a request to the Edge Function`.
- The 24-hour trial button did not activate.

**Confirmed Razorpay failure cause**
- Testing001 unified logs showed two consecutive `OPTIONS | 403` requests to `/functions/v1/create-site-test-payment-order` immediately after the browser loaded the studio.
- The deployed shared CORS helper allowed deployment-specific `bringmyweb-backup-...-black-jee.vercel.app` hosts but did not allow the stable project aliases `https://bringmyweb-backup.vercel.app` and `https://bringmyweb-backup-black-jee.vercel.app`.
- Therefore the browser's CORS preflight was rejected before the checkout Edge Function could process the authenticated POST. This was not a Razorpay provider rejection.
- Updated the shared CORS helper to allow those two exact stable aliases, the existing two retained legacy origins, and the existing constrained BringMyWeb Vercel deployment-host patterns. Unrelated origins remain rejected.
- Redeployed both affected functions to Testing001:
  - `create-site-test-payment-order` **ACTIVE v11**, `verify_jwt=true`.
  - `verify-site-test-payment` **ACTIVE v11**, `verify_jwt=true`.
- No Razorpay secrets were read, changed, or exposed. Test Mode remains mandatory in the order-creation function.
- The CORS code change is deployed, but a fresh browser OPTIONS/POST checkout retest is still required; do not claim the browser flow passed yet.

**Preview frontend flags**
- The branch-scoped Preview environment previously had private-asset and public-entitlement flags only. It did not have the trial activation or Test Mode checkout flags.
- Added the following Vercel Preview variables, scoped only to branch `fix/razorpay-testing001-preview-cors`:
  - `VITE_SITE_TRIAL_ACTIVATION_ENABLED=true`
  - `VITE_SITE_TEST_PAYMENT_LANE_ENABLED=true`
- Production-scoped variables were not changed by this step.
- Created Preview deployment `dpl_Ek6G5zEHxGgv3thM9hxX1u3iesR1` from commit `8f2b09478ad38b739982f4d232b2711acf482524`, URL `https://bringmyweb-backup-kadohi1h6-black-jee.vercel.app`, with the existing branch alias `https://bringmyweb-backup-git-fix-razorpay-testing001-f8a5f3-black-jee.vercel.app`. At last status check it was still **BUILDING**; check READY before asking the user to retest.

**Trial diagnosis — account eligibility**
- The signed-in account has zero account-trial claims, one billing row, five projects, and one historical publication row currently marked unpublished.
- Its only billing row is `legacy_review` for a draft project, with no first-published timestamp, trial end, paid period, Razorpay order reference, or Razorpay payment reference.
- Current `private.claim_site_account_trial` treats any billing row as prior history, and the first-publication trigger does not convert an inert `legacy_review` placeholder into a trial row. The account therefore cannot activate a trial through the current rules even though no payment/trial evidence exists.
- Do not delete or rewrite the legacy billing/publication records as a shortcut. The next trial-code change must explicitly reconcile the meaning of `legacy_review` and historical inactive publication rows, preserve the one-trial-per-account guarantee, and test the exact account's eligibility before enabling activation for it.
- The Preview trial flag now enables the intended UI path for eligible accounts; the signed-in account's successful trial activation is **not yet verified**. Ensure the UI displays a clear eligibility/reconciliation reason rather than appearing to do nothing.

**Next acceptance steps**
1. Verify the new Preview deployment reaches READY and uses the two branch-scoped flags.
2. In a browser, verify the Preview and stable Production aliases both receive successful CORS preflight responses for order creation and payment verification.
3. Confirm a Test Mode order can be created and the checkout modal opens; do not make a Live payment.
4. Correct the account-trial reconciliation path with tests for a fresh account, an inert `legacy_review` placeholder, a real prior trial, a real paid account, and a second project on the same account.
5. Verify successful trial activation publishes immediately for exactly 24 hours and a second site is denied.
6. Keep PR #2 open, draft, and unmerged.


## 21. Trial eligibility repair and publishing CORS source-of-truth (2026-11-29)

**User authorization**
- User explicitly authorized deletion, builds, and improvements needed to make the system work.
- Continue using the BringMyWeb Backup Vercel project and Testing001 Supabase project. Razorpay stays Test Mode. PR #2 stays draft/open/unmerged.

**Trial account reconciliation completed**
- Account's selected draft project: `5cf123e9-19c4-4991-b624-679f3b433f44` (My Solstice Roastery & Bakehouse).
- Confirmed the only billing row was `legacy_review`, with null first-published/trial timestamps, null last-payment timestamp, no Razorpay order/payment/subscription IDs, and no billing period.
- Confirmed there were no `private.site_test_payment_orders` or `private.site_billing_agreements` for that project.
- Confirmed the project remained `draft` and its publication pointer was explicitly `is_published=false`.
- Deleted only that inert `legacy_review` billing placeholder and the stale unpublished publication pointer. Kept the project, draft, document, versions, assets, and slug. No payment or paid entitlement was deleted.
- Owner-scoped `get_my_site_publishing_entitlement(project)` now returns `eligible / trial`.
- Ran the real `publish_site_version(draft_id, expected_revision)` operation in a transaction with the owner's authenticated JWT claims; it returned the expected project, slug, and publication timestamp. The transaction was deliberately rolled back, so no trial was consumed and no website was made public during the test.
- Final browser click is still required to consume the trial intentionally; expected behavior is immediate publish and exactly 24 hours from claim.

**CORS source-of-truth fixed**
- Deployed Edge Functions `create-site-test-payment-order` and `verify-site-test-payment` are ACTIVE v11, `verify_jwt=true`, with exact stable Production aliases added to the CORS allowlist.
- Brought the repository shared helper into sync in commits:
  - `0741343795ce60a96c10fb5ee33a6846d1a5211d` (initial helper update)
  - `20e790452dd809b9eabee47c350e5bf1fe56c86e` (corrected regex escaping; final helper source)
- Updated `tests/site-studio/publishing-cors.test.js` to cover both stable Production aliases, retained origins, deployment preview hosts, and rejection of unrelated origins. Commit `3d880304be9a080746d5777f06aed8062422e605`.
- Earlier 403 logs are from Edge Function v10 and earlier. The currently deployed version is v11. A new browser OPTIONS request has not yet been observed after v11; do not claim live CORS acceptance until it is.
- Preview deployment `dpl_Ek6G5zEHxGgv3thM9hxX1u3iesR1` reached **READY** on commit `8f2b09478ad38b739982f4d232b2711acf482524`, alias `https://bringmyweb-backup-git-fix-razorpay-testing001-f8a5f3-black-jee.vercel.app`.
- Branch-scoped Preview variables are set: private asset delivery, public entitlement enforcement, trial activation, and Test Mode payment lane all `true`.
- Preview deployment predates the repository CORS source-of-truth commits above; create a fresh deployment after this documentation update to include the corrected source.

**Next acceptance steps**
1. Create fresh Preview and Production deployments from the latest branch commit, using the branch's scoped Preview flags and existing Production flags.
2. Confirm the current browser session sees `eligible`, and that the trial button is enabled. User should intentionally click once to consume the 24-hour trial; do not silently claim it.
3. Confirm the resulting publication is publicly accessible and expires exactly 24 hours after claim; expiry should make it private without deleting content/assets.
4. Re-test checkout from the fresh deployment. Confirm OPTIONS succeeds and the authenticated POST creates a Razorpay Test Mode order; no live-mode keys or charges.
5. Verify paid Test Mode checkout, provider verification, and publication end-to-end. Do not create a second charge to conceal the existing paid order needing reconciliation.
6. Run the CORS contract tests and review the resulting CI run once; avoid unnecessary reruns.


## 22. Fresh Production deployment and release-check result (2026-11-29)

- Fresh Production deployment created from branch `fix/razorpay-testing001-preview-cors`, commit `6c91f29f4ea3aca1703be65e37617dd41559724b`.
- Deployment ID: `dpl_482PTn9F4rptgdWWXnx8gfyoCuhX`.
- Final status: **READY**. Build completed in 51 seconds.
- Assigned aliases:
  - `https://bringmyweb-backup.vercel.app` (canonical Production domain)
  - `https://bringmyweb-backup-black-jee.vercel.app`
  - `https://bringmyweb-backup-git-fix-razorpay-testing001-f8a5f3-black-jee.vercel.app`
- The branch-scoped Preview deployment `dpl_6uJEQsUodXQSbqN9zfiwtiN3yghD` was canceled while queued to avoid racing the branch alias against the Production deployment and to avoid an unnecessary duplicate build.
- Production environment variables were confirmed present and true for schema readiness, private asset delivery, public entitlement enforcement, 24-hour trial activation, and Test Mode checkout. Preview variables for the same four release flags are also present and true.
- Production build ran the complete `prebuild` chain: environment guard, release contracts, problem-report/asset runtime tests, billing Edge Function type checks, billing SQL tests, and the full `tests/site-studio/*.test.js` suite. Build reached READY; no test command failed.
- Runtime error/fatal log scan for the fresh Production deployment returned no records.
- Production alias list confirms the canonical `bringmyweb-backup.vercel.app` alias now points to the fresh READY deployment.
- The account's trial status is still `eligible`; the publish RPC dry run was rolled back. Do not describe the account trial as active until the user intentionally clicks the button.
- Edge Functions remain ACTIVE v11. The old CORS 403 log entries are version 10; no new browser preflight request has yet been observed against v11. The CORS contract tests are included in the passing full Site Studio Node test suite.
- Browser-level Test Mode order creation, Razorpay modal launch, captured-payment verification, public website fetch, and the user's actual trial click remain final interactive acceptance tests. Never use Live Razorpay credentials or make a Live charge.


## 23. Existing paid Test Mode order — fresh reconciliation investigation (2026-11-29)

**User constraint**
- The already-paid Test Mode order must be reconciled before any further payment testing. Do not create another Razorpay order or charge. Preserve the existing provider order/payment IDs.

**Live Testing001 database facts (rechecked)**
- Internal order UUID: `2cefd0f6-e7b5-42cb-a9f3-5b3943580503`.
- Provider order: `order_U5Y6Q6Zf5RLXDw`.
- Provider payment: `pay_U5Y6XVd6zOJ2iV`.
- Amount/currency: INR 70,000 paise (₹700).
- Plan: `publish_3_months`, 90 days.
- Internal order status: `paid`; verification status: `verified`.
- Original paid/checkout-verified timestamp: `2026-11-28 09:40:24.373654+00` UTC.
- Webhook status: `not_received`; no webhook received/processed timestamps.
- **Correction to earlier notes:** this order is for project `833d754b-f428-4d18-b12f-4679c948bbc3`, named **My DIMW Universal Business**, slug `my-dimw-universal-business-8d195ed2`. It is not the separate Solstice Roastery draft project.
- Project status is already `published`, and an `is_published=true` publication row exists (published at `2026-11-28 20:33:28.977544+00` UTC).
- No `private.site_billing_agreements` row exists for this project. The corresponding `public.site_billing_accounts` entitlement must be checked/repaired; do not assume publication alone means paid access is correct.

**Newly identified finalizer defect**
- The deployed `public.complete_site_test_payment_order` checks whether a paid order's project already has a published publication row. If it does, it immediately returns `applied=false` before creating/repairing `public.site_billing_accounts`.
- That early return matches the current database state, so simply invoking the existing reconciliation Edge Function would return a duplicate/success-shaped result without restoring the missing billing entitlement. This must be fixed before invoking reconciliation.
- The existing finalizer also requires the caller to be the trusted service-role context. A direct SQL invocation from the connector previously failed the trusted-context trigger; do not bypass the trigger or write the entitlement manually.
- `reconcile-site-test-payment-order` is ACTIVE v7 and performs independent Razorpay Test Mode API lookups for the exact stored receipt/order, requires exactly one fully paid order and exactly one matching captured payment, then calls the finalizer. It requires both the server-side Supabase service-role bearer and `DIMW_TEST_PAYMENT_RECONCILIATION_TOKEN`. No reconciliation function invocation is recorded in the latest logs. The available Supabase connector has no Edge Function invoke action, and those credentials must not be extracted, displayed, or placed in chat/repository.
- Therefore, at this checkpoint the order remains provider-verified in the database but **the missing paid entitlement has not been reconciled**. No new payment/order was created.

**Required repair sequence**
1. Patch `complete_site_test_payment_order` so an already-published project with a previously paid/verified order can idempotently restore the exact missing billing row, while preserving the existing publication/version/timestamp. Validate Test Mode release gate, order/payment ID, amount/currency, plan duration, and original paid timestamp; reject conflicting or expired entitlement states.
2. Add regression coverage for: published + paid/verified + missing billing row; already-correct billing row (idempotent no-op); mismatched payment ID; conflicting active billing row; expired original entitlement; unpublished paid order.
3. Apply the reviewed migration to Testing001 and verify the function definition and database state.
4. Invoke the deployed reconciliation Edge Function through its authorized server-side path, supplying only the internal order UUID. It must independently re-fetch Razorpay Test Mode order and captured payment before finalizing.
5. Verify one active ₹700 / 90-day billing row with `razorpay_order_id=order_U5Y6Q6Zf5RLXDw`, `razorpay_payment_id=pay_U5Y6XVd6zOJ2iV`, period start anchored to the original paid timestamp, period end exactly 90 days later, original publication preserved, and order still paid/verified. Confirm duplicate invocation is a no-op.
6. Do not create another payment. Keep PR #2 draft/open/unmerged.


### Correction to section 23 — billing row is a live trial, not absent
A follow-up direct query of `public.site_billing_accounts` found one row for the paid order's project:
- `billing_status=trialing`
- `amount_minor=30000` (₹300 trial metadata), `billing_plan_id=null`
- No Razorpay order/payment IDs; no paid billing-period start/end; no last-payment timestamp.
- `first_published_at=2026-11-28 20:33:28.977544+00` UTC and `trial_ends_at=2026-11-29 20:33:28.977544+00` UTC.

Therefore the precise defect is: the verified ₹700 order has not replaced/reconciled the project's trial-only billing row with its paid 90-day entitlement. The finalizer's current early return on an already-published project bypasses both this trial-row reconciliation and paid entitlement creation. Its existing paid-repair guard would also reject a mismatched trial row unless the migration explicitly and narrowly allows replacement of a trial-only row with no provider payment references, while preserving the historical trial timestamps and anchoring the paid period to the original `paid_at`. Never overwrite any row that already contains a different provider payment/order reference or a different paid entitlement.


## 24. Full publishing-system audit — not just the ₹700 recovery (2026-11-29)

**Scope confirmed by user:** Fix the entire website publishing flow, not only one payment. This includes the Publish UI, 24-hour account trial, all three one-time plans, order creation/reuse, Razorpay Test Mode checkout and provider verification, webhook/reconciliation, billing entitlement, public publication, asset delivery, expiry, renewal, and clear customer-facing states. Keep PR #2 draft/open/unmerged. No new payment is authorized or needed.

### Current Testing001 state — fresh live read
- Account trial claim count: **1**. The account's one-time trial is bound to **My DIMW Universal Business** (project `833d754b-f428-4d18-b12f-4679c948bbc3`), claimed at `2026-11-28 20:33:28.977544+00` UTC, expiring exactly 24 hours later at `2026-11-29 20:33:28.977544+00` UTC.
- That project is currently published, with a `trialing` billing row. The account cannot receive a second free trial for another website; the other website must use a paid plan.
- The already-paid order remains: `order_U5Y6Q6Zf5RLXDw` / `pay_U5Y6XVd6zOJ2iV`, ₹700, `publish_3_months`, 90 days, `paid/verified`, webhook `not_received`. It belongs to the DIMW project above. It has not yet been reconciled into the paid billing period; its current billing row is still trialing and contains no provider references or paid-period timestamps.
- The same account also has an existing `created/pending` ₹700 / 90-day order for the separate Solstice Roastery draft project `5cf123e9-19c4-4991-b624-679f3b433f44`, provider order `order_U5jGB5B9ULKRKk`, with no payment ID. Preserve/reuse/reconcile this order according to its provider state; do not create another order for that site while it is unresolved.
- Across all accounts, the current Test Mode ledger contains **4 orders total**: 3 `created/pending` orders across 3 owners/projects, and 1 `paid/verified` order. All four have `webhook_status=not_received`. No new order was created during this audit.
- Published inventory now reads **20** (19 `legacy_review` plus the one trialing project). Billing inventory: 21 `legacy_review`, 9 `paused`, 1 `trialing`. There is 1 account-trial claim.
- Test Mode lane setting is enabled. Publishing release settings read `preview_publishing_enabled=true`, `private_asset_delivery_enabled=true`, `public_enforcement_enabled=false`.
- Storage: legacy bucket `site-studio-assets` remains public and has 4 objects; private bucket `site-studio-assets-private` is private and currently has 0 objects. The deployed `site-public-asset` Edge Function v2 is ACTIVE and has bounded request/byte budgets, checks the entitlement before reading, and deliberately falls back to the legacy bucket for existing assets. Do not disable that fallback or make further bucket changes until existing site rendering is proven.
- Test Mode Edge Functions are ACTIVE: `create-site-test-payment-order` v11, `verify-site-test-payment` v11, `razorpay-test-order-webhook` v7 (JWT disabled as required for signed provider webhooks), `reconcile-site-test-payment-order` v7 (JWT enabled for its privileged service-role/token handoff), and `site-public-asset` v2. No secrets were read or changed.
- Production Vercel deployment `dpl_482PTn9F4rptgdWWXnx8gfyoCuhX` remains READY on commit `6c91f29f4ea3aca1703be65e37617dd41559724b`. Production environment flags for schema readiness, private asset delivery, public entitlement enforcement, trial activation, and Test Mode checkout are present and true. Branch-scoped Preview flags are also present. The Production app is connected to Testing001 as requested.
- The database public-entitlement switch is still false, so public reads deliberately preserve existing published-site behavior during rollout. Do not flip this switch simply because the frontend flag is true; all 20 current published sites and their asset rendering must be checked first.

### Confirmed systemic blockers
1. **Paid finalizer recovery bug:** the current live `complete_site_test_payment_order` returns early for a paid/verified order whenever the project is already published. It skips repairing the trial-only billing row. This prevents the original ₹700 payment from becoming the 90-day entitlement. A narrow migration must repair this path idempotently, preserve the already-published version and original publication timestamp, replace only the trial-only billing state with exact paid references/period, and reject any conflicting paid/provider references.
2. **Account-wide trial semantics:** this account's trial is already claimed by the DIMW project. The Solstice draft is not eligible for another free trial. Its existing created ₹700 order must be resumed/reused only after the paid-order recovery state is resolved; no new payment/order should be generated.
3. **Webhook delivery:** all four current ledger orders report `not_received`. The Test Mode webhook endpoint must be checked for actual Razorpay `order.paid` delivery and signature verification. The reconciliation path remains the independent fallback for already-paid orders.
4. **Public release switch:** frontend Production flags are true while the database public-enforcement singleton remains false. This is an intentional two-layer rollout gate, not permission to bypass the database gate. Confirm all entitlement/read/expiry/asset paths before enabling enforcement.
5. **Legacy asset migration:** private delivery is configured and the proxy supports both private and legacy public buckets, but all four existing objects remain in the public legacy bucket and private bucket is empty. Keep the compatibility fallback until object migration and site-by-site image checks are complete.
6. **End-to-end evidence:** source tests/build and Edge Function deployment do not prove real browser checkout, webhook delivery, customer-facing success/error messages, expiry, or public URL behavior. These remain acceptance tests.

### Whole-system completion checklist
- [ ] Reconcile the exact already-paid ₹700 order via authorized provider fetch; no new payment.
- [ ] Repair finalizer to handle already-published + trialing + paid/verified state without rewriting publication/version timestamps.
- [ ] Validate all 3 plans against the server-derived catalog: ₹300/30d, ₹700/90d, ₹1,200/180d; one-time, no auto-renew.
- [ ] Verify create-order idempotency, same-plan reuse, plan conflict, uncertain-provider state, and no duplicate orders for all accounts/sites.
- [ ] Verify browser Test Mode checkout, signature verification, captured-payment fetch, webhook HMAC, webhook duplicate/retry, and failed/pending/cancelled cases.
- [ ] Confirm the trial is shown only to genuinely eligible accounts; one claim per account, tied to one selected site, exactly 24 hours, no payment details.
- [ ] Confirm trial-to-paid upgrade replaces only the trial entitlement while preserving the original trial claim history and exact paid start/end timestamps.
- [ ] Confirm paid entitlement/publication is idempotent and the correct selected saved draft is published.
- [ ] Confirm the public URL serves only entitled sites after the DB enforcement switch is intentionally enabled; preserve all legacy-review sites until their explicit grandfathering policy is resolved.
- [ ] Migrate the 4 legacy assets to the private bucket safely, verify each public site image, then remove the proxy fallback only when no legacy references remain.
- [ ] Verify expiry job pauses exactly expired trial/paid sites without deleting drafts, versions, documents, or assets; verify repurchase/renewal.
- [ ] Verify Publish button loading/disabled/retry states and all success/failure/reconciliation messages in the real browser.
- [ ] Run full CI once after code changes, inspect actual logs, deploy the requested Production Vercel app against Testing001, and confirm public URL, editor, auth, assets, and billing end-to-end.
- [ ] Keep PR #2 open/draft/unmerged; record every migration, commit, test, and deployment here.

**Do not declare BringMyWeb publishing fully fixed until the full checklist above is evidenced.**


## 25. Whole publishing lifecycle repair — owner reconciliation + entitlement activation (2026-11-29)

**User direction:** Fix all publishing paths, not only the ₹700 order. Do not create another payment. Keep Razorpay Test Mode, existing customer sites/data, and PR #2 draft/open/unmerged.

### Shared paid-finalizer repair (applied to Testing001)
- Source migration: `20261129130000_repair_paid_trial_publication_finalization.sql`.
- Supabase migration ledger entry: `20261128204136 repair_paid_trial_publication_finalization`.
- The finalizer no longer returns early merely because a verified paid order's site already has a live publication.
- It preserves the existing publication/version and `published_at`, converts only a strict trial-only billing row (no plan/payment/subscription refs and no paid period) to the paid plan, and calculates the term from the immutable original `paid_at`.
- A fully matching paid entitlement is idempotent; mismatched payment IDs, conflicting billing references/periods, malformed rows and already-expired paid terms fail closed.
- SQL was first executed in a transaction and rolled back to validate all replacement anchors, then applied with the Supabase migration tool.

### Paid recovery after a trial has expired
- Source migration: `20261129150000_repair_expired_trial_paid_order_recovery.sql`.
- Supabase migration tool applied it to Testing001.
- A previously verified paid order can now repair the exact trial-only row even if the 24-hour expiry worker has changed its state from `trialing` to `paused` and unpublished the site. This path still requires the original valid payment timestamp, exact provider references, and no conflicting paid/subscription fields.
- Billing `updated_at` now records the actual reconciliation time rather than being moved backwards to the original payment timestamp.

### Owner self-service reconciliation (no new payment)
- Source migration: `20261129140000_owner_scoped_test_payment_reconciliation.sql`; applied to Testing001 as migration ledger entry `20261128204338 owner_scoped_test_payment_reconciliation`.
- Added `get_my_site_test_payment_reconciliation_context(uuid)`: authenticated users can retrieve reconciliation fields only for their own Test Mode order. Anonymous access is denied; finalization remains service-role only.
- Updated `reconcile-site-test-payment-order` Edge Function to v8 ACTIVE with `verify_jwt=true`. It now supports either the existing internal service-role + private-token path or a signed-in owner JWT + owner-scoped RPC. Razorpay credentials and service-role writes remain server-side. CORS is constrained to BringMyWeb origins.
- Added a **Reconcile existing order** action to each eligible transaction card. It calls the reconciliation function, independently re-fetches the exact Razorpay Test Mode order and exactly one captured payment, then invokes the shared finalizer. It refreshes transaction history and My Sites only after the response.
- The new UI is in source but awaits a successful Vercel build/deployment and an authenticated browser click. The existing paid order has not yet been provider-reconciled.

### Public entitlement and expiry activation
- Simulated enabling `public_enforcement_enabled=true` inside a transaction and rolled it back: all 20 currently published sites remained public (20/20), none would be hidden. The 19 `legacy_review` sites remain explicitly grandfathered by the entitlement predicate; the DIMW site remains public under its still-active 24-hour trial.
- Confirmed `site_preview_publishing_release_ready()=true`, `site_public_asset_delivery_is_enabled()=true`, private bucket is configured, and the public asset proxy Edge Function is ACTIVE.
- After the dry-run, enabled `public_enforcement_enabled=true` in Testing001. Recheck after activation: all 20 published sites remain entitled/public. New trial/paid sites are now subject to immediate entitlement checks, including the asset proxy; expired trial/paid sites no longer rely only on the minute-level expiry worker.
- Scheduled jobs are active: `site-entitlement-expiry` every minute, `site-entitlement-notifications` every minute, and `dimw-expire-site-billing-grace-periods` every 5 minutes. The expiry worker pauses and unpublishes expired sites but retains drafts/content/assets.

### Current preserved orders
- Existing paid order: `order_U5Y6Q6Zf5RLXDw` / `pay_U5Y6XVd6zOJ2iV`, ₹700, `publish_3_months`, 90 days, still `paid/verified` in the ledger. Billing is still `trialing` until the authenticated owner clicks **Reconcile existing order** in Test Mode transactions after the new Vercel build is READY.
- Existing Solstice Roastery created/unpaid order `order_U5jGB5B9ULKRKk` is preserved; no second order/charge was created.
- All other pending/created orders are preserved for their respective owners; do not reset or recreate them.
- No Razorpay secrets were read, changed, or exposed.

### Build status at this checkpoint
- Several intermediate Vercel commits failed while the first owner-reconciliation source patch was incomplete (`respond`/auth variable declarations). The source was rewritten and the final Edge Function v8 deployment succeeded. Superseded queued/building deployments were canceled to avoid redundant builds.
- Latest source commit at this checkpoint: `062b0da26282823fd69022e29f873546da953f79`.
- Vercel build for that commit is running the full `prebuild` chain: release contracts, Deno runtime tests, Edge Function type checks, PGlite SQL suites and all Site Studio Node tests. Do not claim green until the actual build result is READY and its logs show all suites passed.
- Do not declare publishing fully complete until the new UI is deployed, the owner reconciliation action repairs the existing paid order, the 24-hour expiry path is browser-verified, and public-site/assets behavior is checked end-to-end.


## 26. Public enforcement migration + latest build checkpoint (2026-11-29)

- Added source migration `20261129160000_enable_site_public_entitlement_enforcement.sql` and applied it to Testing001. Migration ledger version: `20261128205310`.
- This migration refuses to enable the switch unless both the publishing release gate and private asset-delivery gate are ready, then enables public entitlement checks and verifies that **zero currently published sites would be hidden**.
- Live post-migration verification: `public_enforcement_enabled=true`, 20 published sites, 20 entitled/public, 0 blocked.
- The 19 `legacy_review` websites remain explicitly grandfathered by the existing entitlement predicate; the current trial site remains available only until its exact 24-hour expiry. The public asset proxy also uses the preview entitlement predicate and remains compatible with legacy asset objects.
- Updated the customer-facing Test Mode text: removed outdated "isolated Preview fixture" wording and clarified that this workspace uses Razorpay Test Mode in all environments, with Live payments disabled.
- Latest preview deployment: `dpl_DFqJsrgJh9TwibVP6DafijedwJHH`, READY, commit `ba090ebc0d5814f74a1b36bb13e840e75e3d8b8d`; GitHub combined Vercel status is success.
- The current branch PR #2 is still open, draft, and unmerged.
- The new owner **Reconcile existing order** action is included in the ready Preview build. The canonical Production URL has not yet been updated to this code at this checkpoint; deploy/promote the final branch tip to Production only after the docs commit and then verify the canonical domain.
- Existing paid ₹700 order remains `paid/verified` in the ledger but not yet provider-reconciled into a paid billing entitlement. The authenticated owner reconciliation button is now available in the new build; no further payment is required. The exact provider fetch and finalizer invocation remain the last payment-specific browser acceptance step.


## 27. Production deployment and live smoke check (2026-11-29)

- Deployed the final branch tip `e85575bcb94b46ec1a9f6d5a96244cb273ebc8f5` to Vercel **Production** using deployment `dpl_E1kX1TZnmWLiZjidDxX6eZUupNPr`.
- Deployment state: **READY**, target `production`; GitHub combined Vercel status: `success`.
- Production aliases confirmed on the deployment:
  - `https://bringmyweb-backup.vercel.app`
  - `https://bringmyweb-backup-black-jee.vercel.app`
  - the branch alias for the current repair branch.
- Live smoke check of `https://bringmyweb-backup.vercel.app/`: HTTP **200 OK**, Vercel HTML entry and JS bundle returned.
- Vercel production runtime error scan for the last hour: **no runtime errors found**.
- Testing001 remains the single backend for this requested test system; Test Mode remains enabled and Live Mode disabled.
- Public entitlement enforcement remains on; live database check still shows 20/20 published sites entitled, 0 blocked.
- PR #2 remains open/draft/unmerged.
- **Still not complete:** the already-paid ₹700 Test Mode order is not yet reconciled into the paid 90-day billing entitlement because that final call must be made with the signed-in owner's session. The new Production UI now exposes **View Test Mode transaction details → Reconcile existing order** for that exact paid order. The owner should click it once; the Edge Function then independently fetches the exact Razorpay Test Mode order and captured payment before finalizing. Do not create another order/payment.


## 28. Existing unpaid order / plan-change UX (2026-11-29)

- User reported that selecting the ₹300 or ₹1,200 plan showed: "An unpaid Test Mode order already exists for this website under a different plan. Reconcile or finish that order before selecting another plan."
- Root cause confirmed in `public.create_site_test_payment_order(uuid,text,uuid)`: it deliberately permits reuse of an unpaid order only when the requested plan matches. A different plan is rejected to prevent two simultaneously payable provider orders for one website.
- This is an intentional payment-safety guard, not a pricing mismatch. Razorpay Orders are amount-immutable after creation; its API documentation says PATCH only updates notes and rejects amount changes. Do not mutate a provider order's amount or silently create a second payable order.
- Updated `SiteStudioWorkspace.jsx`:
  - On the plan-change guard, it now loads the signed-in owner's transaction history and identifies the existing unpaid order.
  - It shows the exact existing amount, plan, duration and state, rather than a generic error.
  - When the order is in a resumable `pending`/`created` state, it offers **Continue existing ₹X order**, which reuses the same ledger row/provider order (same plan only; no duplicate order).
  - For `requesting`/`provider_unknown`, it directs the owner to transaction status/reconciliation instead of opening another checkout.
  - Clarified the checkout banner: Test Mode applies in this workspace; Live Mode is disabled (removed inaccurate Preview-only wording).
- Source commit: `47a65dfa2336999f9b7a71195c8acb41c1081937`.
- Vercel preview build `dpl_89SA4iHHQPgNNHNkBnGiGbMzsoha` was automatically triggered and is still BUILDING at the time of this note. Do not promote to Production until READY and build checks are green.
- No order/payment rows were deleted, cancelled, or recreated. No Razorpay API writes were made. No new charge occurred.
- A true plan switch while a Razorpay order is still open is intentionally not enabled: Razorpay's documented Orders API does not support cancelling an order or changing its amount. The safe paths are to resume the existing same-plan order or verify/reconcile its state. Revisit only with a provider-supported cancellation/expiry mechanism or an explicit late-payment/refund policy.
- PR #2 remains draft/open/unmerged.


## 29. Plan-switch UX shipped to Production (2026-11-29)

### Exact live order inventory behind the ₹300 / ₹1,200 warning
A read-only Testing001 query confirmed three still-open Test Mode orders; no rows were changed:
- **My DIMW Universal Business** — slug `my-dimw-universal-business-6ba7fccd`: existing ₹300 / 30-day `publish_1_month` order, provider order `order_U5Xw4JjRWGcgzv`, ledger state `created`.
- **My DIMW Universal Business** — slug `my-dimw-universal-business-8ef8f68b`: existing ₹1,200 / 180-day `publish_6_months` order, provider order `order_U5XHcaJKjSik79`, ledger state `created`.
- **My Solstice Roastery & Bakehouse** — slug `my-solstice-roastery-bakehouse-a8644489`: existing ₹700 / 90-day `publish_3_months` order, provider order `order_U5jGB5B9ULKRKk`, ledger state `created`.
The two DIMW records are separate project/site IDs with the same display name. Therefore each one has an order for a different plan; selecting the other plan on that same copy triggers the guard.

### Why the plan lock stays
- `create_site_test_payment_order` deliberately reuses the active order only when the selected plan matches; otherwise it raises `test_payment_order_plan_change_blocked`.
- Do not silently create a second provider order for the same site. Razorpay order amounts are immutable; its documented Orders API PATCH operation permits notes only, not amount/status changes. There is no supported order-cancel operation in the current integration. Until a provider-supported cancellation/expiry or a defined late-payment/refund policy exists, keep this financial-safety lock.
- The supported action is to continue the existing same-plan order. For uncertain/requesting orders, use provider reconciliation; never create a replacement order or delete the original ledger record.

### UI repair
- Source changes:
  - `47a65dfa2336999f9b7a71195c8acb41c1081937`: load owner-scoped Test Mode transaction history when a plan switch is blocked; show the exact existing amount/plan/state; offer **Continue existing ₹X order** for pending/created orders; route uncertain states to transaction reconciliation.
  - `ff5ce857a8fda993382915c022a28cb48ad9833f`: show duration from the trusted plan catalog, not an absent transaction-history field.
  - `7888861539ab884d28a0256d8ffcd1878a4984be`: add regression contract test for safe existing-order resume.
- Corrected the plan page Test Mode banner so it no longer says checkout is Preview-only; Live Mode remains disabled.
- New regression test passed: `an unpaid order under another plan is explained and safely resumed instead of duplicated`.

### Deployment and checks
- Preview deployment `dpl_FTg2F58L9GEZf9p5QecmKMKnwa3f`: READY on commit `7888861539ab884d28a0256d8ffcd1878a4984be`; Vercel combined status success; preview homepage HTTP 200.
- Production deployment `dpl_GVLh4QZTQE5AbpfycfDBnZcK3hkc`: READY on the same commit; aliases include `https://bringmyweb-backup.vercel.app`; production homepage HTTP 200.
- Production build completed in 46s; prebuild chain ran release checks, Edge Function runtime/type checks, SQL/PGlite suites and Site Studio tests. The new plan-lock regression test passed. One stdout test-success line was tagged as error-level by the log wrapper despite its leading checkmark; no build failure occurred.
- Production runtime error scan for the selected one-hour window: no runtime errors found.
- No new provider order/payment was created; no existing order was deleted, cancelled, or rewritten; no database migration was needed for this UI repair.
- PR #2 remains open/draft/unmerged.
- Still requires the signed-in owner to exercise **Continue existing ₹X order** in the live UI; browser-level checkout and provider reconciliation are not claimed complete.


## 30. Checkout cancellation and captured-payment recovery (2026-11-29)

**Frontend behavior and plan-copy commit:** `274ac5e0588c1755f2037f4e9f817cc6621d0200`.  
**Latest contract-test cleanup commit:** `4c0a4a140a8c2ca650c9965aa03c1121f5ac4689`.

**Code changes on `fix/razorpay-testing001-preview-cors`:**
- Razorpay modal dismissal now always releases the checkout-busy state, clears transient checkout errors, returns the customer to the plan screen, and states that no new plan was activated. Existing access remains unchanged.
- The plan screen now explicitly says a plan becomes active only after server-side captured-payment verification. Razorpay remains Test Mode; Live payments are disabled.
- After the Razorpay callback, the frontend first calls `verify-site-test-payment`. If verification/finalization is unavailable or does not return a published result, it automatically calls the owner-authenticated `reconcile-site-test-payment-order` endpoint for the same internal order record.
- The reconciliation Edge Function independently fetches the exact Razorpay order and captured payment, validates receipt/order/amount/currency, and invokes the idempotent database finalizer. If capture is confirmed but finalization/publication still fails, it now returns HTTP 202 with `payment=captured_publication_pending`; the UI shows **Payment received — publication pending**, preserves the paid order, routes to transaction status, and says **do not pay again**.
- A successful retry sets the public URL and returns the customer to My Sites. A failed/cancelled payment does not activate a plan. No client-supplied amount, plan entitlement, or provider payment reference is trusted for reconciliation.

**Testing001 deployment:**
- `reconcile-site-test-payment-order` deployed successfully as **ACTIVE version 9**, with `verify_jwt=true`.
- The first two deployment packaging attempts failed because the Supabase uploader did not resolve the function's parent-relative shared imports. The function was made self-contained and deployed successfully with its entrypoint only. No credentials or secrets were exposed.
- No database migration or data write was made during this change. No new Razorpay order/payment was created.

**Validation and release status:**
- Added contract coverage for checkout dismissal, plan activation only after server verification, automatic provider-backed reconciliation, and the captured-but-publication-pending response.
- The latest GitHub commit status is **failure** because Vercel reported the free daily deployment quota exceeded (`api-deployments-free-per-day`, over 100 deployments in the 24-hour window). No paid upgrade was made. The latest frontend source is therefore **not yet deployed**; the previously deployed Production build remains in place.
- No successful CI/build result is claimed for this source update. The current commit's PR-triggered workflow lookup returned no GitHub Actions runs; the Vercel status is the quota failure.
- Read-only Testing001 recheck of the preserved ₹700 / 90-day order `order_U5Y6Q6Zf5RLXDw`: ledger remains `paid/verified`; billing remains `trialing` with no paid plan/period; project/publication row says published, but `get_public_site_availability('my-dimw-universal-business-8d195ed2')` still returns `unavailable`. The owner reconciliation action has **not** yet been run for this order. Do not claim the customer site is repaired and do not request another payment.
- The ₹700 order, other created orders, billing records, and existing customer sites were not modified. PR #2 remains open, draft, and unmerged.

**Next action:** after Vercel's daily free deployment quota resets, trigger one deployment for the latest branch tip and inspect the actual build logs. Then the signed-in owner can open Test Mode transactions and run **Reconcile existing order** for the already-paid ₹700 order; this uses the existing payment and must not create a new charge. Confirm the billing row and public availability query before declaring the site live.


## 31. Payment audit follow-up — reconciliation Preview CORS

**Audit finding confirmed in repository source:** `supabase/functions/reconcile-site-test-payment-order/index.ts` had three Vercel Preview hostname regexes with double-escaped dots. Those patterns did not match normal `.vercel.app` hostnames, even though the create and verify functions use the shared CORS helper.

**Source-only correction committed:**
- Commit `b7d6dd584b04531844f3c7ff6a1e8d22e8f82b0a` changes all three hostname regexes to match literal dots correctly.
- Commit `a29136e46b5f0a945e706db3172a30acd460ddc2` adds `tests/site-studio/reconcile-origin-allowlist.test.js`, covering the three accepted Vercel Preview hostname families and attacker/lookalike hostnames.
- These are repository changes only. The deployed Testing001 Edge Function has **not** been updated, and no Vercel deployment was triggered.
- The new test has **not** been executed in this session. Do not claim it passed until actual test output is inspected.

**Next:** run the focused Node test and relevant Edge Function checks locally/CI without deploying. Then investigate the webhook secret *names only* and compare the Testing001 deployed function with repository source. Do not read or print secret values. Keep the production/preview shared-database issue as the highest architecture blocker; do not create, resume, or modify a Production Supabase project without explicit approval.


## 32. Read-only live audit cross-check — Testing001

Checked the deployed Edge Function source and live PostgreSQL function definitions on 2026-11-29. No secrets were read and no database rows or functions were changed.

- Deployed `reconcile-site-test-payment-order` is **ACTIVE v9**, `verify_jwt=true`. Its three Vercel Preview regexes still contain the broken double escaping. The repository correction in section 31 is not live until a separately approved Edge Function deployment.
- Deployed `razorpay-test-order-webhook` is **ACTIVE v7**, `verify_jwt=false` as expected for a signed provider webhook. Its source explicitly requires `RAZORPAY_TEST_WEBHOOK_SECRET`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY`; missing any returns 503 `razorpay_test_webhook_not_configured`. The available Supabase connector does not expose Edge Function secret *names* or metadata, so presence cannot be confirmed through this connector. No secret values were accessed.
- Live `public.complete_site_test_payment_from_webhook(...)` inserts the event row and then calls `public.complete_site_test_payment_order(...)` in the **same PostgreSQL transaction**. If the fulfilment call raises, PostgreSQL rolls back the event insert too. This confirms the audit's evidence-loss concern. A durable design needs a separately committed ingest step (deduplicated event receipt) followed by an independently retryable fulfilment step; merely catching the error inside the same transaction is not sufficient.
- Live `public.create_site_test_payment_order(...)` still reuses an open order only for the same plan and raises `test_payment_order_plan_change_blocked` for a different plan. This is the current financial-safety guard, not a UI-only issue.

**Do not deploy the regex fix yet without explicit user permission.** Before touching the webhook or database lifecycle, first confirm secret metadata through the Supabase Dashboard (names only), then review the Razorpay webhook URL/event/active status and auto-capture setting. No test orders, payments, secret reads, schema writes, or deployment actions were performed during this audit.


## 33. Order lifecycle design — read-only schema review

Reviewed the live Testing001 table columns, CHECK constraints, and indexes for `private.site_test_payment_orders` and `private.site_test_payment_webhook_events`. No rows or schema objects were changed.

**Current facts:**
- Order status CHECK currently permits only `pending`, `requesting`, `provider_unknown`, `created`, `paid`, and `failed`.
- The partial unique index `site_test_payment_one_open_intent_uidx` enforces one open intent per (owner, project) for `pending/requesting/provider_unknown/created`.
- The table has no `expires_at`, `checkout_dismissed_at`, `superseded_at`, or `last_reconciled_at` fields.
- Provider order ID, provider payment ID, receipt, and (owner, project, client_request_id) have unique constraints. Keep these protections.
- `paid` rows require a payment ID, paid_at, and verified status. Do not weaken that invariant.
- Existing browser reconcile can find provider orders by receipt when the provider order ID is missing, and then requires exactly one captured payment.

**Safe lifecycle proposal (NOT IMPLEMENTED):**

1. Treat closing Razorpay Checkout as a UI event, not a payment cancellation. Record `checkout_dismissed_at` for diagnostics if useful, but do not mark the provider order cancelled and do not imply the provider order was cancelled.
2. Add a stale-intent workflow only after a server-side reconciliation check. For a known provider order, fetch the order and its payments; for `provider_unknown`, search by the unique receipt. A timeout, provider error, multiple matches, or ambiguous state must remain retryable / `needs_review`, never be treated as proof of no payment.
3. Only mark a stale intent `abandoned` or `superseded` when provider evidence establishes there is no captured payment and the provider order can no longer accept a payment (or another provider-side control definitively closes that possibility). A local timestamp alone is not enough.
4. Preserve every old order row and all provider IDs. A late captured payment/event for an old order must still be matched and verified. It must never be discarded just because the UI has moved to another plan.
5. Before fulfilling a late capture, serialize on the project row and inspect existing entitlement state. If it can be applied without conflicting with an already-active entitlement, fulfil idempotently. If it conflicts (for example, a newer different-plan payment already activated), record durable payment evidence and route to `needs_review` / refund workflow; do not overwrite the newer grant or silently extend/change it.
6. Permit a new plan intent only after the previous open intent has passed the provider reconciliation/closure gate. Keep the existing partial unique index until the transition and concurrency tests prove a safe replacement.
7. A scheduled sweeper is optional infrastructure, not the first step. First implement a service-role-only, bounded, idempotent reconciliation operation with explicit provider rate limits, retry backoff, and an audit trail. Schedule it only after testing the operation against synthetic fixtures.

**State-model refinement:** avoid conflating checkout dismissal, provider order closure, payment capture, and entitlement fulfilment into one status. Prefer separate timestamps/fields for customer checkout activity and provider reconciliation. If adding `abandoned`/`superseded`, define them as local intent states only; they must not block processing a subsequently confirmed captured payment. Consider a separate fulfilment state (`received`, `pending`, `fulfilled`, `needs_review`) rather than weakening the paid-evidence CHECK.

**Required behavior tests before migration approval:**
- Same request ID is idempotent; different plan remains blocked until safe superseding.
- Two concurrent plan requests cannot both claim the same project intent.
- Checkout dismissed then same plan resumed reuses safely.
- Stale order with provider `created` / `attempted` is not abandoned.
- Provider lookup timeout or multiple receipt matches does not free the project.
- Captured payment on an old/superseded order still gets durably recorded and reconciled.
- Old payment arriving after a newer plan has been fulfilled is flagged for review, not used to overwrite the active entitlement.
- Duplicate webhook delivery is idempotent, and a fulfilment failure leaves a durable received event.
- Cross-owner and cross-project attempts cannot read or mutate another owner's order.

**Next implementation sequence:** (a) add isolated PGlite behavior tests for the policy against a minimal state machine; (b) inspect the full live/repo order constraints and every RPC that reads/writes order status; (c) write a numbered migration proposal and rollback plan; (d) run tests locally/CI; (e) request explicit approval before any Testing001 schema change. No migration has been created or applied in this step.


## 34. Current order inventory snapshot — Testing001

Read-only grouped query at 2026-11-29 (UTC):
- `created`: 4 orders; oldest created 2026-11-28 08:51:50 UTC; newest 2026-11-28 21:16:49 UTC. All 4 have provider order IDs and no provider payment IDs.
- `paid`: 2 orders; both have provider order and payment IDs.
- No other order statuses currently exist in the table.
- No row values, customer identifiers, or payment references were changed.

This snapshot differs from the earlier Part 1 inventory count of five non-paid orders; use this newer grouped query as the current count, and recheck before any lifecycle migration or reconciliation operation. The four `created` orders are not automatically safe to expire: their Razorpay provider states must be fetched and validated first. Do not cancel, supersede, delete, or recreate them from the database alone.

## 35. Order/webhook RPC inventory and PGlite coverage gap (2026-11-29)

Read-only review of the live Testing001 function definitions, table constraints, and indexes. No rows, functions, policies, or schema objects were changed.

### Live order RPC inventory

| RPC | Current role / behavior |
|---|---|
| `create_site_test_payment_order(uuid,text,uuid)` | Authenticated owner; serializes on the project row, checks release/account/entitlement gates, derives plan amount and duration, reuses same-plan open order, blocks different-plan intent |
| `claim_site_test_payment_provider_request(uuid)` | Service-role claim from `pending` to `requesting` |
| `mark_site_test_payment_order_provider_unknown(uuid)` | Service-role transition from `requesting` to `provider_unknown` |
| `attach_site_test_payment_provider_order(uuid,text)` | Service-role attach from `requesting/provider_unknown` to `created`; exact same provider reference is idempotently accepted for `created/paid` |
| `fail_site_test_payment_order(uuid)` | Service-role failure transition only from `pending/requesting`; it does not release `provider_unknown/created` |
| `complete_site_test_payment_order(text,text,integer,text)` | Service-role finalizer; locks the order and project, verifies immutable amount/reference, writes paid evidence, entitlement and publication atomically |
| `complete_site_test_payment_from_webhook(...)` | Service-role webhook handler; inserts event, calls the finalizer, then marks event processed — all inside one database transaction |
| `get_my_site_test_payment_reconciliation_context(uuid)` | Authenticated owner-scoped reconciliation context, including paid rows |
| `get_site_test_payment_order_reconciliation_context(uuid)` | Service-role reconciliation context, including paid rows |
| `get_site_test_payment_checkout_context(uuid)` | Authenticated owner-scoped checkout context |
| `get_my_site_test_payment_transactions(uuid)` | Authenticated owner-scoped transaction history |

### Live constraints and lifecycle facts

- Order status CHECK remains: `pending`, `requesting`, `provider_unknown`, `created`, `paid`, `failed`.
- `site_test_payment_one_open_intent_uidx` is unique on (owner, project) while status is `pending/requesting/provider_unknown/created`.
- Paid evidence CHECK still requires a provider payment ID, paid timestamp, and `verification_status='verified'`. Keep it.
- Unique provider order ID, provider payment ID, receipt, and (owner, project, client request ID) protections remain in place.
- Webhook event table already has `received/processed/failed`, `processed_at`, `delivery_count`, `duplicate_of_event_id`, provider event ID, order ID, payment ID, payload hash and event timestamp.
- There is no separate committed webhook-ingest RPC. The current webhook RPC inserts the event and calls the entitlement/publication finalizer in the same transaction. If finalization raises (for example, a release gate or entitlement conflict), the event insert is rolled back too. This confirms the durable-evidence defect.
- The live order table still has no `expires_at`, `checkout_dismissed_at`, `superseded_at`, or `last_reconciled_at` fields and no `abandoned/superseded` intent state. Do not infer expiry from local age.
- The four `created` / two `paid` inventory snapshot in section 34 remains the last recorded count; recheck before any operational reconciliation.

### PGlite harness gap — fix before trusting payment lifecycle tests

- `tests/site-studio/test-mode-payment-ledger-pglite.test.ts` currently loads the initial Test Mode proposal and migrations through `20261128201500_site_test_payment_active_account_guard.sql`.
- It does not replay `20261128201505_site_test_payment_verified_paid_order_repair.sql` or the later November 29 migrations, including account-wide trial claims, publication integration, public entitlement enforcement, expired-entitlement renewal, the publish activation release gate, and the Preview activation switch.
- Therefore this suite exercises an older database function body and does not currently prove that the latest live release-gate / renewal / publication behavior works in PGlite.
- Do not claim the current live payment path is fully PGlite-tested until the fixture replays the exact relevant migration sequence and the tests cover the latest function definitions.
- The source-level test for the reconciliation CORS allowlist from section 31 also remains unexecuted; no local/CI pass is claimed.

### Next safe sequence

1. Bring the isolated PGlite fixture up to the exact latest migration sequence it is intended to validate; add the minimum realistic fixture rows/tables required by those migrations rather than stubbing away their guards.
2. Add focused lifecycle tests for open-intent serialization, same-plan resume, different-plan block, ambiguous provider lookup, safe provider-confirmed closure, late captured payment, conflicting newer entitlement, duplicate webhook, and durable webhook receipt when fulfilment fails.
3. Only after those tests accurately replay the live SQL, write the numbered lifecycle migration proposal and rollback plan. Keep it under `supabase/validation/`, clearly proposal-only.
4. Run focused tests locally if the available runtime supports Deno/PGlite; otherwise report them as unrun and use one deliberate CI run only when useful. Do not trigger deployments.
5. Ask for explicit approval before any Testing001 schema change. Never touch Primary/Production or create a second Supabase project without separate approval.


## 36. Exact PGlite fixture replay audit (2026-11-29)

A second source-level pass inspected the actual file reads in `tests/site-studio/test-mode-payment-ledger-pglite.test.ts`. This confirms the coverage gap with exact fixture inputs:

- Base SQL: `supabase/validation/site_studio_test_payment_ledger_proposal.sql`
- Then loaded migrations, in this test's explicit execution order:
  1. `20261128123000_site_test_payment_lane_multi_owner.sql`
  2. `20261128160000_site_test_payment_order_retry_reuse.sql`
  3. `20261128170000_site_test_payment_verified_publication.sql`
  4. `20261128180000_repair_verified_paid_test_order_publication.sql`
  5. `20261128115000_site_test_payment_paid_order_reconciliation.sql`
  6. `20261128201500_site_test_payment_active_account_guard.sql`

The fixture applies the 11:50 migration after the 18:00 migration, so its replay order is not chronological. More importantly, it omits the later paid-order repair at `20261128201505` and the November 29 publication recovery, owner reconciliation, expired-trial recovery, release-gate, and Preview activation migrations. The source-level contract test reads several of those later files, but string assertions are not a PGlite execution of their SQL.

The separate `one-time-orders-pglite.test.ts` exercises the older subscription-era `site_publishing_orders` proposal. It is useful legacy coverage, but it is not a substitute for the `site_test_payment_orders` Test Mode ledger suite.

**Decision:** do not append more SQL to the existing fixture blindly. First build a migration dependency/replay manifest from the actual migration files and their prerequisite schema, then split tests into (a) legacy publishing lane, (b) Test Mode order ledger, and (c) post-payment publication/renewal integration. Each suite must state exactly which migration bodies it executes. A migration that depends on unrelated app tables should be tested with a faithful minimal prerequisite schema, not a stub that bypasses the guard being tested.

No test code was changed and no tests were run in this review. This section is documentation of verified source contents only; it does not claim current payment behavior is fully covered.


## 37. Current public entitlement rollout — live state corrected (2026-11-29)

Read-only verification against Testing001 corrected the older status notes in sections 3 and 8. No database values or customer records were changed.

**Live singleton and gate results:**
- `private.site_billing_enforcement_settings.public_enforcement_enabled = true`; `updated_at = 2026-11-28 20:53:10+00`.
- The applied migration ledger includes `20261128205310 enable_site_public_entitlement_enforcement`.
- `public.site_public_asset_delivery_is_enabled() = true`.
- `private.site_preview_publishing_release_ready() = true`.
- Current published project count: **21**.
- Current published projects passing `public.site_project_has_public_entitlement(project.id)`: **21**.

This means the statement in the older project-state section that public enforcement remains OFF is stale. The earlier 19-site count is also stale; the latest aggregate count is 21. The current read proves all 21 published rows pass the canonical entitlement predicate at query time. It does not, by itself, prove every page, image URL, form, review, enquiry, or edge-cache path end-to-end; retain those runtime acceptance checks.

**Safety:** enforcement was already enabled before this check. This session did not enable/disable it, run a migration, update a publication, or deploy any function/site. Do not roll the flag back based on the stale note. Future changes must preserve the current entitlement predicate and asset delivery gate, and should recheck the aggregate inventory after each approved change.


## 38. PGlite replay ordering correction (2026-11-29)

Updated `tests/site-studio/test-mode-payment-ledger-pglite.test.ts` so the existing `20261128115000_site_test_payment_paid_order_reconciliation.sql` migration is replayed immediately after the base Test Mode ledger proposal and before the later 12:30 multi-owner, 16:00 retry-reuse, 17:00 verified-publication, 18:00 paid-repair, and 20:15 active-account-guard migrations.

This fixes the known non-chronological ordering defect in the existing fixture. It does **not** claim that the fixture now reproduces the full live database migration chain: later migrations still depend on broader Site Studio schema and helper functions not yet represented by the minimal fixture. The fixture still requires an explicit, dependency-aware decision about which later migrations can be faithfully replayed here versus covered by a separate integration suite.

No production SQL or live database was changed. No test execution result is available: Deno is not installed in the connected execution environment, and no CI run was triggered. The test change is source-only and remains unverified until a supported Deno/PGlite run is performed.


## 39. Corrected migration inventory — names and timestamps must be reconciled (2026-11-29)

The previous Section 39 incorrectly treated the live migration version as the repository filename timestamp. Supabase's ledger version and a repository migration filename are not guaranteed to be identical; the latest live entries are represented by repository files whose timestamps begin `20261129...`, not by paths beginning with the ledger's `20261128...` versions. The earlier claim that most latest migration SQL files were absent was therefore incorrect and is superseded by this section.

Fresh read-only comparison on `fix/razorpay-testing001-preview-cors`:

- Testing001 migration ledger: **110 applied entries**.
- Repository `supabase/migrations` directory: **102 SQL files**.
- Exact migration-name matches (ignoring timestamp prefix): **99**.
- Ledger names without an exact same-name file: **11**.
- Repository filenames whose names do not appear in the live ledger: **3**.

The 11 unmatched live ledger names are:

- `isolated_testing_profile_demo`
- `business_starter_enquiries_and_provisioning`
- `harden_business_starter_provisioning_validation`
- `index_business_enquiries_event_owner_fk`
- `correct_business_enquiry_email_validation`
- `isolate_business_enquiry_rate_limits`
- `allow_business_enquiry_email_or_phone`
- `register_dimw_universal_business_template_release`
- `site_studio_unified_forms_privacy_acl`
- `site_studio_one_time_publishing_orders`
- `site_studio_test_payment_ledger`

The 3 repository-only names are:

- `add_platform_finance_fk_indexes`
- `site_studio_universal_forms_privacy_acl`
- `site_test_payment_active_account_guard`

These are **name-level inventory differences**, not proof that every unmatched migration body is absent: some may be renamed/re-timestamped equivalents. In particular, `site_studio_unified_forms_privacy_acl` vs `site_studio_universal_forms_privacy_acl` is a plausible rename, but must be content-reviewed before treating it as equivalent. The three repo-only files must likewise be mapped to the relevant live ledger entries or confirmed unapplied. Do not assume a same-purpose name means byte-identical SQL.

A read-only Library listing found no BringMyWeb backup/archive; the available ZIPs were BLACK-JEE assets and are unrelated. The GitHub installation search exposed only `black-jee/bringmyweb-backup`, not another BringMyWeb source repository. Therefore, source recovery is now narrowed to: (1) inspect the 14 name mismatches and compare actual SQL/deployed definitions where available; (2) recover the truly missing bodies from a trusted external backup or commit; (3) verify migration order and hashes. Do not create replacement migrations with guessed SQL, reset/rebuild Testing001, or claim the branch fully reproduces the live schema until this reconciliation is complete.

No live schema or data was changed.


## 40. Name-mismatch triage and proposal boundary (2026-11-29)

Follow-up inspection of the three repository-only migration names confirms they are not automatically interchangeable with the live ledger entries:

- `20261113120000_add_platform_finance_fk_indexes.sql` creates indexes on `platform_finance_entries` and `platform_storage_settings`. Its name/content does not establish equivalence to the live `index_business_enquiries_event_owner_fk` or any organizer/event-access index migration.
- `20261124061010_site_studio_universal_forms_privacy_acl.sql` revokes `service_role` access from four privacy/form tables. The live ledger uses the near-match name `site_studio_unified_forms_privacy_acl`. This is a plausible rename, but only the exact file content plus deployed object/ACL evidence can establish whether it is the same applied change.
- `20261128201500_site_test_payment_active_account_guard.sql` modifies the Test Mode create-order RPC and calls `private.is_active_account_for_write()`. Do not treat its filename as evidence of application; map it to the actual live ledger entry and compare the deployed function definition.

The checked branch contains `supabase/validation/site_studio_test_payment_ledger_proposal.sql`, but its header explicitly labels it **PROPOSAL ONLY** and says it must not be applied to Testing001 or Production. It is not an authoritative substitute for the missing applied migration `site_studio_test_payment_ledger`. The one-time proposal path is `supabase/validation/site_studio_one_time_orders_proposal.sql` (not `site_studio_one_time_publishing_orders_proposal.sql`); it is present and proposal-only. See Section 43 for the corrected path and fixture details. Do not replay either proposal as if it were applied migration history.

The current confirmed reconciliation target is therefore the 11 ledger-name mismatches and 3 repo-only names recorded in Section 39. For each, the next evidence should be: exact migration file from a trusted commit/archive, or deployed catalog definitions/ACLs/indexes sufficient to reconstruct the resulting state (clearly marked as reconstruction, not original SQL). A catalog reconstruction cannot prove the original migration's exact statements or ordering.

No SQL was executed against Testing001 in this step. No schema, data, payment, or deployment changes.


## 41. Read-only live catalog evidence for unmatched migration areas (2026-11-29)

Testing001 was queried read-only to determine what exists independently of migration names.

### One-time publishing vs Test Mode ledger

The live database contains two distinct private order tables:

- `private.site_publishing_orders` — legacy/normal one-time publishing order lane. Its columns include owner/project, plan, amount/currency/duration, receipt, provider order/payment IDs, status, created/paid timestamps, client request ID, and provider-request-started timestamp.
- `private.site_test_payment_orders` — separate Test Mode lane. It includes client request ID, plan/pricing, provider references, status, verification/webhook status, duplicate-event count, created/updated timestamps, provider-order-created, checkout-verified, webhook-received/processed, and paid timestamps.
- Test Mode also has `private.site_test_payment_lane_settings` and `private.site_test_payment_webhook_events`.

This confirms the two order lanes coexist in the live database; they are not one interchangeable table. The live migration ledger includes `site_studio_one_time_publishing_orders` and `site_studio_test_payment_ledger`, but the current branch lacks an exact-name migration file for each. The Test Mode validation SQL remains explicitly proposal-only and is not the applied base migration body.

### Unified/universal privacy ACL name mismatch

The repository file `20261124061010_site_studio_universal_forms_privacy_acl.sql` revokes all table privileges from `service_role` on these four objects:

- `public.site_privacy_draft_configs`
- `public.site_privacy_config_versions`
- `public.site_form_submissions`
- `private.site_form_rate_limits`

Live catalog checks show all four tables exist, RLS is enabled, and `service_role` has no SELECT/INSERT/UPDATE/DELETE table privilege on any of them. This is strong evidence that the repository's "universal" file corresponds to the live ledger's similarly named `site_studio_unified_forms_privacy_acl` change at the resulting ACL level. It does **not** prove byte-for-byte identity or original migration ordering; retain the exact filename/name mismatch in the provenance inventory.

### Business enquiry migration names

Live catalog checks confirm `public.business_enquiries` and `private.business_enquiry_rate_limits` exist. The enquiry table currently has non-null `phone` and `email` columns with empty-string defaults, consistent with the later email-or-phone evolution. This supports that the business-enquiry migration family is present in the live schema, but does not recover the original SQL bodies or prove each unmatched ledger entry's exact content. Retrieve the deployed constraints, indexes, policies, and function definitions before marking these names reconciled.

### Consequences for replay

The catalog evidence narrows the work but does not close source provenance. Do not synthesize original migration SQL from the final schema. For Test Mode, first recover the base table/event/guard migration bodies and then replay subsequent changes in actual chronological dependency order. Keep the normal one-time publishing lane and Test Mode lane as separate test fixtures or explicitly modeled subsystems.

No DDL/DML was executed. No user/payment rows were read for this check. No live schema, data, secrets, or deployment was changed.


## 42. Business enquiry and legacy order catalog mapping (2026-11-29)

Additional read-only catalog inspection narrows the remaining unmatched migration families:

- `public.business_enquiries` has an event/organizer FK, validated name/message/status, email and phone checks, owner-inbox and event-owner-FK indexes, plus authenticated owner SELECT and status-UPDATE policies.
- `private.business_enquiry_rate_limits` exists with an IP-hash check and composite primary key on IP hash/window start.
- The live business enquiry schema therefore reflects the migration family (including the later email-or-phone and rate-limit work), but exact original SQL bodies for the unmatched historical versions are still not proven.
- `private.site_publishing_orders` has owner/project FKs, plan/amount/currency/duration/status/provider-reference constraints, unique provider order/payment IDs and receipt, plus intent, one-active-per-project, owner and pending indexes. This is the legacy one-time order lane, distinct from `private.site_test_payment_orders`.
- `private.site_test_payment_orders` has a separate one-open-intent partial unique index, owner index, owner/project/client-request unique index, and unique provider order/payment IDs and receipt.

These live objects are enough to define catalog-level assertions for a future isolated integration suite. They are not enough to reproduce the exact migration source text. The missing business-enquiry and one-time-order migration bodies must still be recovered or explicitly reconstructed from deployed definitions with a provenance label.

No DDL/DML was executed. No customer/enquiry contents or payment rows were read. No live schema/data changes, secrets access, payment creation, deployment, or CI rerun.


## 43. Corrected one-time publishing fixture path and Git history provenance (2026-11-29)

A fresh branch-directory check corrects the earlier note that `supabase/validation/site_studio_one_time_orders_proposal.sql` was absent. It **is present** on `fix/razorpay-testing001-preview-cors`.

The file is explicitly labeled **PROPOSAL ONLY** and contains the one-time publishing ledger design, including:
- `private.site_publishing_orders` and its owner/project references, plan/amount/duration checks, provider references, status lifecycle, receipt uniqueness, and indexes;
- server-side create/attach/finalize/fail RPCs;
- retry-safety fields `client_request_id` and `provider_request_started_at`, with `requesting` and `provider_unknown` states;
- webhook event handling and owner-scoped checkout context.

`tests/site-studio/one-time-orders-pglite.test.ts` explicitly reads this proposal using `Deno.readTextFile` and executes it in PGlite after creating fixture prerequisite tables/functions. Therefore the one-time order fixture is not blocked by a missing proposal file. It is still a proposal-based isolated test, not proof that the live applied migration history is reproduced exactly.

### Historical source recovery limit

GitHub path-history checks for the privacy ACL migration, Test Mode follow-on migrations, and the one-time order proposal returned only the repository's root commit `150dc3aa55df739ad0f8062c38a4a92075686412` ("Initial independent backup checkpoint - 2026-11-28"), which has no parents. The backup repository therefore has no earlier commit history for those paths to recover from. Searches for the unmatched migration names in repository code and commit messages also returned no matches.

This means Git history in this repository cannot supply the missing original migration bodies. Any further reconstruction must be labeled as a catalog-derived reconstruction or proposal, not an exact recovered migration. The live deployed catalog and the proposal can support behavioral parity checks, but not historical source provenance.

### PR guard check

PR #2 remains open, draft, and unmerged. No PR state was changed.

No DDL/DML was executed. No customer/payment rows were read. No deployment, payment creation, CI rerun, or secrets access occurred.


## 44. Legacy one-time order RPC and privilege parity (2026-11-29)

Read-only live catalog checks show the legacy one-time publishing lane currently exposes these public RPCs:

- Authenticated owner path: `create_site_publishing_order(uuid,text,uuid)` and `get_site_publishing_order_checkout_context(uuid)`.
- Service-role-only operations: `claim_site_publishing_provider_request(uuid)`, `attach_site_publishing_provider_order(uuid,text)`, `complete_site_publishing_order(text,text,integer,text)`, `complete_site_publishing_order_from_webhook(text,text,text,integer,text,timestamptz,text)`, `fail_site_publishing_order(uuid)`, `get_site_publishing_order_reconciliation_context(uuid)`, and `mark_site_publishing_order_provider_unknown(uuid)`.

The catalog privilege matrix confirms no `anon` EXECUTE on any of these functions; only create-order and owner checkout-context are executable by `authenticated`; all provider orchestration/finalization functions are executable by `service_role`. All inspected functions are SECURITY DEFINER with an empty `search_path` setting.

This matches the intended privilege boundary described in the one-time proposal and provides a concrete assertion set for the local PGlite/Supabase integration suite. It does not by itself prove function-body equivalence; full body comparison remains required before calling the proposal a faithful replay.

No DDL/DML, payment-row reads, deployment, CI rerun, or secret access.


## 45. Live one-time finalizer differs from proposal fixture (2026-11-29)

A direct read-only `pg_get_functiondef` comparison against Testing001 identified a material difference that must be carried into the release/test plan.

The live `public.complete_site_publishing_order(text,text,integer,text)` is a shorter/older implementation than the current proposal version used by `tests/site-studio/one-time-orders-pglite.test.ts`:

- **Live function:** on a duplicate delivery for an already-paid order, it validates the payment ID/amount/currency, then simply reads the billing period end and returns `applied=false`. It does not verify that the current billing row is internally consistent with the latest paid order.
- **Proposal/PGlite version:** on duplicate delivery, it locks and validates the billing row's owner, status, period, last-payment timestamp, absence of a subscription reference, and matching latest paid order/provider references. If those checks fail, it raises `publishing_order_entitlement_reconciliation_required` instead of acknowledging a possibly broken entitlement as reconciled.

This is not a cosmetic difference. The test currently validates the stronger proposal implementation, not the shorter live deployed function body. Therefore the current PGlite test result (when eventually run) cannot be presented as proof of exact live finalizer behavior.

The other sampled live functions—create order, claim provider request, attach provider order, fail order, provider-unknown transition, checkout-context lookup, reconciliation-context lookup, and webhook wrapper—match the proposal's relevant logic in the inspected sections. The table's live indexes also match the proposal's intent/request/active-order/owner/provider-reference/receipt protections. This is a targeted comparison, not a full byte-for-byte equivalence proof for every SQL statement, constraint, trigger, and grant.

**Required follow-up:** make the live/proposal divergence explicit in tests. Add a regression case against the live body semantics showing what happens when a historical paid order is redelivered while the billing row is inconsistent. Then decide—through a reviewed migration proposal and explicit authorization—whether to bring the live finalizer up to the stronger reconciliation behavior. Do not silently edit Testing001 or Production.

No database changes, payment rows read, deployment, CI rerun, or secret access occurred.


## 46. Test Mode RPC and private-table access boundary (2026-11-29)

Read-only catalog inspection of Testing001 confirmed the current Test Mode API boundary:

- No `anon` EXECUTE on any inspected Test Mode RPC.
- `authenticated` can execute the owner-facing create-order, checkout-context, reconciliation-context, and transaction-history functions.
- Provider orchestration and finalization RPCs (claim, attach, fail, mark-provider-unknown, payment finalizer, webhook finalizer, and provider reconciliation context) are service-role-only.
- All inspected functions are SECURITY DEFINER with an explicitly empty `search_path`.
- The owner-facing transaction-history function checks `auth.uid()`, verifies the project belongs to that user, and filters returned orders by both project and owner, with a 50-row limit.
- The owner-facing reconciliation-context function checks authentication and filters the requested order by `auth.uid()`; unavailable or foreign orders are rejected.
- The three private Test Mode tables (`site_test_payment_orders`, `site_test_payment_webhook_events`, and `site_test_payment_lane_settings`) have RLS enabled and no direct SELECT privilege for anon, authenticated, or service_role. Access is mediated by the reviewed SECURITY DEFINER RPCs.

This is a positive privilege-boundary result for the inspected RPC/table surface. It does not establish environment isolation: Preview and Production still share Testing001 as the configured Supabase project, so their Test Mode ledger and billing effects remain in the same database. It also does not resolve the webhook delivery/rollback issue already recorded in Section 32, nor prove end-to-end frontend behavior.

**Testing implication:** add assertions for this exact role matrix and owner-isolation behavior to the isolated Test Mode integration suite. Do not grant direct table access as a workaround. Preserve the owner-scoped RPC boundary while addressing the shared-environment architecture separately.

No DDL/DML, payment/customer row reads, deployment, CI rerun, or secrets access occurred.


## 47. Vercel environment scope confirms shared Supabase and Test Mode in Production (2026-11-29)

Read-only Vercel project environment metadata was inspected for `bringmyweb-backup` (decryption disabled; no secret values requested).

Verified environment configuration:

- `VITE_SUPABASE_URL` is configured for Development, Preview, and Production with the same project-scoped variable entry. This corroborates the repository's explicit Testing001 pairing; the value itself was not decrypted or displayed.
- `VITE_SUPABASE_PUBLISHABLE_KEY` is likewise shared across Development, Preview, and Production. No key value was accessed.
- Production has `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY=true`.
- Production has `VITE_SITE_TEST_PAYMENT_LANE_ENABLED=true`, with the Vercel comment describing this as Test Mode one-time publishing plans only.
- Preview branch `fix/razorpay-testing001-preview-cors` has `VITE_SITE_TEST_PAYMENT_LANE_ENABLED=true` and `VITE_SITE_TRIAL_ACTIVATION_ENABLED=true`.
- The Vercel environment metadata response exposed no server-side Razorpay webhook secret names; those are configured separately in Supabase Edge Function secrets and were not queried for values.

**Release significance:** Production frontend configuration currently enables the Test Mode payment lane, and Production uses the same Supabase URL variable entry as Preview/Development. This is consistent with the source code's explicit shared Testing001 project design, not an isolated production payment environment. Razorpay Edge Functions remain hard-gated to `RAZORPAY_MODE=test` in the checked source. Do not interpret this as safe Live Mode readiness. Do not flip flags, move environment variables, or change provider mode until the intended separate Production database, migration baseline, Auth redirect configuration, storage, webhook endpoints/secrets, and rollback path have been reviewed and explicitly approved.

**Recommended safe next work:** add a deployment-environment contract test that rejects a Production build using the Testing001 project reference and rejects enabling the Test Mode checkout UI in Production unless the product owner explicitly defines Production as a sandbox. This should be a source/test change only; no deployment or Vercel environment mutation.

No environment values were decrypted, no secrets accessed, no variables changed, no payments created, and no deployment/CI run.


## 48. Clarification: Production target is intentionally Test Mode, not Live Mode (2026-11-29)

A follow-up source-test review found that `tests/site-studio/deployment-environment.test.js` explicitly asserts the current architecture: Vercel Production and Preview both use Testing001, while the preserved legacy Supabase project is rejected. The Vercel Production variable comments also explicitly describe the payment lane as Test Mode only. The checked Razorpay webhook Edge Function sources reject requests unless `RAZORPAY_MODE=test`.

Therefore Section 47's "release blocker" must be read precisely: the shared Supabase project is an environment-isolation limitation, but it is not evidence that Live Mode is enabled or that live customer charges can be processed. The intended current operating profile is a Production-hosted website using Razorpay Test Mode, with Production and Preview sharing the same Testing001 data plane. This is consistent with the project constraint to keep Live Mode disabled.

Do not change the existing deployment-environment contract to force a separate Production database or disable the Test Mode lane without an explicit product decision; that would contradict the currently tested architecture and the user's Test Mode-only requirement. The remaining safety work is to make the shared-environment limitation explicit, verify that test-mode webhook configuration is correctly wired, and ensure no path can switch to Live Mode accidentally.

No source or environment variables changed in this clarification; no deployment, CI, payment creation, secret-value access, or database mutation occurred.


## 49. Deployed webhook versions and recent delivery outcomes (2026-11-29)

Read-only inspection of Testing001's deployed Edge Functions and aggregate function-edge logs (default recent 24-hour window) establishes:

### Deployed function state

- `razorpay-test-order-webhook`: ACTIVE, deployed version 7, `verify_jwt=false`. It requires all of:
  - `DIMW_TEST_PAYMENT_LANE_ENABLED=true`
  - `RAZORPAY_MODE=test`
  - `RAZORPAY_TEST_WEBHOOK_SECRET`
  - `SUPABASE_URL`
  - `SUPABASE_SERVICE_ROLE_KEY`
  It verifies HMAC over raw request bytes, accepts only `order.paid` with paid order + captured payment + matching INR amount/order references, and calls `complete_site_test_payment_from_webhook`.
- `razorpay-order-webhook`: ACTIVE, deployed version 10, `verify_jwt=false`. It requires `RAZORPAY_MODE=test`, `RAZORPAY_WEBHOOK_SECRET`, `SUPABASE_URL`, and `SUPABASE_SERVICE_ROLE_KEY`. It uses the same strict order.paid/captured verification but calls the separate legacy `complete_site_publishing_order_from_webhook` finalizer.
- These are two separate webhook endpoints/secrets/finalizers on the same Testing001 project. Do not point the Razorpay dashboard at both for the same payment flow; doing so can route the same provider event into the wrong ledger.

### Aggregate recent delivery outcomes

Recent function-edge log aggregates (counts only; no request bodies, customer identifiers, IPs, or payment IDs read):

- Test Mode webhook v7: 28 requests returned HTTP 503, plus one 405 method check. Supabase labels those 503 responses `EDGE_FUNCTION_ERROR`.
- Legacy webhook v10: 29 requests returned HTTP 401, plus one 405 method check.
- Older legacy versions v7/v8 have 12 historical 503 responses in the same log window.
- The current Test Mode 503 is consistent with its early configuration guard (lane flag/mode/required secret missing) **or** a downstream failure; aggregate edge logs do not distinguish which.
- The current legacy 401 is consistent with its HMAC verifier rejecting the signature. This does not prove whether the configured webhook secret is wrong, the dashboard endpoint uses a different secret, or the requests are otherwise not valid signed Razorpay deliveries.

The function-edge log stream does not expose the handler's JSON error body. Secret presence/value metadata is not available through the connected read-only function APIs, and no secret values were accessed. Therefore the exact configuration cause remains unverified.

### Operational conclusion

Webhook delivery is not currently demonstrated healthy. Test Mode deliveries are failing 503 and legacy deliveries 401. Do not mark payment-to-publication complete based only on the existence of active functions. Do not manually replay provider events or create test orders/payments as a diagnostic.

Next safe action is a dashboard-side configuration comparison: for the one intended Test Mode webhook endpoint, confirm it is the `razorpay-test-order-webhook` URL, the enabled event is `order.paid`, and the dashboard webhook secret matches the Supabase function secret named `RAZORPAY_TEST_WEBHOOK_SECRET`. Separately confirm the Test Mode lane flag and `RAZORPAY_MODE=test` are set in Supabase Edge Function secrets. Never paste or expose the secret; compare/set it only inside the provider and Supabase dashboards. Do not configure the legacy `razorpay-order-webhook` endpoint for this Test Mode order ledger unless an explicitly separate legacy publishing flow is being exercised.

No secrets were listed or read, no webhook request was sent, no payment/order rows were read, no database mutation, deployment, or CI run occurred.


## 50. Frontend checkout cancellation and publication path audit (2026-11-29)

Read-only source review of `src/site-studio/SiteStudioWorkspace.jsx` confirms the intended user-facing state transitions are present:

- The plan screen displays the 24-hour trial separately from the paid plans and states that only the first website can claim the one free trial.
- Paid checkout calls `create-site-test-payment-order` with a server-recognized plan ID and a fresh client request UUID. The browser validates that the returned order is Test Mode, uses an `rzp_test_` key ID, INR, and the exact server-defined plan amount before opening Razorpay.
- Razorpay modal dismissal clears the busy state, returns to plan selection, and explicitly says no new plan was activated and existing website access is unchanged.
- `payment.failed` clears the busy state and returns to plan selection without granting a plan.
- The success callback calls `verify-site-test-payment`; if the verification response is unavailable or does not confirm publication, it calls `reconcile-site-test-payment-order` for the exact server order record. It does not infer a purchased plan from the browser callback.
- A captured payment whose publication is pending is shown in the transaction screen with a "do not pay again" message. The owner can reconcile an existing transaction; successful reconciliation refreshes both transaction history and the website list.
- A plan-change conflict retrieves owner-scoped transaction history and displays a continue-existing-order action for `pending`/`created`, or a status-check action for `requesting`/`provider_unknown`. This avoids silently creating a second payable order.

### Remaining test gap

The existing tests cover Test Mode HMAC/parser/reconciliation primitives and the legacy one-time publishing flow. The inspected `workspace-interactions.test.js` does not exercise Razorpay modal dismissal, `payment.failed`, success-callback reconciliation, or the blocked-plan recovery UI. The current behavior is therefore verified by source inspection only, not by a frontend integration test.

### Next safe engineering step

Add focused frontend behavior tests for these four flows using mocked Supabase functions and a mocked Razorpay Checkout object. In particular, prove that dismiss/failure never changes entitlement or marks a plan purchased; a captured-but-not-yet-published payment moves to transaction status and never prompts for a second payment; and successful server verification refreshes My Sites to show the published website. Keep the test deterministic and local—no real Razorpay network calls, provider orders, payment rows, CI reruns, or deployment.

No source code changed in this review. No tests were run. No database, environment, payment, secret, deployment, or PR state was changed.



## 51. Checkout recovery contract coverage strengthened (2026-11-29)

Extended `tests/site-studio/test-mode-publish-flow-contract.test.js` with focused regression assertions for the actual Test Mode checkout callback wiring:

- Razorpay modal dismissal and `payment.failed` both release the busy state and return to plan selection; neither branch invokes payment/finalizer RPCs or mutates trial/billing entitlement state.
- The success callback sends the exact server-created `orderRecordId` plus provider payment ID/signature to verification, then reconciles that same order record if verification is unavailable or does not confirm publication.
- Captured-but-publication-pending and uncertain outcomes route to transaction status with a do-not-pay-again message; the callback does not recursively start another checkout.
- The transaction reconciliation handler refreshes both transaction history and My Sites after server-confirmed publication.

This is source-contract coverage, not a browser-level React integration test. It verifies wiring and critical branch intent but does not simulate actual Razorpay SDK events, React state updates, browser navigation, Supabase responses, or the rendered UI. Existing source audit conclusions remain limited accordingly.

The test was not executed in this environment; do not report it as passing. No GitHub Actions run was triggered to conserve minutes. No payment/order created, no database/environment mutation, no secret access, and no deployment. PR #2 remains draft/open/unmerged.


## 52. Checkout dismissal and open-order recovery behavior (2026-11-29)

Reviewed the actual `startPaidCheckout` and publishing-plan / Test Mode transaction screens in `src/site-studio/SiteStudioWorkspace.jsx`.

Confirmed source behavior:
- Razorpay modal dismissal is UI-only: clears `checkoutBusy`, leaves current entitlement untouched, and returns to `publish-plans`.
- A dismissed modal does **not** cancel or expire the provider order. The database's partial unique open-intent index therefore continues to protect the existing order from duplicate payable intents.
- If the owner selects a different plan, the create-order RPC returns `test_payment_order_plan_change_blocked`; the UI then loads owner-scoped transaction history and displays the existing order with a `Continue existing` action for `created`/ `pending` states.
- `requesting` / `provider_unknown` states instead offer `Check existing order status`.
- The Test Mode transaction screen provides `Reconcile existing order` for `paid`, `created`, `provider_unknown`, and `requesting` records. Reconciliation is server/provider-backed; the UI refreshes transaction history and My Sites afterward.
- A Razorpay `payment.failed` callback clears the busy state and returns to plan selection, but does not itself reconcile the order. The owner can use transaction history to reconcile it. Do not assume every SDK failure event proves the provider order can no longer receive a captured payment.

Important UX distinction: the browser checkout no longer remains visibly busy after dismissal/failure, but the server-side open order intentionally remains locked until safely resumed or provider-reconciled. This is a duplicate-payment safety mechanism, not a provider cancellation. A future improvement could show the existing order recovery panel immediately after dismissal/failure, rather than requiring a different-plan attempt or navigation to transaction history; do not implement order expiration based on elapsed time alone.

Test coverage note: the suite already contains a source-contract assertion for existing-order resume under a different selected plan, plus the new Section 51 branch checks. These remain unexecuted. No browser harness, mocked SDK runtime, or React interaction dependencies were introduced. Full browser-level callback simulation remains open work.

No source code, database, payment, secrets, environment, CI, deployment, or PR state changed in this review.


## 53. Immediate recovery panel after checkout dismissal/failure (2026-11-29)

Implemented a source-only recovery improvement in `src/site-studio/SiteStudioWorkspace.jsx`:

- When the Razorpay modal is dismissed, the UI still clears its busy state, preserves the current entitlement, and returns to publishing plans. It now also refreshes the signed-in owner's transaction history for the active draft.
- When Razorpay emits `payment.failed`, the UI still returns to publishing plans without granting access. It also refreshes the same owner-scoped history.
- The existing transaction loader now finds an open `pending`, `requesting`, `provider_unknown`, or `created` order and populates the existing recovery panel. The panel exposes the existing-order continuation/status action without creating a new order.
- The refresh uses only `get_my_site_test_payment_transactions(p_project_id: activeDraft.projectId)`. It does not call an order-creation function, provider reconciliation, cancellation, or entitlement/finalization RPC. It does not treat a Razorpay failure callback as proof that the provider order is closed.
- If no open order is returned, the panel is cleared; the existing Test Mode transaction-history link remains available.

Added source-contract coverage asserting that both checkout exit branches refresh transaction history, the query remains scoped to the active project, and open order state feeds the recovery panel.

**Limitations:** this is still source-contract coverage, not a browser/React interaction test. The test file was updated but not executed; Deno/runtime availability and full callback simulation remain unverified. No GitHub Actions run was started to conserve minutes.

Commits:
- UI: `d91cd98d92a928edf525b3682d44e8216a02a529`
- Contract tests: `54c29d67b42531ef4fb9568689047651e1b55878`

No database or payment rows were read or changed, no provider order/payment was created, no secrets or environment variables were accessed or changed, no deployment or CI run occurred, and PR #2 remains draft/open/unmerged.


## 54. Paid-order recovery from the publishing-plan screen (2026-11-29)

Follow-up review confirmed that `get_my_site_test_payment_transactions(uuid)` returns the exact fields used by the recovery panel: `transaction_id`, `plan_id`, `amount_minor`, and `order_status`. Its source definition is owner-scoped by `auth.uid()` and the selected `project_id`, with a 50-row cap.

A race remained possible: checkout can be dismissed while a webhook or earlier verification has already moved the order to `paid`. The previous recovery-panel filter only selected `pending`, `requesting`, `provider_unknown`, and `created`, so a paid-but-needs-reconciliation order would not be surfaced on the plan screen.

Source-only fix:
- Include `paid` in the recovery-panel lookup.
- For `paid` rows, show **Reconcile paid order**, invoking the existing owner-scoped reconciliation flow with the exact `transaction_id`.
- Do not show the Continue checkout action for `paid`; the existing Continue action remains limited to `pending` and `created`.
- The existing reconciliation function validates provider state and server-side publication outcome; it does not create a new payment.

Regression contract coverage now asserts the paid status is selected and the paid-only action routes to reconciliation. No tests were executed and no CI was started.

Commits:
- UI: `b910b7c49bbddf742847a57a9125e639f7610182`
- Contract test: `b3511111d8476a50369d6ddaabe929b48dd176a0`

No live database, payment, secrets, environment, deployment, or PR state changed. PR #2 remains draft/open/unmerged.


## 55. Fail-closed Test Mode payment lookup and truthful recovery statuses (2026-11-29)

A review of `supabase/functions/reconcile-site-test-payment-order/index.ts` found an unsafe ambiguity in the captured-payment lookup catch block: every non-conflict error (including Razorpay timeout, HTTP failure, malformed JSON/collection, and invalid payment record) was being converted into HTTP 202 `awaiting_verified_webhook`. Those errors do not prove the provider has no captured payment.

Corrected classification:
- Exactly `reconciliation_captured_payment_not_found` (a valid provider collection with no matching captured payment) returns HTTP 202 `awaiting_verified_webhook`.
- Multiple captured payments or amount/currency mismatch returns HTTP 409 `manual_review`.
- Provider transport failure, timeout, malformed response, or invalid payment record returns HTTP 503 `provider_payment_lookup_unavailable`. It remains retryable and grants no entitlement.
- The finalizer is reached only after exactly one captured payment with the expected order ID, amount, and currency is independently verified.

Also corrected the UI's response wording:
- `captured_publication_pending` explicitly says capture is confirmed but publication repair is pending, and instructs the owner not to pay again.
- `awaiting_verified_webhook` says a captured payment record has not yet been returned and signed webhook confirmation is pending.
- Other nonterminal states no longer claim payment is pending when that fact has not been established.

Added source-contract tests in `tests/site-studio/razorpay-order-edge-contract.test.js` and `tests/site-studio/test-mode-publish-flow-contract.test.js` for the classification and user-facing messages.

Commits:
- Reconciliation fail-closed fix: `e2c85092d95ae771da24051d64a70629ef7bfb43`
- Edge contract coverage: `59e290d18782a3b462bac682f20c671004f52c0a`
- UI status wording: `52ef4dc42e73063c5c034c74029709fc0e72db86`
- UI contract coverage: `b26b4039d0260d3ffe5aba39d77057d5c904f034`

**Verification limits:** tests were updated but not executed; no CI run was started. No payment/provider requests were sent, no order or payment created, no database/secret/environment mutation, and no deployment. PR #2 remains draft/open/unmerged.


### Follow-up: preserve no-repayment guidance on HTTP/provider errors

The frontend previously threw a Supabase Functions error into a catch block that displayed `reason.message` verbatim. For HTTP 503 reconciliation responses, that message may be a generic transport error and omit the essential instruction not to pay again.

The catch now preserves the specific manual-review message when applicable and otherwise displays a stable message that the existing order is preserved, no second payment should be made, and reconciliation can be retried later. Added a source-contract assertion for this safety message.

Additional commits:
- UI: `54a233c5d166c203f6d6235ce88d9426d5751a4a`
- Contract test: `2ca0868880b593eec5bfdc00c4a5bd02d43ad246`

Tests remain unexecuted; no CI, provider request, payment, database change, or deployment.


## 56. Do not label attempted Razorpay orders as unpaid (2026-11-29)

A follow-up state-machine review found that reconciliation treated every Razorpay order status other than `paid` as definitively `not_paid`. The parser explicitly accepts `attempted` orders, which means a payment attempt exists; it is unsafe to tell the owner that no payment was made or encourage another checkout while an attempt may be authorized/in flight.

Updated classification:
- `created` with `amountPaid === 0`: may be reported as `not_paid` (no payment attempt recorded by the provider order).
- `attempted`, or any non-paid order with a nonzero `amountPaid`: returns HTTP 202 `awaiting_verified_webhook`; the existing order remains preserved and no new checkout is created.
- `paid`: still requires exactly one captured payment matching the provider order ID, exact amount, and currency before finalization.

Added an edge contract test to prevent attempted orders from being classified as definitively unpaid.

Commits:
- Server classification: `9573da9b7adaa9cb2f75c1d722dee9b601cec0ff`
- Contract test: `f26014673213a6f2ece15392699ccc61fc4d58ea`

Tests were not executed and CI was not triggered. No provider request, order/payment creation, database/secret/environment mutation, or deployment. PR #2 remains draft/open/unmerged.

## 57. Reload-safe, fail-closed checkout recovery (2026-11-29)

A further source review found that the publishing-plan screen did not automatically reload the owner's existing Test Mode order history when entered or restored after a browser reload. The database's unique open-intent guard still prevented a second open order, but the UI could hide the existing order and offer another checkout attempt that would only be rejected by the server. A second gap was that the checkout-start catch path did not refresh history if the Edge Function had created an order but the browser lost the response or Razorpay Checkout SDK failed to load.

Implemented on the working branch:
- The workspace now reloads owner/project-scoped Test Mode transaction history on entry to either `publish-plans` or `test-payments`.
- Paid-plan buttons are disabled while history is loading, if history lookup failed, or while an existing open/paid order is present. The UI exposes distinct checking, unavailable, and existing-order states rather than allowing a new checkout while order status is unknown. A visible `Retry order check` action lets the owner recover from a transient history-read failure.
- The known existing-order panel is no longer cleared at the beginning of checkout/resume.
- If checkout preparation fails after the Edge Function may have created a provider order (including lost response or Checkout SDK load failure), the catch path refreshes owner-scoped history so the existing order can be resumed or reconciled.
- Existing order resume and paid-order reconciliation actions remain available in their respective states. Server-side unique open-intent enforcement remains authoritative.

Regression contract coverage added for plan-screen history reload, fail-closed button state, preserved recovery state, and checkout-start failure refresh.

Commits:
- UI: `f2e777be79e31e1225b0b8436c7bda07feede429`
- Contract test: `b0be8791a70f8d81f4a844d593389096cd26684a`

Verification limits: source and test files were updated, but tests were not executed and CI was not triggered. No Razorpay provider request, payment/order creation, database or environment change, secret access, or deployment occurred. PR #2 remains draft/open/unmerged.
## 58. Plan-entry loading race and failed-order classification (2026-11-29)

Reviewed the checkout lifecycle from browser callbacks through the order RPC and latest renewal-aware migration. Findings:
- A browser `payment.failed` callback and modal dismissal do not themselves cancel or close the Razorpay order. The frontend only refreshes the owner-scoped history; it does not mark the order failed from browser callback data.
- The database order-reuse RPC returns an existing `pending`/`created` order for the same plan and blocks `requesting`/`provider_unknown`. A plan change is blocked while an unresolved order exists. The provider `attempted` state is treated as uncertain during reconciliation rather than as proof of non-payment.
- The latest renewal-aware `create_site_test_payment_order` implementation allows a new order after an expired/renewable paid entitlement only after matching the previous paid order against the billing references and checking the entitlement-renewable predicate. It still reuses unresolved `pending`, `requesting`, `provider_unknown`, or `created` rows.
- The UI lists `pending`, `requesting`, `provider_unknown`, `created`, and `paid` as recovery states; `failed` is excluded. In the inspected Edge Function, the `failed` transition is used for a definite provider 4xx rejection during order creation, not for a customer-side `payment.failed` callback. This distinction is important: only a definite provider order-creation rejection is terminal in this lane.

A final UI timing race was found: React effects run after the plan screen renders, so a quick tap on first entry or browser Back could occur before the history-refresh effect sets `testPaymentLoading=true`. The database remains the final duplicate-order guard, but the UI should not briefly offer a checkout while history is unknown.

Implemented:
- `testPaymentLoading` now initializes true, so direct route restoration cannot briefly enable checkout before the first history read.
- Navigation into plan selection or transaction history marks history as loading before changing screens, including browser Back/Forward and the transaction screen's Back to plans control.
- `startPaidCheckout` independently refuses to start while history is loading or its latest read failed. The existing-order resume path remains usable after a successful history read.
- Added regression contract coverage for the initial loading state, navigation transitions, and the checkout-start guard.

Commit: `78348fa008fefdf27a1399bafc770271ef7b450c` (UI); `9c8217bbcdfc9af8e1a19f4929268b92883c4e8b` (tests).

Verification limits: no test execution or CI was started. This is source-level inspection of repository migrations and Edge Function code, not confirmation that the latest migration is applied to Testing001 or that the deployed Edge Functions match the branch. No live database, payment, secret, provider, or deployment action occurred.
## 59. Test Mode late-webhook / failed-order finalization audit (2026-11-29)

Reviewed the Test Mode webhook parser, creation Edge Function, and durable finalizer migration.

Verified from repository source:
- `razorpay-test-order-webhook` accepts only signed `order.paid` events. The shared parser requires provider order status `paid`, payment status `captured`, `captured=true`, matching order/payment references, exact fully-paid amount, and INR currency. A `payment.failed` event cannot enter this finalizer.
- The order-creation Edge Function marks a row `failed` only on a definite provider HTTP 4xx rejection. Provider 5xx, timeout, malformed success response, or inability to attach the provider order is marked `provider_unknown`, not `failed`.
- `complete_site_test_payment_order` is idempotent for an already-paid order only when the payment ID matches and verification is `verified`. For a not-yet-paid row it requires `status='created'`; a `failed`, `requesting`, `pending`, or `provider_unknown` row cannot be promoted by a webhook.
- Webhook event insertion and finalization occur inside the same Postgres RPC transaction. If the finalizer rejects the order or fails, the event insertion/processed marker rolls back and the webhook returns 503, allowing provider retry rather than falsely acknowledging capture.
- Therefore a late `order.paid` event cannot revive a definitively failed order in the current source. It will fail closed and remain retryable/visible for investigation. Given the code's failed transition is reserved for a provider 4xx rejection, a matching genuine paid order should not ordinarily exist for that row.

Added a regression contract test in `tests/site-studio/test-mode-publish-flow-contract.test.js` to lock down the accepted event type, captured-payment checks, created-only finalization, and ambiguous-vs-definite provider outcome handling.

Commit: `f829dcfa7966f972746f28d2bcc630737db114a5`.

Limitations: source-level proof only. Tests were not run; the migration's applied status and deployed Edge Function versions were not rechecked. No provider request, payment/order creation, live database change, secret access, CI run, or deployment occurred.
## 60. Customer-facing publication-success gate audit (2026-11-29)

Reviewed the paid Test Mode checkout callback, verification Edge Function, reconciliation Edge Function, and free-trial publication UI.

Paid checkout result:
- The browser does not treat Razorpay Checkout's callback alone as proof of publication. It invokes `verify-site-test-payment`; if that response errors or does not explicitly return `ok=true` and `published=true`, it invokes provider-backed reconciliation for the same stored order.
- The verifier calls the durable `complete_site_test_payment_order` RPC and returns `published=true` only when the RPC returns a project ID, non-empty slug, and publication timestamp.
- Reconciliation returns `payment="verified", published=true` only after the same finalizer returns those publication fields. If capture is confirmed but finalization/publication is unavailable, it returns `captured_publication_pending` with `published=false`.
- The checkout handler additionally requires `confirmed.published === true` and a string slug before it loads My Sites, sets the public URL, shows “Your website is now published,” or switches to the sites screen. Otherwise it stays on transaction status and tells the customer not to pay again.
- Thus, in the reviewed source, a successful payment callback alone cannot trigger the published-success screen. The screen is gated on the server-side durable publication result.

Free-trial path:
- The free-trial action calls `publish_site_version` and checks that its returned row has the selected project ID and a slug before showing the public-success notice. The 24-hour expiry display is computed from `published_at`, but the UI currently treats that timestamp as optional and falls back to null. This is not evidence of premature publication success; it is a narrower expiry-display/response-contract gap worth tightening in a separate change without falsely telling an already-published customer that their draft is private.

Added a regression contract test asserting that the paid success notice and sites transition remain after the explicit durable-publication guard, and that verifier/reconciliation require publication fields.

Commit: `cd5160c34d63c7c21414820d084a5564b3f7d552`.

Verification limits: source inspection and test-file update only. Tests were not executed and CI was not triggered. No live database, payment, provider, secret, or deployment action occurred.


## 61. Public website route and entitlement enforcement audit (2026-11-29)

Reviewed the actual public-site React entry, anonymous Supabase client, route loader, public entitlement migration, Preview entitlement migration, and rollout switches.

Verified from repository source:
- `/site/:slug` is routed into a dedicated `SiteStudioPublicApp` entry chunk. Public visitors do not load the authenticated workspace/editor bundle.
- The public client is deliberately anonymous-only: session persistence, token refresh, and URL session detection are disabled. An already signed-in browser session is not reused for public-site reads.
- The public app fetches the site document through one of two server-side RPCs, selected by the deployment feature flag `VITE_SITE_PUBLIC_ENTITLEMENT_ENFORCEMENT_ENABLED`: the legacy `get_published_site` or the newer `get_preview_published_site`. The browser flag chooses a server endpoint; it is not itself authorization.
- The Preview RPC is SECURITY DEFINER and executable by anon/authenticated, so it bypasses ordinary table RLS by design. Its query explicitly requires a published project, a published publication row, a version belonging to that project, and `private.site_project_has_preview_entitlement(project.id)`.
- The Preview entitlement predicate checks project/publication/version owner consistency and the matching owner's billing row. It allows an exact unexpired 24-hour trial, a structurally complete unexpired paid period, a structurally complete unexpired grace period, and the explicitly grandfathered `legacy_review` state. Missing billing, expired/invalid periods, and other states fail closed.
- When the deployment flag is off, the legacy RPC remains SECURITY INVOKER and relies on public table RLS. The canonical public entitlement predicate intentionally preserves existing behavior while its database rollout flag is off; after activation, it enforces the same entitlement categories.
- The public route does not return PostgREST/storage/module error details to visitors. It renders a generic unavailable state and supports retry. Enquiry/form/review submissions use separate RPCs rather than client-side direct table writes.

Important rollout coupling / residual concern:
- The frontend flag and database rollout flags are independent. Enabling the frontend Preview RPC before the matching migrations exist can make public pages unavailable because the RPC will not exist.
- If the frontend Preview RPC is enabled while the database's `public_enforcement_enabled` remains false, public reads use the stricter Preview predicate, but the submission triggers still consult the canonical public predicate whose disabled rollout branch returns true for otherwise-published projects. A direct submission RPC could therefore have a different availability decision from the page-read RPC during a mismatched rollout. The release-gate migrations are intended to coordinate these states, but repository source alone does not prove the environment variables and applied migrations are synchronized.
- The Preview predicate intentionally permits `legacy_review`; do not interpret that state as a newly paid entitlement. It is a temporary grandfathering exception pending reconciliation policy.
- This audit did not verify the live Testing001 migration ledger, live private settings values, Vercel environment flag values, deployed frontend bundle, or deployed RPC definitions. No customer/project rows were queried.

No source code or SQL was changed in this review; only this handover record was updated. No tests/CI, provider calls, payment/order creation, secrets access, live database changes, or deployments occurred. PR #2 remains draft/open/unmerged.


## 62. Public asset delivery and legacy private-preview fallback (2026-11-29)

Reviewed the public asset Edge Function, shared asset-reference collector, owner/public URL resolvers, bucket migrations/proposals, release gates, and source-contract tests.

Verified:
- `site-public-asset` accepts GET only, validates project UUID and asset ID, requires server configuration, checks the DB asset-delivery release switch, then checks the Preview entitlement before budget or Storage access.
- It confirms the project is published, the publication is active, the version belongs to the project, and the requested asset ID is referenced by that exact published document.
- It checks object metadata before download, caps served objects at 3 MiB, reserves request and conservative byte budgets before download, checks downloaded size consistency, and serves only JPEG/PNG/WebP/AVIF with no-store and nosniff headers.
- New Preview uploads use `site-studio-assets-private`; owner preview uses signed URLs. Public visitors use the Edge proxy, not direct Storage public URLs, when the private-delivery frontend flag is enabled.
- The Edge proxy may fall back to the legacy bucket server-side for older published assets. This remains entitlement-gated and does not itself expose a direct public URL.

Issue found and fixed:
- In private-delivery mode, owner preview previously fell back from a missing private-bucket object to `getPublicUrl()` in the legacy bucket. That contradicts the release migration's intent to make the legacy bucket private and would fail after that bucket is privatized; while it remains public, it also preserves a direct-URL bypass for those legacy objects.
- Updated `src/site-studio/site-asset-urls.js` so legacy fallback objects are fetched using signed URLs from the legacy bucket, not `getPublicUrl()`.
- Updated `tests/site-studio/site-asset-urls.test.js` to require a signed legacy URL and verify the private bucket is checked first.

Remaining rollout / security caveats:
- The original `20261111022807_site_studio_public_asset_storage.sql` creates the legacy bucket as public. The repository's private-bucket conversion is a validation/proposal script; the release gate requires the bucket to be private before publication entitlement enforcement can be activated. Do not assume the live bucket has been privatized from repository source alone.
- Until the legacy bucket is actually private, an old object's direct public URL may remain accessible independently of the proxy's entitlement checks. The public app's proxy flag cannot revoke URLs already exposed by a public Storage bucket.
- The server-side Edge proxy's fallback to the legacy bucket is acceptable only after the bucket is private and its size/MIME preflight assumptions have been verified. The release gate is designed to prevent activation before required settings/bucket state, but live state was not inspected here.
- A transient private-bucket metadata error currently triggers a legacy-bucket metadata fallback. This is availability-conservative only if asset IDs remain globally random and bucket migration is controlled; a stricter follow-up could distinguish a genuine not-found result from a transient Storage error if the SDK exposes a reliable error code. Do not change this without checking actual Storage error semantics.
- Existing legacy public URLs already shared externally cannot be made private retroactively at the browser level; privatizing the bucket should make those old direct URLs stop working, while the public proxy supplies entitled access.

No live Storage bucket, object, migration ledger, DB setting, Vercel env value, or deployed function was inspected. No deployment, test/CI run, payment, or secret access occurred. PR #2 remains draft/open/unmerged.


## 63. Site asset lifecycle and account-deletion cleanup audit (2026-11-29)

Reviewed the asset storage contract, browser upload path, Storage ownership policies, both asset buckets, and account-deletion SQL/Edge cleanup.

Verified:
- Asset IDs are generated client-side as opaque `ast_` identifiers; object paths are scoped under the active project UUID.
- Uploads use insert-only semantics (`upsert: false`) and accepted image MIME types; private mode caps browser uploads at 3 MiB.
- Legacy bucket insert/delete policies bind the first path segment to a project owned by `auth.uid()`. Private bucket policies similarly bind inserts, reads and deletes to the authenticated project owner; active-account checks are included.
- Account deletion persists a Storage manifest before Auth deletion, removes objects in batches, resumes from the stored manifest after partial failure, and keeps the deletion-job lock until Auth removal is confirmed.
- Existing worker already supports `private:`-prefixed asset paths and removes those from `site-studio-assets-private`.

Critical gap found:
- The original `prepare_site_asset_deletion(uuid)` SQL function only collected `site-studio-assets` paths. The later Preview-private bucket was introduced separately, and no subsequent migration extended this manifest function. Therefore private-bucket objects were omitted from account-deletion manifests even though the worker supported their removal; account deletion could leave private Site Studio assets orphaned.

Source-only fix prepared:
- Added `supabase/migrations/20261129200000_site_studio_account_deletion_private_assets.sql`, replacing the manifest function to collect both legacy paths and `private:`-prefixed private-bucket paths, scoped to projects owned by the target user.
- Preserved service_role-only execution, deletion-job existence check, per-user advisory lock, durable manifest update, and retry-compatible string format.
- Added `tests/site-studio/account-deletion-private-assets-migration-contract.test.js` to check both bucket scopes, prefix encoding, and worker routing.

Lifecycle boundaries / remaining gaps:
- Detaching/replacing an image from a draft does not immediately delete the underlying object. This avoids deleting an asset still referenced by an immutable version, but no general garbage collector was verified in the reviewed paths; storage growth/orphans may accumulate until account deletion.
- The owner-scoped Storage delete policies authorize deletion of an object's path by project owner, but this review did not establish a safe user-facing per-asset deletion RPC that checks all drafts and retained versions. Do not add direct delete UI without that reference-integrity check.
- Cross-project protection is structurally present in Storage path policies and public proxy checks; no live RLS/storage policies or object contents were queried, so this is repository-source verification only.
- The new SQL migration is committed to the branch but NOT applied to Testing001 or Production. It needs isolated migration replay/SQL validation and explicit approval before any live application.

No tests/CI, live DB/Storage changes, account deletion, payment/provider calls, secret reads, or deployments occurred. PR #2 remains draft/open/unmerged.


## 64. Publication version retention, rollback, and object-delete guard (2026-11-29)

Reviewed the original Site Studio schema/publish migrations, authenticated RPC write-boundary migration, entitlement-aware publication trigger, current public asset proxy, both Storage bucket policies, and editor upload/asset-reference helpers.

Verified from repository source:
- `publish_site_version` creates a new `site_versions` row with the next version number and moves the single `site_publications.version_id` pointer in the same transaction. The old version row is not deleted by normal publication.
- The authenticated write-boundary migration revokes direct table DML on the Site Studio core tables and routes publish/unpublish through narrow owner-checked RPCs. The publication trigger validates project/version/owner identity and entitlement transitions.
- The public site query follows the active publication pointer. The public asset proxy checks the asset ID against the document belonging to that current publication/version. An asset referenced only by a historical version is therefore not delivered by the current public proxy.
- No dedicated rollback/restore-version RPC or UI was found in the inspected migration set/editor tree. A new publish creates a new version from the current draft; it is not a rollback to an earlier immutable version.
- Historical versions and their referenced assets are retained; no automatic asset garbage collector was found in the reviewed code. This avoids premature cleanup but allows unused historical/detached objects to accumulate.

Integrity issue found:
- Both legacy and Preview-private Storage bucket migrations granted authenticated project owners direct DELETE on any object path under their own project prefix. This bypasses any check that the object is referenced by the current publication or a retained immutable version. A direct Storage API deletion could therefore break a published image or make a historical version incomplete, even though cross-project ownership checks still apply.

Source-only fix prepared:
- Added `supabase/migrations/20261129210000_site_studio_version_asset_delete_guard.sql` to drop the browser-facing owner DELETE policies for both Site Studio buckets and verify those named policies are absent.
- Account-deletion cleanup remains able to remove objects through the service-role Storage client after the server-side owner-scoped manifest has been prepared. The new policy change does not alter upload/read policies or the payment-evidence bucket.
- Added `tests/site-studio/site-asset-version-delete-guard.test.js` for the two policy drops and the existing service-role cleanup paths.

Limitations / decisions:
- This intentionally removes direct browser deletion, not a future safe asset-management feature. A future delete endpoint must first prove the asset is not referenced by the current draft, any retained version, or another required rollback/retention record, then remove the object and update any accounting atomically/retry-safely.
- No rollback feature was added. If rollback is required, it should be a dedicated owner-checked RPC that validates the target version belongs to the same project/owner, preserves immutable version rows, updates the publication pointer atomically, and revalidates entitlement. It must not delete current or historical assets.
- Neither migration from Sections 63/64 has been applied to Testing001 or Production. They require isolated SQL replay and explicit approval before any live application.

No tests/CI, live database/Storage changes, object deletion, payment/provider calls, secret reads, or deployments occurred. PR #2 remains draft/open/unmerged.


## 65. Site asset upload validation and pre-publication exposure audit (2026-11-29)

Reviewed the workspace image upload path, legacy/private bucket definitions and policies, public asset proxy, current-document asset reference validation, and existing Deno/Node contract test layout.

Verified:
- The browser accepts only the declared MIME strings JPEG, PNG, WebP, and AVIF, sends the same value as Storage `contentType`, and uploads with `upsert: false` to `<project UUID>/<ast_...>`.
- Client MIME and file-size checks are not a trusted security boundary: a caller can bypass the UI and call Storage directly. Bucket MIME allowlists validate the declared object content type, not the actual file signature.
- The public proxy validates that an asset ID belongs to the current published document, checks object metadata/size before download, then checks the downloaded object's MIME metadata. Before this change it did not compare MIME metadata with file bytes.
- The proxy's hard maximum is 3 MiB. The legacy-mode browser upload path previously allowed 5 MiB, so it could create an asset that the public proxy would later refuse to serve after private-delivery rollout.
- Upload and draft save are separate operations. A successful upload can remain unreferenced if the editor is closed or saving fails. The proxy does not serve such an object because it is not in the current published document; no automatic garbage collector exists.
- While the legacy bucket remains public, its direct public URLs bypass the entitlement-aware proxy. The source has a private-delivery flag to use signed owner previews and the public proxy, but source inspection does not establish that the live flag or bucket state has been switched.

Source-only fixes:
- Added `supabase/functions/_shared/site-asset-content.ts` to compare the declared MIME type with JPEG, PNG, WebP, and AVIF/AVIS file signatures.
- Updated `supabase/functions/site-public-asset/index.ts` to inspect the first 32 downloaded bytes and reject a MIME/signature mismatch with HTTP 415 before returning the object to the browser.
- Added `supabase/functions/site-public-asset/content_test.ts` with valid signatures and spoofed/truncated/unsupported payload cases.
- Reduced the browser upload cap to 3 MiB in both legacy and private modes, rejected empty/invalid-size files, and added `tests/site-studio/site-asset-upload-contract.test.js`.
- Insert-only object creation remains enabled; no overwrite behavior was introduced.

Remaining boundaries:
- Signature checking at the public proxy protects proxy-served content, not direct reads from a still-public legacy bucket. Full entitlement enforcement for every public asset requires the legacy bucket to be private and the matching private-delivery rollout completed. Do not infer that from this source change.
- Browser-side MIME/size checks remain usability guards; Storage access policies and the private-bucket release gates are the security boundary. Direct authenticated Storage uploads can still bypass the browser's 3 MiB check while the legacy bucket's configured cap remains 5 MiB. The existing release validation must reject oversized legacy objects before privatization; consider a separate reviewed migration to lower the legacy bucket cap only after confirming existing object inventory safely.
- An upload that succeeds before the draft reference is saved can remain orphaned. No cleanup was added because deletion must check every current draft and retained version and must be retry-safe.
- Signature checks are a lightweight format gate, not full image decoding/re-encoding or malware scanning. They reject obvious MIME spoofing and active SVG/HTML masquerading as supported raster formats but do not prove every image decoder will accept the file.

No tests/CI were run. No live Storage configuration/object was inspected or changed, no account/customer rows were read, no provider/payment calls or secret reads occurred, and no deployment was made. PR #2 remains draft/open/unmerged.


## 66. Render temporary-host deployment build repair (2026-11-29)

The owner explicitly approved fixing the Render build failure and continuing deployment verification.

Render service inspection:
- Static Site service: `srv-dc5s4vu1egvs73d3ourg`, URL `https://bringmyweb-backup.onrender.com`.
- Workspace: `tea-dc5s0bmi0phs73ett3k0`.
- Service was connected to repository `black-jee/bringmyweb-backup`, branch `fix/razorpay-testing001-preview-cors`.
- Initial deployment for commit `bd776597412fcbd618d38f28ba61d2834fd3b6d3` ended `build_failed`.
- Build log identified a failing assertion in `tests/site-studio/test-mode-publish-flow-contract.test.js`, test "late webhook processing cannot revive a definitively failed Test Mode order".
- Root cause: the contract assertion expected parenthesized SQL IF conditions, while the migration correctly uses standard unparenthesized PL/pgSQL IF syntax.
- Source-only repair: changed the test regex to assert the actual SQL form `if v_order.status = 'paid' then` followed by `if v_order.status <> 'created' then`, case-insensitively.
- Repair commit: `de0eaccd1590eee87d6f0839a8b02de735d08dcd`.
- Render auto-deploy status after this commit must be checked; no successful build is claimed yet.

Boundaries:
- No Supabase settings/schema/data/migrations/functions/secrets were changed or read.
- No Razorpay orders/payments/provider calls were made.
- No Vercel deployment or settings were changed.
- PR #2 remains draft/open/unmerged.
- Render environment-variable values were not retrieved or exposed. Required public frontend variables still need presence/build verification; never add service-role or Razorpay secrets to the static frontend.
- Continue by inspecting the Render deployment for the repair commit, then inspect build logs and public URL/SPA routes. Do not call the deployment healthy until build and route checks pass.


## 67. Temporary Render origin and payment CORS parity (2026-11-29)

During live Render deployment verification, confirmed that the newly created Static Site is `https://bringmyweb-backup.onrender.com`. The shared payment CORS allowlist and the separately implemented Test Mode reconciliation allowlist contained two older Render origins but not this service's hostname. Without the new origin, browser payment-order and verification calls using the shared helper, plus Test Mode reconciliation, would reject the new Render origin even if the frontend build succeeded.

Source-only correction prepared in the current branch:
- Added the exact temporary Render origin to `supabase/functions/_shared/site-publishing-cors.js`, used by create/verify endpoints for Test Mode and Production publishing.
- Added the same exact origin to `supabase/functions/reconcile-site-test-payment-order/index.ts`, which maintains its own allowlist.
- Extended `tests/site-studio/publishing-cors.test.js` to assert allow, reflection, and explicit list membership for the temporary Render origin.
- Extended `tests/site-studio/reconcile-origin-allowlist.test.js` to pin the reconciliation endpoint's exact Render origin.
- No wildcard Render subdomain allowance was added; only the exact service origin is accepted.

Deployment boundaries:
- These are repository source changes only. They do NOT alter the deployed Supabase Edge Functions until separately deployed to Testing001.
- No Supabase function deploy, settings change, schema/data migration, secret read, or payment/provider call was performed.
- The Render static-site build cannot deploy Supabase Edge Functions. Payment/order/verification/reconciliation flows remain blocked until the updated Edge Functions are deployed and the new Render origin is added to Supabase Auth redirect URLs where required.
- Continue checking the current Render build and public routes; never equate static-site build success with payment-flow readiness.
- PR #2 remains draft/open/unmerged.


## 68. Render build regression-test alignment (2026-11-29)

The Render build reached the broad Site Studio Node test suite and surfaced three stale assertions in existing tests, not runtime/build compilation errors:
- `tests/site-studio/app-contract.test.js` still expected the legacy 5 MiB upload allowance when private delivery was off. The workspace was intentionally reduced to 3 MiB in both storage modes to match the public proxy ceiling.
- `tests/site-studio/private-asset-frontend-contract.test.js` asserted the same obsolete conditional upload cap.
- `tests/site-studio/publish-plan-gate.test.js` expected an older Preview notice; the workspace now explicitly says trial activation, checkout, and automatic expiry enforcement are not available in this Preview yet.

Updated these assertions to match the current source behavior and user-facing copy; no implementation behavior was loosened. This is a test-only alignment, not a change to trial/payment activation or upload security policy.

Render build for CORS commit `98be781bcf088e966b4fcc859f06385d11cd8aa1` was still running when this note was prepared; the next branch commit will trigger a fresh build. No successful deployment is claimed yet.


## 69. Render build-time Supabase environment validation (2026-11-29)

Render's current documented default environment includes `RENDER=true` at build time for all runtimes, including static sites. The existing `scripts/check-vercel-env.mjs` guard only ran when `VERCEL=1`, so Render builds silently skipped validation of the two required browser configuration variables even though `src/services/supabase/config.js` throws when either is missing at runtime.

Source-only hardening:
- Extended the existing build guard to recognize both `VERCEL=1` and `RENDER=true`.
- Both platforms now fail the build if `VITE_SUPABASE_URL` or `VITE_SUPABASE_PUBLISHABLE_KEY` is absent, and both validate that the Supabase URL is an HTTPS `.supabase.co` project URL.
- The guard logs only the missing variable names, never values.
- Added a regression contract in `tests/site-studio/app-contract.test.js` that pins Vercel + Render detection and both required variables.
- This does not read or change any secret values and does not add service-role or Razorpay credentials to the static site.

The Render service's non-secret `VERCEL_ENV=preview` setting was added via a merge-only environment update so the public Site Studio code compiles with Preview semantics rather than its default `development` label. That update triggered a new Render deployment; status must be checked before claiming it live.

No Supabase Edge Functions were deployed. The exact Render origin CORS changes remain source-only until separately deployed to Testing001. No live database/settings/payment data was changed or accessed.


## 70. Render-aware environment guard test isolation (2026-11-29)

The first Render-aware guard build correctly recognized `RENDER=true` and validated the required Supabase variables, but a local-build contract test inherited Render's default environment variable from the host test runner and therefore no longer represented a local machine.

Correction:
- The local-build test now explicitly removes `RENDER` before running the guard.
- Added dedicated tests that prove Render builds fail when either required browser variable is missing and pass when a complete Testing001 URL + publishable-key-shaped test value is present.
- The guard now prefers Vercel when `VERCEL=1` is set (even inside a Render-hosted test process) and reports a neutral skip message only when neither platform is detected.
- No secret values are read or logged. Tests use synthetic values only.

Render deployment `bf32d622c55f34e9680f25d6cf9739c99d3b198b` reached the Site Studio suite and failed only this test-isolation assertion. The previous live deploy remains available while a corrected build is triggered. No Supabase functions were deployed and no live database/payment data was touched.


## 71. Render Preview deployment verified live (2026-11-29)

Render service:
- Static Site: `bringmyweb-backup`
- URL: `https://bringmyweb-backup.onrender.com`
- Branch: `fix/razorpay-testing001-preview-cors`
- Build command: `npm ci && npm run build`
- Publish directory: `dist`
- Auto-deploy: enabled on commits to the branch.
- Render service is not suspended.

Verified deployment:
- Commit: `6787d6a14e506f3d54c6b26178a07679ee55fb20`
- Deployment: `dep-dc5sd30ae00c73f5ea2g`
- Status: `live` (2026-11-29 06:31:45 UTC).
- Logs: Render reported `Your site is live`; Vite reported `built in 3.25s`; postbuild generated `dist/bhavishya/index.html` and `dist/404.html`.
- The full prebuild checks and Site Studio test suite passed on this commit. Earlier failed attempts were due to stale test expectations and then a local-vs-Render environment-test isolation issue; the latest commit corrected the test isolation without weakening the Render guard.
- Render-aware environment guard verified the two required browser variables are present and the Supabase URL is a valid HTTPS Supabase project URL. Values were not retrieved or logged.
- Set non-secret `VERCEL_ENV=preview` on the Render service using a merge-only env update so Vite's Vercel-compatible environment selector uses Preview semantics. Existing env values were preserved.
- Render service config confirms exact repo/branch, static-site type, build command, `dist` publish path, public service URL, and auto-deploy enabled.

Remaining launch checks / limitations:
- The web inspection client could not open the Render URL, so no independent HTTP/browser smoke test of the homepage or deep links has been completed yet. Render's own deploy status is live, but do not claim login, editor, publishing or payment UX is browser-verified.
- Payment CORS allowlist additions for `https://bringmyweb-backup.onrender.com` are committed in repository source only. They are NOT active in deployed Supabase Edge Functions until those functions are separately deployed to Testing001.
- Supabase Auth redirect URL allowlist was not changed. Add the exact Render origin and required callback URLs before end-to-end login testing; do not add wildcard origins.
- Do not run real Razorpay payment/order tests; use only an explicitly approved safe Test Mode test plan.
- Vercel remains unchanged as fallback. Render is the temporary Preview host while Vercel usage limit recovers.
- PR #2 checked after deployment: still open, draft, unmerged; head is `6787d6a14e506f3d54c6b26178a07679ee55fb20`.
- No Supabase schema/data/migration/storage settings or Edge Functions were changed; no secret values were read; no payment/provider calls were made.


## 72. Production Site Studio schema gate and Render payment-ledger regression (2026-11-30)

This section supersedes earlier deployment/readiness statements where they conflict.

### Exact reason the Production banner appears

The banner text is rendered by `src/site-studio/SiteStudioApp.jsx` when `getSiteStudioDeploymentAccess()` returns `production-schema-pending`.

The current frontend passes this build-time boolean:

```js
productionSchemaReady: import.meta.env.VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY === "true"
```

The default in `src/site-studio/deployment-environment.js` is fail-closed (`productionSchemaReady = false`). Therefore the banner is expected while the flag is false or absent.

Important: this is currently a frontend environment flag, not proof that the live database schema, RLS/grants, Storage policies, or Edge Function versions are ready. **Do not set it to true as a shortcut.** A proper server/database readiness predicate and write-boundary enforcement are still required. The banner must only clear after the complete release contract is verified.

### Latest Render build

- Render service: `srv-dc5s4vu1egvs73d3ourg`
- URL: https://bringmyweb-backup.onrender.com
- Latest attempted deployment: `dep-dc68m5kipgvc73c59l00`
- Commit: `d5fb4a423895b94ee95ea84e9cf5df60a184f041`
- Final status: `build_failed` (2026-11-29 20:29:50 UTC)
- The corrected malformed UUID fixture is no longer the failure.
- Current remaining failure: `duplicate key value violates unique constraint "site_test_payment_one_open_intent_uidx"` in `tests/site-studio/test-mode-payment-ledger-pglite.test.ts`, while finalizing the second owner's Test Mode order (test line 432).
- Site Studio SQL runtime suite result: 11 passed, 1 failed.
- Do not remove or weaken the one-open-intent unique index. Investigate owner/project/order rows and the PGlite partial-index transition before another deployment.
- No subsequent Render deployment is authorized by this note. Obtain explicit approval before starting the next deployment.

### Migration history blockers re-confirmed

The current branch contains 112 migration files and four duplicate version groups:

- `20261129130000`: `repair_paid_trial_publication_finalization`; `site_studio_publish_activation_release_gate`
- `20261129140000`: `owner_scoped_test_payment_reconciliation`; `site_studio_private_asset_release_gate`
- `20261129150000`: `site_public_asset_proxy_budget`; `site_studio_public_asset_abuse_budget`
- `20261129160000`: `enable_site_public_entitlement_enforcement`; `site_studio_asset_delivery_bucket_guard`

Two historical migration bodies are still unrecovered:

- `20261127050231_site_studio_one_time_publishing_orders`
- `20261128064423_require_pyq_source_page_before_publish`

GitHub path history and commit-text searches returned no recovery candidates. Do not fabricate their SQL or rewrite the remote migration ledger.

### Live handler and Storage release blockers

- Six live payment Edge Functions remain source-mismatched with the branch's newer evidence-first payment RPC flow. The affected functions are `razorpay-test-order-webhook`, `verify-site-test-payment`, `reconcile-site-test-payment-order`, `razorpay-order-webhook`, `verify-site-publishing-payment`, and `reconcile-site-publishing-order`.
- `site-public-asset` v3 matched the branch source in the read-only parity audit.
- The legacy public bucket `site-studio-assets` still contains four objects (~1.27 MB); the private bucket `site-studio-assets-private` is empty. Do not flip bucket visibility without an asset migration and delivery plan.
- Readiness reconciliation found no dedicated live schema-install readiness predicate. Existing Preview/publication readiness functions are not substitutes for schema installation readiness.
- The reviewed implementation blueprint calls for readiness checks at actual database write boundaries, preserving narrowly scoped recovery and account-deletion paths. Frontend-only gating is insufficient.

### Verified repository / safety state

- Branch: `fix/razorpay-testing001-preview-cors`
- Head: `d5fb4a423895b94ee95ea84e9cf5df60a184f041`
- PR #2: open, draft, unmerged.
- Latest Render deployment failed; no success claim.
- No Testing001 or Production schema/migration/Storage/Auth setting/Edge Function change was made during this review.
- No real payment/provider call was made.
- Keep all production access fail-closed. Do not remove the banner or set `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY=true` until the schema, policy, Storage, Edge source parity, and acceptance-test release contract is genuinely satisfied.

### Next actions

1. Isolate the partial unique-index failure without weakening payment-order uniqueness; add owner/project diagnostics and determine whether the failure is a fixture identity bug or PGlite behavior.
2. Reconcile the four duplicate migration-version groups into a unique, dependency-correct sequence without changing the recorded remote ledger.
3. Continue searching recoverable archives/branches for the two missing historical migration bodies; if not found, preserve them as explicitly unresolved.
4. Build a single database-backed schema readiness contract and apply it to the reviewed mutation boundaries, while preserving webhook evidence/recovery and account-deletion exceptions.
5. Reconcile and validate the complete SQL bundle in a disposable PostgreSQL environment.
6. Obtain explicit approval before applying the reviewed schema bundle to Testing001, deploying matching Edge Functions, changing Storage, or starting another Render deployment.
7. Keep PR #2 draft/open/unmerged.


## 73. Test Mode open-intent regression isolated (2026-11-30)

The previous Section 72 diagnosis was too broad: the Render failure was not caused by the second owner's payment order. The exact failing constraint is site_test_payment_one_open_intent_uidx, and inspection of the committed PGlite test plus the partial unique index identified a test-fixture collision:

- The readiness-gate scenario inserts a created payment order for the main fixture project.
- The finalizer correctly rejects it while Preview readiness is false; the order remains created and therefore remains an open intent.
- The next lane-disabled scenario inserted a second created order for that same owner/project pair, violating the intentionally enforced one-open-intent index.
- The correct test arrangement is to use a separate disposable project/draft for the lane-disabled scenario. The index and production payment behavior must remain unchanged.

Implemented source-only fix in commit d4788395d3748eeeea765d7dc5da00dd7eb0e475:
- Added a separate laneGateProjectId fixture and matching draft.
- The lane-disabled order now belongs to that independent project, so the earlier readiness-gate order remains open without creating a duplicate intent.
- This is a test-fixture isolation repair; no production SQL, index, or payment policy was changed.

Verification status:
- GitHub Actions workflow runs for this commit: none returned by the commit workflow-run lookup.
- The previous Render deployment for commit d5fb4a423895b94ee95ea84e9cf5df60a184f041 remains build_failed; it predates this fix.
- The new commit has not yet been executed by Render or CI. Do not claim the 12-test suite passes until a real run confirms it.
- PR #2 remains open, draft and unmerged. Current head is d4788395d3748eeeea765d7dc5da00dd7eb0e475.
- No live Testing001/Production migration, Edge Function, Storage, Auth, readiness-flag or deployment change was made.

Next: run the focused SQL-runtime suite in the approved temporary Render environment after explicit deployment approval; if it passes, continue with the full static build and route smoke checks. Migration history, live Edge Function parity and Storage blockers in Section 72 remain unresolved and still prevent activation.


## Section 74 — Public asset proxy byte-budget contract (30 Nov 2026)

Read-only source audit found a concrete mismatch: `site-public-asset/index.ts` enforced a 3 MiB per-object limit but reserved 5 MiB from `reserve_site_public_asset_bytes`. The canonical 3 MiB SQL budget rejects a reservation above 3 MiB, so valid assets could fail closed at delivery.

Source-only repair on `fix/razorpay-testing001-preview-cors`:
- Added shared `MAX_SITE_PUBLIC_ASSET_BYTES` (3 MiB) and `MAX_SITE_PUBLIC_ASSET_RESERVATION_BYTES` (= object maximum).
- Updated the Edge Function to use shared constants for metadata checks, download checks and byte reservation; clarified 3 MiB comments.
- Added a Deno assertion that reservation maximum equals the private Storage bucket maximum.
- Added the finding and verification boundary to `docs/SITE_STUDIO_MIGRATION_VERSION_COLLISION_AUDIT_NOV30.md`.

Commits: `56cacabd` (shared constants), `daff9b47` (proxy), `8aa47505` (test), `355e695f` (audit doc).

Verification: exact files fetched back from GitHub and inspected. Deno test not executed; no CI result claimed. No SQL applied, no Storage policy/bucket changed, no Edge Function deployed, and no Render/Vercel deployment triggered. The existing Testing001 active Edge Function still requires the reviewed release sequence before this source correction can affect runtime.

PR #2 must remain draft/open/unmerged. Next: inspect all upload writers and run the focused Deno test plus disposable PostgreSQL replay before any Testing001 change.


## Section 75 — Corrected asset reservation interpretation (30 Nov 2026)

Correction to Section 74: the 5 MiB byte reservation is intentional, not a defect. The proxy serves objects no larger than 3 MiB, but reserves the legacy bucket's full 5 MiB ceiling before download to remain conservative across the metadata/download race. Existing PGlite budget coverage explicitly expects 5 MiB to be accepted. Therefore the 5 MiB SQL budget migration is the compatible candidate; the duplicate 3 MiB SQL variant is incompatible with the caller and must not be selected as-is.

Retained source refactor now expresses two separate shared constants: served object maximum = 3 MiB; reservation maximum = 5 MiB. Updated proxy comments and Deno/Node contract tests to assert the separation. No functional reduction to the reservation remains. Audit doc now explicitly corrects the initial diagnosis.

Commits include `7b106a1a`, `98661c63`, `c12eb890`, `486d462f`, `1098cc67`, and `9301bf1e` (audit). Verification remains source inspection only; no Deno/PGlite/Node test run is claimed. No live DB, Storage, Edge Function or hosting change occurred.


## Section 76 — Asset writer inventory and current PR verification (30 Nov 2026)

Read-only branch scan of the full Git tree and the Site Studio workspace found one browser upload writer in `src/site-studio/SiteStudioWorkspace.jsx`: it enforces a 3 MiB upload limit, uses the selected bucket, and does insert-only upload. The public asset Edge Function serves no more than 3 MiB, reserves 5 MiB, validates MIME and file signature, and falls back to the legacy bucket only for older assets. No second Site Studio browser upload writer was identified in the scanned tree; the migration script and storage policies still need separate lifecycle review.

Latest checks: PR #2 remains open/draft/unmerged; GitHub reports mergeable=false with mergeable_state=unknown (not evidence of a conflict or a clean merge). No Actions workflow run is associated with current head `13fc1d785d7d5e62b46e5909db7c48f9c3fb9388`. No test pass is claimed. No deployment or live DB change.


## Section 77 — Remove inert proposal from executable migrations (30 Nov 2026)

Inspected both duplicate 20261129150000 asset-budget files. The 3 MiB `site_public_asset_proxy_budget` file explicitly labels itself a release-gated proposal that must not be applied on its own and states the current Edge handler does not call the RPCs. The 5 MiB `site_studio_public_asset_abuse_budget` file matches the current Edge caller's 5 MiB reservation and Preview entitlement predicate. Preserved the full 3 MiB proposal at `supabase/validation/legacy_site_public_asset_proxy_budget_inert.sql` and removed its timestamped file from `supabase/migrations`; updated the Node contract test to read the preserved validation artifact. This does not alter any remote migration ledger or live database.

Important: this does NOT resolve all duplicate versions. A fresh full-tree inventory still finds collisions at 20261129130000 (paid-trial repair / publish activation gate), 20261129140000 (owner-scoped reconciliation / private-asset release gate), 20261129150000 (expired-trial recovery / 5 MiB asset budget), and 20261129160000 (entitlement enforcement / bucket guard). In particular, the 1600 bucket guard must precede entitlement enablement. The remaining migrations require a dependency-reviewed timestamp sequence before any apply attempt.

Latest source commit chain includes `0e72b6f6`, `59534fa9`, and `a43e5a8d`. No tests were executed; no CI result is claimed. PR remains draft/open/unmerged. No Testing001 or Production changes and no hosting deployment.


## Section 78 — SQL dependency-derived migration ordering (30 Nov 2026)

Read the exact SQL bodies for the 2913/2914/2915/2916 duplicate groups. Confirmed dependency chain:
- publish activation release gate first;
- owner-scoped reconciliation can run independently before the private-asset gate;
- private-asset release gate replaces the Test Mode finalizer and must precede both paid-trial repair patches;
- paid-trial publication finalizer repair must precede expired-trial recovery patch (the latter expects the former's exact trialing branch);
- 5 MiB public asset abuse budget is independent;
- strict asset bucket guard must precede public entitlement enablement;
- public entitlement enablement is last and checks current publication compatibility.

Documented a proposed unique disposable-replay sequence in `docs/SITE_STUDIO_MIGRATION_VERSION_COLLISION_AUDIT_NOV30.md`: versions 130000, 131000, 140000, 141000, 142000, 150000, 160000, 161000. This is not yet applied to filenames or remote ledgers. No migration was applied and no deployment occurred. Full clean PostgreSQL replay, data-dependent rollout checks and recovery of the two missing historical migration bodies remain mandatory.


## Section 79 — Complete 18:00–22:00 replacement-chain correction (30 Nov 2026)

Withdraw the candidate migration timestamp sequence documented in Section 78. It stopped before the later full-function replacement chain and must not be used to rename or replay migrations.

Confirmed from exact SQL bodies:
- The 18:00 private-preview bucket migration replaces trial claim, Test Mode checkout and payment finalizer functions again.
- The 19:00 preview switch adds `preview_publishing_enabled` and tightens the private-bucket readiness predicate.
- The 22:00 canonical Test Mode payment migration replaces checkout/finalizer again and is the authoritative final payment implementation.
- The earlier 13:00 paid-trial repair and 15:00 expired-trial text patch are transient and overwritten; do not move them after 22:00 because their exact anchors target an earlier function body.
- The 22:00 canonical finalizer already supports exact expired free-trial conversion/restoration: still-published trial converts in place; expiry-worker-paused trial restores the retained publication/version. Existing PGlite tests exercise both paths and reject malformed historical payment references.
- Renewal after an already-paid one-time entitlement expires is a separate unresolved behavior; the canonical finalizer rejects an expired derived paid period.
- The 16:00 asset bucket guard inspects the legacy public bucket, whereas 18:00 establishes the private Preview bucket and supersedes the public asset-delivery predicate. The 16:00 guard needs explicit retirement/reconciliation, not blind ordering.
- Public entitlement activation calls Preview readiness functions introduced/tightened by 18:00/19:00 and performs a data-dependent rollout; keep it after all prerequisites and separately reviewed.

Full details and the withdrawn-sequence warning are in `docs/SITE_STUDIO_MIGRATION_VERSION_COLLISION_AUDIT_NOV30.md`. No migration filenames or live state were changed; no deployment or CI run was triggered.


## Section 80 — Migration test pin inventory and integration gap (30 Nov 2026)

Added Section 3 to the migration collision audit. Direct test filename pins include the 29 Nov 15:00 asset budget migration, 22:00 canonical finalizer, 20:00 account-deletion private-assets migration, and 21:00 version-delete guard. Existing Billing history tests pin older already-applied filenames and must not be altered during this cleanup.

Critical test gap: the Test Mode payment PGlite test applies historical Test Mode migrations then the 22:00 canonical finalizer, but it stubs `private.site_preview_publishing_release_ready()` false/true rather than applying the actual 29 Nov Preview bucket/release/activation chain. Therefore it does not prove real Storage configuration, policy, feature-flag or full-chain ordering. Added requirements for a disposable PostgreSQL/PGlite integration test covering bucket readiness, payment gating, entitlement activation and ACLs.

Also confirmed lexicographic order within the duplicate 16:00 prefix puts entitlement activation before the bucket guard, and before the later 18:00/19:00 Preview readiness definitions. Do not push current migration directory. No tests run, no migration filenames changed, no live changes or deployment.


## Section 81 — Testing001 migration ledger cross-check (30 Nov 2026)

Read-only Supabase migration listing for Testing001 ref `vctyqqzedytovfsayqae` confirms the logical names in all four 29 Nov duplicate groups, plus the 18:00/19:00 Preview bucket/switch, were already applied under earlier unique versions on 28 Nov. Examples: publish gate 28192208; private asset gate 28192904; public asset budget 28193326; asset bucket guard 28193640; paid-trial repair 28204136; owner reconciliation 28204338; expired-trial repair 28204724; entitlement enforcement 28205310; private Preview bucket 28194539; Preview switch 28194915.

Therefore do NOT simply rename the duplicate branch files to new timestamps and replay them. Compare their exact SQL bodies with applied source/backup first. If identical, retire duplicate executable copies while retaining audit provenance; if changed, treat as separately reviewed follow-up migrations, not a replay of an already-applied name.

Corrected the two missing applied historical migration identities from the actual Testing001 ledger: `20261127050231_site_studio_one_time_publishing_orders` and `20261128064423_site_studio_test_payment_ledger`. Prior note naming `20261128064423_require_pyq_source_page_before_publish` was wrong for Testing001. Repo has a validation proposal for test payment ledger but not the original applied SQL body. Testing001 read-only inventory reports 110 migrations, latest 20261128205310. No live migrations applied.


## Section 82 — Testing001 live readiness and storage verification (30 Nov 2026)

Read-only SQL inspection against Testing001 found settings all true (`preview_publishing_enabled`, `private_asset_delivery_enabled`, `public_enforcement_enabled`). Private Preview readiness=true; public asset delivery enabled=true; older `private.site_publication_release_ready()`=false because its body requires legacy `site-studio-assets` to be private, while the live legacy bucket is intentionally public. Do not make the legacy bucket private: that risks breaking existing sites.

Live bucket state: legacy public bucket 5 MiB and 4 objects; dedicated private bucket private/3 MiB and 0 objects. Inventory: 20 published projects and 20 active publication rows. Private bucket configuration matches expected JPEG/PNG/WebP/AVIF. Existing storage policies include authenticated owner-scoped upload/delete on both buckets and owner-scoped SELECT for private assets.

Inspected key SECURITY DEFINER functions have empty search_path and restrictive ACLs: payment-order creation authenticated/service_role/postgres; payment finalization, entitlement expiry and public asset readiness service_role/postgres; private readiness and trial claim postgres only. Source-level checks in live finalizer include provider references, amount/currency, Preview readiness, Test Mode lane, owner and immutable paid-period checks.

These Testing001 facts do not activate Production. The Production build-time schema-ready flag remains separate and fail-closed; Edge Function parity and complete end-to-end tests remain outstanding. No live writes, bucket changes, policy changes, Edge deployments or website deployment occurred.


## Section 83 — Legacy asset object/reference scan (30 Nov 2026)

Read-only Testing001 inventory: the four legacy bucket objects are JPEGs sized 36,196, 737,546, 336,196 and 164,370 bytes (1,274,308 bytes total, approx. 1.22 MiB). A literal JSON-text scan found no `site-studio-assets` string in 110 draft documents or 37 version documents. This is not proof of no references; URLs may be stored in other tables/columns or represented indirectly. Do not delete/migrate objects or privatize the legacy bucket yet. Trace URL generation, asset metadata/manifest tables and project/version references first.


## Section 84 — Asset-ID reference scan (30 Nov 2026)

Read the actual migration helper source model: it inventories four columns—`site_drafts.document`, `site_versions.document`, `site_privacy_config_versions.config_snapshot`, `site_privacy_draft_configs.config`—and recursively collects `assetId`/`asset_id` fields, including serialized `treeJson`. A read-only recursive JSON scan of those same columns and all four exact legacy object IDs found zero references in any source; the one serialized treeJson draft also contained none of the four IDs. This supports classifying the four objects as unreferenced by the helper's current reference model, not as safe to delete. Preserve them; still require the helper's full dry-run, SHA-256 verification, owner/path checks and human manifest review before any copy or cleanup. Apply mode copies only and does not rewrite references or change bucket visibility.


## Section 84 — Complete legacy asset reference scan (30 Nov 2026)

Correction/extension to Section 83: the first SQL scan did not parse serialized `treeJson` strings. The migration helper does parse those strings. A follow-up SQL check found one serialized treeJson field (27,166 chars) in site_drafts and no assetId/asset_id key in it; none in the other three source stores. Recursive scan of the four reference stores (site_drafts.document, site_versions.document, site_privacy_config_versions.config_snapshot, site_privacy_draft_configs.config) matched zero references for all four legacy objects by project UUID + asset ID. Current known source stores therefore show the four objects as unreferenced. This does not prove no external/undocumented consumer; preserve the objects and do not delete them. No need to copy them or change legacy bucket visibility for Preview because the public proxy retains legacy fallback. Migration script not run; no Storage changes.


## Section 85 — Historical migration recovery and six-handler live parity audit (30 Nov 2026)

Added `docs/SITE_STUDIO_HISTORICAL_MIGRATION_AND_PAYMENT_PARITY_AUDIT_NOV30.md` and cross-checked Testing001 again. The actual ledger contains 110 migration rows through 20261128205310 and confirms the missing historical identities are `20261127050231_site_studio_one_time_publishing_orders` and `20261128064423_site_studio_test_payment_ledger`. Exact-name Library and repository commit searches did not recover original bodies. Current Testing001 catalog inspection confirms the live order/payment tables and their current columns, but later replacements mean this cannot establish exact historical SQL or intermediate state. Do not fabricate original bodies; reconstruct current DDL/function/ACL snapshot separately and clearly mark historical unknowns.

Inspected all eight branch files in the four duplicate timestamp groups. The pairs are materially different bodies (repair vs release gate; owner reconciliation vs private asset gate; repair vs abuse budget; entitlement rollout vs bucket guard). Testing001 has already applied each corresponding logical migration at earlier unique versions (see Section 81). This is not a safe timestamp-only rename problem. Retire identical copies only after trusted body/hash comparison; any materially different content must be treated as a new reviewed follow-up migration after side-effect and dependency analysis. No duplicate file was renamed, deleted or replayed.

Inspected all six branch payment Edge Function source files: every handler already uses the evidence-first record-then-fulfill RPC pair. Retrieved all six deployed Testing001 function sources and confirmed they still call the old single-step RPCs. Live versions: test webhook v7, test verify v12, test reconcile v10, publishing webhook v10, publishing verify v14, publishing reconcile v11. Evidence-first SQL dependencies `20261130030000_split_test_payment_webhook_evidence_and_fulfillment.sql` and `20261130060000_split_site_publishing_payment_evidence_and_fulfillment.sql` are not yet applied. Do not deploy new handlers before SQL validation/application; do not apply SQL alone and leave old handlers.

Repository package scripts include Deno checks, billing Edge runtime tests, PGlite migration/payment tests, and asset-budget/expired-trial tests. The prior Render attempt still has the recorded 11/12 test result; the fixture-isolation source fix has not yet been executed. A clean disposable replay and passing full suite are not yet evidenced. No CI run was available for the audit commit. No live migrations, Edge deployments, Storage changes, Production activation, or site deployment occurred. PR #2 remains intended to stay draft/open/unmerged.


## Section 86 — Recover exact historical SQL and reconcile duplicate migration files (30 Nov 2026)

Important recovery breakthrough: Testing001's `supabase_migrations.schema_migrations` has a `statements text[]` column containing the complete original SQL for applied migrations. Retrieved each target row, reassembled in chunks, and checked exact character length + MD5 against the ledger. Restored:
- `20261127050231_site_studio_one_time_publishing_orders.sql` — 31,206 chars, MD5 `44b95d500a7481b05e63a1f20db52edf`.
- `20261128064423_site_studio_test_payment_ledger.sql` — 22,070 chars, MD5 `fff2b19954372ce3d3256a10e0c9d35c`.

Both historical SQL bodies were restored byte-for-byte from the ledger. Provenance anomaly preserved: their leading comments say “PROPOSAL ONLY” / “Do not apply”, despite these versions appearing in the applied ledger and corresponding current schema being present. Do not replay them. The recovered files preserve those comments unchanged.

Reconciled all eight duplicate 29 Nov timestamp files against their corresponding earlier Testing001 migration ledger statements. All eight local bodies matched exactly, including full character length. The branch now restores each body under its actual applied earlier version filename (20261128192208, 192904, 193326, 193640, 204136, 204338, 204724, 205310) and deletes the duplicate 29 Nov executable copies. The asset-budget PGlite test pin was changed from the duplicate 29 Nov filename to canonical applied version `20261128193326_site_studio_public_asset_abuse_budget.sql`. Exact ledger MD5s and file-by-file comparison results are in `docs/SITE_STUDIO_HISTORICAL_MIGRATION_AND_PAYMENT_PARITY_AUDIT_NOV30.md`, Sections 6–7.

This completes historical body recovery and duplicate migration reconciliation. It does NOT complete the clean full migration replay or integrated payment/storage/ACL/duplicate-event/recovery test suite. Evidence-first SQL migrations 20261130030000 and 20261130060000 remain unapplied to Testing001. Per the user's condition, the six Edge Functions are not deployed until those SQL dependencies are validated and installed. User has explicitly authorized deployment of the six Edge Functions to Testing001 after that gate; Production is excluded. No migrations or Edge Functions were deployed in this step.


## Section 87 — Post-recovery verification and deployment hold (30 Nov 2026)

Verified the restored historical SQL files and all eight canonical migration paths exist in the branch with expected lengths/blob IDs. The duplicate 29 Nov executable paths were deleted after exact comparisons; the asset-budget test points to the canonical applied version. Corrected the audit report's initial recovery status in Section 9: earlier “not recovered” wording was superseded by the ledger-statement recovery.

Rechecked Testing001 after repository-only changes: migration ledger remains unchanged at 110 applied versions, latest 20261128205310. All six deployed payment handler versions remain unchanged (Test webhook v7, Test verify v12, Test reconcile v10; publishing webhook v10, verify v14, reconcile v11). No Edge Function deployments or SQL migrations occurred. GitHub Actions returned no workflow runs for the latest audit commit; no green test claim is made.

Deployment bundle dependency inventory is now known: the six branch handlers depend on shared `request-body.ts`, `razorpay-webhook-core.js`, `razorpay-provider-core.js`, `site-publishing-cors.js`, and `razorpay-reconciliation-core.js` as appropriate. Existing live JWT settings are preserved: webhook handlers `verify_jwt=false`; authenticated verify/reconciliation handlers `verify_jwt=true`. The user's explicit Testing001 Edge Function deployment authorization is recorded, but remains gated on clean disposable replay, payment/storage/ACL/idempotency/recovery tests, and successful installation/verification of the two evidence-first SQL migrations. Production remains out of scope.

---

# Authoritative Site Studio Production Readiness Checkpoint — 2026-12-04

This section supersedes older Site Studio/Testing001 readiness statements in earlier handover entries where they conflict with the current Production project and the facts below.

## Current source and PR

- Repository: `black-jee/bringmyweb-backup`
- Working branch: `fix/strict-paid-publication-gate`
- Current branch head at this checkpoint: `9ed25b699854fe5c6a42beede51a77ef772fb346`
- PR #10: https://github.com/black-jee/bringmyweb-backup/pull/10
- PR #10 remains **open, draft, and unmerged**. Do not merge without explicit approval.
- Latest successful validation: https://github.com/black-jee/bringmyweb-backup/actions/runs/47300853800
- Render auto-deploy remains disabled. No deployment was triggered by this work.

## Verified disposable validation

On PostgreSQL 17.12, the successful run:
- Replayed the frozen 20-module Production baseline into a disposable local Supabase database.
- Applied all nine pinned proposed Site Publishing SQL modules in dependency order.
- Verified catalog objects, privileges and fail-closed release switches.
- Passed **20 real two-session concurrency races**:
  - 5 payment fulfillment versus expiry;
  - 1 checkout creation versus payment finalization;
  - 6 enquiry/form/review submission versus expiry;
  - 4 provider claim/attachment versus account deletion;
  - 4 paid publication versus expiry.
- Type-checked all four customer payment Edge Functions.
- Passed **34 Deno tests (0 failed)**, including six handler-specific fail-closed subtests for the four payment functions.
- Passed **48 targeted Node source-contract tests (0 failed)**.
- Stopped and cleaned up the disposable Supabase stack.

The handler tests cover fail-closed gates and missing configuration. They do **not** yet prove successful checkout, provider signature verification, webhook evidence processing, recovery, or fulfillment against a mocked/local Supabase and Razorpay integration.

## Conditional approval and frozen SQL package

The project owner explicitly approved Production installation of the **exact nine-module SQL package**, conditional on the remaining launch gates. The exact file contents are pinned by Git blob SHA-1 in `docs/production/STRICT_PAID_PUBLICATION_GATE_VALIDATION.md`. Do not change any pinned SQL file under this approval; any changed SQL content requires renewed approval.

Approval is recorded, but **no Site Publishing SQL module has been installed in Production**. Installation is deferred until the remaining gates below pass and the final pre-install snapshot confirms no drift.

The expiry scheduler SQL is a separate controlled action, not part of the nine-module approval. The corrected expiry worker must first be installed and verified; Production currently has no expiry schedule.

## Production state — read-only recheck after approval

Project: `gttcbcmwibafbvkebhhh`, PostgreSQL 17.12, status healthy, region `ap-south-1`.

- Migration ledger: 24 rows.
- `pg_cron` 1.6.4 is installed under the separately approved extension change; `cron.job` count is 0.
- Public enforcement, preview publishing and private asset delivery switches are all `false`.
- `private.site_publishing_orders` and `private.site_publishing_payment_evidence` are absent.
- Paid-publishing entitlement predicate is absent.
- Only the existing legacy expiry worker is present; the corrected serialized worker is not installed.
- Site Studio projects: 0; billing accounts: 0.
- Active Edge Functions: `production-owner-bootstrap` v3 (JWT enabled) and `site-public-asset` v1 (JWT disabled, fail-closed). None of the four customer payment functions is deployed.
- No payment was initiated, no customer entitlement was granted, and no public release switch was enabled.

## Remaining launch gates

1. Success-path integration tests for create-order, verify-payment, webhook and recovery against disposable/local Supabase with a mocked Razorpay provider.
2. Browser E2E of signup/login, template selection, editing, checkout, callback/webhook, reconciliation, publication, captured-but-not-published retry, unpublish, expiry and account deletion.
3. Verify Production presence of required Edge Function secret names without exposing values; confirm the five separate legal/business approvals (checkout enabled, terms approved, tax treatment approved, adult representative verified, public entitlement release approved). Do not set these flags without evidence and explicit authorization.
4. Confirm effective PostgREST exposed schemas, Google OAuth settings and leaked-password protection through the Supabase dashboard/Management API. SQL inspection did not show a configured `pgrst.db_schemas` setting; runtime exposure remains unconfirmed.
5. Take a fresh exact Production pre-install snapshot immediately before the approved package is applied.

After these gates pass: install only the nine pinned SQL modules in reviewed order, independently verify all objects/ACLs/triggers/constraints and fail-closed switches, then handle the expiry schedule separately. Customer Edge Function deployment, secret configuration, public release switches, and frontend deployment each remain separate controlled steps. No live Razorpay charge or Production deployment is authorized by the SQL-package approval alone.

## Site Studio payment-handler test addendum — 2026-12-04

Supersedes the handler-test coverage wording in the checkpoint immediately above.

- Latest successful workflow: https://github.com/black-jee/bringmyweb-backup/actions/runs/47301892274
- Validated code commit: `8ff48774623ff217ecc386d3441c2b031f94d88f`
- All 20 PostgreSQL 17 two-session races passed again.
- All four payment Edge Functions type-checked.
- Deno suite: **34 passed, 0 failed** (8 handler-specific steps plus existing shared tests).
- The webhook handler now has a signed success-path test using a locally generated HMAC and mocked PostgREST RPCs. It proves evidence recording is requested before fulfillment; invalid raw-body signatures are rejected before any database request.
- Node source-contract suite: **48 passed, 0 failed**.
- Disposable Supabase stack cleanup passed.

The successful webhook unit test does not substitute for full success-path tests of create-order, verify-payment and recovery, nor a real local Supabase/Razorpay simulator journey. Production secret presence, legal/business flags, effective PostgREST/Auth configuration and browser E2E remain outstanding. The nine-module SQL approval remains conditional and pinned; no Production installation, customer Edge Function deployment, expiry schedule, payment or release switch change has occurred.

## Production SQL package approval and migration-order correction — 2026-12-04

The user explicitly approved the exact nine-module Site Studio publishing SQL package. The Production pre-install snapshot was refreshed read-only immediately before installation planning:
- Project `gttcbcmwibafbvkebhhh`, ACTIVE_HEALTHY, PostgreSQL 17.12, region `ap-south-1`.
- Migration ledger: 24 rows; latest existing version `20261203203802`.
- `pg_cron` 1.6.4 installed separately; zero cron jobs.
- Site Studio projects and billing accounts both zero.
- Publishing-order/evidence tables and paid-entitlement predicate absent.
- Public enforcement, preview publishing and private asset delivery switches all false.
- No customer payment Edge Functions deployed; only owner-bootstrap v3 and site-public-asset v1 active.

The original nine draft SQL bodies had filenames earlier than Production's latest migration. To avoid out-of-order migrations, the package was copied into canonical installable files `20261204100000` through `20261204100800` in exact dependency order. Each copied body is unchanged from its original `BEGIN` through `COMMIT`; only the leading comment and filename were updated. The five old draft migration files were removed from `supabase/migrations`; the four `supabase/proposals` originals remain as review history. Tests and the PostgreSQL 17 workflow now use the canonical migration paths.

Latest validation commit: `d2933b018e490e26f53f43ba6b3ab1ea92d522ff`. Successful PostgreSQL 17 validation: Actions run `47308411882` (20 concurrency races, Deno 34/34, source-contract 48/48, disposable cleanup). PR #10 remains open/draft/unmerged.

Do not install Production until run `47307770809` is fully successful. After the nine modules are installed through Supabase migration tooling, reconcile repository migration filenames to the actual recorded Production migration versions if the tool generates timestamps. Then independently verify all tables, functions, ACLs, triggers, constraints and release switches. Install the expiry schedule as a separate step only after the corrected worker is verified. Do not deploy customer payment functions or enable legal/business release flags without their separate configuration/approval gates. No merge, Render deploy, payment or release switch change is authorized by this package approval.


---

# Production state reconciliation — live verification 2026-12-04 11:12 UTC

This addendum supersedes the earlier pre-install snapshot and any statement above that the nine publishing modules or expiry schedule are absent. It is based on a fresh read-only query against Production project `gttcbcmwibafbvkebhhh` (ACTIVE_HEALTHY, PostgreSQL 17.12, ap-south-1), not on the historical checkpoint text.

## Applied migration ledger and expiry worker

The live `supabase_migrations.schema_migrations` ledger records all nine Site Publishing package modules:

- `20261204094238 site_studio_one_time_publishing_orders`
- `20261204094255 split_site_publishing_payment_evidence_and_fulfillment`
- `20261204094303 site_publishing_order_checkout_contract`
- `20261204094311 site_publishing_customer_order_recovery`
- `20261204094318 block_account_deletion_with_open_site_orders`
- `20261204094325 strict_paid_site_publication_gate`
- `20261204094333 serialized_public_submission_entitlement`
- `20261204094341 serialized_expiry_and_unpublish_writer_protocol`
- `20261204094348 anonymize_site_publishing_orders_on_account_deletion`

The separate expiry schedule migration `20261204094657 schedule_site_publication_expiry` is also recorded. Do not replay or reinstall these migrations.

Fresh catalog verification confirms:
- `private.site_publishing_orders` and `private.site_publishing_payment_evidence` exist.
- `private.site_project_has_paid_publishing_entitlement(uuid,uuid,timestamptz)` exists.
- `public.create_site_publishing_order(uuid,text,uuid)`, checkout context, owner-scoped recovery context, evidence recording, and fulfillment RPCs exist.
- `public.publish_site_version(uuid,bigint)` calls the paid-publishing entitlement predicate; authenticated EXECUTE is true and anon EXECUTE is false.
- The expiry worker carries exact marker `site-studio-expiry-lock-protocol-v1`.
- Exactly one active `site-entitlement-expiry` cron job exists, scheduled `* * * * *`, invoking `select public.expire_site_publication_entitlements();`.
- Latest ten recorded cron runs all succeeded.
- Site Studio projects and billing accounts are both zero.
- Public enforcement, preview publishing, and private asset delivery remain false.

## Current Edge Function and security state

The live function inventory remains exactly two active functions:
- `production-owner-bootstrap` v3, JWT verification enabled.
- `site-public-asset` v1, JWT verification disabled and fail-closed on the database asset-delivery switch.

The four customer payment functions remain undeployed. No customer payment was initiated and no public release switch was enabled.

The current Security Advisor reports:
- 3 anonymous-executable SECURITY DEFINER public RPCs.
- 15 authenticated-executable SECURITY DEFINER public RPCs.
- 11 private tables with RLS enabled and no policies (private-schema tables; verify effective API schema exposure before treating this as an exposure).
- Leaked-password protection disabled.

Role grants show `USAGE` on schema `private` for anon and authenticated, but no CREATE. The database role settings contain no `pgrst.db_schemas` configuration; this does not establish the effective PostgREST exposed-schema list. Do not revoke schema grants or change PostgREST settings without confirming the actual API exposure and dependency impact.

## Payment-handler success-path coverage update

Commit `d643666300ef7d6e51ca33e99557b7ca94012088` adds a mocked reconciliation success-path test. It exercises owner-authenticated order lookup, Razorpay receipt-order lookup, captured-payment lookup, provider-order attachment, evidence recording, and fulfillment in order. The existing test file also contains mocked success-path tests for checkout creation, checkout payment verification, and signed webhook evidence/fulfillment.

Validation workflow run [47323406851](https://github.com/black-jee/bringmyweb-backup/actions/runs/47323406851) completed successfully on 2026-12-04. It replayed the frozen 20-module Production baseline and all nine publishing modules on disposable PostgreSQL 17.12; passed all 20 two-session concurrency races (5 renewal/expiry, 1 checkout/finalization, 6 public-submission/expiry, 4 provider-claim/attachment/account-deletion, 4 paid-publication/expiry); installed and verified the scheduler in the disposable database; type-checked all four customer payment Edge Functions; passed 34 Deno tests (0 failed, 11 steps), including the new successful reconciliation recovery test; passed 48 Node source-contract tests (0 failed); and cleaned up the disposable Supabase stack. These are mocked handler tests and disposable database tests, not browser E2E or a real Razorpay integration.

## Remaining release gates — unchanged

1. Verify effective PostgREST exposed schemas using the supported Supabase API/dashboard configuration surface.
2. Verify Auth provider/Google OAuth redirects, MFA/AAL2 requirements, and enable leaked-password protection through the supported Auth settings surface after reviewing impact.
3. Verify Edge Function secret-name presence only (never reveal values); current Supabase connector has no secret-list action.
4. Obtain and record the five independent legal/business approvals before setting any `DIMW_BILLING_*` release flags.
5. Complete browser E2E in a safe Test Mode environment, including account lifecycle, checkout, webhook/recovery, publication, retry, unpublish and expiry.
6. Independently reconcile repository migration history and this handover against the live migration ledger; the prior pre-install checkpoint is historical only.
7. Obtain separate approval for customer Edge Function deployment, frontend deployment, and public release activation.

Do not merge PR #10, deploy customer payment functions, deploy the frontend, perform a payment, or enable release switches as part of this reconciliation. Render auto-deploy remains disabled; Vercel Production remains held.


## Latest verified continuation — 2026-12-04 12:12 UTC

PR #10 remains open, draft, and unmerged. Latest head at this checkpoint: `990e7f5999f6c48a60f26285a4528b7d76542a2b`.

Both GitHub Actions workflows completed successfully on this exact PR head:

- [BringMyWeb build](https://github.com/black-jee/bringmyweb-backup/actions/runs/47331414820): production frontend build and full prebuild validation passed; Node test summary is 1,310 passed, 0 failed.
- [Site Publishing PostgreSQL 17](https://github.com/black-jee/bringmyweb-backup/actions/runs/47331414803): frozen 20-module Production baseline and proposed Site Publishing package replayed successfully on disposable PostgreSQL 17; catalog/ACL/fail-closed checks passed; all 20 two-session concurrency races passed (5 renewal/expiry, 1 checkout/finalization, 6 enquiry/form/review submission/expiry, 4 provider claim/attachment/account deletion, 4 paid publication/expiry); scheduler was installed and verified only in the disposable database after worker-marker verification; all four customer payment Edge Functions type-checked; 34 Deno tests passed, 0 failed; 48 targeted Node source-contract tests passed, 0 failed; disposable Supabase cleanup succeeded.

Fresh read-only Production verification during this continuation confirms the nine Site Publishing SQL modules and separate expiry schedule are already recorded in the live migration ledger. Do not replay or reinstall them. The corrected expiry worker exists with marker `site-studio-expiry-lock-protocol-v1`; one active `site-entitlement-expiry` job runs every minute. The last 24 hours show 167 successful executions and no failed statuses. Production projects, billing accounts, publishing orders, and payment-evidence rows are all zero. Public enforcement, preview publishing, private asset delivery, and public-submission release gates remain false.

Production Edge Function inventory is still exactly two active functions: `production-owner-bootstrap` v3 and `site-public-asset` v1. The four customer payment functions remain undeployed. No payment was initiated and no customer-facing deployment or release activation occurred.

Hosting remains held: Vercel project `bringmyweb-backup` reports `live=false` and its latest Production deployment is `CANCELED`; Render remains on `fix/razorpay-testing001-preview-cors` with `autoDeploy=no` and `autoDeployTrigger=off`. No deploy was triggered.

Outstanding release gates remain unchanged: effective PostgREST exposed-schema configuration; Auth providers/redirects/MFA and leaked-password protection; Edge Function secret-name presence; five separate legal/business approvals; browser E2E in Test Mode; and function-by-function SECURITY DEFINER review. The available Supabase connector still does not expose Auth/PostgREST configuration or secret-presence listing. Do not infer these settings from SQL grants or function source. Keep PR #10 draft/open/unmerged and do not deploy customer payment functions, frontend, initiate payment, or enable release switches until the corresponding gates and approvals are complete.


### Follow-up reconciliation — live ledger and frontend flags

A fresh count of `supabase_migrations.schema_migrations` returns **34 rows**, latest version `20261204094657`: 24 pre-package rows (including the separately approved pg_cron extension), nine Site Publishing modules, and one expiry-schedule migration. The earlier statement in this document's validation history that described 35 rows / two scheduler migration records was inaccurate and has been corrected in `docs/production/STRICT_PAID_PUBLICATION_GATE_VALIDATION.md`.

The Vercel Production environment metadata (values not decrypted) currently shows:
- `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY=false`
- `VITE_SITE_STUDIO_PRIVATE_ASSET_DELIVERY=true`
- `VITE_SITE_PUBLIC_ENTITLEMENT_ENFORCEMENT_ENABLED=true`
- `VITE_SITE_TRIAL_ACTIVATION_ENABLED=false`
- `VITE_SITE_TEST_PAYMENT_LANE_ENABLED=false`

The corresponding live database public-enforcement, preview-publishing, private-asset-delivery, and public-submission release switches remain false. This is a frontend/database configuration mismatch, not a reason to toggle either side blindly. Vercel Production is currently held (`live=false`, latest deployment `CANCELED)); resolve the intended flag contract and verify the production build/runtime before any deployment.


## Read-only continuation checkpoint — 2026-12-04

The current PR head before this documentation-only checkpoint was `9bd9e250a627c41ef965a3c76d7a4a391a6ddddd`. PR #10 was independently re-fetched and remains open, draft, and unmerged.

Both Actions workflows for that exact PR head completed successfully:
- [Build validation](https://github.com/black-jee/bringmyweb-backup/actions/runs/47346879839): locked dependency installation, complete prebuild validation, and production frontend build all succeeded.
- [PostgreSQL 17 validation](https://github.com/black-jee/bringmyweb-backup/actions/runs/47346880179): disposable local Supabase startup, PostgreSQL 17 verification, frozen 20-module baseline replay, all nine proposed publishing SQL modules, fail-closed catalog/ACL checks, all 20 two-session concurrency races, disposable scheduler install/verification, four payment-handler type checks, Deno tests, targeted Node contract tests, and disposable cleanup all succeeded.

These workflows are repository/disposable validation only. They do not establish live Production PostgREST HTTP behavior, live Auth configuration, secret presence, browser E2E, or Razorpay provider integration.

The current `supabase/config.toml` still declares only `public` and `graphql_public` as local API schemas. The repository's Production PostgREST probe tests a synthetic slug against a public RPC and a direct private RPC, but its successful CI execution is against a deterministic loopback mock. The effective Production PostgREST `db_schema` setting remains unverified; do not infer it from local config or database role grants.

The Supabase Management API documentation identifies read-only endpoints for:
- PostgREST: `GET /v1/projects/{ref}/postgrest` (requires Data API config read permission).
- Auth: `GET /v1/projects/{ref}/config/auth` (requires Auth config read permission).
- Edge Function secret inventory: `GET /v1/projects/{ref}/secrets` (read-only secret-list permission).

The connected Supabase tools still do not expose these endpoints. No Management API token was available in this session. Do not ask the user to paste tokens or secret values into chat; use an authorized read-only Management API connection with the minimum read scopes, and report secret names/presence only.

No Production schema, migration, Auth setting, secret, Edge Function, hosting deployment, customer payment, or public release switch was changed in this continuation. The four customer payment functions remain undeployed, and browser E2E remains blocked pending a safe isolated Test Mode browser runner. Keep PR #10 draft/open/unmerged and keep Production release gates disabled until their independent evidence and approvals are complete.


## Continued live inventory — 2026-12-04 (read-only)

A fresh Supabase connector read against Production `gttcbcmwibafbvkebhhh` reconfirmed:
- Project `bringmyweb-production` is `ACTIVE_HEALTHY`, PostgreSQL `17.12.0.002`, region `ap-south-1`.
- Security Advisor remains complete and reports 3 anon-executable SECURITY DEFINER functions, 15 authenticated-executable SECURITY DEFINER functions, 11 private tables with RLS enabled/no policies, and leaked-password protection disabled. These findings require function-by-function authorization and exposure review; they do not justify blanket ACL revocation.
- Exactly two Edge Functions are active: `production-owner-bootstrap` v3 (`verify_jwt=true`) and `site-public-asset` v1 (`verify_jwt=false`). The four customer publishing/payment handlers remain absent from Production.

A fresh Render service read confirms `bringmyweb-backup` is a static site on branch `fix/razorpay-testing001-preview-cors`, URL `https://bringmyweb-backup.onrender.com`, with `autoDeploy=no` and `autoDeployTrigger=off`. No deploy was triggered. The Render connector exposes no read-only environment-variable inventory action, so Render server-side secret names/presence remain unverified.

The documentation-only checkpoint commit `480940eb42d3d4b9988eca649511ff68d52f9379` is now the PR head. Its path is excluded from both PR workflow triggers, so no new Actions run was expected or claimed for that commit. The prior successful build and PostgreSQL 17 runs apply to the code head before this documentation-only commit.

No Production database, Auth, PostgREST, secret, Edge Function, hosting configuration, deployment, payment, or release switch was changed during this continuation.

# Upgrade/proration implementation checkpoint — 2026-12-04

## Current branch work

- Active branch: `feat/payment-entitlements-proration`.
- Added integer-paise proration calculation and a server-side upgrade quote. Example: ₹700 / 90 days with 40 days remaining gives ₹311.11 unused credit and ₹888.89 due toward ₹1,200.
- Added a proposal-only upgrade-order ledger with immutable source entitlement, target plan, quote, amount, and published-template snapshots.
- Added separate Test Mode upgrade create, verify, reconciliation, and Razorpay `order.paid` webhook Edge Functions.
- Added owner-scoped checkout/reconciliation context RPCs, service-role evidence/finalization RPCs, and provider-order recovery by exact internal receipt and amount.
- Frontend upgrade flow is present behind `VITE_SITE_TEST_PAYMENT_UPGRADES_ENABLED`; it displays unused-time credit and due-now amount, resumes the same pending order, and reconciles after modal dismissal/payment failure. The flag has not been enabled as part of this work.
- The upgrade SQL proposal was repaired after a malformed insertion caused a truncated function and duplicated blocks. It now contains one reconciliation function and ten function definitions total. A regression contract test checks for duplicate/truncated definitions.
- Added disposable PGlite integration coverage for quote math, order reservation, provider-order reconciliation, capture evidence, successful fulfillment, same-payment idempotency across checkout/webhook event IDs, and stale-source rejection.

## Important provider limitation: abandoned checkout and plan switching

Razorpay Orders are documented with the states `created`, `attempted`, and `paid`. The Orders API reference lists create, fetch-by-ID, and fetch-all operations; it does not document an order-cancel or order-expiry operation. A closed Checkout modal is therefore not proof that an existing provider order is no longer payable.

- Do not mark a `created` or `attempted` order abandoned solely because the browser modal closed or a payment attempt failed.
- Keep the same order recoverable and block a second plan/order while its provider state remains payable or unknown.
- A plan switch is safe after a definitive provider-side rejection before an order exists, or if a future supported provider workflow can prove the old order is no longer payable.
- Do not add a guessed `expire_by` field to the Orders API request; the current Orders create reference does not list it.

References:
- https://razorpay.com/docs/api/orders/
- https://razorpay.com/docs/api/orders/fetch-with-id/

## Validation and deployment status

- No SQL proposal was applied to Testing001 or Production.
- No Edge Function was deployed; no Supabase secrets, Auth settings, Razorpay settings, or Vercel environment variables were changed.
- No GitHub Actions workflow was triggered. The disposable PGlite and Node source-contract tests were added to the package scripts but have **not yet been executed** in this continuation.
- A local GitHub clone could not be obtained because the execution environment could not resolve `github.com`; the earlier `npx deno` attempt also timed out. Do not claim tests or type-checks passed.
- Production Supabase remains untouched. Existing draft PRs remain unmerged.

## Next safe gates

1. Run the new PGlite order/finalizer test, the quote test, Node source-contract tests, and Deno type-checks in a network-enabled validation environment.
2. Fix every failure and independently validate all referenced live schema columns and RPC signatures against a disposable PostgreSQL 17 replay.
3. Review webhook retry behavior and the provider-order lookup pagination boundary.
4. Only after the above pass, request explicit approval for the Preview/Test Mode SQL proposal and Preview Edge Function deployment. Keep Production isolated and disabled.

### Commercial implementation · 9 December 2026

- Integrated the deployed d6ae987 baseline and the c0fbd75 customer-benefit change on work/commercial-launch-20261209. New public examples lead to existing signup/login routes. Local browser checks at 390px and 1440px exercised both examples and signup navigation.
- Testing001 installed commercial_intro_consultation (20261209083614) and commercial_owner_draft_prices (20261209083728). Existing bookings retain their duration. The signed-in template intake and owner scheduling changes require a coordinated Edge/frontend release. The new owner catalogue stores immutable revisions and rejects stale updates. Draft prices do not feed the old payment ledger.
- Testing001 installed commercial_test_first_acquisition (20261209083823), stored in supabase/proposals/commercial-test-acquisition.sql to exclude it from cross-environment migration replay. Seven historical accounts were recorded. All existing earning rows and amounts matched before and after. The new view additionally requires matching acquisition identity. Late conflicting first payments flag review. A full refund, concurrent capture and payout exercise remains necessary.
- Existing order/fulfilment constraints pin the three historical amounts in several independent contracts. Switching only displayed prices would break payment fulfilment. Versioned order snapshots, personal offer redemption, custom partner rates, margin policy, authorised Preview release, signed-in acceptance and Production remain open.

#### Private offers and individual partner rates · Testing001

Owner pricing now supports an account-bound final price, expiry, lookup and revocation. Commercial price review requires the real signed-in draft owner, derives the template from that draft and chooses the lowest eligible amount. A newer price revision invalidates an offer bound to the previous revision. The optional customer review uses VITE_COMMERCIAL_PRICE_REVIEW on the exact Testing001 Preview. Purchases still use the historical checkout.

The Test affiliate owner can assign an active partner a 1–30% rate with an optional end time. Existing partners retain their 20% Test default. Acquisition snapshots use the rate effective when the order was created. The reservation guard requires the exact verified amount for the correct affiliate. No individual rate or customer offer was issued to a real account during installation.

Testing001 ledger versions: commercial_test_partner_rates 20261209084317, commercial_test_private_offers 20261209084453, commercial_test_private_offer_lookup 20261209084703. These three scripts and commercial-test-acquisition.sql are Testing001-specific proposals and must stay outside an automatic Production replay.

Verification: 1,685 frontend tests, 16 existing billing SQL runtime tests and two new commercial SQL regression scenarios passed locally. SQL runtime used pinned PGlite 0.3.14 via a local Deno import map. Release checks and Vite bundling passed. Chromium tested both examples and signup at 390px and 1440px. Hosted commercial checkout, signed-in owner acceptance, provider capture, partial-refund adjustments and end-to-end redemption remain pending. One recorded earning remained after migration. Seven historical customer acquisition records exist.

Commercial sources checked 9 December 2026. Hostinger India advertises a 48-month Single offer at ₹3,312 upfront and renewal at ₹289 per month for that term. Recheck offers and taxes before quoting them publicly. Linktree Free includes unlimited basic links. These point to two different buying decisions: long-term hosting cost and whether a simple link list suffices. BringMyWeb should demonstrate a product-specific WhatsApp question or a course enquiry before selling a publishing term. https://www.hostinger.com/in/web-hosting and https://linktr.ee/s/pricing

Razorpay lists a standard domestic fee of 2% plus GST with payment-method exceptions. Verify the merchant's actual terms and the selling entity's own tax treatment separately. At ₹549, illustrative 2.36% processing and 30% commission on ₹549 would leave ₹371.34 before support, hosting, refunds and customer tax. This is a sensitivity example. Vercel Hobby restricts commercial use. Confirm the commercial production host and budget before selling subscriptions. https://razorpay.com/pricing/ and https://vercel.com/legal/terms
