> **Historical audit snapshot (13 November 2026).** This report was prepared before the Option B database cutover and refers to the former Production project (`zkzgkovwktljfuuuhivk`) unless otherwise stated. That project is now retained as an untouched backup. Treat these findings as historical evidence about that backup, not as current Testing001 status; refresh the audit before acting on either database.

# Production readiness re-check — 13 November 2026

## Executive status

Production is online on Vercel and its Production environment variables are scoped to the Production Supabase project. It is **not yet a complete Site Studio production release**. The Production database is healthy but still has only its existing 37 migrations; none of the nine approved Site Studio migrations has been applied. The Production Site Studio schema guard must remain closed until the exact migrations are applied and verified.

No Production database, Auth configuration, Storage policy, user data, deployment alias, or environment variable was changed during this re-check.

## Canonical resources

- GitHub repository: `bhavishyacodz/Company-001`
- Active implementation branch: `work/template-factory-foundation-20261111`
- Scoped migration release branch: `release/site-studio-schema-20261113`
- Vercel project: `company-001` (`prj_v8tU2wWrkMe2wikJMz2VDdqAcseD`)
- Production domain: https://company-001.vercel.app
- Production Supabase: `zkzgkovwktljfuuuhivk`
- Testing001 Supabase: `vctyqqzedytovfsayqae`

## Verified Vercel state

### Production

- Latest listed Production deployment: `dpl_8NrvQxwzfHmkJMdp5z7NzEHGHpRq`
- State: READY; target: Production
- Source branch: `work/template-factory-foundation-20261111`
- Source commit: `ed91afd0f3092fada7921f9ccf0a5081697ecc76`
- Vercel environment metadata previously verified: `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` target Production and comments identify Production project `zkzgkovwktljfuuuhivk`. Secret values were not decrypted or exposed.
- This Production deployment is not the latest tested Preview build. It is also built from the work branch, not `main`.
- A browser fetch through the available web inspection service did not return a usable response for the production root or `/studio`; this is a tooling/crawler limitation, not proof that the app itself is down. Verify with a real browser/device session.

### Latest Preview

- Deployment: `dpl_64Cz5xKTzMWqWBM3f9vQWWLyh2AV`
- State: READY; Preview target
- URL: https://company-001-j6hiqan7t-bhavishyacodzs-projects.vercel.app
- Studio route: https://company-001-j6hiqan7t-bhavishyacodzs-projects.vercel.app/studio
- Commit: `baee56f61f717b53f374bcd883cb1421eebc6006`
- Build logs show `npm run test:release && npm run test:site-studio`, Site Studio tests 341 passed / 0 failed, 0 cancelled / 0 skipped, Vite transformed 1,692 modules and built successfully in 3.69 seconds.
- Preview environment remains scoped to Testing001. This Preview has not been promoted to Production.

Do not promote the Preview until Production schema and runtime acceptance checks are complete. A Preview promotion would not be a substitute for the approved database migration process.

## Production Supabase state

- Project `zkzgkovwktljfuuuhivk`: ACTIVE_HEALTHY, PostgreSQL 17.11.
- Production migration ledger currently has 37 versions. All nine approved Site Studio versions are absent.
- Read-only query against `information_schema.tables` for names containing site/template/enquiry in `public`, `private`, and `storage` returned no matching tables. Site Studio database objects are not installed in Production.
- Testing001 contains all nine approved Site Studio migrations.
- Six Production Edge Functions are ACTIVE:
  - `register-esports` v11, verify_jwt=false
  - `view-payment-evidence` v8, verify_jwt=true
  - `request-consultation` v9, verify_jwt=false
  - `delete-account` v6, verify_jwt=true
  - `manage-user-accounts` v6, verify_jwt=true
  - `delete-payment-evidence` v2, verify_jwt=true
- ACTIVE status confirms deployment presence only; it is not a substitute for HTTP OPTIONS/POST smoke tests.

## Exactly nine approved migrations

Apply only these nine exact versions, in ascending order, from the scoped release branch:

1. `20261111014424_site_studio_independent_foundation`
2. `20261111014506_site_studio_publication_access_hardening`
3. `20261111014907_site_studio_revoke_implicit_anon_table_grants`
4. `20261111015013_site_studio_rpc_write_boundary`
5. `20261111021320_fix_site_publish_project_id_ambiguity`
6. `20261111022156_site_studio_public_enquiry_submission`
7. `20261111022807_site_studio_public_asset_storage`
8. `20261111023128_fix_site_studio_asset_storage_policy_scope`
9. `20261111053754_register_solstice_roastery_template_release`

Release branch head: `b67bbd9e66ed7706e3008a8c4c35e9fd910b91f4`.

The release branch contains exactly 46 migration files: the 37 Production versions plus these nine approved versions. The nine SQL files were compared byte-for-byte against Testing001's recorded applied statements. The two excluded migrations are not in this release branch:

