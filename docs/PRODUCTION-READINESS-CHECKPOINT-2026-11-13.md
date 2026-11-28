# Production Readiness Checkpoint — 2026-11-13

## Scope and safety

This checkpoint records read-only Production observations and branch-only work. No Production migration, Edge Function deployment, Worker deployment, Vercel deployment, or Production data mutation was performed as part of this checkpoint.

Repository: `bhavishyacodz/Company-001` (verified private on 2026-11-13).

Production Supabase project ref: `zkzgkovwktljfuuuhivk`.

## Backup verification

The encrypted Production backup copy in Android Downloads was verified against the Dropbox content hash.

- Expected Dropbox content hash: `28d1922096dcde9827a9736c9522482a1cf75a197f79334356db9e91f76c9292`
- Locally calculated value: `28d1922096dcde9827a9736c9522482a1cf75a197f79334356db9e91f76c9292`
- Result: exact match.

The backup archive had previously passed `pg_restore --exit-on-error --file=/dev/null` validation, including validation of the decrypted stream. An isolated restore test is still outstanding. Never restore this backup into Production.

## Production migration state

A read-only query of `supabase_migrations.schema_migrations` confirmed the latest applied Production migration remains `20261104150000`. The earlier verified dry-run showed 12 pending migrations; the current branch now contains 14 migrations newer than Production's latest applied version. A fresh dry-run is required. None has been applied to Production.

The current Production definitions of:
- `private.is_active_account()`
- `private.is_platform_owner()`
- `private.is_platform_owner_aal2()`
- `public.review_event_publication(...)`
- `public.review_organizer_application(...)`

were inspected read-only. The two review RPCs still do not include an explicit active-account check. This is expected because the fix below is branch-only and has not been applied to Production.

## PR #287 suspended-owner regression fix

