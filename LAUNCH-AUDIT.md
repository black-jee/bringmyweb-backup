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

## Verified isolated CI and Testing001 RPC installation — 2026-12-07

- Actual GitHub Actions 47749265204 succeeded on 80842b3138c2ba3ce6b4bc8cf2298e1f52ec67fc. Logs: 11 Worker entrypoint Node tests, 39 Deno Worker/core/adapter tests, 25 Deno account deletion tests, 13 Node adapter/transport tests, 130 Node focused regression tests: **218 total passed, zero failures**, and all six PostgreSQL 17 replay stages succeeded. This is not full application/browser acceptance.
- Testing001 vctyqqzedytovfsayqae PG17.11: checked catalog and entitlement predicate, no R2 reservations, retired keys or deletion jobs before installation. Installed four validated additive proposals (five service-only RPCs) via recorded migration 20261207042854_r2_preview_validated_read_cleanup_session_receipts. Exact source proposal blobs: read c482fad6dcd6eca11a5b9fbffca20a4d434e8744; cleanup be2562503a688b2b1b4e81285c0296f55a6b4b90; session 8174fd6fc58da1a3e5605c32954408e2b1264cbc; receipt d7d8154087fbac14fe27fbd4aed65d51a01f83ed. Applied as a combined migration (outer transaction wrappers removed, ACL assertions appended); ledger confirms version/name. This is Testing001-only, not a Production migration.
- Hosted catalog verified all five RPCs have empty search_path, anon/authenticated execute denied and service_role allowed. Service-role rollback-only negative smoke query confirmed owner authorization false, public document null, missing job null, missing session reservation false, missing receipt null. R2 reservations still zero.
- Deliberately did NOT install permanent-fence proposal or enable any flags: real provider race and permanent retention review remain open. No Worker/Edge/Vercel deployment; no customer data changes, no Production changes, no paid upgrade. Remaining: hosted API boundary, full frontend build/acceptance, real isolated R2 testing, reviewed recovery release, function/Worker integration and Preview release.


---

# BringMyWeb — Independent launch audit (2026-12-07 IST)

**Decision: NO-GO. Evidence-weighted production readiness: 40/100 (not implementation percentage).** Scope: candidate `5eceaf3394c18bde9fff8f6abdf2e57d2391083a`, branch `preview/ui-reconstruction-20261206`. Audit only: no production writes, configuration changes, customer data deletion, live payment, purchase, merge, or deployment. Only requested documentation changes. Findings reflect the inspected point in time; unknown controls receive no full credit. This is a bounded audit, not a comprehensive certification or legal opinion.

## 1. Evidence and reproducibility