- `20261112100000_index_finance_and_storage_foreign_keys`
- `20261112150000_require_active_owner_for_review_rpcs`

Do not apply either excluded migration. Do not run migration commands from the active work branch because it contains these excluded files.

## Migration execution blocker

The available Supabase MCP `apply_migration` operation generates a new migration version and cannot preserve the exact approved local timestamps. Do not use it as a substitute. Do not manually insert or alter `supabase_migrations.schema_migrations` rows. No supported authenticated Supabase CLI route or local CLI/Postgres/Docker tool was available in the prior execution environment.

Required next sequence when a supported authenticated CLI environment is available:

1. Use the scoped release branch and authenticate Supabase CLI without sharing credentials in chat.
2. Run `supabase migration list --remote=zkzgkovwktljfuuuhivk`; confirm all 37 existing Production versions match.
3. Run `supabase db push --dry-run --remote=zkzgkovwktljfuuuhivk`; confirm the plan contains exactly the nine approved versions and no others.
4. Stop if any other version appears.
5. Apply using version-preserving Supabase CLI migration push, in ascending order.
6. Re-read migration history and verify all expected Site Studio tables, RLS, policies, RPC signatures/privileges, and Storage bucket/policies.
7. Run pgTAP and real two-owner isolation / anonymous-public-read / Storage API tests where supported.
8. Only after those checks pass, change the Site Studio production schema-ready gate from false to true in a separately reviewed code change and build a fresh Vercel Production deployment using Production environment variables.
9. Verify production login, create draft, save/reload, publish, public site rendering, enquiry submission, asset upload and Android browser behavior. Keep rollback path documented.

Never use `db reset`, `migration down`, or `migration repair` to force this release.

## Current Production advisor findings

Fresh read-only advisor checks on 13 November:

### Security

- 1 INFO: RLS enabled/no policy on `private.account_deletion_jobs`. This is a private service-managed table; do not add client policies just to silence the notice.
- 4 WARN: authenticated-executable SECURITY DEFINER RPCs:
  - `provision_organizer_template_draft`
  - `review_event_publication`
  - `review_organizer_application`
  - `review_registration_payment`
- Read-only inspection confirmed all four use an empty search_path and deny anon execution. Their bodies include session identity/role/ownership checks. The provisioning function is an authenticated organiser path; the review functions are owner/organiser privileged workflows. Do not revoke authenticated execution or change SECURITY DEFINER blindly; that can break legitimate application flows. Add explicit behavioral authorization tests and decide each function's minimal role grants after verifying callers.
- 1 WARN: leaked-password protection is disabled. No Auth configuration mutation was made. Enable through the Supabase Auth dashboard after checking the account's login and password-change UX; then verify.
- No security advisor findings were auto-fixed.

### Performance

- 3 INFO unindexed foreign keys:
  - `platform_finance_entries.organizer_id`
  - `platform_finance_entries.recorded_by`
  - `platform_storage_settings.updated_by`
- 5 unused-index observations. Do not drop indexes based only on the current unused counters; usage may be low or recent.
- The proposed FK-index migration is one of the explicitly excluded migrations and remains unapplied. Review and validate it separately; it is not part of the nine-migration approval.

### Health

- No health advisor lints returned.

## Runtime and behavioral QA limits

- Vercel runtime error aggregation failed at the API layer during this check.
- A Production runtime-log query for the last 30 minutes returned no matching error/fatal records. A broader 24-hour query was rejected because the Hobby plan does not retain that window. Do not interpret this as proof of no production errors.
- Real Edge Function HTTP OPTIONS/POST smoke tests, real authenticated owner-vs-non-owner authorization tests, and real Storage API tests remain outstanding.
- `supabase/tests/site_studio_security.test.sql` has been authored but pgTAP has not been executed. Catalog inspection is not a pgTAP pass.

## Work completed in this re-check

- Re-read Production migration history, Supabase project health, Production security/performance/health advisors, Production table inventory, and Edge Function deployment versions.
- Rechecked Production and Preview Vercel deployment records and the latest Preview build logs.
- Inspected the four flagged SECURITY DEFINER function definitions and effective anon/authenticated EXECUTE privileges without changing them.
- Confirmed Production has no Site Studio-named tables in the inspected schemas.
- No Production mutation, deployment promotion, environment-variable change, data modification, Auth change, Storage change, or migration occurred.

## Immediate next actions for the next chat

1. Read this file, `docs/PRODUCTION-SUPABASE-AUDIT.md`, `docs/PROJECT-CONTINUITY/START-HERE.md`, `DOCUMENTATION.md`, and the Site Studio deployment release contract before acting.
2. Reconfirm the current heads of `main`, `work/template-factory-foundation-20261111`, and `release/site-studio-schema-20261113`; do not assume these SHAs are still current.
3. Find a supported version-preserving authenticated Supabase CLI route. Do not ask the user to paste credentials into chat.
4. Complete the nine-migration dry-run and, if it lists exactly those nine versions, proceed with the user's prior explicit approval.
5. Run post-migration verification and behavioral tests. Do not enable the production schema-ready guard until these pass.
6. Build and test a fresh Vercel Production deployment from the reviewed release commit with Production env vars, then verify production routes and the full user journey.
7. Resolve the outstanding advisor findings only with reviewed, behavior-preserving changes; preserve existing data and avoid the two excluded migrations.


