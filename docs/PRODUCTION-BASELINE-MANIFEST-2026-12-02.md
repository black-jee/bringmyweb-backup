# Clean Production baseline manifest

Status: candidate package manifest only; **not an installation authorization**.

- Repository: `black-jee/bringmyweb-backup`
- Source branch: `fix/razorpay-testing001-preview-cors`
- Frozen SQL tree commit: `65f4b7e44304dbe1e89db58e1da48b5625f5d203`
- Target project: `bringmyweb-production` (`gttcbcmwibafbvkebhhh`)
- Target region: Mumbai (`ap-south-1`)
- Package: 20 ordered SQL modules under `supabase/production-baseline/`
- Historical `supabase/migrations/` are deliberately excluded. Do not replay the 126-file historical chain into the clean Production project.
- Hashes below are Git blob object IDs from the inspected tree. They identify exact file contents, but are not SHA-256 checksums.

## Ordered package

| Order | File | Git blob ID | Bytes |
|---:|---|---|---:|
| 01 | `supabase/production-baseline/001_identity.sql` | `920d1d24ff9d1b50fde618dc99b0b7db6d617211` | 3095 |
| 02 | `supabase/production-baseline/002_account_state.sql` | `2e864c93fb0b7507826e3bddc7fbff55a225328b` | 3259 |
| 03 | `supabase/production-baseline/003_site_studio_core.sql` | `bb8f20fc8b4c5e51bb8cc7beddf792a6296eae97` | 6946 |
| 04 | `supabase/production-baseline/004_active_package_releases.sql` | `01a143572de44cc1c33a64bf76093b0d5e2fc7c5` | 728 |
| 05 | `supabase/production-baseline/005_owner_access_and_publication_rpcs.sql` | `2a99f5bbce9b0c06b689d0a8dccf3e0abae2eb2b` | 13392 |
| 06 | `supabase/production-baseline/006_immutable_versions_and_unpublish.sql` | `2c9f27485ae227d32c157215cdb444d4a3abf993` | 2702 |
| 07 | `supabase/production-baseline/007_private_site_asset_storage.sql` | `b3b3cad40fdde4cf1f65a2fe8dea31facb21509d` | 2963 |
| 08 | `supabase/production-baseline/008_public_asset_proxy_budgets.sql` | `3b3fc60476a262cb9aa77f70a0595dadfd389edc` | 8982 |
| 09 | `supabase/production-baseline/009_billing_entitlement_records.sql` | `27f550c9f36ff01b595cbab66bf957b33b044c0d` | 4418 |
| 10 | `supabase/production-baseline/010_private_asset_release_settings.sql` | `60772e174aeb2fae53b10e131292d8fa9af75b73` | 4046 |
| 11 | `supabase/production-baseline/011_public_site_asset_entitlement.sql` | `655761d720cb9fe55a4e80f29faa0a75988de6e6` | 4909 |
| 12 | `supabase/production-baseline/012_public_site_read_entitlement.sql` | `1ea11d82219559dcdbfa82a2f4a4b39b11590a3b` | 4403 |
| 13 | `supabase/production-baseline/013_unified_forms_privacy.sql` | `93998f58dbe0b2351cc42b642f47e7581b1d96f0` | 44740 |
| 14 | `supabase/production-baseline/014_public_customer_reviews.sql` | `9c457d74619d2c547e18938e7f61afc3cfce39f6` | 8779 |
| 15 | `supabase/production-baseline/015_customer_support.sql` | `0991c0796817384ce1454c7fa00fb65129514780` | 12298 |
| 16 | `supabase/production-baseline/016_owner_billing_notification_reads.sql` | `91e86381a982a18f3026a0c0a7b4b65e654fc950` | 6009 |
| 17 | `supabase/production-baseline/017_platform_owner_aal2_operations.sql` | `cc4c2eddc0f1ac8fb3a3ece2f0c78eda57c2d69b` | 15965 |
| 18 | `supabase/production-baseline/018_entitlement_lifecycle_operations.sql` | `82fa28c98ee35da70ee6fd81dcbbd4a1f8c239df` | 15529 |
| 19 | `supabase/production-baseline/019_account_deletion_operations.sql` | `45f03e406e7e01970c085c39d2806f1683b309ed` | 11871 |
| 20 | `supabase/production-baseline/020_public_submission_privacy_release.sql` | `fb42834cd9b6a64ca2890256b05747e982b8c3c0` | 10702 |

