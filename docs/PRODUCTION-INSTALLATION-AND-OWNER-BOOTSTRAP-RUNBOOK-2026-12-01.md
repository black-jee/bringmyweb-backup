# Production installation and first-owner bootstrap runbook

Status: preparation only. This document does not authorize or perform a Production change.

## Target and safety boundary

- Dedicated Production Supabase project: `bringmyweb-production`
- Project ref: `gttcbcmwibafbvkebhhh`
- URL: `https://gttcbcmwibafbvkebhhh.supabase.co`
- Region: Mumbai (`ap-south-1`)
- Last read-only inspection: project healthy and empty; no application tables, views, functions, triggers, policies, Storage buckets/objects, Auth users, or migration ledger were present.
- Production has not been modified. Do not run `supabase db push`, apply SQL, create Auth users, create buckets, deploy Edge Functions, change secrets, configure payment, or deploy the website without a separate explicit approval for the reviewed installation plan.

## Validated clean baseline candidate

The current candidate contains 20 ordered SQL modules under `supabase/production-baseline/`:

1. `001_identity.sql`
2. `002_account_state.sql`
3. `003_site_studio_core.sql`
4. `004_active_package_releases.sql`
5. `005_owner_access_and_publication_rpcs.sql`
6. `006_immutable_versions_and_unpublish.sql`
7. `007_private_site_asset_storage.sql`
8. `008_public_asset_proxy_budgets.sql`
9. `009_billing_entitlement_records.sql`
10. `010_private_asset_release_settings.sql`
11. `011_public_site_asset_entitlement.sql`
12. `012_public_site_read_entitlement.sql`
13. `013_unified_forms_privacy.sql`
14. `014_public_customer_reviews.sql`
15. `015_customer_support.sql`
16. `016_owner_billing_notification_reads.sql`
17. `017_platform_owner_aal2_operations.sql`
18. `018_entitlement_lifecycle_operations.sql`
19. `019_account_deletion_operations.sql`
20. `020_public_submission_privacy_release.sql`

These are candidate SQL modules, not files in the Supabase migration ledger. They must not be mixed with the legacy `supabase/migrations/` history or pushed remotely by accident.

### Disposable validation evidence