PR: [#287](https://github.com/bhavishyacodz/Company-001/pull/287)

Branch: `security/site-studio-active-account-guards-20261113`

This is a branch-only follow-up; see the current PR head for the latest commit.

Added migration:
`supabase/migrations/20261113130000_guard_suspended_platform_owner_review_rpcs.sql`

It replaces only the two administrative review RPC definitions and adds `private.is_active_account()` to their entry authorization checks. It preserves:
- `private.is_platform_owner_aal2()` behavior (password-only King Login remains as currently designed);
- `SECURITY DEFINER` and empty `search_path`;
- the existing effective `authenticated` and `service_role` EXECUTE access and denies `public`/`anon` execution; the replacement migration does not add a new explicit `service_role` grant.

The owner pgTAP suite now has 17 assertions, including suspended-owner denials, authenticated-only grants, and a pending-deletion account lock assertion.

### CI state

The new commit triggered workflow run [43368798883](https://github.com/bhavishyacodz/Company-001/actions/runs/43368798883). Three attempts were made. Each failed before any job step ran: GitHub reported runner ID `0`, zero steps, and completion within approximately two seconds. This is evidence of a runner allocation/startup failure, not evidence that the SQL tests passed or failed. Both Production deployment jobs were skipped.

CI remains unverified. Re-run when GitHub Actions runner allocation is healthy, or run the same isolated migration replay and pgTAP tests in another isolated environment. Do not merge PR #287 until the tests actually execute and pass.

## Secret scanning

The repository is private. GitHub code search returned no matches for several secret-like patterns, but the repository is not code-search indexed. Those zero-result searches are inconclusive and must not be treated as a clean scan.

A full-history Gitleaks scan covered 5,989 commits and reported 23 generic-api-key findings: 19 Supabase publishable-key references and four generic matches. Review classified the remaining two unique generic matches as likely false positives (a commit hash and a localStorage key); no privileged credential exposure was confirmed. This is not proof that every secret is absent. Never publish secret values.

## Remaining release gates

1. Complete full-history Gitleaks scan; rotate any exposed credentials.
2. Get a real CI run with steps executing and all tests passing.
3. Review all 14 pending migrations and their dependencies, especially the database release gate, public asset storage policy, slug length, account-deletion cleanup sequencing, and the new deletion-job write lock.
4. Verify hosted Storage upload-size setting against the proposed 5 MiB bucket/frontend limit and repository config.
5. Verify and sequence the updated `delete-account` and `manage-user-accounts` Edge Functions after the cleanup helper exists.
6. Verify Vercel Production branch setting and ensure the production domain is not unintentionally served from a work branch.
7. Perform an isolated restore test using the encrypted backup. Never use Production as the restore target.
8. Verify production routes and runtime behavior without changing Production.

## Explicitly not done

- No Production migrations applied.
- No Production Edge Functions deployed.
- No Cloudflare Worker deployed.
- No Vercel deployment triggered.
- PR #287 not merged.
- No claim that full Git-history secret scanning is clean.
- No isolated restore test completed.


## Follow-up — generated Site Studio slug bound (13 November 2026)

A release-blocking edge case was confirmed in the original `create_site_draft` implementation: an 80-character project name could produce an 89-character slug (name-derived portion + separator + 8-character random suffix), while the public enquiry RPC accepts slugs up to 80 characters.

Branch-only fix added in migration `20261113150000_fix_site_studio_generated_slug_length.sql`:
- Normalize the name to a lowercase slug prefix and cap it at 71 characters.
- Remove a trailing separator after truncation.
- Use the fallback prefix `site` if the normalized name contains no alphanumeric characters.
- Append the existing hyphen and 8-character random suffix, guaranteeing a maximum of 80 characters.
- Preserve the original project-name limit, package-release validation, authenticated ownership, invoker security mode and search path.
- Uses `CREATE OR REPLACE`; existing function ownership and grants are preserved.

Added `tests/site-studio/generated-slug-migration.test.js` to assert the migration's 71 + 1 + 8 length contract. These tests are authored but have **not** been executed. This is a branch-only change; no Production or Testing001 database was modified. The pending migration count is now expected to increase from 14 to 15, subject to a fresh remote dry-run and exact migration reconciliation.


## Vercel Preview verification — 13 November 2026

A Preview deployment was created for the exact branch commit `a1a2a4533890561c34222be0dd3953160df95932` (branch `security/site-studio-active-account-guards-20261113`).

- Preview URL: https://company-001-ptdfc4lwl-bhavishyacodzs-projects.vercel.app/studio
- Deployment ID: `dpl_Fm6Q5yt8f6RqaE66UaMZvVdJS88L`
- Final state: **READY**
- Release-check scripts: completed successfully (individual script totals are not recorded here)
- Site Studio Node tests: **343 passed, 0 failed**
- Vite production build: **completed successfully** (5.87 seconds)
- Vercel deployment output: completed and build cache created.

The first deployment attempt exposed an incorrect regex in the newly added slug migration source test. The assertion was corrected on the branch, and the second deployment above passed. This is a useful real test result; the first failed attempt is not counted as a pass.

Vite emitted a bundle-size warning: the main JS chunk is approximately 601.62 kB minified (151.57 kB gzip), above the 500 kB advisory threshold. The build still completed successfully. Consider code-splitting in a separate performance task; do not weaken the warning threshold simply to hide it.

This is **Preview only**, not Production. It does not verify hosted SQL migration replay, pgTAP, Deno Edge Function tests, Production Supabase compatibility, authenticated mobile/browser flows, or the Production deployment. The new slug migration remains unapplied to Production and Testing001.


## Latest branch-head Preview — 13 November 2026

The latest branch head `9e4dee6b04ceaad0a690ad948df0cef6250a7fb5` was also deployed to Vercel Preview and reached **READY**.

- URL: https://company-001-gu1crtrko-bhavishyacodzs-projects.vercel.app/studio
- Deployment: `dpl_42YrBKghv5y631bbR2bQfWd3QVWW`
- Branch: `security/site-studio-active-account-guards-20261113`
- Build logs again report 343 Site Studio tests passed, 0 failed, followed by a successful Vite build.
- This deployment contains the same application and migration code as the prior verified code commit; the intervening branch-head change is documentation/continuity only.
- It remains a Preview deployment. Production Supabase is still unchanged.


## Preview backend isolation and Production Vercel source audit — 13 November 2026

- The Vercel project originally had Testing001-only Preview Supabase variables scoped to `work/template-factory-foundation-20261111`; the current security branch had no matching `VITE_SUPABASE_URL` / `VITE_SUPABASE_PUBLISHABLE_KEY` Preview variables.
- Added two branch-scoped Preview variables for `security/site-studio-active-account-guards-20261113`, copied from the existing Testing001-only Preview configuration. Their comments explicitly state Testing001 only / never Production. No Production environment variables were changed and no secret values were printed.
- Redeployed the exact latest branch head `2c57973947436ab580962fba470df82f70c8c108` after the branch-scoped variables were created:
  - READY Preview: https://company-001-pcrbawigr-bhavishyacodzs-projects.vercel.app/studio
  - Deployment: `dpl_67duZ37h8gvS217WEnuzf3i9SYyX`
  - Build logs: 343 Site Studio tests passed, 0 failed; Vite build completed. Main bundle warning remains (601.56 kB minified, 151.56 kB gzip).
- Latest Vercel Production deployment is READY but comes from branch `work/template-factory-foundation-20261111`, commit `ed91afd0f3092fada7921f9ccf0a5081697ecc76`, deployment `dpl_8NrvQxwzfHmkJMdp5z7NzEHGHpRq`. It is assigned to `company-001.vercel.app`. Production environment variable comments identify the production Supabase project `zkzgkovwktljfuuuhivk`. This confirms the currently served Production frontend source is the work branch, not `main` or the current security branch; do not change Production branch or promote a new deployment until the database release gates pass.
- Vercel reported no runtime errors in the selected last-24-hour window. This does not prove all routes or Supabase operations work.

No Production environment variables, deployments, domain aliases, Supabase schema, data, Auth settings, Storage buckets, or Edge Functions were changed.


## Testing001 Business Starter migration provenance clarified — 13 November 2026

The Testing001-only Business Starter migration records are now traceable to separate Preview work rather than missing migrations from this Site Studio release:

- Five migrations (`20261108155706` through `20261108160558`) were introduced with PR #257, which was merged into `preview/clean-production-mirror-20261105` only. That PR explicitly limited its database scope to Testing001 and its base to the isolated Preview branch. Those migrations are absent from `main` and `release/site-studio-schema-20261113`, as expected for this release boundary.
- The sixth migration, `20261110100000_allow_business_enquiry_email_or_phone.sql`, is present on PR #275's branch `fix/safe-browsing-owner-auth-copy-20261110`. PR #275 remains open/unmerged and is based on `fix/vercel-preview-jsx-nesting-20261110`, not `main` or the Site Studio release branch. It is therefore not a Production release migration.
- Testing001's `isolated_testing_profile_demo` record is test-only.
- Conclusion: do **not** import these Business Starter migrations into the current Production/Site Studio release merely to make Testing001's ledger match. The extra Testing001 history is explained by separate Preview-only and unmerged feature work. The five Site Studio migration records and five current security migrations still need to be validated against the current branch in an isolated DB; Testing001 remains non-parity evidence.

This resolves the Business Starter portion of the migration-drift question. It does not replace the required Production remote dry-run or isolated replay of the current release migrations.


## Production migration-history completeness check — 13 November 2026

A read-only comparison of the Production migration ledger against the current security branch's migration directory confirms:
- Production has 37 applied migration versions.
- The branch contains 52 SQL migration files.
- All 37 Production-applied version IDs are represented by a migration file in the branch; no applied Production migration version is missing from the branch directory.
- 15 branch migration files have versions newer than Production's latest applied version `20261104150000`.
- One historical ledger name differs from the current file suffix for version `20261027161230`, but the version ID itself is present. This is a historical naming mismatch, not a missing migration version.
- This is a repository/ledger comparison only. It is not equivalent to `supabase db push --dry-run --remote` and does not validate SQL replay or dependency execution.


## Critical slug-migration write-boundary correction — 13 November 2026

A further code review caught a flaw in the first draft of migration `20261113150000_fix_site_studio_generated_slug_length.sql`: it replaced the public `public.create_site_draft` SECURITY INVOKER wrapper with a PL/pgSQL function that attempted direct inserts. Authenticated users intentionally have no direct INSERT grants on the Site Studio tables, so that version would fail at runtime and would bypass the existing internal active-account guard.

Corrected before any database application:
- Migration now replaces only `private.create_site_draft_internal`, preserving the public SECURITY INVOKER wrapper and its call to the SECURITY DEFINER internal implementation.
- Preserves the `private.is_active_account()` check, `auth.uid()` ownership binding, active package validation, input checks, and existing helper ACL.
- Generates a slug prefix of at most 71 characters, trims trailing hyphens, falls back to `site`, then adds the hyphen and 8-character random suffix (maximum 80 characters).
- Regression test now asserts the migration targets the private internal function, remains SECURITY DEFINER with an empty search path, retains the active-account guard, and does not replace the public wrapper.

Verification:
- Exact corrected branch head: `8ade2b169caba2fef9a7cf2721934b3646bf572b`.
- Vercel Preview READY: https://company-001-64n6q3vdx-bhavishyacodzs-projects.vercel.app/studio
- Deployment: `dpl_5eprzqwLx9bo3eCs3X3b1R6RHYji`.
- Build logs: Site Studio tests **344 passed, 0 failed**; Vite build completed successfully.
- Vite still reports the non-blocking main JS bundle advisory (601.56 kB minified; 151.56 kB gzip).

This Preview validates the Node regression test and build only. The migration has not been applied to Testing001 or Production, and SQL execution remains unverified.


## Free review checkpoint — 13 November 2026

- Continued the no-cost review of PR #287 at branch head before this checkpoint. Production was rechecked read-only: 37 migrations applied (latest `20261104150000`); zero of the six Site Studio public tables, the `site-studio-assets` bucket, and the three pending finance/storage FK indexes are present.
- Reviewed all six PR SQL migrations and the shared account-deletion helper/tests. Found one deterministic Deno test assertion mismatch: the test expected `could not be confirmed`, while the helper correctly reports `deletion-job cleanup is pending` after Auth deletion when the final RPC fails.
- Corrected only that test expectation in commit `d45f922ca3f5d3857a1c5d0bcec1404989e408b9`. This is a test-only correction; no database or deployment was changed. Deno tests have not been executed, so the fix is source-reviewed but not runtime-verified.
- PR #287 remains Draft/open/unmerged. Keep it Draft until the latest migration dry-run, isolated SQL replay, pgTAP, Deno tests, backup restore validation, authenticated-session checks, and release review pass. No paid Supabase branch was created; no Production mutation is authorized by this checkpoint.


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
