# Disposable PostgreSQL validation and account-recovery gate — Nov 30, 2026

Working branch: `staging/validation-fixes-20261130` (source-only staging; not yet pushed to PR #2)  
PR: #2 — must remain open, draft and unmerged.  
Database target: disposable local Supabase only. Testing001 and Production are out of scope.

## Current source-fix status — Nov 30

The latest failed run (#19, commit `81a868fa3cb377be453f136e6a8a7b8d4bda1c4f`) replayed all 114 migrations and passed exact ledger parity, then exposed these pgTAP blockers: malformed owner-review dollar quoting; missing test-transaction Auth table privileges for the service-role deletion fixture; a cross-owner test attempting direct UPDATE despite the intentional RPC-only boundary; a later publication-upsert migration dropping the active-account write guard; and the unimplemented private Problem Reports backend.

Source-only fixes now staged: owner-review assertions use explicit dollar tags; the Auth deletion fixture grants SELECT/DELETE to service_role only inside its rollback transaction; Site Studio cross-owner isolation uses the owner-scoped rename RPC and confirms direct UPDATE remains revoked; a forward-only migration restores the active-account/deletion serialization guard on the publication RPC; and the private Problem Reports backend has been promoted from the reviewed proposal into a migration with owner/AAL2 checks, HMAC-only rate limits, audit events, and bounded retention.

The Problem Reports migration is not applied anywhere. Intake remains disabled until its separately approved server-side origin, Turnstile, HMAC and enablement configuration is supplied. The redundant draft reconstruction migration was removed after confirming the original active-account guard migration already exists in the repository.

No validation workflow has been run for this staging head. No push to the PR branch, Testing001/Production mutation, Edge Function deployment, website deployment, or merge has occurred.

## Purpose

The normal Vite build and PGlite fixtures do not prove that all historical migrations replay against a clean Supabase/PostgreSQL stack, that real Postgres roles enforce the intended RLS boundary, or that independent database sessions serialize the critical write/deletion/payment paths. This gate adds those missing execution paths without creating paid infrastructure.

## Manual workflow

The workflow supports manual dispatch and pushes to `fix/razorpay-testing001-preview-cors` only. Documentation-only pushes are ignored; newer runs replace obsolete queued runs. There is no pull-request, cron, or deployment trigger.

The single manual validation job installs dependencies once, then runs the disposable PostgreSQL stage and the normal repository build sequentially:

1. Checks that the repository contains the exact well-formed migration inventory (count derived from filenames) with unique timestamp versions.
2. Starts a disposable local Supabase stack with the pinned CLI version.
3. Runs `supabase db reset --local` against the clean local database.
4. Compares every applied `supabase_migrations.schema_migrations.version` to the exact repository filename version set; count-only parity is not accepted.
5. Runs every SQL/pgTAP test in `supabase/tests`.
6. Runs actual Storage HTTP/API authorization and deletion recovery checks.
7. Runs independent `psql` sessions against the same PostgreSQL instance for lock and race tests.
8. Stops the disposable stack and writes a gate-by-gate summary even on failure.

The PostgreSQL stage uses no Supabase access token, remote project ref, DB password, or production secret. Its database URL is the local CLI URL only.

## Historical ordering defects found and corrected in the repository

The first failed run (#10, commit `c23e5f5bd5f81090ec3613a24bce334780500873`)
predated the restored `20261128190550_site_studio_account_trial_claim.sql`
filename and therefore did not test the current migration order. The original
release-gate migration bodies were restored byte-for-byte; no `%ROWTYPE`
rewrite remains.

The next current-head replay (#11) reached the release-gate sequence but failed
because `private.site_billing_enforcement_settings` was created by a branch
file timestamped `20261129110000`, after earlier migrations that alter or
update that table. Testing001 records the same exact migration body at
`20261128190836`. The branch filename was restored to that applied version.

Run #12 (commit `48b2c03b3faa3360ff1ac5c3c6aeaf68af0dd985`) then replayed
through `20261128205310_enable_site_public_entitlement_enforcement.sql` and
failed because this activation migration calls
`private.site_preview_publishing_release_ready()` before its later branch
migration created it.

Read-only comparisons against Testing001's stored migration statements proved
these four current source bodies were exact matches to already-applied
migrations, but were timestamped too late in the branch:

- `20261128190727_site_studio_selected_site_trial_publication_integration.sql`
- `20261128191744_site_test_payment_expired_entitlement_renewal.sql`
- `20261128194539_site_studio_preview_private_asset_bucket.sql`
- `20261128194915_site_studio_preview_publish_activation_switch.sql`

Their filenames have now been restored to the original applied versions with
no SQL-body edits. This puts the Preview readiness definitions before the
public-enforcement activation migration, matching Testing001's recorded
chronology. The full corrected clean replay has not yet been run.

The inventory was 114 unique SQL migration files at run #19; the staged source now contains 116 unique SQL migration files. The latest source
correction is awaiting its disposable replay; ACL/RLS, Storage API,
multi-session concurrency, runtime checks and production build are not yet
verified on the corrected head.

## Testing001 migration-ledger reconciliation warning

A read-only check of Testing001 confirms 110 applied, unique migration versions (first `20261104172455`, last `20261128205310`), while the repository's current staging branch contains 116 executable migration files. Comparing migration names—not just timestamps—shows 10 names present in Testing001 but absent from this repository, and 13 names present in this repository but absent from Testing001's ledger. Some names are likely superseded/renamed, but they have not been declared equivalent yet.

Testing001-only names:
- `isolated_testing_profile_demo`
- `business_starter_enquiries_and_provisioning`
- `harden_business_starter_provisioning_validation`
- `index_business_enquiries_event_owner_fk`
- `correct_business_enquiry_email_validation`
- `isolate_business_enquiry_rate_limits`
- `allow_business_enquiry_email_or_phone`
- `register_dimw_universal_business_template_release`
- `site_studio_unified_forms_privacy_acl`
- `site_public_asset_proxy_budget`

Repository-only names:
- `add_platform_finance_fk_indexes`
- `site_studio_universal_forms_privacy_acl`
- `site_test_payment_active_account_guard`
- `site_studio_account_deletion_private_assets`
- `site_studio_version_asset_delete_guard`
- `site_test_payment_canonical_finalizer`
- `site_form_submission_account_deletion_write_guard`
- `site_studio_owner_scoped_project_rename`
- `harden_account_deletion_completion_barrier`
- `split_test_payment_webhook_evidence_and_fulfillment`
- `serialize_site_trial_claim_with_account_deletion`
- `preserve_site_payment_history_on_account_deletion`
- `split_site_publishing_payment_evidence_and_fulfillment`

This is a migration-history divergence, not permission to push anything. Do not infer that similarly named migrations are byte-equivalent, do not apply the 13 repository-only migrations automatically, and do not rewrite Testing001 history. The local 113-file replay validates the current repository chain; separate historical parity review is still required before applying approved forward migrations to Testing001.

## SQL and RLS test additions

- `supabase/tests/site_studio_acl_matrix.test.sql`: direct table privileges and EXECUTE grants for anon, authenticated and service_role across private payment, webhook, deletion and abuse-budget data.
- `supabase/tests/site_studio_rls_role_matrix.test.sql`: executes queries under two actual authenticated JWT subjects and verifies each owner sees only their own Site Studio project and private Storage object.
- `supabase/tests/site_studio_storage_security.test.sql`: public/private bucket configuration, owner-scoped upload/read policy definitions, no browser DELETE/UPDATE policies, and trusted service-role cleanup RPCs.
- `supabase/tests/site_studio_account_deletion_storage_recovery.test.sql`: prepares both bucket manifests, removes synthetic Storage objects, deletes Auth, resumes from persisted manifests after project cascade, and checks the final deletion barrier.

The account-deletion SQL fixture also retains and checks:
- the one-time trial claim;
- a verified-paid Test Mode order and its webhook event;
- a paid publishing order and its payment-evidence event;
- the immutable billing-agreement audit record;
- the paired Test Mode fixture pointers (both detached before project deletion while the lane enabled flag remains unchanged).

The older Site Studio security test was updated to match the current policy: browser asset DELETE policies are deliberately absent; cleanup goes through the persisted service-role deletion manifest.

## Actual Storage API checks

`scripts/test-storage-api-security.mjs` uses the disposable local Auth and Storage APIs, not mocks. It checks:

- authenticated owner upload to the legacy public and Preview-private buckets;
- no overwrite of an existing object;
- private bucket MIME and 3 MiB size enforcement;
- cross-owner upload and private-read denial;
- anonymous private-object read denial;
- anonymous delivery from the intentionally public legacy bucket;
- browser DELETE denial for version-managed private assets;
- service-role removal of both bucket objects;
- Auth deletion, persisted-manifest resume after project cascade, and completion-barrier cleanup.

The script uses only ephemeral local users/projects and attempts cleanup in a `finally` block.

## Real multi-session PostgreSQL races

`scripts/test-postgres-concurrency.sh` opens independent `psql` processes against the same local database. It verifies:

- request-budget reservations serialize at the global/project counter rows (one winner under a one-request project limit);
- byte-budget reservations serialize (one winner when two 600,000-byte requests compete for a 1,000,000-byte project budget);
- an authenticated owner write obtains the per-user transaction lock;
- Test Mode webhook evidence ingestion commits under the same owner lock while account-deletion preparation waits in another session;
- after deletion preparation, the authenticated write guard fails closed;
- after Auth/project deletion, the Test order and its webhook evidence remain preserved.

These are actual PostgreSQL sessions, not PGlite simulations or static lock-order assertions.

## Execution status and limitations

The new source fixes are committed only to `staging/validation-fixes-20261130`; they have not been pushed to PR #2, and **the PostgreSQL job has not been run on this staged head**. The existing successful workflow run predates these additions and must not be represented as validation of them.

Until the user explicitly authorizes the staged fixes to be pushed (which will trigger the branch's automatic workflow):
- no clean 116-migration replay is claimed;
- no pgTAP/RLS/Storage test pass is claimed;
- no multi-session race pass is claimed;
- no Testing001 or Production migration is applied;
- no Edge Function is deployed;
- no website deployment or merge is performed.

The local HTTP integration verifies Storage authorization and deletion recovery but does not call the live Razorpay provider or prove real provider network callbacks. Those remain separate Test Mode Edge Function integration checks after the local database gate passes.

## Release rule

Do not apply the two approved forward migrations to Testing001, deploy Edge Functions, or deploy the website until this disposable PostgreSQL job passes and the exact migration/RPC/ACL parity is reviewed. Keep PR #2 draft/open/unmerged.


## Validation status correction — 2026-12-01

The earlier "not yet run" statements above are historical snapshots and are superseded for the source commit that was validated on 2026-12-01.

- Commit `600713bb55f044e96afe528b4ff4928be0c55a93` completed GitHub Actions run [#46533947839](https://github.com/black-jee/bringmyweb-backup/actions/runs/46533947839) with success.
- The workflow completed the disposable Supabase stack startup, guarded final migration replay, exact migration-ledger parity, database ACL/RLS/Storage/recovery pgTAP suites, actual Storage API authorization and deletion recovery, multi-session PostgreSQL race tests, stack shutdown, runtime checks and production build.
- The build log reports Vite transformed 1,834 modules and completed the production build successfully.
- The workflow summary states that only the disposable local Supabase stack was migrated/tested. It contains no remote migration, Edge Function deployment, website deployment or production command.
- Follow-up commit `c4164c2789d5ee07a72bc08cf0d677ffae6ff14d` changes only `.github/workflows/manual-validation.yml` to remove the automatic push trigger. The workflow is now dispatch-only, so source pushes do not automatically consume Actions minutes.
- No workflow run has been started for `c4164c2789d5ee07a72bc08cf0d677ffae6ff14d`; the successful validation above applies to its parent source commit. The workflow-trigger-only change itself has not been executed or independently validated.
- Testing001 and Production remain unchanged. No Edge Function or website deployment occurred. PR #2 remains draft/open/unmerged.

Next gate: perform the remaining read-only review of live-vs-branch RPC/function/Edge Function parity and migration-name divergence. Any new validation, live migration, Edge Function deployment or website deployment requires separate explicit approval.


## Latest manual validation attempt and fixture repair — 1 Dec 2026

- Full manual validation run [#46700639840](https://github.com/black-jee/bringmyweb-backup/actions/runs/46700639840) ran on PR head `c42202c77f49f195756fbcc66a9432881b8884b6` and failed in the pgTAP stage.
- The disposable local Supabase stack started successfully; all 125 migration versions replayed and the applied-ledger parity check reported 125/125 unique versions applied.
- The pgTAP failure was isolated to `site_studio_account_deletion_storage_recovery.test.sql`: its fixture inserted pre-existing paid Test Mode and publishing orders while the new independent `site_studio_schema_installation_state.ready` barrier correctly remained false. The trigger rejected the fixture with `site_studio_schema_not_ready`. This is a test-fixture setup defect, not evidence that the live/Production readiness barrier should be weakened.
- Commit `d3091f204cb5d3013efb8d4c7d6394c27df4a54c` repairs the rollback-only pgTAP fixture by marking schema installation ready only inside its own transaction, with an explicit fixture reference. The test rolls back, so the marker does not persist. The migration's default-false behavior and Production gate are unchanged.
- The failed run stopped before real Storage API recovery, multi-session race tests, runtime checks and the production build; those gates remain unverified on this head.
- The fixture repair has not yet been executed by CI. Re-run the manual validation once on the repaired branch head before relying on the full-stack evidence. Avoid duplicate runs.
- No Testing001 or Production database was modified; no Edge Function, payment, secret/configuration, hosting deployment or merge occurred. PR #2 remains draft/open/unmerged.


## Follow-up full validation finding and second fixture correction — 1 Dec 2026

- The repaired-head manual run [#46701673611](https://github.com/black-jee/bringmyweb-backup/actions/runs/46701673611) advanced past the original readiness-trigger failure. All 12 assertions in the account-deletion recovery test passed, but the test then correctly failed at the stricter completion RPC because it had not recorded a Storage cleanup receipt.
- Root cause: the SQL recovery fixture deleted the Auth user and called the completion RPC without simulating removal of its two synthetic Storage objects or invoking `mark_account_deletion_storage_cleanup_complete`. The stricter migration requires a receipt bound to the exact persisted manifests; removing this requirement would weaken the account-deletion safety barrier and is not acceptable.
- Commit `68b8fa984b04f4920a92497f7819f67093949fa9` updates the rollback-only SQL fixture to:
  1. prove completion is rejected before a cleanup receipt exists;
  2. remove only its two synthetic Storage rows inside the test transaction;
  3. record the service-role receipt against the persisted manifests;
  4. then resume and complete deletion.
  The separate `scripts/test-storage-api-security.mjs` continues to verify actual HTTP Storage deletion, Auth removal and recovery through local Supabase APIs.
- Commit `5652c155b7621f23defee24d6fef49e276a8e4ac` also makes the readiness fixture fail loudly if the state row is missing or the readiness predicate does not become true. A separate `site_studio_schema_installation_barrier.test.sql` contract test checks default-false behavior, both payment-order triggers, SECURITY DEFINER/empty-search-path properties, and denied direct invocation by application roles (commit `bf9a82ee8792953e0e7c4dce683f1d81e29c3ada`).
- These newest SQL test changes have not yet been executed by CI. The full validation run on `9b9ffcc` predates the additional receipt fixture repair and the standalone barrier test; do not claim the full suite passes.
- A duplicate manual dispatch was cancelled by the workflow concurrency guard; avoid repeat dispatches. Wait until the complete test fixture/source review is finished, then run the full manual workflow once on the final reviewed head.
- Production and Testing001 remain unchanged. PR #2 remains draft/open/unmerged.


- A second call-path audit found the same receipt requirement was missing from the actual local Storage API integration harness. The account-deletion Edge Function already records the receipt correctly, but `scripts/test-storage-api-security.mjs` removed both Storage objects and deleted Auth before calling completion without recording it.
- Commit `248e83df985d21048a1ac4cc8b5b857a51498e04` fixes the harness: after the real Storage API deletes and Auth deletion, it calls `mark_account_deletion_storage_cleanup_complete`, checks the returned boolean, then resumes and completes the deletion job. This keeps the test aligned with the production Edge Function contract.
- Latest reviewed source head: `248e83df985d21048a1ac4cc8b5b857a51498e04`. The manual full workflow has not yet been run on this head. No CI pass is claimed for the new SQL fixture or Storage API harness changes.


## PostgreSQL 17 run of the new Production account-deletion module — 1 Dec 2026

- Run [#46703428780](https://github.com/black-jee/bringmyweb-backup/actions/runs/46703428780) successfully applied all 19 candidate modules, including module 019, and passed the catalog/security assertion script. The separate account-deletion contract script was not reached because its shell runner insertion contained literal escaped newline characters and attempted to execute `necho`.
- This is a harness formatting defect, not a SQL module failure. The runner is corrected to use actual line breaks. The module's receipt consistency constraint is also tightened to reject a non-null completion timestamp with a NULL digest, and the JSON manifest test uses NULL-safe comparisons.
- The run did **not** validate the new account-deletion contract script. The corrected replay must pass before module 019 is treated as validated.


## Corrected 19-module baseline and account-deletion contract validation — 1 Dec 2026

- Run [#46704149015](https://github.com/black-jee/bringmyweb-backup/actions/runs/46704149015) passed on commit `41bc3b55571a96ea9f3306a75a54e37131fc2a29`.
- All 19 clean Production baseline modules replayed on PostgreSQL 17, including module 019. The Auth profile provisioning/role-isolation contract also passed.
- The new account-deletion SQL contract script passed: the account write barrier becomes active; the private asset manifest persists; completion fails before a Storage receipt; a receipt is invalidated by manifest tampering; a fresh receipt permits post-Auth recovery and final barrier removal.
- The prior module-019 replay failure was caused by a malformed regex string literal (the closing quote was lost while preparing a source replacement), not by the JWT role expression. The module was rewritten cleanly, and the full replay passed.
- The earlier runner formatting issue was also corrected; the account-deletion SQL contract script now executes as part of the same PostgreSQL 17 replay.
- This evidence validates the clean Production candidate on disposable PostgreSQL only. It does not validate the legacy full Supabase/Auth/Storage integration workflow, remote Testing001 parity, Production deployment, or Production schema installation.


## Expanded account-deletion cascade contract pass — 1 Dec 2026

- Run [#46704579744](https://github.com/black-jee/bringmyweb-backup/actions/runs/46704579744) passed both the Auth profile/role-isolation job and the PostgreSQL 17 replay on commit `72fca66126b8333fd112b0922f6fa7bb10d61997`.
- The 19-module replay and dedicated account-deletion contract passed. The latter now additionally verifies that Auth deletion cascades the profile and owner project while the no-FK deletion job and exact private-asset manifest survive.
- The run log explicitly reports: `PASS: Production account deletion serializes writes, persists private asset manifests, requires Auth absence and a manifest-bound Storage receipt, and resumes idempotently`.
- Follow-up commit `0bc4bfa98f6d8ed6e2d2029bbd9a7c5718e4434f` strengthens the separate local Storage API harness by checking the deleted objects are absent from `storage.objects` before recording the receipt. This change is not covered by run #46704579744 and awaits the full manual workflow.


## 20-module privacy submission release and retention pass — 1 Dec 2026

- Run [#46707755064](https://github.com/black-jee/bringmyweb-backup/actions/runs/46707755064) passed on commit `347dc1e054aaf91d0e745f2252223c68f0bafff2`.
- All 20 candidate modules replayed on PostgreSQL 17; the Auth profile/role-isolation job also passed.
- The privacy contract test proved enquiries, reviews and forms default to disabled; unsupported form retention anchors are rejected; the bounded purge deletes an expired submission while preserving a pending anchor; and the cleanup audit stores only cutoff/limit/count metadata.
- The existing review visibility/moderation assertions temporarily enabled the review release switch for synthetic fixtures, then restored it to false before the privacy-gate tests.
- The focused Site Studio security workflow [#46706657853](https://github.com/black-jee/bringmyweb-backup/actions/runs/46706657853) passed the public enquiry/form frontend callback gates.
- No scheduled cleanup invoker was created, and no public submission switch was enabled. These features remain disabled until the outstanding privacy/operations work is completed.


## Account-deletion CORS source correction — 1 Dec 2026

The account-deletion Edge Function previously maintained a separate stale origin list and did not allow the verified Production Vercel domain. It now uses the shared Site Studio/publishing CORS helper. Focused run [#46708483589](https://github.com/black-jee/bringmyweb-backup/actions/runs/46708483589) passed the account-deletion CORS contract and shared-origin tests. No deployment occurred; live browser preflight/POST validation remains pending.


## Protected form-retention worker prepared — 1 Dec 2026

The server-to-server `site-form-retention-cleanup` Edge Function source is now present. It requires a dedicated high-entropy token, rejects browser-origin requests, uses the service-role client and invokes the bounded 500-row purge RPC only. Static security contracts passed in [#46708921781](https://github.com/black-jee/bringmyweb-backup/actions/runs/46708921781); the payment-evidence/deletion focused workflow [#46708922031](https://github.com/black-jee/bringmyweb-backup/actions/runs/46708922031) also passed. Deno type-checking is added to the final manual validation workflow but has not yet run on this head. No secret, deployment or scheduler was configured; forms remain disabled.
