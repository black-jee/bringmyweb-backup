# Site Studio active-account write protection

Date: 13 November 2026

## Purpose

The existing account-suspension contract is implemented by `private.is_active_account()`. It returns false when the authenticated user is missing, has a future `auth.users.banned_until` value, or has trusted `raw_app_meta_data.account_suspended = true`.

The original nine Site Studio migrations created owner-scoped access, but the 12 owner RLS policies, four private SECURITY DEFINER write routines, and two asset mutation policies did not all call that predicate. This follow-up closes that gap without editing or renumbering the nine approved foundation migrations.

## Change

Migration: `20261113100000_site_studio_active_account_write_guards.sql`

- Adds an active-account check to all 12 owner RLS policies across projects, drafts, versions, publications, and enquiries.
- Adds an active-account check to `private.create_site_draft_internal`.
- Adds an active-account check to `private.save_site_draft_internal`.
- Adds an active-account check to `private.publish_site_version_internal`.
- Adds an active-account check to `private.unpublish_site_internal`.
- Adds the same predicate to the Site Studio asset upload policy.
- Adds the same predicate to the Site Studio asset delete policy.
- Preserves the existing owner identity checks, revision checks, immutable version flow, bucket settings, and function grants.
- Does not change public published-site reads or anonymous enquiry submission; those are public visitor flows, not owner write actions.

The guard uses the existing helper only. It does not add account columns, change Auth metadata, modify users, or change legacy organizer policies.

## Test coverage

The existing `supabase/tests/site_studio_security.test.sql` gains catalog assertions that:
- all four internal write routines include the active-account predicate;
- upload and delete policies include both active-account and owner checks;
- authenticated can execute the helper and anon cannot.

These are static/catalog assertions. They do not replace runtime impersonation tests proving a suspended account is denied while an active account succeeds.

## Deployment boundary

- This migration is separate from the nine approved Site Studio migrations.
- It must be applied only after the nine foundation migrations because it replaces their private routines and policies.
- Do not apply this migration to Production until the complete ten-migration dry-run, SQL review, isolated pgTAP run, and application compatibility checks pass.
- No Production or Testing001 schema, data, Auth users, Storage objects, Edge Functions, or Vercel deployment were changed while authoring this branch.
- Do not use `--include-all` for a production push. Review the exact pending migration list first.

## Verification still required

1. Run the Site Studio pgTAP suite against a disposable local/isolated PostgreSQL 17 environment.
2. Add or execute runtime tests with an active user and a suspended/banned user for create, save, publish, unpublish, upload, and delete.
3. Confirm public published-site read and public enquiry submission remain available to anonymous visitors.
4. Run repository release checks, Site Studio Node tests, and Vite build.
5. Review the migration diff and dry-run before any Production operation.


## Preview build checkpoint — 13 November 2026

- Vercel Preview deployment: `dpl_HHB7Dkg8skAK1sYCnBzeTcSriGDX`
- Preview URL: https://company-001-g7a5qdw02-bhavishyacodzs-projects.vercel.app
- State: READY; preview only; no Production alias.
- Exact commit: `4253a3e89fc0f677bf6684873fbd172d0d5ff0c0`.
- Release checks: 78 release invariants passed.
- Site Studio Node tests: 341 passed, 0 failed.
- Vite build: successful; 1,692 modules transformed.
- HTTP smoke check: `/` and `/studio` both returned HTTP 200.
- One earlier Preview attempt failed because the release-check script unconditionally required two deliberately excluded migration files. The check now skips those migration-specific assertions only when the files are absent from this release branch; it does not add either migration.
- Remaining: execute pgTAP and active-vs-suspended runtime tests in an isolated PostgreSQL/Supabase environment, inspect the actual interactive UI, then rerun the CLI dry-run on this branch. No migration has been applied.


## Account-deletion concurrency hardening — 13 November 2026

- Review identified a race in which an authenticated Site Studio upload/write could pass the active-account check immediately before account deletion prepared its Storage manifest, then commit after the manifest was collected. The existing deletion RPCs already serialize retries with a per-user transaction advisory lock, but the authenticated write path did not acquire that lock.
- Updated `20261113100000_site_studio_active_account_write_guards.sql` to add `private.is_active_account_for_write()`, a SECURITY DEFINER, VOLATILE helper with an empty `search_path`. It takes the same per-user `pg_advisory_xact_lock(hashtextextended(user_id, 0))` used by account-deletion preparation, then checks the existing active-account predicate.
- Routed the four Site Studio internal write routines, owner INSERT/UPDATE RLS policies, and Site Studio Storage upload policy through the serialized helper. Read policies and Storage deletion remain on the ordinary active-account check to avoid unnecessary write-lock acquisition.
- Added pgTAP catalog assertions for volatility, SECURITY DEFINER, empty `search_path`, lock acquisition, and shared lock mechanism; extended the release-invariant script to require this contract. Also corrected a Deno test expectation so it matches the helper's actual deletion-job cleanup error.
- Source-level checks in the review confirmed the helper appears in the four internal write routines and upload policy, the lock assertions are present, and the Deno expectation matches. These are static checks only: Node release scripts, Deno, pgTAP, migration replay, and concurrent-session tests have NOT been executed.
- New code commits: `81a310fb743fba4b2ce9825091f3c227f3d278b3` (serialized write guard), `afbc60304bcf89c301035642846ef87c93c4aef8` (pgTAP coverage), `d8cd038415e49fd72b53311bf58798bd9c5a0500` (release invariant), plus the earlier Deno assertion correction `d45f922ca3f5d3857a1c5d0bcec1404989e408b9`.
- This hardening remains unverified in a live database. Before Production, specifically test two concurrent transactions: an upload that acquires the lock first must complete before deletion collects paths; deletion that acquires it first must cause the upload to wait and then fail the active-account check. PR #287 remains Draft. No Production changes or paid resources were used.