## Additional Supabase log check — 13 November 2026

A read-only aggregate over the Production Supabase unified logs for the preceding 24 hours returned entries across Auth, Edge, Functions, Postgres, PostgREST, Storage, Realtime, pooler and proxy sources. A basic case-insensitive message scan found zero entries containing the words "error" or "exception" in each source. This is only a coarse text scan, not a structured severity/error-rate audit and not proof that no request failures occurred. No log payloads containing user data were copied into this report.


## Git branch / release integration warning

A GitHub compare during this re-check reported the active work branch as **1,976 commits ahead and 3 commits behind** `main` (main base commit `71361a57d2f37774b26765eb64400266200e13a6`). This is a highly divergent history; do not merge, rebase, squash wholesale, or promote the entire branch without a file-level release plan and explicit review. The latest Production deployment is currently sourced from the work branch, while the latest verified Preview is a newer commit on that same branch. Keep Production deployment and database migration decisions separate.

User's hosting instruction remains Vercel only. Do not introduce Cloudflare, GitHub Actions, or CircleCI into the release path. No CI pipeline or deployment setting was changed.


## Production database deep audit — 13 November 2026

The latest read-only deep audit is documented in [Production Database Deep Audit](2026-11-13-PRODUCTION-DATABASE-DEEP-AUDIT.md). It confirms 13/13 inspected tables have RLS and seven data-integrity checks returned zero issues. It traces automatic organiser activation to the later recorded migration `20261028045634_instant_organizer_workspace`, verifies the four SECURITY DEFINER RPCs have empty search_path and deny anon execution, and flags anonymous column-level exposure for a separate reviewed grant migration. Three FK indexes and leaked-password protection remain separate plan/approval blockers. No Production mutation occurred.

## Edge Function source parity — 13 November 2026

Latest report: [Production Edge Function Source-Parity Audit](2026-11-13-PRODUCTION-EDGE-FUNCTION-PARITY-AUDIT.md). The deployed six-function set is ACTIVE at expected versions but does not match current repository source. Confirmed differences include missing explicit Origin rejection in deployed `register-esports` and missing actor-active guard in deployed `manage-user-accounts`. Legacy Pages/Workers origins remain in four deployed functions. No redeployment or Production mutation occurred.

## Anonymous API security proposal — 13 November 2026

See [Anonymous Public API Security Review](2026-11-13-ANONYMOUS-PUBLIC-API-REVIEW.md). A separate branch proposes column-level anonymous grants and an approved-organiser condition for public event rows. It is intentionally separate from the nine approved Site Studio migrations. No Production change; isolated API/browser validation remains required.

## Vercel Production recheck — 13 November 2026

- Production deployment: `dpl_8NrvQxwzfHmkJMdp5z7NzEHGHpRq` — READY.
- Alias: `https://company-001.vercel.app` — verified domain.
- Commit: `ed91afd0f3092fada7921f9ccf0a5081697ecc76` on `work/template-factory-foundation-20261111`.
- Environment metadata confirms Production `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` point to Production Supabase `zkzgkovwktljfuuuhivk`; Preview vars for the active work branch point to Testing001. Values were not decrypted.
- HTTP/browser verification of `/` and `/studio` was not completed; the web fetch did not retrieve the app. Treat both routes as unverified.
- Vercel Hobby runtime-log retention rejected a 24-hour query; a 30-minute warning/error grouping returned no rows. This is limited evidence, not a full monitoring pass.

Production is deployed, but database migrations, Edge Function parity remediation, route smoke tests and security fixes remain incomplete.

## Site Studio suspension review — 13 November 2026

Testing001 confirms a pending-release gap: private Site Studio owner policies, four SECURITY DEFINER write functions, and asset upload/delete policies do not enforce the existing active-account helper. A separate security-branch migration proposes the correction. It remains unmerged and untested; do not apply the nine Site Studio migrations to Production without resolving this separate security gate or explicitly accepting the risk. See [Site Studio Suspension Boundary Review](2026-11-13-SITE-STUDIO-SUSPENSION-REVIEW.md).

## Fresh migration-set reconciliation

Verified exact version sets: Production = 37 migrations (latest `20261104150000`); Testing001 = 53 migrations; all nine approved Site Studio migration versions are present in Testing001 and pending in Production. The release branch has 46 migration files and excludes both disallowed versions. A separate security branch adds two draft security migrations only; neither has been applied to Production. The nine-migration authenticated CLI dry-run/apply remains blocked by the missing authenticated CLI execution context.