## Installation boundary

1. Replay these exact 20 modules, in order, on a clean disposable PostgreSQL 17/Supabase environment.
2. Run the real local Supabase Auth/Storage integration and account-deletion tests; the PostgreSQL 17 stub replay alone is insufficient.
3. Verify the actual Production project is still empty immediately before installation. The owner has directed proceeding without a provider backup; record the explicit no-backup risk acknowledgement required by the installer. No restore point is claimed.
4. Review the final file hashes and generated migration wrapper/ledger strategy. Do not mix these baseline modules with the historical migration ledger or Testing001's divergent migration history.
5. Obtain separate explicit approval for the exact Production SQL/DDL and operational changes before applying anything.
6. After installation, verify catalog definitions, RLS/FORCE RLS, grants/default privileges, SECURITY DEFINER search paths, triggers, Storage buckets/policies, Auth profile provisioning and owner bootstrap.
7. Keep all incomplete feature switches off. In particular, Test Mode is excluded; trial activation, public enquiries/reviews/forms, customer support, notifications, and paid Production checkout remain disabled until their own operational gates pass.
8. Keep `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY=false` until independent post-install verification is complete.

## Explicit non-goals

- No copy of Testing001 user data, Auth users, secrets, payment records, or Storage objects.
- No replay of historical `supabase/migrations/`.
- No Production SQL, Auth, Storage, Edge Function, secret, scheduler, payment, or hosting changes.
- No merge or PR state change. PR #2 must remain open, draft, and unmerged.

## Validation evidence limitation

The 20-module candidate has prior disposable PostgreSQL 17 replay evidence recorded in `docs/PRODUCTION-DATABASE-READINESS-2026-12-01.md` and `docs/PRODUCTION-INSTALLATION-AND-OWNER-BOOTSTRAP-RUNBOOK-2026-12-01.md`. That evidence is tied to the commits and runs named there. It does not establish that this exact tree has passed the full real-Supabase/Auth/Storage validation workflow. The corrected full workflow must pass on the final reviewed branch head before Production installation.


## Freeze review — 2 Dec 2026

- The exact 20 SQL paths, ordered file sizes, and Git blob IDs above were rechecked against frozen SQL tree commit `65f4b7e44304dbe1e89db58e1da48b5625f5d203`.
- The 20 SQL modules are unchanged from the previously inspected tree; the later branch changes are documentation/readiness updates and the Storage recovery test correction, not baseline SQL edits.
- A static scan found no `DROP SCHEMA`, `DROP DATABASE`, or `DROP TABLE` statements in the 20 modules. The modules do contain intentional data-deletion operations in bounded/privacy/account-lifecycle RPCs; those require the disposable integration and recovery tests described in the runbook.
- Prior disposable PostgreSQL 17 evidence replays all 20 modules on commit `347dc1e054aaf91d0e745f2252223c68f0bafff2`. It does not prove the exact current branch head has passed the full real-Supabase/Auth/Storage manual validation.
- The latest full manual validation failure ran on older commit `95eda592d3d3cdbbd2641bf0bdd6b8f431263b99`. The Storage recovery test correction is committed on the frozen SQL tree, but the corrected full workflow has not yet run on that commit.
- Therefore this is a **frozen candidate SQL package for review**, not an installation authorization and not yet cleared for Production application. Do not apply it until the corrected full validation succeeds and the owner explicitly approves this exact package.


## Recheck — 3 Dec 2026