- [Candidate](https://github.com/black-jee/bringmyweb-backup/commit/5eceaf3394c18bde9fff8f6abdf2e57d2391083a); recursive tree returned 1,158 entries, not truncated. Selected source files inspected, not a line-by-line audit of all files.
- [Preview deployment](https://vercel.com/black-jee/bringmyweb-backup/96iXQkUmmwTrYRb2VyPBoGSGfHML): READY; commit 5eceaf3, Vite build 5.49 s, build output in 2 min. Hosted environment configuration guard, 10 required rewrites, 12 no-store HTML routes, 7 theme isolation checks, Edge authorization/origin source contracts and mocked PostgREST boundary passed in returned logs. Full test count not independently recovered from returned log window.
- [Production deployment](https://vercel.com/black-jee/bringmyweb-backup/DYUdGTCrxLUB7tfqZZEZrnhJYHSi): READY at f2d7bc050a08736d01a492bc710490f4ab9aae1a, different branch and candidate.
- [R2 Actions run](https://github.com/black-jee/bringmyweb-backup/actions/runs/47685849823), 4b7246e: validate job success; Deno Worker upload/read/cleanup/adapter tests, Node adapter contracts, isolated PostgreSQL 17 quota replay and smoke test all succeeded. Earlier SHA, not a hosted upload test. Workflow .github/workflows/r2-isolated-validation.yml uses disposable PostgreSQL and synthetic fixtures.
- Fresh local Node v22.16.0 tests (10 passed, 0 failed): three WhatsApp normalization/escaping/rejection, seven R2 client transport cases (exact 201 stored response, HTTPS check, token check, 409/503 no retry, malformed success rejected, thrown timeout no retry). Source copies verified by git hash-object against GitHub blob IDs: whatsapp.js 1c795279d214baed93f77883140e079a9966ff1f; r2-upload-client.js 8c7bd326b83ff97c228ca19250f5740b27b4c72d. Injected fake fetch only; no external mutation. These were new audit tests, not claims that the full suite was rerun.
- Browser/full clone blocked by runtime DNS (GitHub and preview host could not resolve). No authenticated browser session, browser journey, real upload, remote two-user adversarial test, dependency CVE scan or performance load test was completed. Browser inability is not an application failure. Historical UJJWAL counts are not fresh audit results.
- Supabase SELECT-only catalog evidence: Testing001 26/26 public, 32/32 private, 10/10 storage tables RLS-enabled; Production 11/11 public, 27/27 private, 10/10 storage RLS-enabled. Production initially denied one connection, then succeeded through the other authorized connection. RLS enabled is not proof of correct policies.
- Testing001 test-order ledger: 12 rows (9 paid, 3 created), 0 upgrade orders, 0 R2 reservations. Production publishing-order ledger: no rows. These are DB records, not independently matched gateway captures. Razorpay read-only connector failed twice; account mode, KYC, settlement, webhook and credential readiness remain unknown.
- Production inventory: 12 active Edge Functions including Live order creation, verification, reconciliation, upgrade and three Live webhooks; absent delete-account. Testing001 has 24 listed active functions including delete-account and test upgrade functions. Production pg_cron site-entitlement-expiry active every minute; last 20 runs succeeded; expiry behavior itself not proven.
- Production release flags read directly: checkout, upgrade, refund operator, trial, asset public enforcement, private delivery, preview publishing, enquiries, forms and reviews all false. Client Production payment lane flag not present in returned Vercel variable-name inventory. This is an intentional closed release boundary, not justification to switch flags blindly.
- Cloudflare authenticated inventory shows only BringMyWeb Preview R2 bucket and Preview Worker (plus unrelated Worker); managed r2.dev disabled, no custom bucket domains. Production R2 schema absent from inspected catalog and no Production R2 bucket visible. Vercel inventory has Preview R2 enable flag name only; actual runtime values/bindings not proven. Do not reveal secret values.

## 2. Readiness rubric

| Area | Award / weight | Reason |
|---|---:|---|
| Architecture and code quality | 8/15 | Build and source contracts; oversized workspace, no complete code/CVE review |
| Auth, tenancy, privacy | 7/15 | RLS flags and guards; policy correctness, browser identity and deletion gaps |
| Billing and payments | 6/20 | Live code/functions and test ledger; gates closed, provider unavailable, no E2E |
| Publishing and templates | 6/15 | Registry, cron and schemas; missing releases, closed publishing safeguards, no E2E |
| Storage and assets | 5/10 | Private Preview R2 and isolated tests; zero reservations, no Production integration |
| UX and acceptance | 4/10 | Compiled workspace and contracts; no authenticated mobile/desktop acceptance |
| Operations and recovery | 4/10 | READY deployments, cron, some tests; backup/restore and monitoring not proven |
| Commercial/legal readiness | 0/5 | Hosting eligibility, policies, tax, provider and grievance process not established |
| Total | 40/100 | Critical gates override score |

## 3. Four-template evidence

| Template | Candidate frontend active | Testing001 release | Production release | Browser create/edit/save/publish |
|---|---|---|---|---|
| DIMW Universal Business | Yes | Active | Active | Not run |
| LeadFlow Digital Agency | Yes | Active | Active | Not run |
| SkillBridge Education & Coaching | Yes | Active | Missing | Not run |
| BioStudio Instagram Storefront | Yes | Missing | Missing | Not run |

Source src/site-studio/packages/registry.js and SiteStudioWorkspace.jsx gallery; actual package release catalog SELECT. BioStudio identity tpl_biostudio_v1, 1.0.0, schema 1; shared project/version FK references releases (supabase/production-baseline/003_site_studio_core.sql). Gallery visibility does not guarantee draft creation, save or publish; missing release is a backend integration blocker. Seven older registered packages retired in frontend; some remain active in Testing001. Do not delete existing legacy drafts or versions. BioStudio schema has product image editing and capped collection contract; storefront is WhatsApp enquiry/catalogue, not stock management or commerce checkout. Do not market inventory or order fulfillment.

## 4. Severity-ranked findings and exact remediation

### Critical — release blockers
- C1 Candidate/Production mismatch; Production closed by server gates. Review scripts/check-vercel-env.mjs, src/site-studio/deployment-environment.js, SiteStudioApp.jsx, SiteStudioWorkspace.jsx, supabase/production-baseline/010_private_asset_release_settings.sql and payment release proposals. Build one frozen candidate, compare installed migration and function hashes, use separately approved staged release; keep gates closed until tests pass.
- C2 Missing template release identities. Add reviewed additive migration derived from each exact manifest, register BioStudio in Testing001 and both SkillBridge/BioStudio in Production at correct versions (after approval). Review supabase/production-baseline/004_active_package_releases.sql and 003_site_studio_core.sql; verify foreign keys, authorization and all four browser create/save/publish flows. Never edit an already applied migration or mutate existing project identity.
- C3 Payments not operationally accepted: server checkout/upgrade/refund/trial flags closed, no live orders; provider account read failed. Inspect supabase/functions/create-site-live-publishing-order, verify-site-live-publishing-payment, reconcile-site-live-publishing-order, reconcile-my-site-live-publishing-order, create-site-live-payment-upgrade-order, verify-site-live-payment-upgrade, reconcile-site-live-payment-upgrade-order, razorpay-live-* webhooks and shared payment helpers; validate exact amount/currency/order/account binding, captured evidence, idempotency, webhook retries, timeout, reconciliation, cancellation, proration and renewals with sandbox/synthetic fixtures. Confirm approved Live account and exact webhook/secret inventory without reading secrets. A real-payment acceptance requires separate authorization; none in audit.
- C4 Customer account deletion disconnected in Production: SiteStudioWorkspace.jsx invokes delete-account, absent deployed function. Review supabase/functions/delete-account/index.ts, _shared/account-deletion.test.ts, production-baseline/019_account_deletion_operations.sql and R2 cleanup; implement/deploy only after safe tests, prove user deletion with synthetic fixtures, retention of legally required billing evidence, private asset purge, retry/recovery. Do not delete real data.
- C5 Commercial hosting eligibility and legal acceptance not established. Vercel Hobby is noncommercial; verify actual plan or evaluate permitted no-cost static hosting (not an automatic migration). No spending or switch during audit. Publish accurate platform privacy/terms/refund/cancellation/support identity, delivery and expiry terms, tax/receipt obligations and grievance process, confirm applicability with appropriate legal/tax review.

### High
- H1 R2 incomplete Production path and no observed Preview reservations. Review wrangler.r2-preview.toml, supabase/proposals/r2-asset-quota-foundation.sql, supabase/proposals/r2-assets/worker.ts and upload/read/cleanup/adapter modules, src/site-studio/r2-upload-client.js and site-asset-urls.js. Verify isolated Production bucket/service bindings, exact endpoint config, no public bucket access, quota and byte/MIME checks, concurrent uploads, public visibility only while authorized, removal and deletion recovery. Preview bucket private; Testing001 has 4 legacy public bucket objects; audit ownership and references before any migration; no deletion. If R2 not required for initial launch use a proven private Storage path with strict documented capacity and disable unverified R2 rather than claim integration.
- H2 Security boundary not certified. Both environments have leaked-password-protection advisor warning; Production 3 anonymous and 12 authenticated SECURITY DEFINER advisor findings; Testing001 3 and 28 respectively. These are review targets, not proven exploits; private RLS-no-policy findings can be intentionally deny-by-default. Verify exact PostgREST exposed schemas, grants, policy predicates, owner and anonymous denials, private wrapper behavior, active account restrictions; independently test two synthetic customers. Do not blindly revoke legitimate wrapper grants. Review supabase/tests/site_studio_security.test.sql, site_studio_storage_security.test.sql, docs/security/ and scripts/test-storage-api-security.mjs. Establish password/email/OAuth/rate-limit safeguards, real session lifecycle and complete secret/history scan. 
- H3 Authenticated acceptance missing. Review auth/SiteStudioAuthExperience.jsx, SiteStudioApp.jsx, SiteStudioWorkspace.jsx, editor and renderer directories; add reproducible browser suite and test mobile menu, focus, navigation, editor save/reopen/undo, uploads, expired public links, billing, support and deletion. No Playwright/Cypress file found by candidate path-name inventory; no corresponding runner in package.json. Check keyboard/accessibility and actual low-end device.
- H4 Backup/restore, monitoring and incident response unverified. Confirm encrypted offsite backup of DB/asset metadata, object recovery, restore drill to disposable environment, owner contact, payment reconciliation backlog, error alerts, quota alerts, cron health and release rollback. Successful cron executions do not prove correct expiry. No production destructive test.
- H5 Support/refund/public submission completeness not proven; Production forms/enquiries/reviews closed. Review production-baseline/015_customer_support.sql, 020_public_submission_privacy_release.sql, proposals/production-payment-live-history-refund-review.sql and production-payment-live-refund-operator.sql; confirm actual customer support path and operator refund approval/reconciliation, do not claim refund review equals refund. If first launch does not include forms/reviews, hide and clearly exclude them; support and refunds cannot be deferred.
- H6 Frontend and package dependencies need full vulnerability and credential scan. Review package-lock.json, package.json, .github/workflows and vercel.json. No new dependency audit or historical secret scan; repository public; no sensitive findings or credentials committed. Test CSP/frame-ancestors/referrer and permissions policies without breaking checkout; vercel.json inspected has no-store headers but no explicit security headers. Verify effective hosted headers before asserting missing controls.

### Medium
- M1 SiteStudioWorkspace.jsx 210,525 bytes; latest build workspace chunk 618.67 kB minified / 140.86 kB gzip, warning >500 kB. Measure on throttled mobile first, then split billing/editor modules and defer optional renderers without regressing behavior. No performance SLA or measured browser speed.
- M2 Failure handling needs integration verification: r2-upload-client.js prevents automatic replay for uncertain writes, but thrown transport errors propagate and unresolved upload recovery is not proven. Test crash between object write and DB confirmation, uncertain saves, refresh, double submit, stale tab, auth timeout. Provide clear recoverable customer state.
- M3 CI supply-chain and coverage: package.json prebuild runs broad Node/Deno checks and pinned Deno version; inspect complete CI permissions/pinning, lockfiles, isolated full PostgreSQL replay and hosted acceptance at exact candidate SHA. No rerun of full CI in audit. Vercel READY does not establish complete correctness.
- M4 Retired template/backend catalogue drift: Testing001 still has older active releases while frontend retired. Preserve existing customers; define explicit create-vs-open eligibility, version upgrades and backward compatibility.
- M5 Performance advisors report 58 unused indexes in Production; low/no real traffic means do not drop blindly. Observe query plans, storage and traffic first.

### Low
- L1 package.json generic name company-001; clean internal metadata and stale docs after release gates.
- L2 UI polish, optional extra presets, dashboard animation and naming consistency can wait unless navigation/accessibility is impaired.

## 5. Cost and capacity

Provider pricing verified against public official pages, not account billing. Vercel Hobby personal/noncommercial only: https://vercel.com/docs/plans/hobby and https://vercel.com/pricing (commercial Pro normally $20/month single seat, usage additional; verify account). Supabase Free 500 MB DB, 1 GB file storage, pause after one week inactivity; Pro starts $25/month, daily backup retention for paid plan per provider: https://supabase.com/pricing and https://supabase.com/kb/faqs/platform/database-only-cost. Actual DB sizes approximately 26.3 MB Testing001, 15.8 MB Production (pg_database_size includes overhead, not dashboard billable measurement). R2 Standard 10 GB-month, 1M Class A and 10M Class B free monthly, no direct egress fees; Workers Free 100k requests/day: https://developers.cloudflare.com/r2/pricing/ and https://developers.cloudflare.com/workers/platform/pricing/. Worker reads may also consume DB calls/egress; enforce quotas, throttles and reserve headroom. Free allowance is not unlimited nor a guarantee of zero billing. Razorpay standard 2% + GST unless contract differs: https://razorpay.com/pricing/; illustrative 18% GST on fee yields ₹7.08/₹16.52/₹28.32 on ₹300/₹700/₹1200. Account rates, tax liability, domain, email, backups, extra compute and traffic costs not verified. Avoid paid upgrades without permission. Commercially permitted free static hosting alternative requires separate feasibility/terms review. 
India legal readiness: docs/DIMW-PRIVACY-DATA-PROTECTION-LEGAL-READINESS.md is a requirements specification, not deployed policy or compliance certificate. Confirm current DPDP staggered commencement and applicable consumer rules, grievance/support route and refund disclosures, tax invoices/receipts and customer/visitor data retention. Official 2026 e-commerce amendment summary: https://www.pib.gov.in/PressReleasePage.aspx?PRID=2308759&lang=1&reg=3. Do not infer legal compliance.

## 6. Master launch checklist (3 of 20 evidence gates verified; remaining open/partial; not implementation progress)

- [x] 01 Freeze exact candidate identity and verify Preview build READY (5eceaf3).
- [x] 02 Verify RLS enabled on inventoried tables in both databases (policy test separate).
- [x] 03 Production expiry scheduler exists and last 20 runs succeeded (behavior separate).
- [ ] 04 Verify all four package release identities in both environments and legacy compatibility.
- [ ] 05 Full exact-commit isolated automated suite, dependency/history secret scanning, migration replay.
- [ ] 06 Cross-tenant browser/API denial, private schema ACL, public data exposure and abuse limits.
- [ ] 07 Signup/login/logout/recovery and rate limits on mobile and desktop.
- [ ] 08 Create/edit/save/reopen/preview all four templates, device/accessibility acceptance.
- [ ] 09 Private storage/R2 upload and quota, deletion/retry/public delivery on exact candidate.
- [ ] 10 One account-wide 24h trial and second-site denial, explicit server gate acceptance.
- [ ] 11 Test checkout/cancel/timeout/duplicate/late webhook/amount binding/reconciliation.
- [ ] 12 Renewal and upgrade proration, failed upgrade preserves entitlement; browser and DB acceptance.
- [ ] 13 Billing history, receipts, support and approved refund lifecycle/ledger.
- [ ] 14 Publish/republish while active, expiry stops public data and preserves editable content.
- [ ] 15 Synthetic account deletion and legally required payment retention, no orphaned assets.
- [ ] 16 Legal notices, pricing, refund/terms/privacy/support/contact and hosting commercial eligibility.
- [ ] 17 Backups and verified disposable restore, monitoring, cost alerts, incident runbook.
- [ ] 18 Exact Production schema/functions/env/secrets/flags parity; provider KYC/webhook verification.
- [ ] 19 Approved staged Production deploy, separate live-payment acceptance authorization and recovery plan.
- [ ] 20 Final signed release gate: all mandatory checks passed; no critical/high unresolved launch risks.

## 7. Execution order

1. Freeze scope and candidate; review hosting legality/cost; correct missing package release metadata in Testing001 with approval; test all four. Do not alter Production or enable gates during audit.
2. Establish private-schema and tenant boundaries, auth, dependency scan, account deletion contract and safe storage delivery. Execute synthetic destructive scenarios only in disposable fixtures.
3. Verify payment, trial, renewal, upgrade, refund, support and publication/expiry on Testing001; resolve all uncertain orders without charging real customers.
4. Verify mobile/desktop E2E, performance budgets, support and legal notices, backups and restore.
5. Request exact Production migrations/functions/config/release approval; stage with gates closed; verify parity and rollback. No main merge or production deploy without authorization. Separate real-payment authorization. Only then consider opening public registration and paid checkout.
6. Defer advanced analytics, team features, AI support, custom domain automation, extra templates, advanced editors/marketplace, inventory management, optional form library and automated refund dashboard; do not defer a functioning refund/support channel, privacy, safe deletion or recovery.

**Final NO-GO.** Product has real engineering foundations; front-end presence and green builds do not override missing backend releases, disabled commercial gates and untested customer journeys. No claim of exhaustive testing or zero vulnerabilities. Audit is incomplete where browser, gateway, full repository execution, hosted headers, backups and live credentials could not be independently verified.

## Remediation checkpoint — 2026-12-07 (after independent audit)

- **Testing001 template registration repaired:** added only the missing `tpl_biostudio_v1 / 1.0.0 / 1` active identity. Read-back confirms all four launch templates active, 11 total releases (previously 10), no BioStudio drafts yet. No existing release or customer data removed.
- Confirmed deployed `private.create_site_draft_internal` requires the exact active release identity; prior missing record raised `site_package_unavailable`.
- Executed the idempotent reviewed SQL in `supabase/proposals/launch-template-release-registration.sql` in Testing001 after initial insertion. Success; no migration history entry created (data-only operation). Production registration remains pending separate release approval; do not apply automatically.
- Actual read-only PostgreSQL role probes: anon and authenticated can read the active BioStudio release; anon cannot select drafts or insert release rows; authenticated cannot update release or billing account rows. Inspected owner RLS predicates and write checks on projects/drafts; full two-user browser/API isolation is not yet verified.
- **R2 integration source gap confirmed:** `SiteStudioWorkspace.jsx:1320–1342` uses Supabase Storage for upload and signed preview; no R2 client call. `site-asset-urls.js` resolves only Supabase Storage/Edge proxy. `supabase/proposals/r2-assets/worker.ts` accepts PUT only; `read-core.ts` is review-only, not a deployed HTTP endpoint. Keep R2 disabled in actual customer UI until authorized owner/public delivery, CORS, cleanup and browser acceptance are proven. Do not write images to an inaccessible backend.
- Full customer acceptance and Production release remain NO-GO. No Production changes, deployment, CI dispatch, payment or purchase. Original audit score is historical; do not raise it solely for a single metadata fix.


## R2 read authorization remediation — 2026-12-07

- Added review-only `supabase/proposals/r2-read-authorization.sql`: owner read requires a stored asset, current project ownership, active account, a matching unexpired auth.sessions row and no deletion job. Public read candidate requires current immutable publication, stored asset, verified trial/paid entitlement and explicit enforcement/private delivery flags; legacy_review is denied. Service-role-only functions, fixed search path, no browser grants. SQL not installed or replayed.
- Added `read-authorization.mjs` and integrated methods into the Preview backend adapter. Upstream Auth verifies token before decoding session claims, exact subject/session/project/asset binding, exact boolean confirmation, exact asset reference via existing shared collector. Eight fresh isolated Node v22.16.0 tests passed; local blob IDs 7c39503acbaf0070c3fc4e4739d076c4cb0f374d and c397a95bd19ee2d6832a3a0563070d50c7c15291. Tests mock RPC/Auth and collector; do not certify SQL/hosted authorization.
- Existing Testing001 catalog confirmed auth.sessions id/user_id/not_after, existing service-only R2 RPC grants, and public/private asset enforcement flags true. Service_role does not have SELECT on auth.sessions or billing release settings, hence narrow service-only definer predicates rather than broad table grants.
- CI test commands extended; no CI dispatch, deployment, R2 writes, Production changes or account mutations. Worker routes and browser delivery, exact-origin CORS, public request/byte budgets, cleanup integration, SQL replay and real two-user E2E remain pending. R2 customer upload must remain disconnected until those pass. Existing Supabase image path unchanged.


## R2 Worker route integration — 2026-12-07

- Connected owner GET /v1/assets and public GET /v1/public-assets to existing read core, verified authorization and bounded R2 adapter; PUT remains separate. All three flags remain false in wrangler.r2-preview.toml; allowed browser origins empty. Exact HTTPS origin/method/header CORS, no credentialed CORS, no shared cache, no bearer on public route.
- Reuse shared per-project/global minute request and byte budgets before monthly R2 Class B reservation and GET; both lanes use maximum-size conservative reservation. Existing SQL RPC definitions inspected in Testing001. No database changes.
- Actual local Node v22.16.0: 17/17 passing (9 routing and 8 prior authorization tests), mocks only. Tested routing source/test Git blob IDs a95b7656a4d18062f36df09f6c3ebe5caa2c938e and b13a00772364fb4ae4fa0326c58701f665f756fe. Worker TypeScript/Deno integration and SQL replay NOT executed in this checkpoint; no CI dispatched or deploy performed. Browser/editor connection, deletion integration, and real R2 acceptance pending.

## R2 browser transport and SQL fixture — 2026-12-07

- Prepared client transport `src/site-studio/r2-read-client.js`: reserved R2 asset ID namespace (ast_r2_), HTTPS origin-only endpoint validation, header-only owner authentication, no redirects/credentials/cache, bounded streamed image responses with strict MIME/length and no retries. Returns Blob; editor still must manage object URL lifecycle. Endpoint must be supplied only from trusted deployment config. Existing Supabase uploads/resolution unchanged.
- Actual local Node v22.16.0 regression: 25/25 passed (8 new transport tests plus 17 existing local routing/authorization tests). New files verified by Git blob IDs 2c3c9e204c079b4064080f84da17193e3b9e45ad and 26d2cf9752e425fd94ceb66988e5d5bf05cb683d.
- Added disposable PG17 read authorization fixture and connected it to existing isolated CI; checks stored state, owner/session mismatch, expiry, proof gating, legacy denial, flags, publication and deletion, ACL. Uses a synthetic proof stub, not real payment confirmation. No local PostgreSQL/Deno available; fixture NOT run, no CI dispatch and no hosted SQL installation. No deploy or Production changes. Editor connection remains blocked on runtime/SQL verification, trusted endpoint configuration, object URL lifecycle, cleanup and full browser acceptance. All R2 release flags remain false.


## R2 private preview lifecycle and public renderer parity — 2026-12-07

- Found independent launch blocker: actual `SiteStudioPublicApp.jsx` lazy public renderer map omitted SkillBridge and BioStudio. Added both exact registry IDs with their existing default-exported Template.jsx components. Added four-launch-template static regression contract. No browser build or deployed acceptance yet.
- Prepared `r2-image-scope.mjs` for mounted private previews: abort previous scope, revoke object URLs once, reject late results, deduplicate and resolve serially, bound asset count, revoke partial results. Actual local Node 22.16.0: 8/8 new lifecycle tests passed; exact blob IDs 7186f47bbb1a733691a21c730899b8e5b946f399 and 73b144310c5e10439b9872cdb2cdda6bd5cebb79.
- Added lifecycle tests to existing runtime and isolated workflow commands; no CI dispatch. Public renderer contract added but not run in this checkpoint. Workspace integration still needs scope adoption and thumbnail cache isolation; no R2 upload or read flags enabled. Existing Supabase image path unchanged. No deployment, database modifications, customer data mutations or Production changes.


## R2 mixed read integration — 2026-12-07

- Connected mixed legacy/R2 read resolution to active editor/private preview and both public renderer entry points. Preview-only R2 reads require explicit flag, Testing001 exact URL, private delivery and canonical configured dedicated Worker origin. No new upload path enabled; existing uploads stay on Supabase. Reserved R2 identifiers never go to legacy Storage. Disabled lane omits R2 images while preserving legacy resolution.
- Owner reads use scoped object URLs, exact current session owner, abort/revoke on replacement, workspace cleanup and sign-out. Thumbnail cache intentionally omits R2 images (no shared Blob URLs). This is a deliberate temporary preview limitation, not completed thumbnail parity.
- Actual local Node v22.16.0: 8/8 new mixed resolver tests passed; exact blobs 261a7775a7fa45055a00a863e1c80676fed98980 and e928ba9ff77f79c2a8d42749d07b38a3d9dd48d7. JSX runtime, React lifecycle, full regression, SQL replay and hosted behavior not validated in this checkpoint. Existing config flags remain off; no CI dispatch, deployment, database mutation or Production change.
- Remaining: full SQL/Deno validation, browser editor/routing acceptance (including navigation and sign-out races), upload integration, deletion reconciliation and storage budget validation, then separate approved Preview release. Do not enable R2 before these pass.


## Scoped editor upload integration — 2026-12-07

- Connected the editor upload callback to a gated R2 lane. Requires explicit upload flag, valid Preview-only read endpoint and current owner/project lease. Uses cryptographic UUID, reserved ast_r2_ identifier, MIME/size limit, exact session owner, single PUT and matching confirmation; returns scoped local Blob URL only after success. No automatic retry or cross-backend fallback. Existing Supabase path remains default.
- Transport now accepts abort signal, omits credentials, refuses redirects and reports network interruption as uncertain. Actual isolated local Node v22.16.0 tests: 9/9 upload orchestration passed, verified source/test blobs 11e3e02b28d461714a9b312fc92227271bc44551 and ea883287c54394594ca2da8ae232373ccc11cb43. The tests inject mock transport, session and lease; changed transport and JSX integration have not been runtime-tested in this checkpoint.
- Inspected current delete-account Edge Function and shared completeAccountDeletion/resumeAccountDeletion. Existing sequence prepares durable job, removes Supabase manifests, then deletes Auth before completing the barrier. R2 needs an independent trusted cleanup coordinator, service-only owner-bound job enumeration and confirmation BEFORE Auth deletion, plus support for persisted recovery after Auth absence. Uncertain PUT reservations must remain quarantined/pending; never free quota on time alone. No deletion code deployed or customer data modified.
- All R2 flags remain disabled; no CI dispatch, no deployment, no Production changes. Remaining: implement and verify cleanup coordinator, build guards, SQL/Deno and full browser acceptance, thumbnail parity, and controlled Preview release.


## R2 account cleanup coordinator — 2026-12-07

- Added bounded account cleanup coordinator: exact owner/key/state validation, max eight reservations per batch, duplicate rejection, stored and persisted quarantined claims only, no deletion of uncertain reserved PUTs, final empty-manifest recheck. Local Node test run 10/10 passed; verified blobs e236156d75da26a08428a6fb57f0e0b665ca27b0 and 61f8c254be0d22e278efb4d49e6940e0921da1bd.
- Added review-only service-role manifest RPC, requires a persisted deletion job even for empty results, orders uncertain reservations last. Added backend adapter and gated internal POST Worker route with dedicated random 256-bit hex secret, no browser Origin/body, no public CORS, and durable cleanup claim/DELETE/HEAD/finalize core. Route remains disabled. SQL and Worker integration NOT runtime-tested; no secrets configured.
- Existing shared account deletion and operator recovery still need to call trusted coordinator and independently verify an empty manifest before Auth removal/completion. Multi-batch or uncertain PUT returns pending; never infer absence from elapsed time. No hosted SQL changes, object deletion, deployment, CI dispatch or Production modifications. All R2 flags remain false.


## R2 deletion gate connection — 2026-12-07

- Connected the Testing001-only mandatory manifest check to self-service delete-account and protected manage-user-accounts deletion/recovery. R2 cleanup runs after durable preparation and payment checks, before any Storage removal or Auth removal. Recovery uses the same gate; no Auth deletion in recovery. Non-Testing001 retains existing behavior.
- Empty durable manifest needs no credentials or Worker call. Nonempty manifest requires trusted configured Worker origin, dedicated 256-bit cleanup secret, single POST, exact confirmation and independent empty-manifest recheck. Missing RPC, pending rows, bad configuration, or errors prevent deletion. Deploy order MUST install and validate manifest RPC before updating Testing001 deletion Edge Functions; otherwise even empty-account deletion fails closed. No secrets configured.
- Actual local Node v22.16.0 gate tests: 8/8 passed. Verified exact Git blob IDs 107c7c7a0a65f32fbcd84c7f568042fa78401ddd and 1476270793a01509b2cbe65a826f3e6a08119f0c. Added three Deno integration tests and adjusted existing operator contract assertion; these were not executed. SQL, Worker, Deno and browser tests still pending. No CI dispatch, hosted SQL application, deploy, deletion or Production change. All R2 release flags remain false.


## R2 thumbnail and hosted build guards — 2026-12-07

- Added per-card scoped R2 thumbnail resolution with four unique private image limit, owner-session check, late result suppression, scope revocation on unmount/sign-out and no shared R2 Blob cache. Existing legacy thumbnails render first; failed or excess R2 images may use placeholders. This limit is intentional for dashboard performance and request budgets.
- Added hosted build guard: no Production R2 activation, no upload without read delivery, reject malformed flags or unapproved Preview endpoint. All release flags remain disabled.
- Actual local Node v22.16.0 rerun: 78/78 retained tests passed (68 recent R2 + 10 earlier audit); 9/9 new thumbnail/build guard tests passed. New exact source/test blob IDs 69c6107ad460c31dd9d95e995f7694c370ded27f and 113c97f7e53d5209a8cff8f93b94e70b7f313382. JSX integration/full browser/build not executed. Added disposable PostgreSQL cleanup manifest fixture to existing workflow; SQL not executed. No Deno/PostgreSQL local binary, no CI dispatch, no hosted DB mutation or deploy.
- Remaining release gates: full isolated validation, read/cleanup SQL approval and Testing001 installation, worker + deletion functions deployment, actual owner/public/private browser journeys, expiry and cross-tenant checks. Production remains unchanged.


## R2 session-aware upload reservation — 2026-12-07

- Release review found that the Worker previously verified the bearer with Auth but did not check its live session at the reservation boundary. Added request-local verified session binding, owner/namespace/size validation and new service-only transactional reservation proposal. Worker uses the new RPC; it locks the owner and matching unexpired auth.sessions row before calling existing quota reservation. Revocation before reservation is denied; an already-started upload still follows existing durable uncertain-PUT rules.
- Actual local Node v22.16.0: reran 87/87 existing retained tests and ran 8/8 new upload-authorization tests. Exact source/test blobs 0239199ad973b5d17494f07badd2d91290aece2e and 09eb81e27e9c734280d5168fb3c8a77629e95918. New PostgreSQL fixture covers valid, missing, expired, foreign and revoked sessions, reserved namespace, ACL and quota row count. PostgreSQL replay, Deno Worker and hosted acceptance remain unexecuted; Node tests use injected Auth/RPC mocks.
- No release flags changed. No hosted migrations, CI dispatch, deployment, deletion or Production change. Install order now includes read authorization, cleanup manifest and session upload proposals before enabling any R2 lane. Next: authorized isolated CI and fix resulting failures; then Testing001 installation and browser acceptance. Do not activate R2 uploads until uncertain-PUT recovery is independently resolved and validated.


## R2 terminal PUT receipt — 2026-12-07

- Fixed known-success PUT/deletion race: previous mark_stored rejected a completed PUT if deletion started before confirmation, leaving it stuck as uncertain. New review-only service-role receipt RPC records acknowledged successful immutable PUT under owner/budget locks even during deletion, but returns cleanup_pending rather than usable success. Existing read authorization denies deletion/suspension. Worker calls this receipt only after strict true from single conditional PUT.
- Actual local Node 22.16.0 rerun: 95/95 retained local tests passed; 6/6 new receipt tests passed. Exact source/test Git blobs 4640bf213fa809faf6af59d520594f6369ca8d36 and f11da693ed5c4c2e16dcd37525fbe277e8f5af3c. Updated Deno core tests and disposable PG17 fixture; those have not run. Local psql/Deno unavailable.
- Remaining critical blocker: genuinely unknown PUT outcomes (timeout, crash or lost acknowledgement) have no terminal proof. Do not claim them, delete, free quota, or infer terminal state from HEAD absence or age. Require an independently validated fencing/reconciliation protocol before enabling new uploads. No hosted SQL, CI dispatch, deployment, customer deletion or Production change. All R2 flags remain false.


## R2 uncertain PUT fencing prototype — 2026-12-07

- Review-only protocol: replace uncertain key with a permanent zero-byte marker, never DELETE it. Cloudflare documents conditional write conditions evaluated at commit, atomically (https://developers.cloudflare.com/r2/reference/consistency/). A previous conditional create either commits first and is overwritten, or commits after the marker and fails. This assumes every image write uses conditional create and every operator/lifecycle path preserves fences. No hosted proof yet.
- Added bounded 10,000-marker database claim registry, service-only claim/finalizer and receipt-blocking trigger. Keep reserved state while claimed to exclude ordinary deletion. Exact claim finalization records durable marker and retired key before releasing image-byte reservation. No owner ID stored in registry; project/asset/claim metadata remain permanently, requiring data retention/privacy approval. Physical object count/overhead, lifecycle policies, out-of-band access, stale Worker versions, quota and real R2 race testing remain open. Never remove a marker merely because time passed.
- Actual local Node 22.16.0: 10/10 new pure mock tests passed; Git blobs 8db19c6ea2275871ce9e686b4fae6b869952eb5d and ac61e4c5a9257e7654782e9b07f3fba20955da0b. Added isolated SQL fixture (not executed). No Worker wiring or hosted deployment. R2 flags remain false. This is not complete recovery; existing cleanup still safely blocks uncertain PUTs. No CI dispatch, DB change or additional infrastructure costs.


## R2 gated fence integration — 2026-12-07

- Connected permanent uncertain-PUT fencing to the internal account-cleanup coordinator, behind separate R2_UNCERTAIN_FENCE_ENABLED=false. Reserved objects never enter ordinary DELETE. Durable claim precedes budgeted marker PUT, budgeted HEAD, exact marker metadata confirmation and finalization. Empty manifest must still be independently confirmed. Existing stored/quarantined cleanup is unchanged.
- Actual local Node v22.16.0 rerun: 122/122 retained and new tests passed (includes 11 new tests: 8 fence adapter, 3 cleanup coordinator). Exact tested blob IDs verified before moving branch. No live R2 operation performed; Worker TypeScript, PostgreSQL, real concurrency, retention and browser acceptance are unverified.
- All R2 release flags remain false. No CI dispatch, hosted SQL install, deployment, data deletion or Production change. Remaining blocker: validate actual provider atomicity, lifecycle/retention and release workflow before enabling fencing or uploads.


## R2 entry-point validation — 2026-12-07

- Fresh Node 22.16.0 rerun: 122/122 retained local tests passed, no failures or skips. New full Worker entry-point mock suite: 11/11 passed. Total 133 local test passes, not a full repository run. Verified exact current TypeScript Worker/core/adapter and helper sources by Git blob hashes. TypeScript 5.8.3 isolated noEmit (allowJs, checkJs false, ES2022/DOM, NodeNext) passed, not a full application typecheck or Deno runtime.
- Actual Worker invocation uses synthetic requests, mocked Supabase REST/Auth and in-memory bucket. Tests assert release flags, live session reservation and conditional PUT sequence, duplicate refusal, twice-checked private access and public entitlement, unauthorized cleanup, ordinary deletion receipt, disabled reserved recovery, and enabled fence without ordinary delete. No live network, real credentials or objects touched.
- Added verified test file with blob 2d95fbfb8e37a66795c3aa6ec8f7fadb4d828cb5; isolated workflow pins Node 22.16.0 and executes the suite. No CI dispatch; local Deno and PostgreSQL unavailable. Hosted SQL replay, Deno runtime, real R2 concurrency/retention, Testing001 installation, browser acceptance and Preview deployment remain open. All release flags remain disabled. No Production changes.


## R2 verified endpoint and release preflight — 2026-12-07

- Read-only Cloudflare API confirmed account workers.dev subdomain blackjee-learn, and bringmyweb-assets-preview script public endpoint and preview URLs both disabled. Approved eventual origin https://bringmyweb-assets-preview.blackjee-learn.workers.dev (not currently accessible). Managed R2 public domain disabled. Bucket lifecycle contains only enabled Default Multipart Abort Rule (604800 seconds), no object expiration rule returned. No change to Cloudflare configuration.
- Fixed a credential routing risk: Preview browser endpoint and server cleanup gate now pin the exact verified hostname instead of accepting same-named Workers on any account. Added three lookalike-account regression tests; all 28 affected local Node tests passed, including existing mixed assets, thumbnail and deletion gate tests. Exact five tested blobs verified before branch update. No full suite rerun in this checkpoint.
- GitHub Actions R2 isolated validation workflow active (443239667), last observed successful run 47685849823 on older 4b7246edb4bca9454b5657301f107c3827dcacfb. Connected GitHub tool does not support manual workflow dispatch (GET-only fetch and rerun tools). Owner may initiate one isolated workflow via Actions UI on preview/ui-reconstruction-20261206; do not use artificial unrelated commits or rerun old code to claim current validation. No new CI run, deployment, SQL installation, customer data mutation or Production change. All R2 flags remain disabled. PostgreSQL/Deno, hosted concurrency, marker retention, installation and browser validation remain open.


## R2 direct browser transport hardening — 2026-12-07

- Verified latest branch and Actions: no new workflow run on current candidate. Last successful isolated workflow remains 47685849823 on earlier 4b7246e. Manual dispatch is unavailable through the connected GitHub API. Do not equate the older green run with current acceptance.
- Direct owner/public read and upload transport now use the same exact approved HTTPS origin and canonical lowercase project UUID / reserved R2 asset namespace. Reject foreign Worker origins, nondefault ports, malformed tokens, unsupported/empty/oversized images and already-aborted uploads before network access. A malformed 201 receipt or 408 is treated as uncertain; no automatic retry. Existing upload tests updated for strict R2 identifiers and bearer shape.
- Actual local Node 22.16.0: 42/42 passed (9 direct read, 5 direct upload, 9 mixed asset, 10 thumbnail/build guard, 9 deletion gate). Four new transport tests. Copied original sources matched repository blob IDs; changed source/test blobs verified before branch update. Added direct upload suite to isolated CI.
- No hosted calls from the tests. No CI dispatch, production modification, deployment, customer deletion or additional infrastructure costs. PostgreSQL/Deno/hosted R2 and browser acceptance still required. All release flags remain disabled.


## Workspace selection race guard — 2026-12-07

- Found a race where the image lease began after the draft query, allowing an older request to replace a newer website. Added request-level scope independent of image lease disposal and start it before draft creation, open, preview and route restoration. Commit the loaded draft and resolved image URLs together only if current; stale errors/finally cannot update current UI. Navigation and sign-out invalidate requests and revoke URLs. Guard late editor saves and legacy image upload responses against switching.
- Actual local Node v22.16.0: seven new request-lifecycle unit tests passed; exact helper and test blobs 3e6155fae1f5d287f686cf527a2adc28176d93d7 and 46f1dfc466c5d01f07eab2349435ce759b3905e8. JSX integration reviewed but NOT built or browser-tested; save/upload may complete server-side after navigation, but stale responses cannot replace the selected draft. No cancellation/rollback of committed writes is claimed.
- No new isolated GitHub Actions run seen on this candidate; manual dispatch unsupported by connector. No CI dispatch, deploy, SQL installation or Production mutation. R2 flags remain false. Next gate full repository build and isolated SQL/Deno validation, then real browser acceptance.


## Workspace callback identity and publication handoff — 2026-12-07

- Hardened selection-race fix: save, upload and publish callbacks capture the rendered draft binding (owner/project/draft/lease), then reject callbacks whose binding no longer matches the active reference. Reopening even the same site invalidates old callbacks. Publication handoff retains trusted identity, accepts only matching draft and current/next revision, and copies only document/revision. Draft creation now finishes its load scope before exposing editor and refreshing the dashboard.
- Actual local Node 22.16.0: 14/14 focused tests passed, including seven existing request lifecycle and seven new draft identity/publication tests. New exact helper/test blob IDs 0a7369ab19689bb79cbcd51b30d526a99c2e85d2 and f57b4567dabb36ff9bfe4ac7bd3037741191a893. UI wiring is not full browser validation. Server-authorized publication still requires existing entitlement/revision checks; this guard is not a replacement for them.
- No new CI run on candidate; workflow dispatch unavailable via connector. Full repository build, PG17/Deno replay, hosted R2, Testing001 and browser acceptance remain pending. No hosted mutations/deployments; all R2 flags disabled. No Production changes.


## Isolated release validation candidate — 2026-12-07

- Before CI, verified latest branch e8b727a56d3bcc7b861686508e31d2c49dba552b, workflow active, no newer run than 47685849823 (older 4b7246e). Reviewed all 14 workflow triggers: isolated R2 workflow is the push-triggered validation for this branch and these file paths; no deployment step in it. Vercel Git deployment context returned no linked projects, with team on Hobby. Commercial hosting terms are a separate release blocker; no paid plan or migration authorized or performed.
- Added existing account-deletion Deno integration suite to focused R2 workflow (previously omitted), corrected read fixture to use an actual R2 namespace identifier accepted by browser/Worker, and added explicit foreign-project authorization assertions. SQL and Deno tests are not yet executed in this turn. Commit intentionally omits skip-ci to invoke the existing focused push trigger, interpreting the continued validation request as authorization for one run. No additional deployment/CI workflow requested. Await actual result before marking green.
- No hosted SQL or Worker flags changed. All R2 release gates stay closed; production and customer records untouched.


## R2 CI correction — 2026-12-07

- Actual isolated CI 47748962940 failed at Deno type checking TS2322 in Worker line 42: optional cleanup fence default null inferred as null-only. Node Worker entrypoint mock suite passed; subsequent Node, Deno account deletion and PG17 checks skipped. Do not report skipped checks as green.
- Added explicit JSDoc types to the existing cleanup coordinator, including optional async boolean-returning fence. No runtime behavior, security boundary or test expectation altered. Local strict TypeScript check (allowJs/checkJs, ES2022, NodeNext) passed with a fixture accepting the actual callback/null union, omitted fence, and rejecting wrong callback return type. Exact coordinator blob 27d7cf48e623fc440b56958f78e0336f50884f95 verified before branch update. Deno runtime confirmation requires CI.
- Trigger one focused validation run by the substantive fix, no skip-ci; no deployment or hosted database mutation. All release gates remain closed until actual validation. Production unchanged.


## Full build and Testing001 Edge release validation — 2026-12-07

- Deployed Testing001 delete-account v21 and manage-user-accounts v19 remain older source packages without R2 cleanup gate; JWT verification enabled on both. Do not activate uploads before these handlers are validated and updated. No deployment performed.
- Refreshed all four existing Testing001 Edge manifest inventories from exact current repository blob IDs; added R2 gate dependency to both deletion handlers, pinned observed hosted versions and installed R2 migration prerequisite. The recursive import verifier will check exact dependency completeness in CI. Preserved existing JWT/target/SQL safeguards; added missing R2 prerequisite negative control. Updated prebuild static deletion-call contract for required cleanup gate rather than relaxing recent-auth checks.
- Local direct hosted HTTP unavailable (DNS failed). Added Testing001-only CI anonymous denial probes for all five new RPCs and private schema, using existing public publishable key, synthetic zero UUIDs, strict 42501/PGRST106 outcomes, no body logging or Production calls. Added exact Edge entrypoint Deno check and pinned manifest verifier to full build workflow. Existing full prebuild retained; Preview push trigger limited to edits of the workflow itself (not ordinary application changes), so one substantive workflow change starts validation. No automatic deployment or paid upgrade.
- Results pending; no claim of full build, Deno entrypoint or hosted HTTP success before CI. Prior isolated 218/218 and six PostgreSQL replay stages remain verified for code commit 80842b3. All R2 flags remain closed.


## Full validation failure review and contract correction — 2026-12-07

- CI 47750300677 on 6104ffc: pinned Edge bundle verifier passed all four bundles and five rejection controls; actual delete-account/manage-user-accounts Deno entrypoint checks passed. Hosted Testing001 HTTP boundary 6/6: all five R2 RPCs returned HTTP 401 / 42501 for anonymous calls, private schema rejected HTTP 406 / PGRST106. Full application build stopped at Site Studio suite (1451/1455 passed, 4 failed). No claim of full build success.
- Inspected all four failures and the actual corresponding code. Replaced outdated static expectations with precise checks for validated publicationDraft handoff and current binding (no untrusted receipt spread), mixed R2/legacy asset routing with live helper test for camel/snake/imported references and disabled R2 isolation, registered template preview selection, and current-request-only loading completion. No tests removed or skipped. No runtime code altered in this correction. New full validation run required; results pending.
- Read-only comparison of hosted delete-account v21 and manage-user-accounts v19 with pinned candidate confirms existing dependencies unchanged and handler/shared workflow changes limited to R2 cleanup gate, exact manifest hashes verified. JWT retained. No deployed functions changed in this checkpoint; wait for full validation before release. No Production changes or R2 activation.