- [Production baseline identity contracts #46704579744](https://github.com/black-jee/bringmyweb-backup/actions/runs/46704579744) passed on 1 Dec 2026.
- All 20 modules replayed on PostgreSQL 17.
- Auth profile provisioning and role-isolation tests passed.
- The account-deletion contract passed: per-user write barrier, private-asset manifest persistence, Auth/profile/project cascade, durable manifest survival, rejection without a receipt, rejection after manifest tampering, receipt-bound completion, and retry recovery.
- This validates a disposable PostgreSQL candidate only. It is not a Production installation or a full local Supabase/Auth/Storage API pass.

## Required pre-install gates

Before converting these modules into a Production-specific migration set:

- Finish the full manual local Supabase workflow on the final reviewed branch head. It must pass the 126-migration legacy replay, ledger parity, all pgTAP suites, real Storage API authorization/deletion recovery, multi-session PostgreSQL races, runtime checks and production build.
- Review the final local Supabase/Auth/Storage results; do not infer them from the PostgreSQL 17 baseline run.
- Reconcile the Testing001 migration identity divergence separately. Do not rewrite Testing001 history or infer migration identity from similar filenames.
- Confirm the canonical active package registry and seed only the approved active packages.
- Verify Production website domain and reconcile every Edge Function CORS allowlist before deployment.
- Confirm the Production owner identity and complete the one-time bootstrap below.
- Keep trial activation, Test Mode payments, Template-on-Demand, support operations, entitlement notifications and public billing enforcement disabled until their separate release criteria are satisfied.
- Keep public enquiries and customer reviews disabled until privacy snapshots and retention/deletion policies are implemented. Keep unified forms disabled until the bounded retention purge is invoked by a trusted, monitored scheduler. Database release switches and frontend flags both default off; do not enable them as part of baseline installation.
- Leave `VITE_SITE_PUBLIC_ENQUIRIES_ENABLED`, `VITE_SITE_PUBLIC_FORMS_ENABLED` and `VITE_SITE_PUBLIC_REVIEWS_ENABLED` unset/false. The public UI callbacks are withheld unless explicitly enabled, and the database independently rejects submissions while the release switches are off.
- Production Razorpay checkout/webhook/refund/reconciliation is not part of this 20-module candidate. Do not accept customer payments until merchant authority, legal/tax treatment, credentials, webhook verification, refunds, reconciliation and support procedures are reviewed and tested.
- No scheduler is installed for entitlement notifications/expiry. Keep automatic lifecycle actions disabled until a trusted service-role invoker and monitoring/retry policy are reviewed.
- Keep `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY=false` until the complete Production schema, security catalog, Storage configuration, Edge Function contracts and owner bootstrap are independently verified.

## Installation packaging requirement

Do not apply the 20 files as ad-hoc SQL in a browser session. Before approval, prepare a Production-only, versioned migration package with:

- immutable module ordering and checksums;
- a clean disposable Supabase replay using the exact packaged migrations;
- an inventory of every object created, every grant/policy and every Storage bucket;
- a tested recovery/rollback plan for a partially applied migration sequence;
- a final diff against the empty Production catalog.

The legacy migration directory must remain untouched by this packaging step. Do not mark remote migration history as repaired based on the clean baseline package.

## First-owner bootstrap (manual privileged operation only)

The unsafe preview-specific `bhavishya-owner-initial-setup` Edge Function must not be deployed unchanged. It contains preview-specific origin/identity assumptions.

After the approved Production schema is installed:

1. Create the intended first owner through the approved Auth signup/invitation process.
2. Verify the exact email address out-of-band and ensure Auth reports `email_confirmed_at` as non-null.
3. Retrieve the Auth user UUID from the Production Auth dashboard. Never infer or reuse a Testing001 UUID.
4. Confirm the corresponding `public.profiles` row exists and currently has `platform_role='member'`. If it is missing, stop and investigate profile provisioning; do not silently insert a replacement profile.
5. A project administrator may then execute the following template in the Production SQL Editor, replacing both placeholders with the verified values. This template is not to be executed until the user separately approves the owner identity.

```sql
begin;

lock table public.profiles in share row exclusive mode;

do $bootstrap$
declare
  v_user_id uuid := '<VERIFIED_PRODUCTION_AUTH_USER_UUID>';
  v_expected_email text := lower('<VERIFIED_OWNER_EMAIL>');
begin
  if exists (
    select 1 from public.profiles where platform_role = 'owner'
  ) then
    raise exception 'a Production platform owner already exists; stop and use the reviewed owner-management process';
  end if;

  if not exists (
    select 1
      from auth.users account
     where account.id = v_user_id
       and lower(account.email) = v_expected_email
       and account.email_confirmed_at is not null
  ) then
    raise exception 'verified Production Auth identity not found';
  end if;

  update public.profiles
     set platform_role = 'owner',
         updated_at = statement_timestamp()
   where id = v_user_id
     and platform_role = 'member';

  if not found then
    raise exception 'expected member profile was not updated; stop';
  end if;
end;
$bootstrap$;

commit;
```

After the transaction, verify exactly one intended owner exists, confirm the role was not set through user metadata, enroll the owner in MFA, and verify the operator APIs reject AAL1 and accept only AAL2.

Do not create additional owners through self-service signup or editable metadata. Additional owner assignments require a separate privileged review.

## Post-install release order

1. Verify schema/catalog, table ownership, RLS and FORCE RLS, default privileges, explicit grants, SECURITY DEFINER search paths, trigger inventory and foreign-key deletion behavior.
2. Verify the private bucket configuration and owner-scoped Storage policies. Confirm there is no unintended public bucket.
3. Verify account deletion with real Storage API deletes, Auth deletion, persisted-manifest resume and manifest-bound receipt.
4. Verify public website resolution, private asset proxy and CORS from the actual Production domain.
5. Bootstrap and MFA-enroll the first owner; test AAL2 operator actions.
6. Keep incomplete feature flags off. Only enable each release switch after its own end-to-end acceptance evidence.
7. Set `VITE_SITE_STUDIO_PRODUCTION_SCHEMA_READY=true` only after all prior checks pass. Then perform a controlled website deployment and smoke test.

## Explicitly excluded from this runbook

- No Production SQL or schema installation has been performed.
- No Production Auth user or owner has been created.
- No Production Storage bucket or object has been created or copied.
- No Edge Function, secret, payment configuration, scheduler, website deployment or release flag has been changed.
- PR #2 remains draft/open/unmerged.


## Public submission privacy gate — module 020

Module `020_public_submission_privacy_release.sql` is now part of the validated 20-module candidate.

- Public enquiries and customer reviews default off because their current data model does not yet provide a complete privacy snapshot and retention lifecycle.
- Unified form submissions default off until a trusted scheduled invoker is installed for the bounded expiry cleanup RPC.
- Form retention policies are restricted to `submitted_at`; `closed_at` and `last_interaction_at` are rejected until their lifecycle events exist.
- `purge_expired_site_form_submissions` is service-role-only, bounded to 1,000 rows per call, uses `FOR UPDATE SKIP LOCKED`, excludes pending retention anchors, and records a PII-free batch audit.
- The frontend independently withholds enquiry/form callbacks unless their Vite flags are explicitly true. The database remains the authoritative gate.
- No scheduler or release switch was enabled. These paths remain unavailable in Production until their separate privacy and operations gates pass.


### Latest 20-module validation evidence

- [Production baseline identity contracts #46707755064](https://github.com/black-jee/bringmyweb-backup/actions/runs/46707755064) passed all 20 modules and the privacy release/retention contract on commit `347dc1e054aaf91d0e745f2252223c68f0bafff2`.
- [Site asset security contracts #46706657853](https://github.com/black-jee/bringmyweb-backup/actions/runs/46706657853) passed the public enquiry/form frontend callback gates.
- This does not replace the pending full local Supabase/Auth/Storage integration workflow.


## Verified Production domain and account-deletion CORS — 1 Dec 2026

The linked Vercel project reports `https://bringmyweb-backup.vercel.app` as a verified Production domain. The shared Site Studio/publishing CORS allowlist already included it. The account-deletion Edge Function had a separate stale list; it now uses the same shared `isAllowedSitePublishingOrigin` / `getSitePublishingCorsHeaders` helper, removing that mismatch and avoiding a second independently maintained allowlist.

Focused validation [#46708483589](https://github.com/black-jee/bringmyweb-backup/actions/runs/46708483589) passed on commit `79e89ca166f0e9c03816e326460418629947e47d`, including the static account-deletion CORS contract and existing shared-origin tests.

The Edge Function has not been deployed. After a separately approved deployment, still perform OPTIONS and authenticated POST smoke tests from the verified Production domain.


### Scheduled form-retention worker source

The repository now includes `supabase/functions/site-form-retention-cleanup/index.ts`. It is server-to-server only, rejects browser Origin headers, requires a dedicated high-entropy `SITE_FORM_RETENTION_CLEANUP_TOKEN`, compares the token in constant time, uses the service-role client, and calls only the bounded 500-row purge RPC. It returns aggregate counts only and does not expose submission data.

- The function is configured with `verify_jwt = false` because it authenticates with its dedicated secret; do not remove that secret check.
- The secret has not been created or configured in Supabase.
- The function has not been deployed.
- No Cron/HTTP schedule has been installed.
- Keep `forms_enabled=false` and `VITE_SITE_PUBLIC_FORMS_ENABLED` unset/false until the worker is deployed, a trusted schedule is configured at the approved retention cadence, and a real scheduled invocation is observed and audited.
- The final manual validation workflow now type-checks both `delete-account` and `site-form-retention-cleanup` with Deno before the production build.


### Customer support UI release gate

The clean Production database creates customer support RPCs with `private.site_customer_support_settings.enabled=false`. The owner dashboard must not call these RPCs or present the support inbox while the database setting is false. The frontend additionally requires `VITE_SITE_CUSTOMER_SUPPORT_ENABLED=true`; leave it unset/false until the support privacy, operator, and end-to-end acceptance review is complete. Enabling the frontend flag alone is not sufficient; the database setting remains authoritative.


## Full-validation failure diagnosis — 2 Dec 2026

The latest inspected full manual run before the current branch correction was run #46726512732 on old commit `95eda592d3d3cdbbd2641bf0bdd6b8f431263b99`. Migration replay and ledger parity both passed (126/126). pgTAP then failed because `supabase/tests/site_studio_account_deletion_storage_recovery.test.sql` directly deleted rows from `storage.objects`; Supabase Storage's `storage.protect_delete()` trigger rejected that operation. The remaining validation steps were skipped as a consequence.

The correction is present in the frozen SQL-tree commit `65f4b7e44304dbe1e89db58e1da48b5625f5d203`: the SQL test no longer directly deletes from `storage.objects`; it models the trusted cleanup receipt, while `scripts/test-storage-api-security.mjs` performs the actual object removal through the Storage HTTP API and verifies persisted state. This is a source-level correction only until the full manual workflow passes on the final branch head. Do not rerun the obsolete failed run; dispatch the corrected workflow once on the final reviewed head.


A source-contract regression test was added at `tests/site-studio/storage-deletion-uses-api.test.js` (commit `ed25a7489ae2fc1b7fb9dc1e90c03608c8bc1a31`). It asserts that the pgTAP recovery fixture never issues direct SQL deletes against Storage tables and that the real integration test uses the Storage HTTP DELETE endpoint and verifies the persisted result. The test is included by the existing `tests/site-studio/*.test.js` suite, which runs in the `npm run build` prebuild gate. Its source patterns were inspected against the current files; runtime execution remains pending in the corrected full workflow.


## Recheck — 3 Dec 2026

- The current branch's 20 candidate SQL files still match the immutable Git blob IDs recorded in `PRODUCTION-BASELINE-MANIFEST-2026-12-02.md`.
- Production baseline run #117 passed both jobs on candidate SQL tree commit `347dc1e054aaf91d0e745f2252223c68f0bafff2`: all 20 modules replayed on PostgreSQL 17 and the isolated Auth profile/role-isolation contract passed.
- Full Manual Validation run #67 passed on current branch commit `b8fed09c4dc13ecc5f944c14cb4f55982f99ed13`. It passed the local Supabase legacy-stack tests, actual Storage API authorization/deletion recovery, concurrency checks, Edge Function type-check and production build. It does not replace candidate-specific local Supabase Auth/Storage integration.
- The dedicated Production project was rechecked read-only on 3 Dec: healthy PostgreSQL 17.12, empty application catalog, no migration ledger, no Auth users, no Storage buckets/objects, no Edge Functions and no advisor issues.
- The candidate-specific local Supabase Auth/Storage integration, versioned Production installer, tested partial-install recovery, and provider-supported restore point are still required. No Production operation has been performed; exact SQL approval remains a separate gate.


## Candidate-specific local Supabase integration harness — 3 Dec 2026

Prepared, but not yet executed:

- `.github/workflows/production-baseline-supabase-integration.yml` is a manual-only workflow.
- `scripts/test-production-baseline-supabase.mjs` starts from a clean local Supabase stack (empty migrations directory), applies the exact 20 candidate modules, then tests Auth profile role isolation, private Storage owner isolation and service-role reads, plus the persisted account-deletion Storage manifest and receipt flow through the real local Auth/Storage APIs.
- Run this focused workflow once and inspect the actual job log. It is separate from the full legacy Manual Validation workflow and should not require another full validation run.
- Until it passes, the 20-module candidate has PostgreSQL 17 replay evidence but not a verified real local Supabase Auth/Storage integration result.

## Versioned installer implementation — validation pending

A guarded installer candidate is now present at `scripts/install-production-baseline.mjs`.

- It verifies all 20 source files against the manifest's Git blob IDs and byte lengths, and computes SHA-256 digests for the installation ledger.
- It refuses to run in local-test mode against a non-local database host.
- Production mode is pinned to project ref `gttcbcmwibafbvkebhhh` and requires explicit CLI confirmation, either a provider backup reference OR both explicit no-backup risk acknowledgements, a fresh empty-catalog confirmation, and an exact-package approval environment gate.
- Before the first module, it checks that the application catalog, Auth users and Storage buckets/objects are empty.
- Each module's outer transaction wrapper is validated and moved under a single transaction with its matching checksum-ledger row. A failure rolls back both the module and its ledger record.
- The installer records an ordered, contiguous ledger and refuses mismatched checksums or module identities. It uses a transaction advisory lock and rechecks the ledger after acquiring the lock to prevent concurrent installers from applying the same module twice.
- The candidate-specific local Supabase integration driver now deliberately interrupts after module 8, verifies that exactly eight module/ledger pairs committed, restarts the installer, and expects it to verify/skip modules 1–8 and finish modules 9–20 before continuing the Auth/Storage API tests.

**Important:** this implementation has been committed to the candidate branch but the updated workflow has not yet run. The partial-failure/restart behavior is therefore a test plan, not a passed result. Do not use the installer against Production until the updated disposable workflow passes and the exact Production SQL/operational package is separately approved. A fresh Production read-only snapshot remains mandatory. The owner has directed proceeding without a provider backup; no restore point is claimed. The explicit no-backup installer path is documented in the 3 Dec approval checkpoint.

## Candidate-specific installer validation — 3 Dec 2026

The updated manual workflow completed successfully on candidate source commit `a9da95d3144ab998df9fb4c56253ad1760f1ec21`:

- GitHub Actions run [#3](https://github.com/black-jee/bringmyweb-backup/actions/runs/47038099838) completed with conclusion `success`; all nine job steps completed successfully, including Node syntax checks for the installer and integration driver.
- The integration driver deliberately injected an interruption after module 8, asserted that exactly eight module/ledger rows had committed, then restarted the installer. The test passed; the restart log shows modules 1–8 checksum-verified and skipped, then modules 9–20 applied, followed by the 20-module checksum-ledger PASS marker.
- The same disposable local Supabase run passed Auth profile provisioning with hostile user-editable role metadata, private Storage bucket configuration, owner upload/read, cross-owner and anonymous denial, trusted service-role read, and manifest-driven account-deletion Storage cleanup/recovery.
- This is disposable local Supabase validation only. It does not install or verify the dedicated Production project, create a provider restore point, or approve the SQL package for Production.

**Production gate remains closed:** a fresh read-only Production check could not be performed in this session because the connected Supabase account returned a permission-denied response. The last recorded 3 Dec read-only snapshot remains historical evidence, not a fresh confirmation. No provider-supported restorable backup/PITR point has been confirmed or created. The Supabase connector exposes no backup-creation action in its available tool set. Record the owner-directed no-backup choice, obtain a fresh Production read-only snapshot immediately before any install, and present the exact package and operational plan for separate approval. Do not run the installer against Production yet.

PR #2 remains OPEN, DRAFT, and UNMERGED. No Production SQL, Auth, Storage, Edge Function, secret, scheduler, payment, or hosting changes were made.

## Fresh Production recheck — 3 Dec 2026

Read-only access is restored through the separate Supabase account link that lists both Testing001 and `bringmyweb-production`. The Primary link itself still returns permission denied; this did not block read-only access through the other authorized link. The Production project was confirmed `ACTIVE_HEALTHY` on PostgreSQL 17.12.0.002 in Mumbai. The `public` and `private` schemas contain no application tables; an explicit read-only query returned zero application relations, routines, triggers, policies, Auth users, Storage buckets and objects, with no application migration ledger. Migration and Edge Function lists are empty, and all three Supabase issue-check groups completed with zero findings. No writes were performed; Testing001 was not modified.

The successful candidate-specific installer/recovery test is documented above and in the updated pre-install snapshot. A provider-supported restorable backup/PITR point is still not created or confirmed; no backup creation/inspection operation is exposed by the connected Supabase tools. Follow the owner-directed no-backup acknowledgement path documented in the 3 Dec approval checkpoint. No restore point is claimed. The exact frozen 20-module package and its installation/verification plan still require separate explicit approval. The clean catalog check is not a backup and does not authorize installation.


## Additional installer preflight guards — 3 Dec 2026

The controlled installer now also rejects any pre-existing enum/range/domain types in `public` or `private`, and rejects a pre-existing `private` schema when the installer ledger is absent. The disposable integration driver now tests both conditions using temporary sentinel objects and confirms rejection occurs before the ledger is created. These are source changes pending a fresh disposable integration run; the previous successful run does not cover them. The frozen 20 SQL modules are unchanged.


## Updated candidate-specific installer integration evidence — 3 Dec 2026

The latest dedicated disposable integration workflow supersedes the earlier “preflight guards pending” status above.

- Run [#4](https://github.com/black-jee/bringmyweb-backup/actions/runs/47041908167) passed on commit `fce34b39332442bc657671787d6c39a387561033`.
- Its job log verifies the independent enum and array-domain preflight rejection cases, rejection of an unexpected `private` schema without an installer ledger, interruption after module 8, checksum-verified restart/skip of modules 1–8, successful application of modules 9–20, and the final 20-module checksum-ledger pass.
- Real local Supabase Auth/Storage checks also passed: hostile editable role metadata did not escalate roles; private bucket configuration was verified; owner upload/read succeeded; cross-owner and anonymous access were denied; trusted service-role read worked; and account-deletion Storage cleanup/recovery passed.
- The environment was disposable local Supabase. This result does not establish Production installation, Production catalog parity, provider backup/restore capability, or authorization to write Production.
- The immutable candidate SQL tree remains commit `65f4b7e44304dbe1e89db58e1da48b5625f5d203`. Installer/test hardening did not change the 20 SQL modules.
- No Production or Testing001 writes were made. No Auth user, Storage bucket, Edge Function, secret, scheduler, payment configuration, frontend flag, or hosting deployment was changed.
- Immediately before any Production installation, perform the fresh read-only Production snapshot, confirm exact project ref `gttcbcmwibafbvkebhhh`, and obtain the exact 20-module SQL approval specified in the 3 Dec approval checkpoint. The owner's no-backup instruction is recorded, but no restore point is claimed and generic “continue” is not SQL package approval.

## Actual Production installation record — 3 Dec 2026

The 20-module frozen baseline was applied to `gttcbcmwibafbvkebhhh` using the connected Supabase migration API after the owner directed the work to proceed. This is a controlled alternative execution path; it was not a run of `scripts/install-production-baseline.mjs`, because the connected tools did not provide a way to launch that repository script with a direct PostgreSQL connection.

- Exact source commit: `65f4b7e44304dbe1e89db58e1da48b5625f5d203`; each of the 20 files was checked against the manifest blob SHA-1 and byte length.
- Modules 001–020 applied in order. Each migration used an advisory transaction lock and prior-ledger count guard, with Git blob SHA-1 and SHA-256 recorded in `private.production_baseline_installations`.
- Module 003's DDL migration completed, but its wrapper's trailing SQL comment swallowed the ledger insert. This was detected immediately; a separate `production_baseline_003_ledger_recovery` migration inserted the exact verified row before module 004 was applied. Final ledger verification shows 20 ordered module rows and no gaps.
- Supabase migration history contains 21 records: the 20 modules plus the one module-003 ledger-recovery record.
- Post-install checks: 26/26 application tables have RLS enabled and forced; 20 policies; 11 triggers; 72 routines; 53 SECURITY DEFINER routines with pinned empty search paths; no custom types.
- Private Storage bucket configuration verified: private, 3 MiB, JPEG/PNG/WebP/AVIF. No objects or Auth users exist.
- All public asset, Preview, public submission, and customer support release switches remain OFF. Billing/project/user/submission/review/support/notification data counts are zero.
- Health advisor findings: zero. Security advisor INFO/WARN and performance advisor INFO findings are recorded in the 3 Dec approval checkpoint and remain visible; do not treat them as zero.
- No provider backup/restore point exists or is claimed. Testing001 was not modified. No Edge Functions, secrets, payments, scheduler, owner bootstrap, frontend flag, hosting deployment, or merge was performed.

The SQL schema installation is complete. Do not treat this as launch approval: finish the separate owner bootstrap, operational configuration, application connection and end-to-end verification gates before enabling customer-facing functionality.