- Re-fetched all 20 candidate SQL modules from the current branch. Every Git blob ID and byte length matches this manifest; the candidate SQL content is unchanged on the current branch.
- Confirmed the 20-module PostgreSQL 17 replay evidence: [Production baseline identity contracts #117](https://github.com/black-jee/bringmyweb-backup/actions/runs/46707755064), source commit `347dc1e054aaf91d0e745f2252223c68f0bafff2`. Both the PostgreSQL 17 replay of all 20 modules and the isolated Auth profile/role-isolation contract passed.
- Confirmed full Manual Validation run #67 on current branch commit `b8fed09c4dc13ecc5f944c14cb4f55982f99ed13`: [run #67](https://github.com/black-jee/bringmyweb-backup/actions/runs/47031178725). All 17 job steps passed, including the disposable local Supabase migration replay, pgTAP, actual Storage API authorization/account-deletion recovery, PostgreSQL race tests, changed Edge Function type-check and production build. This workflow validates the historical migration/test stack and application build; it does not substitute for replaying the 20-module candidate against real local Supabase Auth/Storage.
- The clean Production project was independently rechecked read-only on 3 Dec 2026 through the connected Supabase account: project `gttcbcmwibafbvkebhhh`, `ACTIVE_HEALTHY`, PostgreSQL 17.12; 0 application relations/routines/triggers/policies, 0 Storage buckets/objects, 0 Auth users, no migration ledger, 0 Edge Functions, and no current Supabase advisor issues.
- Historical status at manifest creation: real local Supabase Auth/Storage integration, installer recovery, and a provider restore point were then outstanding. The owner subsequently directed continuing without a provider backup; no restorable backup is claimed. The exact package still requires separate approval, and the latest installer hardening requires a fresh disposable integration run.
- This recheck updates validation evidence only. It does not authorize Production SQL, Auth, Storage, Edge Function, secrets, scheduler, payment, or hosting changes. Exact package approval is still required before installation.


## Candidate-specific Supabase integration harness — prepared 3 Dec 2026

A manual-only, disposable integration workflow has now been added:

- Workflow: `.github/workflows/production-baseline-supabase-integration.yml`
- Test driver: `scripts/test-production-baseline-supabase.mjs`
- It creates a temporary Supabase work directory with an empty migration folder, starts only a disposable local Supabase stack, applies the exact 20 candidate modules, and exercises the real local Auth and Storage APIs.
- Assertions cover user-metadata role escalation resistance, Auth-triggered member profile provisioning, private bucket configuration, owner upload/read, cross-owner and anonymous denial, trusted service-role asset read, persisted asset deletion manifest after Auth cascade, and receipt-gated deletion completion.
- The workflow is `workflow_dispatch` only. It has no Production URL, access token, service secret, or remote Supabase command. It has not yet been run; its result must be inspected before this gate is marked passed.
- The harness intentionally does not install the Production baseline or modify Testing001/Production. It is an isolated test only.

## Superseding validation update — 3 Dec 2026

This section supersedes earlier statements in this manifest that the candidate-specific integration harness had not yet run or that the installer/recovery validation remained pending.

- Candidate-specific workflow `.github/workflows/production-baseline-supabase-integration.yml` passed on source commit `a9da95d3144ab998df9fb4c56253ad1760f1ec21`: [GitHub Actions run #3](https://github.com/black-jee/bringmyweb-backup/actions/runs/47038099838).
- The run deliberately interrupted installation after module 8, verified exactly eight committed module/ledger pairs, restarted, checksum-verified and skipped modules 1–8, then applied modules 9–20. The 20-module checksum-ledger pass marker was observed.
- The same disposable local Supabase run passed Auth profile provisioning and hostile user-metadata role-escalation resistance; private Storage bucket configuration; owner upload/read; cross-owner and anonymous denial; trusted service-role read; and account-deletion Storage cleanup/recovery.
- This validates the candidate installer and real local Supabase Auth/Storage integration on the cited commit. It does not install or verify Production and does not create a provider restore point.
- The SQL package remains frozen at tree commit `65f4b7e44304dbe1e89db58e1da48b5625f5d203`; all 20 file blob IDs and byte lengths were re-fetched and matched this manifest on the current candidate branch.
- Production restore point remains unconfirmed and none is claimed. The owner-directed no-backup path is documented in the final approval checkpoint and installer. Exact package approval and fresh disposable validation remain mandatory.
- No Production SQL/configuration changes, deployment, merge, or PR state change were made. PR #2 remains open, draft and unmerged.