## Follow-up correction — 13 November 2026

A final diff review found that the generated-slug migration replaced `private.create_site_draft_internal()` after the serialized account-write guard had been introduced, but called the older non-locking `private.is_active_account()` predicate. This would have reopened the account-deletion race specifically for site creation. The migration now calls `private.is_active_account_for_write()` so creation retains the same per-user advisory transaction lock as save/publish/unpublish and Storage uploads. The generated-slug regression test now asserts this exact helper, and the release-invariant script requires it. Commits: `7367feec8ac0c7e6c49977d02d731d739e52f162`, `41cb3d0690f33e561d9fa92a4d89af415740a690`, `f0cc952eac120ed20e4f7e9cf7654491b4204511`, `afce1fb5f7efc197865776e2a42b983a093a0872`. This correction is source-level only; no Node/Deno/pgTAP execution, SQL replay, or two-session concurrency test has been run. PR #287 remains Draft; Production is unchanged.


## Follow-up correction — retry after Auth removal — 13 November 2026

Review found a retry dead-end: if Auth deletion succeeded but `complete_account_deletion_storage` failed, the next attempt called `prepare_account_deletion`, which rejects a missing Auth user before returning the still-persisted deletion job. Added service-role-only `public.resume_account_deletion_storage(uuid)`, which is callable only after the Auth identity is absent and returns the original persisted payment-evidence and Site Studio asset manifests. The Edge Function now resumes from those exact manifests, repeats idempotent Storage removal, confirms the Auth identity is absent, and retries final job cleanup. Added Deno regression tests for this retry path and malformed manifests, plus a release invariant. New migration `20261113160000_resume_account_deletion_after_auth_removal.sql` is the sixteenth expected migration newer than Production's last recorded version; a fresh remote dry-run is still required. Source review only; no Deno/pgTAP/Node execution or SQL replay. Production remains unchanged.


## Follow-up correction — recover deletion manifests after Auth removal — 13 November 2026

A further retry-path review found that when Auth deletion succeeds but the final `complete_account_deletion_storage` RPC fails, the next retry cannot use `prepare_account_deletion` because the Auth row is already gone. Added migration `20261113160000_resume_account_deletion_after_auth_removal.sql` with service-role-only `public.resume_account_deletion_storage(uuid)`. It returns the two already-persisted manifests only when the Auth identity is absent and the deletion job still exists. The Edge Function falls back to this RPC only when normal preparation fails, replays idempotent Storage cleanup from the durable paths, confirms Auth absence, then retries job cleanup. Deno tests cover the resume path and malformed manifests; pgTAP checks service-role ACL, SECURITY DEFINER, empty search_path, and both manifest sources. Release invariants require both Deno and pgTAP coverage. These are source additions, not executed tests. The branch now has 16 expected migrations newer than Production's last recorded migration; hosted dry-run and isolated replay remain required.


## Final hardening note — resume RPC authorization — 13 November 2026

The new post-Auth-removal resume RPC now checks the JWT `role` claim via `auth.jwt()` and keeps the empty `search_path`, rather than introducing another `auth.role()` dependency. Its pgTAP and release-invariant coverage now assert that check. This follows the current Supabase guidance to prefer explicit role targeting/claims over deprecated `auth.role()` patterns where applicable. The RPC remains service-role-only. No hosted SQL has been executed.


## Live Production verification — 13 November 2026, latest pass

Read-only Supabase MCP checks reconfirmed Production `zkzgkovwktljfuuuhivk` is `ACTIVE_HEALTHY` (Postgres 17.11.0.003), with 37 applied migrations and latest `20261104150000`. A direct read-only catalog check confirms `public.site_projects`, `public.site_pages`, and `public.site_assets` do not exist yet; `private.account_deletion_jobs` exists but does not yet have `site_asset_paths`; `site-studio-assets` bucket is absent and `payment-evidence` exists. Production Edge Functions `delete-account` and `manage-user-accounts` remain ACTIVE v6, still using the old shared deletion helper; they must be deployed from the corrected branch only after all required schema and bucket changes are safely released. Vercel Production's latest deployment is READY but still on `work/template-factory-foundation-20261111` commit `ed91afd0f3092fada7921f9ccf0a5081697ecc76`; it is not this security branch. Latest PR #287 head is `3a9f3d6fc3cb7253267e069d22c7a8bc8b3fe6fc`, still open Draft and unmerged. A source-level review also corrected the retry-resume release invariant to match the actual SQL (`if exists (...)` plus the fail-closed error); the invariant itself has not been executed. Security advisor findings remain: four authenticated SECURITY DEFINER RPC warnings requiring intentional authorization review, leaked-password protection disabled, and the private deletion-jobs RLS/no-policy INFO (service-role-only access is intentional). Performance advisor still reports three unindexed FK warnings; migration `20261113120000` adds their indexes. No Production changes, Edge Function deployment, or Vercel Production deployment were made.
